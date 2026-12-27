"""Shared helpers for the QA-API scripts: read .env, guard hosts, mask secrets.

Standard library only. Imported by check_env.py, swagger_inventory.py and get_api_token.py.
"""
import os
import re
import urllib.parse

import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Windows consoles default to a legacy code page; the reports use "—" and "→".
for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass


def load_env():
    """.env at the project root, then the process environment on top (process wins)."""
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
    env.update({k: v for k, v in os.environ.items() if k.startswith(("QA_", "TEST_ENV_", "DB_"))})
    return env


def env_file_exists():
    return os.path.isfile(os.path.join(ROOT, ".env"))


def host_of(url):
    try:
        return (urllib.parse.urlsplit(url).hostname or "").lower()
    except ValueError:
        return ""


def allowed_hosts(env):
    """QA_ALLOWED_HOSTS, or — when empty — the hosts of the configured URLs."""
    listed = [h.strip().lower() for h in (env.get("QA_ALLOWED_HOSTS") or "").split(",") if h.strip()]
    if listed:
        return listed
    keys = ("TEST_ENV_API_URL", "TEST_ENV_SWAGGER_URL", "QA_AUTH_TOKEN_URL") + tuple(api_urls(env))
    return sorted({host_of(env[k]) for k in keys if env.get(k) and host_of(env[k])})


def api_urls(env):
    """Extra API base URLs for other services: every TEST_ENV_API_URL_<NAME> that is set, by variable name."""
    return {k: v for k, v in env.items() if re.fullmatch(r"TEST_ENV_API_URL_[A-Z0-9_]+", k) and v}


def is_allowed(url, env):
    """True when url's host is in the allowed list (a leading '.' entry allows subdomains)."""
    host = host_of(url)
    if not host:
        return False
    for entry in allowed_hosts(env):
        if host == entry or (entry.startswith(".") and host.endswith(entry)):
            return True
    return False


def assert_allowed(url, env, what="URL"):
    if not is_allowed(url, env):
        raise PermissionError("%s host '%s' is not in QA_ALLOWED_HOSTS (%s) — refused"
                              % (what, host_of(url) or "?", ", ".join(allowed_hosts(env)) or "empty"))


def is_production(env):
    return bool(re.search(r"prod", env.get("QA_ENV_NAME") or "", re.I))


def production_refused(env):
    return is_production(env) and (env.get("QA_ALLOW_PRODUCTION") or "").lower() != "true"


def mask(value):
    if not value:
        return "(empty)"
    return (value[:3] + "..." + value[-4:]) if len(value) > 10 else "***"
