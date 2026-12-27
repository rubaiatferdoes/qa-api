---
description: 'Step 0 (only when there is no Swagger) — convert a Postman collection (v2.0/v2.1) into the draft OpenAPI file the pipeline reads; merges into docs/inputs/openapi.from-postman.json, keeps existing operations'
argument-hint: 'collection:"<file.postman_collection.json>" [environment:"<file.postman_environment.json>"] [exclude:"<route>, ..."] [replace]'
---

Import a Postman collection: $ARGUMENTS

Run it in this session (no agent). Never call an endpoint.

1. `collection:` is required — a file inside this project (suggest `docs/inputs/`). Missing → stop and say so.
2. Dry run first and show the result:
   `python scripts/postman_to_openapi.py "<collection>" [--environment "<env>"] [--exclude "<…>"] --dry-run`
   (Git Bash: set `MSYS2_ARG_CONV_EXCL='*'` so `/route` arguments are not rewritten.)
3. **Skipped requests** match no base URL in `.env`. Each names the setting to add —
   `TEST_ENV_API_URL_<NAME>=<base of that service>`. Ask the user to add it to `.env`
   (never write `.env` yourself), then dry-run again.
4. Run without `--dry-run` (add `--replace` only when the arguments say `replace`).
   Operations already in the file are kept as a person may have corrected them.
5. Report in tables: added / kept / replaced operations (METHOD path, tag, base URL variable),
   skipped and dropped requests with the reason, flagged notes, and the saved Postman examples
   recorded as observations. Then check the file holds no host, token, password or real user name
   (search for the hosts of the `.env` URLs, `eyJ`, and the user names — without printing `.env`).
6. Next: `TEST_ENV_SWAGGER_FILE=docs/inputs/openapi.from-postman.json` in `.env` (if not set),
   a person reviews the file (it is DRAFT, CLAUDE.md §2), then `/qa:configure allow-draft`.
