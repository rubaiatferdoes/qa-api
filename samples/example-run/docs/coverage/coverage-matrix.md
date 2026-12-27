# Coverage matrix (worked example)

> Status: APPROVED — example, 2026-11-17

| SC | EP | Category | Scenario | Expected | Source | Priority |
|---|---|---|---|---|---|---|
| SC-001 | EP-001 | positive | List orders with a valid token | 200, body is an array of Order | openapi: GET /orders responses.200 | P1 |
| SC-002 | EP-001 | boundary | limit at 0, 1, 100, 101 | 200 inside 1-100, 400 outside | openapi: GET /orders parameters.limit minimum=1 maximum=100 | P2 |
| SC-003 | EP-001 | authentication | No, empty or malformed token | 401 | openapi: GET /orders responses.401 | P1 |
| SC-004 | EP-002 | positive | Create an order with the required fields | 201, body is an Order with status NEW | openapi: POST /orders responses.201 | P0 |
| SC-005 | EP-002 | negative-validation | Missing customerName; quantity as text | 400 with ErrorResponse | openapi: OrderCreate.required, quantity.type | P2 |
| SC-006 | EP-002 | boundary | quantity at 0, 1, 99, 100 | 201 inside 1-99, 400 outside | openapi: OrderCreate.quantity minimum=1 maximum=99 | P2 |
| SC-007 | EP-002 | boundary | customerName at 50 and 51 characters | 201 at 50, 400 at 51 | openapi: OrderCreate.customerName maxLength=50 | P2 |
| SC-008 | EP-002 | authentication | No, empty or malformed token | 401 | openapi: POST /orders responses.401 | P1 |
| SC-009 | EP-002 | persistence | Created order reads back the same in a fresh GET | GET /orders/{id} returns the sent values | openapi: GET /orders/{id} responses.200 | P0 |
| SC-010 | EP-003 | positive | Get an existing order | 200, Order | openapi: GET /orders/{id} responses.200 | P1 |
| SC-011 | EP-003 | not-found | Get an order id that does not exist | 404 with ErrorResponse | openapi: GET /orders/{id} responses.404 | P2 |
| SC-012 | EP-003 | authentication | No, empty or malformed token | 401 | openapi: GET /orders/{id} responses.401 | P1 |
| SC-013 | EP-004 | positive | Delete an order, then it is gone | 204, then GET answers 404 | openapi: DELETE /orders/{id} responses.204 | P1 |
| SC-014 | EP-004 | not-found | Delete an order id that does not exist | 404 | openapi: DELETE /orders/{id} responses.404 | P2 |
| SC-015 | EP-004 | authentication | No, empty or malformed token | 401 | openapi: DELETE /orders/{id} responses.401 | P1 |
| SC-016 | EP-003 | authorization | User B reads user A's order | ASSUMPTION — verify (Q-001): 404 | none — Q-001 | P1 |
