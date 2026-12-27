# Test Cases — <tag>

> Based on `docs/coverage/coverage-matrix.md` (approved) · test environment only · dummy data only

## How to get a token
1. Open a terminal in the project folder.
2. Run `python scripts/get_api_token.py --raw`. It prints the token (never paste it into a file or a chat).
3. In Postman, open the request's **Authorization** tab, choose **Bearer Token**, and paste the token.
   The token expires; if you get **401**, repeat steps 2–3.

## Base request: <endpoint name> (EP-002)
Every case for this endpoint starts from this request and changes only the values in its Test data.
- Method and URL: `POST <API base URL>/orders`  (`<API base URL>` = `TEST_ENV_API_URL` in `.env`)
- Headers: `Content-Type: application/json` (+ any headers the API needs on every call, by name)
- Body:
```json
{ "customerName": "qa-<6 random letters>", "quantity": 1 }
```

## Test cases
| TC | Title | Endpoints | Type | Priority | User | Status |
|---|---|---|---|---|---|---|
| [TC-014](TC-014-create-order-quantity-boundary.md) | Create order rejects quantity outside 1-99 | EP-002 | boundary | P2 | A | draft |

## Coverage
| EP | Method | Path | Scenarios | Test cases | Covered? |
|---|---|---|---|---|---|
| EP-002 | POST | `/orders` | SC-005..SC-010 | TC-012, TC-014 | ✅ |

## Open assumptions
| Case | Assumption | Question |
|---|---|---|
