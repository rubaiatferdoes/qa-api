#!/usr/bin/env python3
"""Get a token for the API under test, the way .env's API AUTH block says.

Usage:
  python scripts/get_api_token.py [--tenant A|B] [--raw | --header]

  (default)  prints the auth type, the header it goes in and the token MASKED (eyJ...a1b2) —
             safe to show; use it to check the settings work
  --raw      prints only the token, for use inside one shell command and never echoed:
               TOKEN="$(python scripts/get_api_token.py --raw)"; curl -H "Authorization: Bearer $TOKEN" ...
  --header   prints the whole header line "<QA_API_TOKEN_HEADER>: <QA_API_TOKEN_PREFIX><token>"

QA_AUTH_TYPE: none | api_key | login | client_credentials (see .env.example). `login` logs in
with QA_TENANT_<A|B>_USER / _PASSWORD. Exit 0 with nothing printed in --raw/--header mode when the
type is none; exit 2 on a missing setting, 3 when the token endpoint refuses or returns no token.
Never writes the token anywhere, and refuses a token URL outside QA_ALLOWED_HOSTS. Standard library only.
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_FIELDS = ("access_token", "id_token", "token", "jwt", "accessToken", "idToken")


def load_env():
    env = {}
    path = os.path.join(ROOT, ".env")
    if os.path.isfile(path):
        with open(path, encoding="utf-8-sig") as f:
            for line in f:
                line = line.rstrip("\n")
                if not line.strip() or line.lstrip().startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                # a *_PREFIX keeps its trailing space ("Bearer "); everything else is trimmed
                v = v.lstrip() if k.strip().endswith("_PREFIX") else v.strip()
                if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
                    v = v[1:-1]
                env[k.strip()] = v
    env.update({k: v for k, v in os.environ.items() if k.startswith(("QA_", "TEST_ENV_"))})
    return env


def mask(token):
    if not token:
        return "(empty)"
    return (token[:3] + "..." + token[-4:]) if len(token) > 10 else "***"


def need(env, *keys):
    missing = [k for k in keys if not env.get(k)]
    if missing:
        sys.stderr.write("missing in .env: %s\n" % ", ".join(missing))
        sys.exit(2)


def pick(body, field):
    if field:
        node = body
        for part in field.split("."):
            node = node.get(part) if isinstance(node, dict) else None
        return node if isinstance(node, str) else None
    for k in DEFAULT_FIELDS:
        if isinstance(body.get(k), str):
            return body[k]
    for v in body.values():  # one level down, e.g. {"data": {"token": ...}}
        if isinstance(v, dict):
            for k in DEFAULT_FIELDS:
                if isinstance(v.get(k), str):
                    return v[k]
    return None


def post(url, data, as_json):
    # QA-API: never send credentials to a host outside the allowed list
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from qa_env import allowed_hosts, host_of, is_allowed
    env = load_env()
    if not is_allowed(url, env):
        sys.stderr.write("token URL host '%s' is not in QA_ALLOWED_HOSTS (%s) - refused\n"
                         % (host_of(url) or "?", ", ".join(allowed_hosts(env)) or "empty"))
        sys.exit(2)
    if as_json:
        payload, ctype = json.dumps(data).encode(), "application/json"
    else:
        payload, ctype = urllib.parse.urlencode(data).encode(), "application/x-www-form-urlencoded"
    req = urllib.request.Request(url, data=payload, method="POST",
                                 headers={"Content-Type": ctype, "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            text = r.read().decode("utf-8", "replace")
            hdr = r.headers.get("Authorization", "")
    except urllib.error.HTTPError as e:
        sys.stderr.write("token endpoint answered HTTP %d\n" % e.code)
        sys.exit(3)
    except OSError as e:
        sys.stderr.write("token endpoint unreachable: %s\n" % e)
        sys.exit(3)
    try:
        return json.loads(text) if text.strip() else {}, hdr
    except ValueError:
        return {"token": text.strip()} if text.strip() and " " not in text.strip() else {}, hdr


def get_token(env, tenant):
    kind = (env.get("QA_AUTH_TYPE") or "none").strip().lower()
    if kind == "none":
        return kind, None
    if kind == "api_key":
        need(env, "QA_API_TOKEN")
        return kind, env["QA_API_TOKEN"]
    if kind == "login":
        u, p = "QA_TENANT_%s_USER" % tenant, "QA_TENANT_%s_PASSWORD" % tenant
        need(env, "QA_AUTH_TOKEN_URL", u, p)
        data = dict(urllib.parse.parse_qsl(env.get("QA_AUTH_LOGIN_EXTRA") or ""))
        data[env.get("QA_AUTH_USER_FIELD") or "username"] = env[u]
        data[env.get("QA_AUTH_PASSWORD_FIELD") or "password"] = env[p]
        body, hdr = post(env["QA_AUTH_TOKEN_URL"], data,
                         (env.get("QA_AUTH_LOGIN_FORMAT") or "json").lower() != "form")
    elif kind == "client_credentials":
        need(env, "QA_AUTH_TOKEN_URL", "QA_AUTH_CLIENT_ID", "QA_AUTH_CLIENT_SECRET")
        data = {"grant_type": "client_credentials", "client_id": env["QA_AUTH_CLIENT_ID"],
                "client_secret": env["QA_AUTH_CLIENT_SECRET"]}
        if env.get("QA_AUTH_SCOPE"):
            data["scope"] = env["QA_AUTH_SCOPE"]
        body, hdr = post(env["QA_AUTH_TOKEN_URL"], data, False)
    else:
        sys.stderr.write("QA_AUTH_TYPE=%s is not one of none, api_key, login, client_credentials\n" % kind)
        sys.exit(2)
    token = pick(body, env.get("QA_AUTH_TOKEN_FIELD")) if isinstance(body, dict) else None
    if not token and hdr:  # some logins answer with the token in an Authorization header
        token = hdr.split(" ", 1)[-1]
    if not token:
        sys.stderr.write("the token endpoint answered, but no token was found in the reply "
                         "(set QA_AUTH_TOKEN_FIELD)\n")
        sys.exit(3)
    return kind, token


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tenant", default="A", choices=["A", "B", "a", "b"])
    g = ap.add_mutually_exclusive_group()
    g.add_argument("--raw", action="store_true")
    g.add_argument("--header", action="store_true")
    a = ap.parse_args()
    env = load_env()
    kind, token = get_token(env, a.tenant.upper())
    name = env.get("QA_API_TOKEN_HEADER") or "Authorization"
    prefix = env.get("QA_API_TOKEN_PREFIX", "Bearer ")
    if prefix and not prefix.endswith(" "):  # "Bearer" in .env means "Bearer " on the wire (as in the automation)
        prefix += " "
    if a.raw:
        if token:
            sys.stdout.write(token)
    elif a.header:
        if token:
            sys.stdout.write("%s: %s%s" % (name, prefix, token))
    else:
        print("auth type : %s" % kind)
        if token:
            print("header    : %s: %s<token>" % (name, prefix))
            print("token     : %s  (tenant %s)" % (mask(token), a.tenant.upper()))
        else:
            print("no token is sent")
    return 0


if __name__ == "__main__":
    sys.exit(main())
