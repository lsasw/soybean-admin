declare namespace Api {
  /**
   * namespace Conversation
   *
   * backend api module: "conversations"
   */
  namespace Conversation {
    interface ChatRecord {
      chat_id: string;
      external_userid: string;
      staff_id: string;
      staff_name: string | null;
      scrm_reference: string | null;
    }

    interface ChatList {
      order_number: string;
      source: string;
      archive_job_id: string | null;
      empty_reason: string | null;
      items: ChatRecord[];
    }

    interface GroupChatRecord {
      chat_id: string;
      name: string | null;
      chat_type: string | null;
      chat_type_name: string;
      owner_id: string | null;
      external_userid: string | null;
      staff_id: string | null;
      evidence: string;
      scrm_reference: string | null;
    }

    interface GroupChatList {
      order_number: string;
      source: string;
      archive_job_id: string | null;
      empty_reason: string | null;
      items: GroupChatRecord[];
    }

    interface MessageRecord {
      chat_id: string;
      message_at: string;
      sequence: number;
      message_id: string | null;
      sender_id: string | null;
      sender_role: string;
      message_type: string | null;
      action: number | null;
      text: string | null;
      media_path: string | null;
      source: string;
    }

    interface MessagePage {
      order_number: string;
      chat_id: string;
      source: string;
      archive_job_id: string | null;
      items: MessageRecord[];
      has_more: boolean;
      next_cursor: string | null;
    }

    type DataSource = 'live' | 'archive' | 'synced';

    interface ChatQuery {
      source?: DataSource;
      archive_job_id?: string;
    }

    interface MessageQuery extends ChatQuery {
      message_start?: string;
      message_end?: string;
      sent_only?: boolean;
      limit?: number;
      cursor?: string;
      anchor_at?: string;
      anchor_sequence?: number;
    }

    /** 引用链接里的定位信息：打开会话抽屉并定位到这条原始消息 */
    interface DeepLink {
      type: 'private' | 'group';
      chatId: string;
      at: string;
      seq: number;
      source: DataSource;
      job?: string;
    }
  }
}
