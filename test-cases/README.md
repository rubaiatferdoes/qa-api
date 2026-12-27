# Test Cases — Overview

All manual API test cases, one file each, grouped by Swagger tag.
Written by `/qa:generate-tests`.

> **Not human-approved.** Generated with `allow-draft` from a DRAFT coverage matrix and a DRAFT contract built from Postman (Q-006). All cases are `draft`.

## Tags
| Tag | Folder | Cases | P0 | P1 | P2 | P3 | Approved |
|---|---|---|---|---|---|---|---|
| User | [user/](user/README.md) | 11 | 1 | 6 | 4 | 0 | 0 |

## Totals by type
| Positive | Negative | Boundary | Authentication | Authorization | Not-found | Persistence | Security | Total |
|---|---|---|---|---|---|---|---|---|
| 1 | 3 | 0 | 1 | 3 | 1 | 0 | 2 | 11 |

Blocked: 2 (TC-008 — Q-004 and no user B; TC-011 — no second user/role).

## Traceability — endpoint → scenarios → test cases
| EP | Method | Path | Scenarios | Test cases | Covered? |
|---|---|---|---|---|---|
| EP-001 | GET | `/User/RetrieveByUserName/{userName}` | SC-001..SC-011 | TC-001..TC-011 (SC-00n → TC-00n, one to one) | ✅ (TC-008, TC-011 blocked) |

## Change log
| Date | Summary | IDs touched |
|---|---|---|
| 2026-11-24 | First test cases (`allow-draft`, not human-approved) | TC-001..TC-011 |
| 2026-11-24 | Approved by the user **without review** (`/qa:review-tests` not run); TC-008, TC-011 stay draft (blocked) | TC-001..TC-007, TC-009, TC-010 |
