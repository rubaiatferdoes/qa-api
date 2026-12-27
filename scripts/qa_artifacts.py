"""Read the generated QA-API artifacts: inventory, coverage matrix, test cases, specs, DB expectations, results.

Standard library only. Used by check_test_cases.py and check_traceability.py.
"""
import glob
import json
import os
import re

from qa_env import ROOT

TC_TYPES = ("positive", "negative", "boundary", "authentication", "authorization", "not-found",
            "contract", "persistence", "security")
TC_STATUS = ("draft", "reviewed", "approved", "deprecated")
PRIORITIES = ("P0", "P1", "P2", "P3")


def _scalar(v):
    v = v.strip()
    if re.match(r"^\[.*\]$", v):
        inner = v[1:-1].strip()
        return [x.strip().strip("\"'") for x in inner.split(",") if x.strip()] if inner else []
    v = re.sub(r"\s+#.*$", "", v).strip().strip("\"'")
    return v


def front_matter(text):
    """-> (dict, body). A small reader for `key: value` / `key: [a, b]` front matter."""
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n?(.*)$", text, re.S)
    if not m:
        return {}, text
    data = {}
    for line in m.group(1).splitlines():
        if not line.strip() or line.lstrip().startswith("#") or ":" not in line:
            continue
        k, v = line.split(":", 1)
        data[k.strip()] = _scalar(v)
    return data, m.group(2)


def as_list(v):
    if v is None or v == "":
        return []
    return v if isinstance(v, list) else [v]


def load_json(rel):
    path = os.path.join(ROOT, rel)
    if not os.path.isfile(path):
        return None
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def inventory():
    d = load_json("docs/api/endpoint-inventory.json") or {}
    return {e["id"]: e for e in d.get("endpoints", [])}


def coverage():
    d = load_json("docs/coverage/coverage-matrix.json") or {}
    return {s["id"]: s for s in d.get("scenarios", [])}


def test_cases(folder="test-cases"):
    out = []
    for path in sorted(glob.glob(os.path.join(ROOT, folder, "**", "TC-*.md"), recursive=True)):
        with open(path, encoding="utf-8") as f:
            text = f.read()
        fm, body = front_matter(text)
        out.append({"path": os.path.relpath(path, ROOT).replace("\\", "/"), "fm": fm, "body": body})
    return out


def spec_files():
    pats = ["automation/api/tests/**/*.spec.ts", "automation/db/tests/**/*.spec.ts"]
    files = []
    for p in pats:
        files += glob.glob(os.path.join(ROOT, p), recursive=True)
    return sorted(files)


def automated_tests():
    """-> {TC id: [{"file", "title", "eps", "db"}]} from test titles `[TC-014] ...`."""
    found = {}
    title_re = re.compile(r"test(?:\.\w+)?\(\s*[`'\"]\[(TC-\d+)\]([^`'\"]*)[`'\"]")
    for f in spec_files():
        with open(f, encoding="utf-8") as fh:
            text = fh.read()
        rel = os.path.relpath(f, ROOT).replace("\\", "/")
        for m in title_re.finditer(text):
            window = text[m.start(): m.start() + 1500]
            eps = sorted(set(re.findall(r"@(EP-\d+)", window)))
            db = "/db/tests/" in rel or "db.check(" in window or "'@db'" in window
            found.setdefault(m.group(1), []).append({"file": rel, "title": "[%s]%s" % (m.group(1), m.group(2)),
                                                     "eps": eps, "db": db})
    return found


def db_expectations():
    """DBX rows from database/db-expectations.md: | DBX-001 | EP-002 | TC-001, TC-004 | ... | status |"""
    path = os.path.join(ROOT, "database", "db-expectations.md")
    rows = {}
    if not os.path.isfile(path):
        return rows
    with open(path, encoding="utf-8") as f:
        for line in f:
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            if cells and re.match(r"^DBX-\d+$", cells[0]):
                rows[cells[0]] = {"eps": re.findall(r"EP-\d+", line), "tcs": re.findall(r"TC-\d+", line),
                                  "status": cells[-1].lower()}
    return rows


def run_results():
    """-> {TC id: worst status} from Playwright's JSON reporter (reports/results.json)."""
    d = load_json("reports/results.json")
    out = {}
    if not d:
        return out, None
    order = {"failed": 4, "timedOut": 4, "interrupted": 3, "flaky": 2, "skipped": 1, "passed": 0}

    def walk(suite):
        for spec in suite.get("specs", []):
            m = re.search(r"\[(TC-\d+)\]", spec.get("title", ""))
            if not m:
                continue
            for t in spec.get("tests", []):
                status = t.get("status")  # expected | unexpected | flaky | skipped
                st = {"expected": "passed", "unexpected": "failed", "flaky": "flaky", "skipped": "skipped"}.get(status, status)
                prev = out.get(m.group(1))
                if prev is None or order.get(st, 0) > order.get(prev, 0):
                    out[m.group(1)] = st
        for s in suite.get("suites", []):
            walk(s)

    for s in d.get("suites", []):
        walk(s)
    return out, (d.get("stats") or {}).get("startTime")
