#!/usr/bin/env python3
"""List every distinct endpoint of a Swagger 2 / OpenAPI 3 document as a numbered list of full URLs.

Usage:
  openapi_endpoints.py <file or http(s) URL> [--base-url <url>] [--tag "<tag>, ..."]
                       [--exclude "<route or prefix>, ..."] [--out <endpoint-list.md>] [--save <copy of the document>]

The document may be JSON or YAML (a built-in reader covers the YAML OpenAPI files use: block
mappings and lists, quoted and plain scalars, flow [..] {..}, | and > blocks; PyYAML is not needed).
A URL ending in `#/<tag>` (a Swagger UI link) filters to that tag, as --tag does.

Base URL, first that applies: --base-url; OpenAPI 3 `servers[0].url` (its {variables} set to their
defaults, a relative url joined to the document URL's origin); Swagger 2 `schemes[0]://host` +
`basePath`; the document URL's origin. None found -> each line is flagged `? no host`.

One line per distinct path (methods collapsed: definition's Phase 0 reads every method itself).
Housekeeping paths (actuator, swagger-ui, api-docs, health, metrics — also behind a context path),
--exclude prefixes and other tags are dropped and named. A path parameter ({id}) is listed as-is and
flagged. Prints JSON {version, base_url, base_from, endpoints, dropped, flagged, out}; exit 1 when the
input is not a Swagger/OpenAPI document. Read-only: one GET for a URL input, nothing else.
"""
import argparse
import json
import os
import re
import sys
import urllib.parse
import urllib.request

METHODS = ("get", "put", "post", "delete", "patch", "options", "head", "trace")
HOUSEKEEPING = ("/actuator", "/swagger-ui", "/v3/api-docs", "/v2/api-docs", "/swagger-resources",
                "/health", "/metrics")


# ---------------------------------------------------------------- input
def long_path(p):
    p = os.path.abspath(p)
    if sys.platform == "win32" and not p.startswith("\\\\?\\"):
        return "\\\\?\\" + p
    return p


def read_input(src):
    """-> (text, doc_url or None, tag from #/fragment or None)"""
    if re.match(r"^https?://", src, re.I):
        base, _, frag = src.partition("#")
        tag = urllib.parse.unquote(frag[1:]) if frag.startswith("/") and len(frag) > 1 else None
        req = urllib.request.Request(base, headers={"Accept": "application/json, application/yaml, */*"})
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.read().decode("utf-8-sig", "replace"), base, tag
    with open(long_path(src), encoding="utf-8-sig") as f:
        return f.read(), None, None


# ---------------------------------------------------------------- a small YAML reader
def _scalar(s):
    s = s.strip()
    if not s:
        return None
    if s[0] in "\"'":
        q = s[0]
        end = s.find(q, 1)
        while q == '"' and end > 0 and s[end - 1] == "\\":
            end = s.find(q, end + 1)
        body = s[1:end if end > 0 else len(s)]
        return body.replace("''", "'") if q == "'" else bytes(body, "utf-8").decode("unicode_escape", "ignore")
    if s[0] in "[{":
        try:
            return json.loads(s)
        except ValueError:
            try:  # flow style with bare words: quote them
                return json.loads(re.sub(r'(?<=[\[{,:])\s*([^"\[\]{},:\s][^\[\]{},:]*?)\s*(?=[\]},:])',
                                         lambda m: json.dumps(m.group(1)), s))
            except ValueError:
                return s
    s = re.sub(r"\s+#.*$", "", s)
    low = s.lower()
    if low in ("null", "~"):
        return None
    if low in ("true", "false"):
        return low == "true"
    if re.fullmatch(r"-?\d+", s):
        return int(s)
    if re.fullmatch(r"-?\d+\.\d+", s):
        return float(s)
    return s


def _split_key(text):
    """'key: value' -> (key, value) honouring quoted keys; None when not a mapping line."""
    m = re.match(r'^("(?:[^"\\]|\\.)*"|\'(?:[^\']|\'\')*\'|[^:#\[\]{}][^:]*?|/[^:]*?)\s*:(\s+|$)(.*)$', text)
    if not m:
        return None
    return _scalar(m.group(1)) if m.group(1)[0] in "\"'" else m.group(1).strip(), m.group(3)


def yaml_load(text):
    lines = []
    for raw in text.replace("\t", "  ").splitlines():
        if raw.strip() in ("---", "...") or not raw.strip() or raw.lstrip().startswith("#"):
            lines.append(None)
            continue
        lines.append((len(raw) - len(raw.lstrip(" ")), raw.strip()))
    pos = [0]

    def skip():
        while pos[0] < len(lines) and lines[pos[0]] is None:
            pos[0] += 1

    def block_text(indent):
        out = []
        while pos[0] < len(lines):
            ln = lines[pos[0]]
            if ln is not None and ln[0] <= indent:
                break
            out.append("" if ln is None else ln[1])
            pos[0] += 1
        return "\n".join(out).strip()

    def value(rest, indent):
        rest = rest.strip()
        if rest in ("|", ">", "|-", ">-", "|+", ">+"):
            return block_text(indent)
        if rest:
            return _scalar(rest)
        skip()
        if pos[0] < len(lines) and lines[pos[0]][0] > indent:
            return node(lines[pos[0]][0])
        if pos[0] < len(lines) and lines[pos[0]][0] == indent and lines[pos[0]][1].startswith("- "):
            return node(indent)  # a list at the same indent as its key
        return None

    def node(indent):
        skip()
        if pos[0] >= len(lines):
            return None
        if lines[pos[0]][1].startswith("-"):
            seq = []
            while True:
                skip()
                if pos[0] >= len(lines):
                    break
                ind, txt = lines[pos[0]]
                if ind != indent or not (txt == "-" or txt.startswith("- ")):
                    break
                item = txt[1:].strip()
                pos[0] += 1
                kv = _split_key(item) if item else None
                if kv and not item.startswith(("\"", "'", "[", "{")) or (kv and item[0] in "\"'" and ":" in item):
                    sub_indent = indent + 2
                    mp = {kv[0]: value(kv[1], sub_indent)}
                    skip()
                    if pos[0] < len(lines) and lines[pos[0]][0] > indent and not lines[pos[0]][1].startswith("- "):
                        more = node(lines[pos[0]][0])
                        if isinstance(more, dict):
                            mp.update(more)
                    seq.append(mp)
                else:
                    seq.append(value(item, indent))
            return seq
        mp = {}
        while True:
            skip()
            if pos[0] >= len(lines):
                break
            ind, txt = lines[pos[0]]
            if ind != indent or txt.startswith("- "):
                break
            kv = _split_key(txt)
            pos[0] += 1
            if not kv:
                continue
            mp[kv[0]] = value(kv[1], indent)
        return mp

    return node(lines[next((i for i, l in enumerate(lines) if l is not None), 0)][0]) if any(lines) else None


def load_doc(text):
    t = text.lstrip()
    if t.startswith("{"):
        return json.loads(t)
    return yaml_load(text)


# ---------------------------------------------------------------- base URL
def base_of(doc, doc_url, override):
    if override:
        return override.rstrip("/"), "--base-url"
    origin = None
    if doc_url:
        u = urllib.parse.urlsplit(doc_url)
        origin = "%s://%s" % (u.scheme, u.netloc)
    if isinstance(doc.get("servers"), list) and doc["servers"]:
        s = doc["servers"][0] if isinstance(doc["servers"][0], dict) else {}
        url = str(s.get("url") or "")
        for k, v in (s.get("variables") or {}).items():
            if isinstance(v, dict) and v.get("default") is not None:
                url = url.replace("{%s}" % k, str(v["default"]))
        if url.startswith("/") and origin:
            return (origin + url).rstrip("/"), "servers[0] + document origin"
        if re.match(r"^https?://", url, re.I):
            return url.rstrip("/"), "servers[0]"
    if doc.get("host"):
        schemes = doc.get("schemes") or ["http"]
        return ("%s://%s%s" % (schemes[0], doc["host"], doc.get("basePath") or "")).rstrip("/"), "host + basePath"
    if doc.get("basePath") and origin:
        return (origin + doc["basePath"]).rstrip("/"), "basePath + document origin"
    if origin:
        return origin, "document origin"
    return None, None


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("source")
    ap.add_argument("--base-url")
    ap.add_argument("--tag", default="")
    ap.add_argument("--exclude", default="")
    ap.add_argument("--out")
    ap.add_argument("--save", help="write the document as read to this file (so a URL input can be passed on as docs: evidence)")
    a = ap.parse_args()

    try:
        text, doc_url, frag_tag = read_input(a.source)
        doc = load_doc(text)
        if a.save:
            os.makedirs(os.path.dirname(long_path(a.save)), exist_ok=True)
            with open(long_path(a.save), "w", encoding="utf-8", newline="") as f:
                f.write(text)
    except Exception as e:  # unreadable, unreachable or unparsable
        print(json.dumps({"error": "cannot read %s: %s" % (a.source, e)}))
        return 1
    if not isinstance(doc, dict) or not (doc.get("openapi") or doc.get("swagger")) or not isinstance(doc.get("paths"), dict):
        print(json.dumps({"error": "%s is not a Swagger/OpenAPI document (openapi/swagger and paths expected)" % a.source}))
        return 1
    version = "OpenAPI %s" % doc["openapi"] if doc.get("openapi") else "Swagger %s" % doc["swagger"]
    base, base_from = base_of(doc, doc_url, a.base_url)
    tags = [t.strip() for t in a.tag.split(",") if t.strip()] or ([frag_tag] if frag_tag else [])
    excludes = [x.strip() for x in a.exclude.split(",") if x.strip()]

    endpoints, dropped, tag_dropped = [], [], {}
    for path, item in doc["paths"].items():
        if not isinstance(item, dict):
            continue
        ops = {m: o for m, o in item.items() if m.lower() in METHODS and isinstance(o, dict)}
        methods = [m.upper() for m in ops]
        segs = "/" + str(path).strip("/") + "/"
        why = next((h for h in HOUSEKEEPING if (h + "/") in segs), None)
        why = why or next((x for x in excludes if x in str(path)), None)
        if why:
            dropped.append({"route": path, "methods": methods, "because": why})
            continue
        if tags:
            keep = {m: o for m, o in ops.items() if set(o.get("tags") or []) & set(tags)}
            if not keep:
                for t in sorted({t for o in ops.values() for t in (o.get("tags") or ["(untagged)"])}):
                    tag_dropped[t] = tag_dropped.get(t, 0) + 1
                continue
            ops, methods = keep, [m.upper() for m in keep]
        flags = []
        if re.search(r"\{[^}]+\}", str(path)):
            flags.append("? path parameter — confirm callable form")
        if not base:
            flags.append("? no host — give --base-url")
        url = (base or "") + "/" + str(path).lstrip("/")
        endpoints.append({"route": url.rstrip("/") if url != "/" else url, "path": path, "methods": methods,
                          "operations": [o.get("operationId") or o.get("summary") or "" for o in ops.values()],
                          "tags": sorted({t for o in ops.values() for t in (o.get("tags") or [])}), "flags": flags})

    lines = ["%d. %s%s" % (i, e["route"], ("   " + " · ".join(e["flags"])) if e["flags"] else "")
             for i, e in enumerate(endpoints, 1)]
    src = a.source if doc_url else os.path.basename(a.source)
    footer = ["", "%d distinct route(s) from %s `%s` (methods on one route collapsed). Base URL: %s."
              % (len(endpoints), version, src, ("`%s` (%s)" % (base, base_from)) if base else "none found")]
    if tags:
        footer.append("Tag filter: %s. Dropped by it: %s." % (", ".join("`%s`" % t for t in tags),
                      ", ".join("`%s` %d" % kv for kv in sorted(tag_dropped.items())) or "none"))
    footer.append("Dropped: " + ("; ".join("%s (%s)" % (d["route"], d["because"]) for d in dropped) if dropped else "none") + ".")
    text = "\n".join(lines + footer) + "\n"
    if a.out:
        os.makedirs(os.path.dirname(long_path(a.out)), exist_ok=True)
        with open(long_path(a.out), "w", encoding="utf-8", newline="") as f:
            f.write(text)
    print(json.dumps({"version": version, "base_url": base, "base_from": base_from, "tags": tags,
                      "endpoints": [dict(e, n=i) for i, e in enumerate(endpoints, 1)],
                      "dropped": dropped, "dropped_by_tag": tag_dropped,
                      "flagged": sum(1 for e in endpoints if e["flags"]), "out": a.out, "saved": a.save},
                     indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
