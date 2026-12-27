#!/usr/bin/env python3
"""Reset the QA-API workspace to a clean slate: delete every artifact a run generated, keep the framework.

Usage:
  python scripts/reset_workspace.py              dry run — lists what would be deleted, deletes nothing
  python scripts/reset_workspace.py --yes        delete
  python scripts/reset_workspace.py --yes --inputs   also delete docs/inputs/ files (e.g. the OpenAPI
                                                     built from Postman) — keeps docs/inputs/README.md

Deleted (CLAUDE.md §8, the folders a run writes):
  config/environment.md · docs/api/* · docs/coverage/* · docs/reviews/* · docs/bugs/BUG-* ·
  test-cases/** · test-data/* · automation/api/** · automation/db/** · database/* · reports/**
  docs/questions.md and docs/approvals.md are emptied back to their header.
Always kept:
  .env, .env.example, CLAUDE.md, README.md, .claude/, scripts/, automation/framework/,
  automation/framework-tests/, automation/ config files, config/scope.json, samples/, and each
  folder's own README.md that explains the folder (a generated README is replaced by a short one).
Never touches the API, the database or test data on the server — records a run created there are
not removed by this script. Standard library only.
"""
import argparse
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for _stream in (sys.stdout, sys.stderr):  # Windows consoles: print "—" correctly
    try:
        _stream.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass

# folder → keep its README.md (a framework placeholder) or replace it with this short text
FOLDERS = {
    "docs/api": None,
    "docs/coverage": None,
    "docs/reviews": None,
    "docs/bugs": None,
    "automation/api": None,
    "automation/db": None,
    "database": None,
    "reports": None,
    "test-cases": "# Test Cases\n\nWritten by `/qa:generate-tests`: one folder per Swagger tag, one `TC-*.md` per case, and this overview.\n",
    "test-data": "# Test data\n\nWritten by `/qa:test-data`: `valid-data.json`, `negative-data.json`, `security-data.json` (DAT- records).\n",
}
FILES = ["config/environment.md"]
LOGS = {
    "docs/questions.md": "# Open questions\n\n| Q | About | Question | Who answers | Status |\n|---|---|---|---|---|\n",
    "docs/approvals.md": "# Approvals\n\nDestructive or out-of-the-ordinary actions a person approved (CLAUDE.md §1). "
                         "One row each; never edited.\n\n| Date | What was approved | By |\n|---|---|---|\n",
}


def plan(include_inputs):
    delete, rewrite = [], []
    for folder, readme in FOLDERS.items():
        base = os.path.join(ROOT, folder)
        if not os.path.isdir(base):
            continue
        for name in sorted(os.listdir(base)):
            path = os.path.join(base, name)
            if name == "README.md":
                if readme is not None:
                    rewrite.append((path, readme))
                continue
            delete.append(path)
    for f in FILES:
        if os.path.isfile(os.path.join(ROOT, f)):
            delete.append(os.path.join(ROOT, f))
    if include_inputs:
        base = os.path.join(ROOT, "docs", "inputs")
        if os.path.isdir(base):
            delete += [os.path.join(base, n) for n in sorted(os.listdir(base)) if n != "README.md"]
    for f, header in LOGS.items():
        path = os.path.join(ROOT, f)
        if os.path.isfile(path):
            with open(path, encoding="utf-8") as fh:
                if fh.read() != header:
                    rewrite.append((path, header))
    return delete, rewrite


def count_files(path):
    if os.path.isfile(path):
        return 1
    return sum(len(files) for _, _, files in os.walk(path))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--yes", action="store_true", help="really delete (default: dry run)")
    ap.add_argument("--inputs", action="store_true", help="also delete docs/inputs/ files (keeps its README.md)")
    a = ap.parse_args()

    delete, rewrite = plan(a.inputs)
    rel = lambda p: os.path.relpath(p, ROOT).replace("\\", "/")  # noqa: E731
    total = sum(count_files(p) for p in delete)
    print("%s — %d item(s) to delete (%d file(s)), %d file(s) reset to their starting text"
          % ("DELETING" if a.yes else "DRY RUN (nothing deleted; add --yes)", len(delete), total, len(rewrite)))
    for p in delete:
        n = count_files(p)
        print("  delete  %s%s" % (rel(p), "/  (%d files)" % n if os.path.isdir(p) else ""))
    for p, _ in rewrite:
        print("  reset   %s" % rel(p))
    if not a.inputs:
        print("  keep    docs/inputs/ (add --inputs to delete it too)")
    if not a.yes:
        return 0
    for p in delete:
        if os.path.isdir(p):
            shutil.rmtree(p)
        else:
            os.remove(p)
    for p, text in rewrite:
        with open(p, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(text)
    print("Done. Kept: .env, the framework, config/scope.json. Start again with /qa:configure "
          "(or /qa:import-postman first when there is no Swagger).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
