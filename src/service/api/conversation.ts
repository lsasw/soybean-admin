import { request } from '../request';

/** List the private chats of an order */
export function fetchPrivateChats(orderNumber: string, params?: Api.Conversation.ChatQuery) {
  return request<Api.Conversation.ChatList>({ url: `/v1/orders/${orderNumber}/private-chats`, params });
}

/** Read the messages of a private chat, newest first */
export function fetchPrivateChatMessages(orderNumber: string, chatId: string, params: Api.Conversation.MessageQuery) {
  return request<Api.Conversation.MessagePage>({
    url: `/v1/orders/${orderNumber}/private-chats/${chatId}/messages`,
    params
  });
}

/** List the group chats of an order */
export function fetchGroupChats(orderNumber: string, params?: Api.Conversation.ChatQuery) {
  return request<Api.Conversation.GroupChatList>({ url: `/v1/orders/${orderNumber}/group-chats`, params });
}

/** Read the messages of a group chat, newest first */
export function fetchGroupChatMessages(orderNumber: string, chatId: string, params: Api.Conversation.MessageQuery) {
  return request<Api.Conversation.MessagePage>({
    url: `/v1/orders/${orderNumber}/group-chats/${chatId}/messages`,
    params
  });
}

/** Transcode an archived AMR voice message to MP3 so the browser can play it */
export function fetchVoiceMp3(url: string) {
  return request<Blob, 'blob'>({ url: '/media/voice', params: { url }, responseType: 'blob' });
}
