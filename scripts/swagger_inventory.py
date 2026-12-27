#!/usr/bin/env python3
"""Turn a Swagger 2 / OpenAPI 3 document into the endpoint inventory — one EP- id per operation.

Usage:
  python scripts/swagger_inventory.py [--source <url or file>] [--base-url <url>]
                                      [--scope config/scope.json] [--out-dir docs/api]

Defaults: --source = TEST_ENV_SWAGGER_URL or TEST_ENV_SWAGGER_FILE, --base-url = TEST_ENV_API_URL
(both from .env). A URL source must be on an allowed host (QA_ALLOWED_HOSTS) — one GET, nothing else.

Writes to --out-dir:
  openapi.snapshot.json     the document as read, as JSON (the automation validates responses against it)
  endpoint-inventory.json   one record per operation: EP id, method, path, auth, parameters with their
                            constraints, request body fields, documented responses, scenario hints, flags
  endpoint-inventory.md     the same as a table for people

EP ids are permanent: an existing endpoint-inventory.json is read first, the same METHOD + path keeps
its id, new operations take the next free number, and an operation gone from the document stays,
marked deprecated. config/scope.json ({"include_tags": [], "exclude_paths": [], "exclude_methods": []})
marks operations out-of-scope (still listed). Prints a JSON summary. Exit 1 when the source is not a
Swagger/OpenAPI document, 2 when the host is refused. Standard library only.
"""
import argparse
import datetime
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from openapi_endpoints import METHODS, HOUSEKEEPING, base_of, load_doc, read_input  # noqa: E402
from qa_env import ROOT, assert_allowed, load_env  # noqa: E402

CONSTRAINTS = ("type", "format", "enum", "minLength", "maxLength", "minimum", "maximum",
               "exclusiveMinimum", "exclusiveMaximum", "pattern", "minItems", "maxItems", "nullable", "default")


# ---------------------------------------------------------------- $ref resolution
def resolve(doc, node, seen=()):
    """Follow local $refs and merge allOf, depth- and cycle-safe."""
    if not isinstance(node, dict):
        return node if node is not None else {}
    if "$ref" in node:
        ref = node["$ref"]
        if not ref.startswith("#/") or ref in seen or len(seen) > 8:
            return {"$unresolved": ref}
        target = doc
        for part in ref[2:].split("/"):
            target = target.get(part.replace("~1", "/").replace("~0", "~"), {}) if isinstance(target, dict) else {}
        out = dict(resolve(doc, target, seen + (ref,)))
        out.setdefault("x-ref-name", ref.rsplit("/", 1)[-1])
        return out
    if "allOf" in node and isinstance(node["allOf"], list):
        merged = {"type": "object", "properties": {}, "required": []}
        for part in node["allOf"]:
            r = resolve(doc, part, seen)
            merged["properties"].update(r.get("properties") or {})
            merged["required"] += [x for x in (r.get("required") or []) if x not in merged["required"]]
            for k in ("x-ref-name", "description"):
                if r.get(k) and k not in merged:
                    merged[k] = r[k]
        rest = {k: v for k, v in node.items() if k != "allOf"}
        merged.update(rest)
        return merged
    return node


def constraints_of(schema):
    return {k: schema[k] for k in CONSTRAINTS if k in schema}


def fields_of(doc, schema, prefix="", depth=0, seen=()):
    """Flatten an object schema into dotted field rows (two levels deep, arrays as name[])."""
    schema = resolve(doc, schema, seen)
    rows = []
    if schema.get("type") == "array" or "items" in schema:
        items = resolve(doc, schema.get("items") or {}, seen)
        if prefix and depth < 2 and (items.get("properties") or items.get("allOf")):
            rows += fields_of(doc, items, prefix + "[]", depth + 1, seen)
        return rows
    required = set(schema.get("required") or [])
    for name, prop in (schema.get("properties") or {}).items():
        p = resolve(doc, prop, seen)
        full = (prefix + "." if prefix else "") + name
        row = {"name": full, "required": name in required}
        row.update(constraints_of(p))
        if p.get("readOnly"):
            row["readOnly"] = True
        if p.get("x-ref-name"):
            row["ref"] = p["x-ref-name"]
        rows.append(row)
        if depth < 2 and (p.get("properties") or p.get("type") == "array"):
            rows += fields_of(doc, p, full, depth + 1, seen)
    return rows


def schema_name(doc, schema):
    if not isinstance(schema, dict):
        return None
    if "$ref" in schema:
        return schema["$ref"].rsplit("/", 1)[-1]
    if schema.get("type") == "array" and isinstance(schema.get("items"), dict) and "$ref" in schema["items"]:
        return schema["items"]["$ref"].rsplit("/", 1)[-1] + "[]"
    return schema.get("type") or ("object" if schema.get("properties") else None)


# ---------------------------------------------------------------- one operation
def operation_record(doc, path, method, item, op, is_v3):
    params = []
    for raw in (item.get("parameters") or []) + (op.get("parameters") or []):
        p = resolve(doc, raw)
        if not p.get("name"):
            continue
        if p.get("in") == "body":  # Swagger 2 body parameter is handled as the request body
            continue
        s = resolve(doc, p.get("schema") or {}) if is_v3 else p
        row = {"name": p["name"], "in": p.get("in"), "required": bool(p.get("required") or p.get("in") == "path")}
        row.update(constraints_of(s))
        params = [x for x in params if not (x["name"] == row["name"] and x["in"] == row["in"])] + [row]

    body = None
    if is_v3 and op.get("requestBody"):
        rb = resolve(doc, op["requestBody"])
        content = rb.get("content") or {}
        ctype = next(iter(content), None)
        schema = (content.get(ctype) or {}).get("schema") or {}
        body = {"required": bool(rb.get("required")), "content_types": list(content), "schema": schema_name(doc, schema),
                "fields": fields_of(doc, schema)}
    elif not is_v3:
        bp = next((resolve(doc, p) for p in (op.get("parameters") or []) + (item.get("parameters") or [])
                   if resolve(doc, p).get("in") == "body"), None)
        form = [resolve(doc, p) for p in (op.get("parameters") or []) if resolve(doc, p).get("in") == "formData"]
        consumes = op.get("consumes") or doc.get("consumes") or ["application/json"]
        if bp:
            body = {"required": bool(bp.get("required")), "content_types": consumes,
                    "schema": schema_name(doc, bp.get("schema") or {}), "fields": fields_of(doc, bp.get("schema") or {})}
        elif form:
            body = {"required": any(f.get("required") for f in form), "content_types": consumes, "schema": "formData",
                    "fields": [dict({"name": f["name"], "required": bool(f.get("required"))}, **constraints_of(f)) for f in form]}

    responses = []
    for code, raw in (op.get("responses") or {}).items():
        r = resolve(doc, raw)
        if is_v3:
            content = r.get("content") or {}
            ctype = next(iter(content), None)
            schema = (content.get(ctype) or {}).get("schema")
        else:
            ctype = (op.get("produces") or doc.get("produces") or [None])[0] if r.get("schema") else None
            schema = r.get("schema")
        responses.append({"status": str(code), "description": (r.get("description") or "").strip()[:120],
                          "content_type": ctype, "schema": schema_name(doc, schema) if schema else None})

    security = op.get("security", doc.get("security"))
    schemes = sorted({k for req in (security or []) if isinstance(req, dict) for k in req})
    auth = bool(schemes)

    codes = {r["status"] for r in responses}
    constrained = [x for x in params + ((body or {}).get("fields") or [])
                   if any(k in x for k in ("minLength", "maxLength", "minimum", "maximum", "minItems", "maxItems"))]
    hints = ["positive"]
    if any(x["required"] for x in params) or (body and (body["required"] or any(f["required"] for f in body["fields"]))) \
            or any(("enum" in x or "pattern" in x or "format" in x) for x in params + ((body or {}).get("fields") or [])):
        hints.append("negative-validation")
    if constrained:
        hints.append("boundary")
    if auth:
        hints.append("authentication")
    path_params = [x["name"] for x in params if x["in"] == "path"]
    if auth and path_params:
        hints.append("authorization")
    if path_params:
        hints.append("not-found")
    if body:
        hints.append("content-type")
    if method in ("post", "put", "patch", "delete"):
        hints.append("data-persistence")

    flags = []
    if not any(c.startswith("2") for c in codes):
        flags.append("no 2xx documented")
    if not any(c.startswith("4") for c in codes):
        flags.append("no 4xx documented")
    if any(c.startswith("2") and c != "204" for c in codes) and not any(
            r["schema"] for r in responses if r["status"].startswith("2")):
        flags.append("2xx without a response schema")
    if security is None:
        flags.append("no security declared")
    if any(c.startswith("5") for c in codes):
        flags.append("5xx documented (a 5xx is still always a bug)")

    return {
        "method": method.upper(), "path": path, "operation_id": op.get("operationId") or "",
        "summary": (op.get("summary") or op.get("description") or "").strip().splitlines()[0][:100] if (op.get("summary") or op.get("description")) else "",
        "tags": op.get("tags") or ["untagged"], "deprecated_in_spec": bool(op.get("deprecated")),
        "auth_required": auth, "security_schemes": schemes, "parameters": params, "request_body": body,
        "responses": responses, "scenario_hints": hints, "flags": flags,
    }


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "untagged"


# ---------------------------------------------------------------- main
def main():
    env = load_env()
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", default=env.get("TEST_ENV_SWAGGER_URL") or env.get("TEST_ENV_SWAGGER_FILE"))
    ap.add_argument("--base-url", default=env.get("TEST_ENV_API_URL"))
    ap.add_argument("--scope", default=os.path.join(ROOT, "config", "scope.json"))
    ap.add_argument("--out-dir", default=os.path.join(ROOT, "docs", "api"))
    a = ap.parse_args()
    if not a.source:
        print(json.dumps({"error": "no source: set TEST_ENV_SWAGGER_URL or TEST_ENV_SWAGGER_FILE in .env, or pass --source"}))
        return 1
    if re.match(r"^https?://", a.source, re.I):
        try:
            assert_allowed(a.source, env, "Swagger")
        except PermissionError as e:
            print(json.dumps({"error": str(e)}))
            return 2
    try:
        text, doc_url, _ = read_input(a.source)
        doc = load_doc(text)
    except Exception as e:  # unreachable, unreadable or unparsable
        print(json.dumps({"error": "cannot read the document: %s" % e}))
        return 1
    if not isinstance(doc, dict) or not (doc.get("openapi") or doc.get("swagger")) or not isinstance(doc.get("paths"), dict):
        print(json.dumps({"error": "not a Swagger/OpenAPI document (openapi/swagger and paths expected)"}))
        return 1
    is_v3 = bool(doc.get("openapi"))
    version = "OpenAPI %s" % doc["openapi"] if is_v3 else "Swagger %s" % doc["swagger"]
    base, base_from = base_of(doc, doc_url, a.base_url)

    scope = {}
    if os.path.isfile(a.scope):
        with open(a.scope, encoding="utf-8") as f:
            scope = json.load(f)
    inc_tags = set(scope.get("include_tags") or [])
    exc_paths = scope.get("exclude_paths") or []
    exc_methods = {m.upper() for m in scope.get("exclude_methods") or []}

    os.makedirs(a.out_dir, exist_ok=True)
    inv_path = os.path.join(a.out_dir, "endpoint-inventory.json")
    previous = {}
    if os.path.isfile(inv_path):
        with open(inv_path, encoding="utf-8") as f:
            for e in json.load(f).get("endpoints", []):
                previous[(e["method"], e["path"])] = e
    next_n = max([int(e["id"].split("-")[1]) for e in previous.values()] + [0]) + 1

    found, dropped = [], []
    for path, item in doc["paths"].items():
        if not isinstance(item, dict):
            continue
        segs = "/" + str(path).strip("/") + "/"
        hk = next((h for h in HOUSEKEEPING if (h + "/") in segs), None)
        for method, op in item.items():
            if method.lower() not in METHODS or not isinstance(op, dict):
                continue
            if hk:
                dropped.append("%s %s (%s)" % (method.upper(), path, hk))
                continue
            rec = operation_record(doc, path, method.lower(), item, op, is_v3)
            why = None
            if inc_tags and not set(rec["tags"]) & inc_tags:
                why = "tag not in scope.include_tags"
            elif any(str(path).startswith(x) for x in exc_paths):
                why = "path in scope.exclude_paths"
            elif rec["method"] in exc_methods:
                why = "method in scope.exclude_methods"
            rec["status"] = "out-of-scope" if why else "active"
            if why:
                rec["out_of_scope_reason"] = why
            key = (rec["method"], rec["path"])
            if key in previous:
                rec["id"] = previous[key]["id"]
            else:
                rec["id"] = "EP-%03d" % next_n
                next_n += 1
            # Which .env base URL serves this path: x-qa-base-url on the path or operation (an extra
            # service, TEST_ENV_API_URL_<NAME>), else the default TEST_ENV_API_URL.
            rec["base_url_var"] = op.get("x-qa-base-url") or item.get("x-qa-base-url") or "TEST_ENV_API_URL"
            # CLAUDE.md §1: never write an environment URL — only the variable name
            rec["url"] = "{%s}/%s" % (rec["base_url_var"], str(path).lstrip("/"))
            found.append(rec)

    keys = {(r["method"], r["path"]) for r in found}
    for key, old in previous.items():
        if key not in keys:
            old = dict(old, status="deprecated", deprecated_reason="no longer in the document")
            found.append(old)
    found.sort(key=lambda r: int(r["id"].split("-")[1]))

    snapshot = os.path.join(a.out_dir, "openapi.snapshot.json")
    with open(snapshot, "w", encoding="utf-8", newline="\n") as f:
        json.dump(doc, f, indent=2, ensure_ascii=False)
    today = datetime.date.today().isoformat()
    inventory = {"generated": today, "version": version, "source": "TEST_ENV_SWAGGER_URL" if doc_url else os.path.basename(a.source),
                 "base_url_from": base_from, "endpoints": found, "dropped_housekeeping": dropped}
    with open(inv_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(inventory, f, indent=2, ensure_ascii=False)

    def fmt_params(r):
        out = []
        for p in r["parameters"]:
            c = ", ".join("%s=%s" % (k, p[k]) for k in ("type", "format", "minLength", "maxLength", "minimum", "maximum", "enum", "pattern") if k in p)
            out.append("%s%s (%s%s)" % (p["name"], "*" if p["required"] else "", p["in"], ("; " + c) if c else ""))
        return "<br>".join(out) or "—"

    def fmt_body(r):
        b = r["request_body"]
        if not b:
            return "—"
        req = [f["name"] for f in b["fields"] if f["required"]]
        return "`%s`%s · required: %s" % (b["schema"] or "?", "" if b["required"] else " (optional)", ", ".join(req) or "none")

    lines = ["# Endpoint inventory", "", "> Generated %s by `scripts/swagger_inventory.py` from %s (`%s`). "
             "Do not edit — re-run `/qa:configure`. Full detail: `endpoint-inventory.json`." % (today, version, inventory["source"]), "",
             "Base URL: each endpoint's **Base URL** column names the `.env` variable it is called on "
             "(`TEST_ENV_API_URL` by default, `TEST_ENV_API_URL_<NAME>` for an extra service). The values live in `.env`.", "",
             "| EP | Status | Method | Path | Base URL | Tag | Auth | Parameters (* required) | Request body | Responses | Scenario hints | Flags |",
             "|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for r in found:
        lines.append("| %s | %s | %s | `%s` | `%s` | %s | %s | %s | %s | %s | %s | %s |" % (
            r["id"], r["status"], r["method"], r["path"], r.get("base_url_var") or "TEST_ENV_API_URL",
            ", ".join(r.get("tags") or []),
            ("yes (%s)" % ", ".join(r["security_schemes"])) if r.get("auth_required") else "no",
            fmt_params(r) if r.get("parameters") is not None else "—", fmt_body(r) if "request_body" in r else "—",
            " ".join(x["status"] for x in r.get("responses") or []) or "—",
            ", ".join(r.get("scenario_hints") or []), "; ".join(r.get("flags") or []) or "—"))
    active = [r for r in found if r["status"] == "active"]
    lines += ["", "**%d operations** — %d active, %d out of scope, %d deprecated. Housekeeping dropped: %s." % (
        len(found), len(active), sum(r["status"] == "out-of-scope" for r in found),
        sum(r["status"] == "deprecated" for r in found), "; ".join(dropped) or "none")]
    with open(os.path.join(a.out_dir, "endpoint-inventory.md"), "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")

    print(json.dumps({"version": version, "base_url_from": base_from, "operations": len(found), "active": len(active),
                      "out_of_scope": sum(r["status"] == "out-of-scope" for r in found),
                      "deprecated": sum(r["status"] == "deprecated" for r in found),
                      "flagged": [{"id": r["id"], "flags": r["flags"]} for r in active if r["flags"]],
                      "tags": sorted({t for r in active for t in r["tags"]}),
                      "files": [snapshot, inv_path, os.path.join(a.out_dir, "endpoint-inventory.md")]}, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
