import { request } from '../request';

/** Get orders filtered by order number, created date, country, city, housing and house */
export function fetchOrders(params: Api.Order.Query) {
  return request<Api.Order.Page>({
    url: '/v1/orders',
    params,
    // repeat array params as `country=uk&country=au` instead of the axios default `country[]=uk`
    paramsSerializer: { indexes: null }
  });
}
