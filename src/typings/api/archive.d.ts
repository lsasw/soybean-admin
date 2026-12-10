declare namespace Api {
  /**
   * namespace Archive
   *
   * backend api module: "archive-jobs"
   */
  namespace Archive {
    interface Request {
      order_numbers: string[];
      conversation_types: ('private' | 'group')[];
      message_start?: string;
      message_end?: string;
    }

    interface JobStatus {
      id: string;
      created_at: string;
      start_at: string | null;
      end_at: string;
      conversation_types: string[];
      state: 'queued' | 'running' | 'completed' | 'completed_with_errors';
      total: number;
      queued: number;
      running: number;
      succeeded: number;
      failed: number;
    }

    interface JobItem {
      order_number: string;
      state: 'queued' | 'running' | 'succeeded' | 'failed';
      attempts: number;
      error: string | null;
      empty_reason: string | null;
      chat_count: number;
      message_count: number;
    }

    interface JobItems {
      items: JobItem[];
      next_offset: number | null;
    }

    interface RetryResult {
      job_id: string;
      requeued: number;
    }
  }
}
