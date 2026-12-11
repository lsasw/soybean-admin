<script setup lang="ts">
import { computed, h, nextTick, ref, watch } from 'vue';
import { useIntervalFn } from '@vueuse/core';
import { NButton } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchArchiveJob,
  fetchArchiveJobItems,
  fetchGroupChatMessages,
  fetchGroupChats,
  fetchPrivateChatMessages,
  fetchPrivateChats,
  fetchRetryArchiveJob,
  fetchSubmitArchiveJob
} from '@/service/api';
import VoicePlayer from './voice-player.vue';

type ChatType = 'private' | 'group';

const show = defineModel<boolean>('show', { required: true });

const orderNumber = defineModel<string>('orderNumber', { required: true });

const props = defineProps<{ deepLink?: Api.Conversation.DeepLink | null }>();

const tab = ref<'private' | 'group' | 'archive'>('private');

const chats = ref<Api.Conversation.ChatRecord[]>([]);

const groupChats = ref<Api.Conversation.GroupChatRecord[]>([]);

// 会话和消息的数据来源，深链指定归档或同步时沿用
const chatSource = ref<Api.Conversation.DataSource>('live');

const chatJobId = ref<string | undefined>();

interface Anchor {
  at: string;
  seq: number;
}

const selected = ref<{ type: ChatType; chatId: string; anchor?: Anchor } | null>(null);

// 深链定位到的那条消息，以及它是否已不在数据源里
const cited = ref<Anchor | null>(null);

const citedMissing = ref(false);

const messageShow = ref(false);

const messages = ref<Api.Conversation.MessageRecord[]>([]);

// 每页的游标，null 为第一页
const messageCursors = ref<(string | null)[]>([null]);

const messagePage = ref(0);

const messageHasMore = ref(false);

const conversationTypes = ref<('private' | 'group')[]>(['private', 'group']);

const job = ref<Api.Archive.JobStatus | null>(null);

const jobItems = ref<Api.Archive.JobItem[]>([]);

const roleLabels: Record<string, string> = { customer: '客户', advisor: '顾问', other: '其他' };

const typeLabels: Record<string, string> = {
  text: '文本',
  image: '图片',
  voice: '语音',
  video: '视频',
  file: '文件',
  emotion: '表情',
  revoke: '撤回'
};

const messageListRef = ref<HTMLElement | null>(null);

// 后端按从新到旧返回，对话形式按从旧到新展示
const orderedMessages = computed(() => [...messages.value].reverse());

const currentChat = computed(() => {
  const current = selected.value;

  if (!current) return undefined;

  return current.type === 'group'
    ? groupChats.value.find(item => item.chat_id === current.chatId)
    : chats.value.find(item => item.chat_id === current.chatId);
});

function senderName(row: Api.Conversation.MessageRecord) {
  const chat = currentChat.value;

  if (row.sender_role === 'advisor') {
    return (chat && 'staff_name' in chat ? chat.staff_name : null) || row.sender_id || '顾问';
  }

  if (row.sender_role === 'customer') {
    return chat?.external_userid || row.sender_id || '客户';
  }

  return row.sender_id || '其他';
}

function messageText(row: Api.Conversation.MessageRecord) {
  if (row.text) return row.text;

  if (row.message_type === 'revoke' || row.action === 1) return '撤回了一条消息';

  return `[${typeLabels[row.message_type ?? ''] ?? row.message_type ?? '未知'}]`;
}

function isSelf(row: Api.Conversation.MessageRecord) {
  return row.sender_role === 'advisor';
}

// 撤回事件不展示媒体，保持原有文案。
// 归档地址有两种：完整的 https 地址可以直接加载；/data/images/... 这类相对路径前端取不到，仍按占位显示。
function mediaSrc(row: Api.Conversation.MessageRecord) {
  if (row.action === 1 || !row.media_path?.startsWith('https://')) return '';

  return row.media_path;
}

function isCited(row: Api.Conversation.MessageRecord) {
  return cited.value?.at === row.message_at && cited.value?.seq === row.sequence;
}

function viewButton(type: ChatType, chatId: string) {
  return h(
    NButton,
    { text: true, type: 'primary', onClick: () => selectChat(type, chatId) },
    { default: () => '查看消息' }
  );
}

const chatColumns: DataTableColumns<Api.Conversation.ChatRecord> = [
  { title: '客户企微账号', key: 'external_userid' },
  { title: '员工姓名', key: 'staff_name' },
  { title: '操作', key: 'operation', render: row => viewButton('private', row.chat_id) }
];

const groupChatColumns: DataTableColumns<Api.Conversation.GroupChatRecord> = [
  { title: '群名称', key: 'name' },
  { title: '群类型', key: 'chat_type_name' },
  { title: '关联依据', key: 'evidence' },
  { title: '操作', key: 'operation', render: row => viewButton('group', row.chat_id) }
];

const jobItemColumns: DataTableColumns<Api.Archive.JobItem> = [
  { title: '订单号', key: 'order_number' },
  { title: '状态', key: 'state' },
  { title: '处理次数', key: 'attempts' },
  { title: '会话数', key: 'chat_count' },
  { title: '消息数', key: 'message_count' },
  { title: '失败原因', key: 'error' }
];

const { pause, resume } = useIntervalFn(refreshJob, 2000, { immediate: false });

async function loadChats() {
  const params = { source: chatSource.value, archive_job_id: chatJobId.value };
  const [privateResult, groupResult] = await Promise.all([
    fetchPrivateChats(orderNumber.value, params),
    fetchGroupChats(orderNumber.value, params)
  ]);

  if (!privateResult.error) {
    chats.value = privateResult.data.items;
  }

  if (!groupResult.error) {
    groupChats.value = groupResult.data.items;
  }
}

async function loadMessages() {
  if (!selected.value) return;

  const { type, chatId, anchor } = selected.value;
  const params: Api.Conversation.MessageQuery = {
    limit: 50,
    cursor: messageCursors.value[messagePage.value] ?? undefined,
    source: chatSource.value,
    archive_job_id: chatJobId.value
  };

  // 锚点只在第 1 页使用：返回页第一条就是被引用的那条
  if (anchor && messagePage.value === 0) {
    params.anchor_at = anchor.at;
    params.anchor_sequence = anchor.seq;
  }

  const { data, error } =
    type === 'group'
      ? await fetchGroupChatMessages(orderNumber.value, chatId, params)
      : await fetchPrivateChatMessages(orderNumber.value, chatId, params);

  if (error) return;

  messages.value = data.items;
  messageHasMore.value = data.has_more;

  cited.value = null;
  citedMissing.value = false;
  if (anchor && messagePage.value === 0) {
    const first = data.items[0];
    if (first && first.message_at === anchor.at && first.sequence === anchor.seq) {
      cited.value = anchor;
    } else {
      citedMissing.value = true;
    }
  }

  if (data.has_more && messageCursors.value.length === messagePage.value + 1) {
    messageCursors.value.push(data.next_cursor);
  }

  // 第 1 页是最新的消息，滚到底部；更早的页滚到顶部
  await nextTick();
  if (messageListRef.value) {
    messageListRef.value.scrollTop = messagePage.value === 0 ? messageListRef.value.scrollHeight : 0;
  }
}

function prevMessagePage() {
  if (messagePage.value > 0) {
    messagePage.value -= 1;

    loadMessages();
  }
}

function nextMessagePage() {
  if (messageHasMore.value) {
    messagePage.value += 1;

    loadMessages();
  }
}

function selectChat(type: ChatType, chatId: string, anchor?: Anchor) {
  selected.value = { type, chatId, anchor };
  messageCursors.value = [null];
  messagePage.value = 0;
  messageShow.value = true;

  loadMessages();
}

async function submitArchive() {
  const { data, error } = await fetchSubmitArchiveJob({
    order_numbers: [orderNumber.value],
    conversation_types: conversationTypes.value
  });

  if (!error) {
    job.value = data;

    resume();
  }
}

async function refreshJob() {
  const { data, error } = await fetchArchiveJob(job.value!.id);

  if (error) return;

  job.value = data;

  if (data.state === 'completed' || data.state === 'completed_with_errors') {
    pause();

    loadJobItems();
  }
}

async function loadJobItems() {
  const { data, error } = await fetchArchiveJobItems(job.value!.id);

  if (!error) {
    jobItems.value = data.items;
  }
}

async function retryJob() {
  const { error } = await fetchRetryArchiveJob(job.value!.id);

  if (!error) {
    resume();
  }
}

watch(
  [orderNumber, () => props.deepLink],
  async ([number, link]) => {
    if (!number) return;

    tab.value = link?.type ?? 'private';
    chatSource.value = link?.source ?? 'live';
    chatJobId.value = link?.job;
    selected.value = null;
    messageShow.value = false;
    messages.value = [];
    cited.value = null;
    citedMissing.value = false;
    job.value = null;
    jobItems.value = [];
    pause();

    await loadChats();

    if (link) {
      selectChat(link.type, link.chatId, { at: link.at, seq: link.seq });
    }
  },
  { immediate: true }
);
</script>

<template>
  <NDrawer v-model:show="show" :width="720" placement="right">
    <NDrawerContent title="会话列表" closable>
      <NTabs v-model:value="tab" type="line">
        <NTabPane name="private" tab="私聊会话">
          <NDataTable :data="chats" :columns="chatColumns" :row-key="row => row.chat_id" />
          <NEmpty v-if="!chats.length" description="暂无数据" class="mt-24px" />
        </NTabPane>
        <NTabPane name="group" tab="群聊会话">
          <NDataTable :data="groupChats" :columns="groupChatColumns" :row-key="row => row.chat_id" />
          <NEmpty v-if="!groupChats.length" description="暂无数据" class="mt-24px" />
        </NTabPane>
        <NTabPane name="archive" tab="归档">
          <NSpace align="center">
            <NCheckboxGroup v-model:value="conversationTypes">
              <NCheckbox value="private" label="私聊" />
              <NCheckbox value="group" label="群聊" />
            </NCheckboxGroup>
            <NButton type="primary" :disabled="!conversationTypes.length" @click="submitArchive">提交归档</NButton>
          </NSpace>
          <NDescriptions v-if="job" :column="2" label-placement="left" class="mt-12px">
            <NDescriptionsItem label="批次 ID">{{ job.id }}</NDescriptionsItem>
            <NDescriptionsItem label="状态">{{ job.state }}</NDescriptionsItem>
            <NDescriptionsItem label="总数">{{ job.total }}</NDescriptionsItem>
            <NDescriptionsItem label="排队">{{ job.queued }}</NDescriptionsItem>
            <NDescriptionsItem label="处理中">{{ job.running }}</NDescriptionsItem>
            <NDescriptionsItem label="成功">{{ job.succeeded }}</NDescriptionsItem>
            <NDescriptionsItem label="失败">{{ job.failed }}</NDescriptionsItem>
          </NDescriptions>
          <NDataTable
            v-if="jobItems.length"
            :data="jobItems"
            :columns="jobItemColumns"
            :row-key="row => row.order_number"
            class="mt-12px"
          />
          <NButton v-if="job && job.failed > 0" class="mt-12px" @click="retryJob">重试失败订单</NButton>
        </NTabPane>
      </NTabs>
    </NDrawerContent>
  </NDrawer>
  <NDrawer v-model:show="messageShow" :width="720" placement="right" :trap-focus="false" :block-scroll="false">
    <NDrawerContent :title="selected?.type === 'group' ? '群消息' : '私聊消息'" closable>
      <NAlert v-if="citedMissing" type="warning" class="mb-12px">未找到引用消息，它可能已不在当前数据源。</NAlert>
      <div ref="messageListRef" class="message-list">
        <div
          v-for="row in orderedMessages"
          :key="row.sequence"
          class="message-row"
          :class="{ 'is-self': isSelf(row), 'is-cited': isCited(row) }"
        >
          <NAvatar round size="small">{{ roleLabels[row.sender_role]?.slice(0, 1) ?? '?' }}</NAvatar>
          <div class="message-body">
            <div class="message-meta">
              {{ row.message_at.split('.')[0] }} · {{ typeLabels[row.message_type ?? ''] ?? row.message_type }} ·
              {{ senderName(row) }} · {{ roleLabels[row.sender_role] ?? row.sender_role }}
            </div>
            <div class="message-bubble">
              <NImage v-if="mediaSrc(row) && row.message_type === 'image'" :src="mediaSrc(row)" width="200" />
              <VoicePlayer v-else-if="mediaSrc(row) && row.message_type === 'voice'" :src="mediaSrc(row)" />
              <video
                v-else-if="mediaSrc(row) && row.message_type === 'video'"
                controls
                width="240"
                :src="mediaSrc(row)"
              />
              <a v-else-if="mediaSrc(row)" :href="mediaSrc(row)" target="_blank" rel="noopener noreferrer">打开文件</a>
              <template v-else>{{ messageText(row) }}</template>
            </div>
          </div>
        </div>
      </div>
      <NSpace justify="space-between" align="center" class="mt-12px">
        <NButton :disabled="messagePage === 0" @click="prevMessagePage">上一页</NButton>
        <span>第 {{ messagePage + 1 }} 页</span>
        <NButton :disabled="!messageHasMore" @click="nextMessagePage">下一页</NButton>
      </NSpace>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.message-list {
  max-height: calc(100vh - 240px);
  overflow-y: auto;
  padding: 8px 4px;
}

.message-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 16px;
}

.message-row.is-self {
  flex-direction: row-reverse;
}

.message-row.is-cited .message-bubble {
  outline: 2px solid #f0a020;
  outline-offset: 2px;
}

.message-body {
  max-width: 70%;
}

.message-meta {
  margin-bottom: 4px;
  font-size: 12px;
  color: #999;
}

.message-row.is-self .message-meta {
  text-align: right;
}

.message-bubble {
  padding: 8px 12px;
  border-radius: 6px;
  background-color: #f0f0f0;
  word-break: break-word;
}

.message-row.is-self .message-bubble {
  background-color: #95ec69;
}

.dark .message-bubble {
  background-color: #2d2d2d;
}

.dark .message-row.is-self .message-bubble {
  background-color: #3f7d3a;
}
</style>
