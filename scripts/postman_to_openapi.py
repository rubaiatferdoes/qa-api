#!/usr/bin/env python3
"""Turn a Postman collection (v2.0 / v2.1) into a DRAFT OpenAPI 3.0 file the QA-API pipeline can read.

Usage:
  python scripts/postman_to_openapi.py <collection.json> [--environment <env.json>]
         [--out docs/inputs/openapi.from-postman.json] [--exclude "<route or prefix>, ..."]
         [--replace] [--dry-run]

Adapted from QMaster's run-from-postman reader (folder walk, {{variable}} resolution, housekeeping
filter, path-parameter detection), extended to write OpenAPI instead of a URL list.

What it does
  - Every request becomes one operation (method + path). The folder becomes the tag.
  - The base URL is matched against `.env`: TEST_ENV_API_URL, and every TEST_ENV_API_URL_<NAME>
    (one per extra service, e.g. TEST_ENV_API_URL_PROFILIENT). The longest match wins; the path is
    what follows it. An operation on a service other than the default gets `x-qa-base-url:
    <variable name>` on its path. A request matching no configured base URL is SKIPPED and reported
    with the setting to add — the file never holds a host, URL or port.
  - `:id`, `{id}` and `{{id}}` path segments become OpenAPI path parameters.
  - Query parameters, headers and the body (raw JSON, urlencoded, form-data) become parameters /
    requestBody with the request's values as examples; body types are inferred from the example.
  - Bearer/OAuth auth (collection, folder or request level) → `security: bearerAuth`.
  - Saved example responses are OBSERVATIONS (CLAUDE.md §2): they go under `x-qa-observed`
    and never into `responses`. Each operation's `responses` hold only ASSUMPTION placeholders.
Safety
  - Dropped: Authorization, Cookie, browser and Postman headers, any JWT-looking value, any value
    of a password/secret/token field. Values equal to QA_TENANT_A/B_USER become
    `<value of QA_TENANT_A_USER>`; headers set by QA_API_EXTRA_HEADERS are documented without a value.
  - Read-only: never calls an endpoint.
Merging
  - The output file is updated in place: operations already in it are kept as they are (a person
    may have corrected them); `--replace` overwrites operations the collection also has.

Prints JSON {added, kept, replaced, skipped, dropped, flagged, out}. Exit 1 when the input is not a
Postman collection; exit 2 when no base URL is configured. Standard library only.
"""
import argparse
import datetime
import json
import os
import re
import sys
from collections import OrderedDict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qa_env import ROOT, api_urls, load_env  # noqa: E402

HOUSEKEEPING = ("/actuator", "/swagger-ui", "/v3/api-docs", "/v2/api-docs", "/health", "/metrics")
BASE_NAMES = ("baseUrl", "base_url", "baseURL", "host", "url", "server")
VAR = re.compile(r"\{\{\s*([^}]+?)\s*\}\}")
DROP_HEADERS = {"authorization", "cookie", "user-agent", "origin", "referer", "accept-language",
                "accept-encoding", "connection", "host", "content-length", "postman-token",
                "cache-control", "pragma", "dnt", "priority"}
SECRET_KEY = re.compile(r"pass(word)?|secret|token|api[_-]?key|credential", re.I)
JWT = re.compile(r"^(Bearer\s+)?eyJ[\w-]+\.[\w-]+\.[\w-]*$")
DEFAULT_OUT = os.path.join("docs", "inputs", "openapi.from-postman.json")


# ---------------------------------------------------------------- reading the collection (from QMaster)
def load(p):
    with open(p, encoding="utf-8-sig") as f:
        return json.load(f)


def variables(collection, env):
    vals = {}
    for v in collection.get("variable") or []:
        if isinstance(v, dict) and v.get("key") is not None and not v.get("disabled"):
            vals[str(v["key"])] = "" if v.get("value") is None else str(v["value"])
    for v in (env or {}).get("values") or []:
        if isinstance(v, dict) and v.get("key") is not None and v.get("enabled", True):
            vals[str(v["key"])] = "" if v.get("value") is None else str(v["value"])
    return vals


def resolve(text, vals):
    for _ in range(5):  # a variable may hold another
        new = VAR.sub(lambda m: vals.get(m.group(1), m.group(0)), text)
        if new == text:
            break
        text = new
    return text


def raw_url(url):
    if isinstance(url, str):
        return url
    if not isinstance(url, dict):
        return ""
    if url.get("raw"):
        return url["raw"]
    proto, host, port, path = url.get("protocol"), url.get("host"), url.get("port"), url.get("path")
    host = ".".join(host) if isinstance(host, list) else (host or "")
    path = "/".join(str(x) for x in path) if isinstance(path, list) else (path or "")
    s = (proto + "://" if proto else "") + host + (":" + str(port) if port else "")
    return s + ("/" + path.lstrip("/") if path else "")


def walk(items, trail, auth, out):
    """Every request with its folder trail and the auth it inherits (request > folder > collection)."""
    for it in items or []:
        if not isinstance(it, dict):
            continue
        name = it.get("name") or ""
        here_auth = it.get("auth") or auth
        if isinstance(it.get("item"), list):
            walk(it["item"], trail + [name], here_auth, out)
        elif isinstance(it.get("request"), (dict, str)):
            req = it["request"] if isinstance(it["request"], dict) else {"method": "GET", "url": it["request"]}
            out.append({"folder": [t for t in trail if t], "name": name, "req": req,
                        "auth": req.get("auth") or here_auth, "examples": it.get("response") or []})


# ---------------------------------------------------------------- scrubbing
def scrubber(env):
    users = {env.get(k): "<value of %s>" % k for k in ("QA_TENANT_A_USER", "QA_TENANT_B_USER") if env.get(k)}

    def scrub(value, key=""):
        if isinstance(value, dict):
            return {k: scrub(v, k) for k, v in value.items()}
        if isinstance(value, list):
            return [scrub(v, key) for v in value]
        if isinstance(value, str):
            if key and SECRET_KEY.search(key):
                return "<secret — set at run time>"
            if JWT.match(value.strip()):
                return "<token — set at run time>"
            return users.get(value, value)
        return value
    return scrub


# ---------------------------------------------------------------- schema inference
def schema_of(v):
    if v is None:
        return {"nullable": True, "description": "ASSUMPTION — type unknown (the Postman example was null)"}
    if isinstance(v, bool):
        return {"type": "boolean"}
    if isinstance(v, int):
        return {"type": "integer"}
    if isinstance(v, float):
        return {"type": "number"}
    if isinstance(v, str):
        s = {"type": "string"}
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", v):
            s["format"] = "date"
        elif re.fullmatch(r"\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:?\d{2})?", v):
            s["format"] = "date-time"
        return s
    if isinstance(v, list):
        return {"type": "array", "items": schema_of(v[0]) if v else {"description": "ASSUMPTION — item shape unknown (empty in the example)"}}
    return {"type": "object", "properties": {k: schema_of(x) for k, x in v.items()}}


def guess_param_schema(value):
    if re.fullmatch(r"-?\d+", value or ""):
        return {"type": "integer"}
    return {"type": "string"}


# ---------------------------------------------------------------- one request → one operation
def split_base(url, bases):
    """(variable name, path) for the longest configured base URL the request URL starts with."""
    u = url.split("#", 1)[0]
    best = None
    for var, base in bases.items():
        b = base.rstrip("/")
        if u == b or u.startswith(b + "/") or u.startswith(b + "?"):
            if best is None or len(b) > len(bases[best].rstrip("/")):
                best = var
    if best is None:
        return None, None
    rest = u[len(bases[best].rstrip("/")):]
    return best, rest or "/"


def to_openapi_path(path):
    """'/a/:id/{{ref}}?x=1' → ('/a/{id}/{ref}', ['id', 'ref'])."""
    p = path.split("?", 1)[0].rstrip("/") or "/"
    names = []

    def name(n):
        n = re.sub(r"\W", "_", n.strip())
        names.append(n)
        return "{%s}" % n
    p = VAR.sub(lambda m: name(m.group(1)), p)
    p = re.sub(r"(?<=/):([A-Za-z_]\w*)", lambda m: name(m.group(1)), p)
    for n in re.findall(r"\{([^{}]+)\}", p):
        if n not in names:
            names.append(n)
    return p, names


def body_of(req, vals, scrub):
    body = req.get("body") or {}
    mode = body.get("mode")
    if body.get("disabled") or not mode:
        return None, []
    notes = []
    if mode == "raw":
        text = resolve(body.get("raw") or "", vals)
        lang = ((body.get("options") or {}).get("raw") or {}).get("language", "")
        try:
            data = json.loads(text) if text.strip() else None
        except ValueError:
            data = None
        if data is not None or lang == "json":
            if data is None:
                notes.append("raw JSON body did not parse — example left out")
                return {"content": {"application/json": {"schema": {}}}}, notes
            data = scrub(data)
            return {"required": True, "content": {"application/json": {"schema": schema_of(data), "example": data}}}, notes
        ctype = {"xml": "application/xml", "html": "text/html"}.get(lang, "text/plain")
        return {"required": True, "content": {ctype: {"schema": {"type": "string"}}}}, notes
    if mode in ("urlencoded", "formdata"):
        props, example = OrderedDict(), OrderedDict()
        for f in body.get(mode) or []:
            if not isinstance(f, dict) or f.get("disabled") or not f.get("key"):
                continue
            k = f["key"]
            props[k] = {"type": "string", "format": "binary"} if f.get("type") == "file" else {"type": "string"}
            if f.get("type") != "file":
                example[k] = scrub(resolve(str(f.get("value") or ""), vals), k)
        ctype = "application/x-www-form-urlencoded" if mode == "urlencoded" else "multipart/form-data"
        return {"required": True, "content": {ctype: {"schema": {"type": "object", "properties": dict(props)},
                                                      "example": dict(example)}}}, notes
    notes.append("body mode '%s' not converted" % mode)
    return None, notes


def operation(r, vals, scrub, extra_header_names, path_params, query):
    req = r["req"]
    op = OrderedDict()
    op["summary"] = r["name"] or ""
    op["tags"] = [r["folder"][-1]] if r["folder"] else ["untagged"]
    op["x-qa-source"] = "postman"
    op["x-qa-postman-request"] = " / ".join(r["folder"] + [r["name"]])
    params = []
    for n in path_params:
        params.append({"name": n, "in": "path", "required": True, "schema": {"type": "string"},
                       "description": "ASSUMPTION — type and allowed values not documented"})
    for k, v in query:
        params.append({"name": k, "in": "query", "required": False, "schema": guess_param_schema(v),
                       "example": scrub(v, k),
                       "description": "ASSUMPTION — required or optional not documented (present in the Postman request)"})
    for h in req.get("header") or []:
        if not isinstance(h, dict) or h.get("disabled") or not h.get("key"):
            continue
        k = str(h["key"])
        low = k.lower()
        if low in DROP_HEADERS or low.startswith("sec-") or low in ("content-type", "accept"):
            continue
        p = {"name": k, "in": "header", "required": True, "schema": {"type": "string"}}
        val = scrub(resolve(str(h.get("value") or ""), vals), k)
        if low in extra_header_names and val in (extra_header_names[low], "") or val.startswith("<value of"):
            p["description"] = ("Sent on every call from .env QA_API_EXTRA_HEADERS" if low in extra_header_names
                                else "The test user's name (%s)" % val)
        elif low in extra_header_names:
            p["example"] = val
            p["description"] = ("This service uses its own value; .env QA_API_EXTRA_HEADERS sends a different one — "
                                "the client must override it. ASSUMPTION — verify whether it is checked")
        else:
            p["example"] = val
            p["description"] = "ASSUMPTION — whether it is required and checked is not documented"
        params.append(p)
    if params:
        op["parameters"] = params
    body, notes = body_of(req, vals, scrub)
    if body:
        op["requestBody"] = body
    op["responses"] = {
        "200": {"description": "ASSUMPTION — verify: success status and response body are not documented (built from Postman)"},
    }
    auth = r.get("auth") or {}
    if isinstance(auth, dict) and auth.get("type") in ("bearer", "oauth2", "jwt"):
        op["security"] = [{"bearerAuth": []}]
        op["responses"]["401"] = {"description": "Missing or invalid Bearer token"}
    elif isinstance(auth, dict) and auth.get("type") == "noauth":
        op["security"] = []
    observed = []
    for ex in r.get("examples") or []:
        if isinstance(ex, dict) and ex.get("code"):
            observed.append({"name": ex.get("name") or "", "status": ex.get("code")})
    if observed:
        op["x-qa-observed"] = {"note": "Saved Postman examples — observations, not the contract (CLAUDE.md §2). "
                                       "A person must approve before any becomes an expected result.",
                               "examples": observed}
    return op, notes


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("collection")
    ap.add_argument("--environment")
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--exclude", default="")
    ap.add_argument("--replace", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    try:
        col = load(a.collection)
    except (OSError, ValueError) as e:
        print(json.dumps({"error": "cannot read %s: %s" % (a.collection, e)}))
        return 1
    info = col.get("info") if isinstance(col, dict) else None
    schema = (info or {}).get("schema", "") if isinstance(info, dict) else ""
    if not isinstance(col, dict) or not isinstance(col.get("item"), list) or "postman" not in schema.lower():
        print(json.dumps({"error": "%s is not a Postman collection (v2.x: info.schema and item[] expected)" % a.collection}))
        return 1

    env = load_env()
    bases = OrderedDict()
    if env.get("TEST_ENV_API_URL"):
        bases["TEST_ENV_API_URL"] = env["TEST_ENV_API_URL"]
    bases.update(api_urls(env))
    if not bases:
        print(json.dumps({"error": "no base URL configured: set TEST_ENV_API_URL (and TEST_ENV_API_URL_<NAME> per extra service) in .env"}))
        return 2
    vals = variables(col, load(a.environment) if a.environment else None)
    scrub = scrubber(env)
    extra_header_names = {p.split(":", 1)[0].strip().lower(): p.split(":", 1)[1].strip()
                          for p in (env.get("QA_API_EXTRA_HEADERS") or "").split(";") if ":" in p}
    excludes = [x.strip() for x in a.exclude.split(",") if x.strip()]

    reqs = []
    walk(col["item"], [], col.get("auth"), reqs)

    out_path = a.out if os.path.isabs(a.out) else os.path.join(ROOT, a.out)
    if os.path.isfile(out_path):
        doc = load(out_path)
    else:
        doc = OrderedDict([("openapi", "3.0.3"), ("info", {}), ("x-qa-source", "postman"), ("tags", []), ("paths", {}),
                           ("components", {})])
    doc.setdefault("paths", {})
    doc.setdefault("components", {}).setdefault("securitySchemes", {}).setdefault("bearerAuth", {
        "type": "http", "scheme": "bearer", "bearerFormat": "JWT",
        "description": "Token from the login configured in .env (QA_AUTH_TYPE, QA_AUTH_TOKEN_URL)"})
    doc["info"] = {"title": (doc.get("info") or {}).get("title") or "API (from Postman)",
                   "version": "0.1.0-draft",
                   "description": "> Status: DRAFT — built from Postman collections, NOT from a Swagger. Types are inferred "
                                  "from single examples; required fields, limits, success status and response bodies are not "
                                  "documented. A person must review and approve this file before its expected results count "
                                  "as the contract (CLAUDE.md §2). Last import: %s (%s)."
                                  % (datetime.date.today().isoformat(), os.path.basename(a.collection))}

    added, kept, replaced, skipped, dropped, flagged = [], [], [], [], [], []
    for r in reqs:
        method = (r["req"].get("method") or "GET").lower()
        url = resolve(raw_url(r["req"].get("url")), vals)
        label = "%s %s" % (method.upper(), r["name"] or url)
        left = VAR.findall(url)
        var, rest = split_base(url, bases)
        token_url = (env.get("QA_AUTH_TOKEN_URL") or "").rstrip("/")
        if var is None and ((token_url and url.split("?", 1)[0].rstrip("/") == token_url)
                            or re.search(r"/protocol/openid-connect/token$|/oauth2?/token$", url.split("?", 1)[0])):
            skipped.append({"request": label, "url": url,
                            "because": "the login request — the framework logs in itself (QA_AUTH_TOKEN_URL), not a test target"})
            continue
        if var is None:
            m = re.match(r"^([a-z]+://[^/]+(/[^/?]+)?)", url, re.I)
            hint = ("add TEST_ENV_API_URL_<NAME>=%s… to .env (base of this service)" % m.group(1)) if m else \
                   ("unresolved variable(s) %s — give --environment" % ", ".join("{{%s}}" % v for v in left) if left else "no host")
            skipped.append({"request": label, "url": url, "because": hint})
            continue
        path, pnames = to_openapi_path(rest)
        segs = "/" + path.strip("/") + "/"
        why = next((h for h in HOUSEKEEPING if (h + "/") in segs), None) or next((x for x in excludes if x in path), None)
        if why:
            dropped.append({"request": label, "path": path, "because": why})
            continue
        query = []
        qurl = r["req"].get("url") if isinstance(r["req"].get("url"), dict) else None
        if qurl and isinstance(qurl.get("query"), list):
            query = [(q["key"], resolve(str(q.get("value") or ""), vals)) for q in qurl["query"]
                     if isinstance(q, dict) and q.get("key") and not q.get("disabled")]
        elif "?" in rest:
            query = [(kv.split("=", 1)[0], kv.split("=", 1)[1] if "=" in kv else "") for kv in rest.split("?", 1)[1].split("&") if kv]
        op, notes = operation(r, vals, scrub, extra_header_names, pnames, query)
        if notes:
            flagged.append({"request": label, "notes": notes})
        item = doc["paths"].setdefault(path, {})
        if var != "TEST_ENV_API_URL":
            if item.get("x-qa-base-url") not in (None, var):
                skipped.append({"request": label, "url": url, "because": "path %s already belongs to %s" % (path, item["x-qa-base-url"])})
                continue
            item["x-qa-base-url"] = var
        key = "%s %s" % (method.upper(), path)
        if method in item and not a.replace:
            kept.append(key)
            continue
        (replaced if method in item else added).append(key)
        item[method] = op
        for t in op["tags"]:
            if t not in [x.get("name") for x in doc.setdefault("tags", [])]:
                doc["tags"].append({"name": t})

    if not a.dry_run:
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        with open(out_path, "w", encoding="utf-8", newline="\n") as f:
            json.dump(doc, f, indent=2, ensure_ascii=False)
            f.write("\n")
    try:
        rel = os.path.relpath(out_path, ROOT)
    except ValueError:  # another drive (Windows)
        rel = out_path
    print(json.dumps({"added": added, "kept": kept, "replaced": replaced, "skipped": skipped, "dropped": dropped,
                      "flagged": flagged, "requests": len(reqs), "out": None if a.dry_run else rel,
                      "next": "set TEST_ENV_SWAGGER_FILE=%s in .env, review the file, then /qa:configure" % rel.replace("\\", "/")},
                     indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
