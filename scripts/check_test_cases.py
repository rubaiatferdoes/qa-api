#!/usr/bin/env python3
"""Mechanical checks on the manual test cases — the part of the review a script can do.

Usage:
  python scripts/check_test_cases.py [--folder test-cases] [--json] [--out docs/reviews/test-case-check.md]

Checks every test-cases/**/TC-*.md against docs/api/endpoint-inventory.json and
docs/coverage/coverage-matrix.json:
  errors   — missing front matter fields, id/file name mismatch, duplicate id, unknown EP/SC, a 5xx
             expected, invalid type/priority/status, missing Steps or Expected result, an active
             scenario with no test case, an active endpoint with no positive case, an endpoint that
             needs auth with no authentication case
  warnings — expected status not documented in the Swagger for that operation, vague expected result,
             a URL or token written into the case, likely duplicate cases, case on a deprecated or
             out-of-scope endpoint
The reviewer agent judges everything a script cannot (correctness, independence, wording).
Exit 1 when there is any error.
"""
import argparse
import hashlib
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qa_artifacts import (PRIORITIES, TC_STATUS, TC_TYPES, as_list, coverage, inventory,  # noqa: E402
                          test_cases)
from qa_env import ROOT  # noqa: E402

REQUIRED = ("id", "title", "endpoints", "scenarios", "type", "priority", "expected_status", "status")
VAGUE = re.compile(r"\b(works? (correctly|fine|as expected)|as expected|etc\.?|should be ok|properly)\b", re.I)


def section(body, name):
    m = re.search(r"\*\*%s\*\*\s*\n(.*?)(?=\n\*\*[A-Z][^*]+\*\*|\n## |\Z)" % re.escape(name), body, re.S)
    return m.group(1).strip() if m else ""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--folder", default="test-cases")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--out")
    a = ap.parse_args()

    inv, cov, cases = inventory(), coverage(), test_cases(a.folder)
    errors, warnings = [], []
    if not inv:
        errors.append(("-", "docs/api/endpoint-inventory.json missing — run /qa:configure"))
    seen_ids, fingerprints = {}, {}

    for c in cases:
        fm, body, path = c["fm"], c["body"], c["path"]
        tc = fm.get("id") or os.path.basename(path)[:6]
        for k in REQUIRED:
            if fm.get(k) in (None, "", []):
                errors.append((tc, "front matter field `%s` is missing or empty" % k))
        if not os.path.basename(path).startswith(str(fm.get("id", "")) + "-"):
            errors.append((tc, "file name %s does not start with its id" % os.path.basename(path)))
        if tc in seen_ids:
            errors.append((tc, "duplicate id (also %s)" % seen_ids[tc]))
        seen_ids[tc] = path
        if fm.get("status") and fm["status"] not in TC_STATUS:
            errors.append((tc, "status `%s` is not one of %s" % (fm["status"], ", ".join(TC_STATUS))))
        if fm.get("status") == "deprecated":
            continue
        if fm.get("type") and fm["type"] not in TC_TYPES:
            errors.append((tc, "type `%s` is not one of %s" % (fm["type"], ", ".join(TC_TYPES))))
        if fm.get("priority") and fm["priority"] not in PRIORITIES:
            errors.append((tc, "priority `%s` is not P0-P3" % fm["priority"]))
        statuses = [str(s) for s in as_list(fm.get("expected_status"))]
        if any(s.startswith("5") for s in statuses):
            errors.append((tc, "expects a 5xx (%s) — a 5xx is always a bug, never an expected result" % ", ".join(statuses)))
        documented_by = {}  # status -> endpoints that document it
        known = []
        for ep in as_list(fm.get("endpoints")):
            e = inv.get(ep)
            if not e:
                errors.append((tc, "endpoint %s is not in the inventory" % ep))
                continue
            known.append(ep)
            if e["status"] != "active":
                warnings.append((tc, "endpoint %s is %s" % (ep, e["status"])))
            documented = {r["status"].upper() for r in e.get("responses") or []}
            for s in statuses:
                if s in documented or ("%sXX" % s[0]) in documented or "DEFAULT" in documented:
                    documented_by.setdefault(s, []).append(ep)
        # a multi-endpoint case (setup + check + cleanup): each expected status must be documented by ONE of them
        for s in statuses:
            if known and s not in documented_by:
                warnings.append((tc, "expected status %s is not documented for any of %s — needs a Q- or the case is wrong"
                                 % (s, ", ".join(known))))
        for sc in as_list(fm.get("scenarios")):
            if cov and sc not in cov:
                errors.append((tc, "scenario %s is not in the coverage matrix" % sc))
        steps, expected = section(body, "Steps"), section(body, "Expected result")
        if not steps:
            errors.append((tc, "no **Steps** section"))
        if not expected:
            errors.append((tc, "no **Expected result** section"))
        elif VAGUE.search(expected):
            warnings.append((tc, "vague expected result: '%s'" % VAGUE.search(expected).group(0)))
        if re.search(r"https?://", body):
            warnings.append((tc, "a URL is written into the case — use `<API base URL>` (TEST_ENV_API_URL)"))
        if re.search(r"eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}", body):
            errors.append((tc, "a token is written into the case — remove it"))
        norm = re.sub(r"\s+", " ", re.sub(r"TC-\d+|qa-[\w-]+", "", steps.lower())).strip()
        fp = hashlib.sha1(("|".join(sorted(as_list(fm.get("endpoints")))) + fm.get("type", "") + ",".join(statuses) + norm).encode()).hexdigest()
        if fp in fingerprints:
            warnings.append((tc, "likely duplicate of %s (same endpoint, type, status and steps)" % fingerprints[fp]))
        else:
            fingerprints[fp] = tc

    live = [c for c in cases if c["fm"].get("status") != "deprecated"]
    for sc_id, sc in cov.items():
        if sc.get("status", "active") != "active":
            continue
        if not any(sc_id in as_list(c["fm"].get("scenarios")) for c in live):
            errors.append((sc_id, "scenario has no test case (%s, %s)" % (sc.get("endpoint"), sc.get("category"))))
    for ep_id, e in inv.items():
        if e["status"] != "active":
            continue
        mine = [c for c in live if ep_id in as_list(c["fm"].get("endpoints"))]
        if not any(c["fm"].get("type") == "positive" for c in mine):
            errors.append((ep_id, "no positive test case for %s %s" % (e["method"], e["path"])))
        if e.get("auth_required") and not any(c["fm"].get("type") == "authentication" for c in mine):
            errors.append((ep_id, "needs auth but has no authentication test case"))

    summary = {"cases": len(cases), "active": len(live), "errors": len(errors), "warnings": len(warnings),
               "by_type": {t: sum(c["fm"].get("type") == t for c in live) for t in TC_TYPES if any(c["fm"].get("type") == t for c in live)},
               "by_priority": {p: sum(c["fm"].get("priority") == p for c in live) for p in PRIORITIES}}
    md = ["# Test case check (script)", "", "%d cases (%d active) · %d errors · %d warnings" % (
        summary["cases"], summary["active"], summary["errors"], summary["warnings"]), "",
        "| Kind | Item | Finding |", "|---|---|---|"]
    md += ["| error | %s | %s |" % (i, m.replace("|", "/")) for i, m in errors]
    md += ["| warning | %s | %s |" % (i, m.replace("|", "/")) for i, m in warnings]
    if a.out:
        out = os.path.join(ROOT, a.out)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(out, "w", encoding="utf-8", newline="\n") as f:
            f.write("\n".join(md) + "\n")
    if a.json:
        print(json.dumps({"summary": summary, "errors": errors, "warnings": warnings}, indent=2))
    else:
        print("\n".join(md))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
