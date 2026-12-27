import { BaseClient } from '../../framework/index.js';
import type { ApiResponse, RequestOptions } from '../../framework/index.js';
import type { ErrorResponse, Order } from '../types.js';

/** Swagger tag `orders`. One method per operation; no assertions (api-automation-standards). */
export class OrdersClient extends BaseClient {
  /** EP-001 GET /orders */
  listOrders(query?: Record<string, string | number>, opts?: RequestOptions): Promise<ApiResponse<Order[] | ErrorResponse>> {
    return this.get<Order[] | ErrorResponse>('/orders', { ...opts, query });
  }

  /** EP-002 POST /orders — a 201 registers the order's delete for teardown. */
  async createOrder(body: unknown, opts?: RequestOptions): Promise<ApiResponse<Order>> {
    const res = await this.post<Order>('/orders', body, opts);
    if (res.status === 201 && typeof res.body?.id === 'number') {
      const id = res.body.id;
      this.cleanup?.add(`order ${id}`, () => this.deleteOrder(id));
    }
    return res;
  }

  /** EP-003 GET /orders/{id} */
  getOrder(id: number, opts?: RequestOptions): Promise<ApiResponse<Order | ErrorResponse>> {
    return this.get<Order | ErrorResponse>('/orders/{id}', { ...opts, pathParams: { id } });
  }

  /** EP-004 DELETE /orders/{id} */
  deleteOrder(id: number, opts?: RequestOptions): Promise<ApiResponse<ErrorResponse | undefined>> {
    return this.delete<ErrorResponse | undefined>('/orders/{id}', { ...opts, pathParams: { id } });
  }
}
