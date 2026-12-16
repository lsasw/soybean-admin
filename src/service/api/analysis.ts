import { request } from '../request';

function reviewHeaders(reviewKey: string) {
  return { 'X-Analysis-Review-Key': reviewKey };
}

/** List latest-version suggestions for manual review */
export function fetchSuggestionQueue(params: Api.Analysis.SuggestionReviewSearchFilters, reviewKey: string) {
  return request<Api.Analysis.SearchResult<Api.Analysis.ReviewSuggestion>>({
    url: '/v1/analysis/suggestions/search',
    method: 'post',
    data: params,
    headers: reviewHeaders(reviewKey)
  });
}

/** Search suggestions approved for advisors */
export function fetchPublishedSuggestions(params: Api.Analysis.SuggestionSearchFilters) {
  return request<Api.Analysis.SearchResult<Api.Analysis.PublishedSuggestion>>({
    url: '/v1/analysis/suggestions/published/search',
    method: 'post',
    data: params
  });
}

/** Read one order's latest analysis and suggestion review state */
export function fetchOrderAnalysis(orderNumber: string, reviewKey: string) {
  return request<Api.Analysis.OrderAnalysisDetail>({
    url: `/v1/analysis/orders/${encodeURIComponent(orderNumber)}`,
    headers: reviewHeaders(reviewKey)
  });
}

/** Replace the complete list of approved suggestions for one order revision */
export function reviewOrderSuggestions(
  orderNumber: string,
  payload: Api.Analysis.SuggestionReviewPayload,
  reviewKey: string
) {
  return request<Api.Analysis.SuggestionReviewResult>({
    url: `/v1/analysis/orders/${encodeURIComponent(orderNumber)}/suggestions/review`,
    method: 'put',
    data: payload,
    headers: reviewHeaders(reviewKey)
  });
}
