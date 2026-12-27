# Open questions

| Q | About | Question | Who answers | Status |
|---|---|---|---|---|
| Q-001 | EP-001 | The success status and response body are not documented (the contract came from Postman). Which status means success, and what is the response schema (fields, types, required)? | API owner / dev team | open |
| Q-002 | EP-001 | A run showed the response has a `passwordString` field (it was null). Should a user lookup API return a password field at all? Possible security finding. | API owner / security | open |
| Q-003 | EP-001 | This service uses `X-App-Id` = 1, but `QA_API_EXTRA_HEADERS` sends a different value for the main API. Does the service check `X-App-Id`, `X-Function-Id` and `X-Function-Name`? What happens when one is missing or wrong? | API owner / dev team | open |
| Q-004 | EP-001 | The API only reads existing users; tests cannot create one. Which user names may tests use (a dedicated QA user)? Tests must never read or touch other people's records. | QA lead / test environment owner | open |
| Q-005 | EP-001 | Only 401 is documented. What does EP-001 return for an unknown user name, an empty or invalid one, or a valid token from a user without access (404, 400, 403, 200 with empty body)? | API owner / dev team | open |
| Q-006 | EP-001 | The contract is a DRAFT OpenAPI built from a Postman collection. Is there a real Swagger for this service? If not, who reviews and approves `docs/inputs/openapi.from-postman.json`? | QA lead / API owner | open |
| Q-007 | EP-001 | A run showed the response also returns internal account fields (`keycloakId`, `failedLoginAttemptsNos`, `userStatusFlag`). Which fields may a caller of this lookup see? (OWASP API3, excessive data exposure; see SC-009) | API owner / security | open |
| Q-008 | EP-001 | What happens when `X-User-Id` or `branchId` does not match the user in the Bearer token? Is the request rejected, or which identity does the service act as? (header tampering; see SC-010) | API owner / dev team | open |
| Q-009 | EP-001 | TC-007 row 5 says "the body does not show `49`". A literal "49" can appear by chance (trace ids, timestamps), so the automation checks for the evaluated input `qa-49` instead. Is that the intended check? | QA lead | open |
