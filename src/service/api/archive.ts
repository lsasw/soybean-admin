import { request } from '../request';

/** Submit a batch of orders for background archiving, returns the job id */
export function fetchSubmitArchiveJob(data: Api.Archive.Request) {
  return request<Api.Archive.JobStatus>({ url: '/v1/archive-jobs', method: 'post', data });
}

/** Get the progress of an archive job */
export function fetchArchiveJob(jobId: string) {
  return request<Api.Archive.JobStatus>({ url: `/v1/archive-jobs/${jobId}` });
}

/** Get the per-order results of an archive job */
export function fetchArchiveJobItems(jobId: string, offset = 0) {
  return request<Api.Archive.JobItems>({ url: `/v1/archive-jobs/${jobId}/items`, params: { offset } });
}

/** Requeue the failed orders of an archive job */
export function fetchRetryArchiveJob(jobId: string) {
  return request<Api.Archive.RetryResult>({ url: `/v1/archive-jobs/${jobId}/retry`, method: 'post' });
}
