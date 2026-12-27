#!/usr/bin/env python3
"""Readiness check for a QA-API run: settings, host guard, API, Swagger, token, database, tools.

Usage:
  python scripts/check_env.py [--json] [--skip-network]

Prints a READY / NOT READY table. Never prints a secret (tokens are masked). Network calls: one GET to
TEST_ENV_API_URL, one GET to the Swagger URL, the token request when QA_AUTH_TYPE needs one — all only
to allowed hosts. With DB_ACCESS=readonly and automation/node_modules present, also runs `npm run db:ping`.
Exit 0 = READY, 1 = NOT READY.
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qa_env import (ROOT, allowed_hosts, api_urls, env_file_exists, host_of, is_allowed, is_production,  # noqa: E402
                    load_env, mask, production_refused)

AUTH_NEEDS = {
    "none": [],
    "api_key": ["QA_API_TOKEN"],
    "login": ["QA_AUTH_TOKEN_URL", "QA_TENANT_A_USER", "QA_TENANT_A_PASSWORD"],
    "client_credentials": ["QA_AUTH_TOKEN_URL", "QA_AUTH_CLIENT_ID", "QA_AUTH_CLIENT_SECRET"],
}
DB_NEEDS = ["DB_TYPE", "DB_HOST", "DB_NAME", "DB_READONLY_USER", "DB_READONLY_PASSWORD"]

rows = []


def add(check, result, note):
    rows.append({"check": check, "result": result, "note": note})


def http_status(url, insecure):
    import ssl
    ctx = ssl._create_unverified_context() if insecure else None
    req = urllib.request.Request(url, headers={"Accept": "*/*"})
    try:
        with urllib.request.urlopen(req, timeout=20, context=ctx) as r:
            return r.status, r.read(400000).decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, ""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--skip-network", action="store_true")
    a = ap.parse_args()

    if not env_file_exists():
        add("Settings file", "FAIL", "No .env — copy .env.example to .env and fill it in")
        return finish(a)
    env = load_env()
    insecure = (env.get("QA_IGNORE_HTTPS_ERRORS") or "true").lower() == "true"

    # 1. required settings
    missing = [k for k in ("TEST_ENV_API_URL",) if not env.get(k)]
    if not (env.get("TEST_ENV_SWAGGER_URL") or env.get("TEST_ENV_SWAGGER_FILE")):
        missing.append("TEST_ENV_SWAGGER_URL or TEST_ENV_SWAGGER_FILE")
    kind = (env.get("QA_AUTH_TYPE") or "none").lower()
    if kind not in AUTH_NEEDS:
        add("Auth type", "FAIL", "QA_AUTH_TYPE=%s is not none, api_key, login or client_credentials" % kind)
    else:
        missing += [k for k in AUTH_NEEDS[kind] if not env.get(k)]
    add("Required settings", "FAIL" if missing else "PASS",
        ("missing: " + ", ".join(missing)) if missing else "all set (auth: %s)" % kind)

    # 2. production guard
    if production_refused(env):
        add("Environment", "FAIL", "QA_ENV_NAME=%s looks like production — refused (QA_ALLOW_PRODUCTION is not true)"
            % env.get("QA_ENV_NAME"))
    elif is_production(env):
        add("Environment", "WARN", "production allowed explicitly — only GET tests may run")
    else:
        add("Environment", "PASS", "QA_ENV_NAME=%s" % (env.get("QA_ENV_NAME") or "(unset)"))

    # 3. host guard
    urls = {k: env[k] for k in ("TEST_ENV_API_URL", "TEST_ENV_SWAGGER_URL", "QA_AUTH_TOKEN_URL") if env.get(k)}
    urls.update(api_urls(env))
    bad = ["%s (%s)" % (k, host_of(v)) for k, v in urls.items() if not is_allowed(v, env)]
    add("Allowed hosts", "FAIL" if bad else "PASS",
        ("not allowed: " + ", ".join(bad)) if bad else "allowed: " + (", ".join(allowed_hosts(env)) or "none"))

    network_ok = not a.skip_network and not bad and not production_refused(env)

    # 4. API reachable
    if not env.get("TEST_ENV_API_URL"):
        add("API reachable", "SKIPPED", "TEST_ENV_API_URL empty")
    elif not network_ok:
        add("API reachable", "SKIPPED", "network checks skipped (flag, host guard or production guard)")
    else:
        try:
            code, _ = http_status(env["TEST_ENV_API_URL"], insecure)
            add("API reachable", "FAIL" if code >= 500 else "PASS",
                "HTTP %d%s" % (code, " — a 5xx on the base URL" if code >= 500 else " (any non-5xx answer means it is up)"))
        except OSError as e:
            add("API reachable", "FAIL", "unreachable: %s" % e)
    # 4b. extra service base URLs (TEST_ENV_API_URL_<NAME>)
    for name, url in sorted(api_urls(env).items()):
        label = "API reachable (%s)" % name[len("TEST_ENV_API_URL_"):]
        if not network_ok:
            add(label, "SKIPPED", "network checks skipped")
            continue
        try:
            code, _ = http_status(url, insecure)
            add(label, "FAIL" if code >= 500 else "PASS", "HTTP %d" % code)
        except OSError as e:
            add(label, "FAIL", "unreachable: %s" % e)

    # 5. Swagger readable
    src = env.get("TEST_ENV_SWAGGER_URL") or env.get("TEST_ENV_SWAGGER_FILE")
    if not src:
        add("Swagger readable", "SKIPPED", "no Swagger source set")
    elif re.match(r"^https?://", src) and not network_ok:
        add("Swagger readable", "SKIPPED", "network checks skipped")
    else:
        try:
            from openapi_endpoints import load_doc, read_input
            path = src if re.match(r"^https?://", src) else os.path.join(ROOT, src) if not os.path.isabs(src) else src
            text, _, _ = read_input(path)
            doc = load_doc(text)
            ok = isinstance(doc, dict) and (doc.get("openapi") or doc.get("swagger")) and isinstance(doc.get("paths"), dict)
            add("Swagger readable", "PASS" if ok else "FAIL",
                ("%s, %d paths" % ("OpenAPI " + str(doc.get("openapi")) if doc.get("openapi") else "Swagger " + str(doc.get("swagger")),
                                   len(doc["paths"]))) if ok else "not a Swagger/OpenAPI document")
        except Exception as e:  # noqa: BLE001
            add("Swagger readable", "FAIL", "cannot read: %s" % e)

    # 6. token
    if kind == "none":
        add("API token", "SKIPPED", "QA_AUTH_TYPE=none — no token is sent")
    elif not network_ok and kind != "api_key":
        add("API token", "SKIPPED", "network checks skipped")
    else:
        try:
            import get_api_token
            _, token = get_api_token.get_token(env, "A")
            add("API token", "PASS" if token else "FAIL", "user A token %s" % mask(token))
            if env.get("QA_TENANT_B_USER") and kind == "login":
                _, tb = get_api_token.get_token(env, "B")
                add("API token (user B)", "PASS" if tb else "FAIL", "user B token %s" % mask(tb))
            elif kind == "login":
                add("API token (user B)", "SKIPPED", "no user B — authorization (other user's data) tests will skip")
        except SystemExit as e:
            add("API token", "FAIL", "token request failed (exit %s) — run python scripts/get_api_token.py for the reason" % e.code)

    # 7. database
    access = (env.get("DB_ACCESS") or "none").lower()
    if access == "none":
        add("Database", "SKIPPED", "DB_ACCESS=none — /qa:validate-db will stop cleanly")
    elif access != "readonly":
        add("Database", "FAIL", "DB_ACCESS=%s is not none or readonly" % access)
    else:
        dmiss = [k for k in DB_NEEDS if not env.get(k)]
        if dmiss:
            add("Database", "FAIL", "DB_ACCESS=readonly but missing: " + ", ".join(dmiss))
        elif not os.path.isdir(os.path.join(ROOT, "automation", "node_modules")):
            add("Database", "SKIPPED", "settings complete; run `npm ci` in automation/ to test the connection")
        else:
            npm = shutil.which("npm") or "npm"
            r = subprocess.run([npm, "run", "--silent", "db:ping"], cwd=os.path.join(ROOT, "automation"),
                               capture_output=True, text=True, shell=sys.platform == "win32")
            add("Database", "PASS" if r.returncode == 0 else "FAIL",
                (r.stdout.strip() or r.stderr.strip())[-200:] or "db:ping exit %d" % r.returncode)
        if (env.get("DB_CLEANUP_APPROVED") or "").lower() == "true":
            add("DB cleanup", "WARN", "DB_CLEANUP_APPROVED=true — destructive cleanup is enabled")

    # 8. tools
    node = shutil.which("node")
    add("Node.js", "PASS" if node else "FAIL", subprocess.run([node, "-v"], capture_output=True, text=True).stdout.strip() if node else "not installed")
    pw = os.path.isdir(os.path.join(ROOT, "automation", "node_modules", "@playwright", "test"))
    add("Playwright", "PASS" if pw else "FAIL", "installed" if pw else "run `npm ci` in automation/")
    return finish(a)


def finish(a):
    failed = [r for r in rows if r["result"] == "FAIL"]
    verdict = "READY" if not failed else "NOT READY — fix: " + ", ".join(r["check"] for r in failed)
    if a.json:
        print(json.dumps({"rows": rows, "verdict": verdict}, indent=2))
    else:
        icon = {"PASS": "PASS", "FAIL": "FAIL", "WARN": "WARN", "SKIPPED": "SKIPPED"}
        print("| # | Check | Result | Note |\n|---|---|---|---|")
        for i, r in enumerate(rows, 1):
            print("| %d | %s | %s | %s |" % (i, r["check"], icon[r["result"]], r["note"].replace("|", "/")))
        print("\nVERDICT: " + verdict)
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
