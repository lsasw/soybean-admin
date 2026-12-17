<script setup lang="ts">
import { computed, h, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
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

// 继续向前（更早）加载历史的游标
const olderCursor = ref<string | null>(null);

const hasOlder = ref(false);

const loadingOlder = ref(false);

let messageLoadVersion = 0;

const conversationTypes = ref<('private' | 'group')[]>(['private', 'group']);

const job = ref<Api.Archive.JobStatus | null>(null);

const jobItems = ref<Api.Archive.JobItem[]>([]);

const roleLabels: Record<string, string> = { customer: '客户', advisor: '顾问', other: '其他' };

const evidenceLabels: Record<string, string> = {
  warehouse_common_members: '数仓：客户与顾问同在群',
  scrm_order_archive: 'SCRM：按订单归档',
  demo: '演示数据'
};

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

const messageContentRef = ref<HTMLElement | null>(null);

let stickToBottom = false;

let lastMessageScrollTop = 0;

let contentObserver: ResizeObserver | null = null;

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

function evidenceLabel(evidence: string) {
  return evidenceLabels[evidence] ?? evidence;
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
  { title: '关联依据', key: 'evidence', render: row => evidenceLabel(row.evidence) },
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

  const version = ++messageLoadVersion;
  const { type, chatId, anchor } = selected.value;
  const params: Api.Conversation.MessageQuery = {
    limit: 50,
    source: chatSource.value,
    archive_job_id: chatJobId.value
  };

  // 锚点只在首屏使用：返回页第一条就是被引用的那条
  if (anchor) {
    params.anchor_at = anchor.at;
    params.anchor_sequence = anchor.seq;
  }

  loadingOlder.value = false;
  hasOlder.value = false;
  olderCursor.value = null;
  stickToBottom = true;
  lastMessageScrollTop = 0;

  const { data, error } =
    type === 'group'
      ? await fetchGroupChatMessages(orderNumber.value, chatId, params)
      : await fetchPrivateChatMessages(orderNumber.value, chatId, params);

  if (version !== messageLoadVersion || error || !data) return;

  // 后端按从新到旧返回，页面按从旧到新的对话顺序展示
  messages.value = [...data.items].reverse();
  olderCursor.value = data.next_cursor;
  hasOlder.value = data.has_more && Boolean(data.next_cursor);

  cited.value = null;
  citedMissing.value = false;
  if (anchor) {
    const first = data.items[0];
    if (first && first.message_at === anchor.at && first.sequence === anchor.seq) {
      cited.value = anchor;
    } else {
      citedMissing.value = true;
    }
  }

  await nextTick();
  if (version !== messageLoadVersion) return;
  const list = messageListRef.value;
  if (!list) return;

  const citedElement = list.querySelector<HTMLElement>('.is-cited');
  if (citedElement) {
    stickToBottom = false;
    const offset = citedElement.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
    list.scrollTop = Math.max(0, offset - (list.clientHeight - citedElement.clientHeight) / 2);
  } else {
    // 首屏定位到最新的消息
    list.scrollTop = list.scrollHeight;
  }
}

async function loadOlderMessages() {
  if (!selected.value || loadingOlder.value || !hasOlder.value || !olderCursor.value) return;

  const version = messageLoadVersion;
  const { type, chatId } = selected.value;
  const list = messageListRef.value;
  const previousHeight = list?.scrollHeight ?? 0;
  const previousTop = list?.scrollTop ?? 0;

  loadingOlder.value = true;

  const params: Api.Conversation.MessageQuery = {
    limit: 50,
    cursor: olderCursor.value,
    source: chatSource.value,
    archive_job_id: chatJobId.value
  };

  const { data, error } =
    type === 'group'
      ? await fetchGroupChatMessages(orderNumber.value, chatId, params)
      : await fetchPrivateChatMessages(orderNumber.value, chatId, params);

  if (version !== messageLoadVersion) return;

  loadingOlder.value = false;
  if (error || !data) return;

  messages.value = [...data.items].reverse().concat(messages.value);
  olderCursor.value = data.next_cursor;
  hasOlder.value = data.has_more && Boolean(data.next_cursor);

  // 顶部插入历史后保持当前阅读位置不跳动
  await nextTick();
  if (version !== messageLoadVersion) return;
  const element = messageListRef.value;
  if (element) {
    element.scrollTop = previousTop + (element.scrollHeight - previousHeight);
  }
}

function onMessageScroll() {
  const element = messageListRef.value;
  if (!element) return;

  const atBottom = element.scrollTop + element.clientHeight >= element.scrollHeight - 2;

  if (atBottom) {
    stickToBottom = true;
  } else if (element.scrollTop < lastMessageScrollTop) {
    stickToBottom = false;
  }

  lastMessageScrollTop = element.scrollTop;

  if (!loadingOlder.value && hasOlder.value && element.scrollTop <= 60) {
    loadOlderMessages();
  }
}

onMounted(() => {
  contentObserver = new ResizeObserver(() => {
    const list = messageListRef.value;

    if (stickToBottom && list) {
      list.scrollTop = list.scrollHeight;
    }
  });

  if (messageContentRef.value) {
    contentObserver.observe(messageContentRef.value);
  }
});

watch(messageContentRef, (element, previous) => {
  if (previous) contentObserver?.unobserve(previous);
  if (element) contentObserver?.observe(element);
});

onUnmounted(() => {
  contentObserver?.disconnect();
  contentObserver = null;
});

function selectChat(type: ChatType, chatId: string, anchor?: Anchor) {
  selected.value = { type, chatId, anchor };
  messages.value = [];
  olderCursor.value = null;
  hasOlder.value = false;
  cited.value = null;
  citedMissing.value = false;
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
    olderCursor.value = null;
    hasOlder.value = false;
    loadingOlder.value = false;
    messageLoadVersion += 1;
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
      <div ref="messageListRef" class="message-list" @scroll.passive="onMessageScroll">
        <div ref="messageContentRef">
          <div v-if="loadingOlder" class="message-history-tip">正在加载更早的消息…</div>
          <div v-else-if="hasOlder" class="message-history-tip">下滑加载更早的消息</div>
          <div v-else-if="messages.length" class="message-history-tip">已加载全部历史消息</div>
          <div
            v-for="row in messages"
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
                <a v-else-if="mediaSrc(row)" :href="mediaSrc(row)" target="_blank" rel="noopener noreferrer">
                  打开文件
                </a>
                <template v-else>{{ messageText(row) }}</template>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.message-list {
  max-height: calc(100vh - 240px);
  overflow-y: auto;
  padding: 8px 4px;
}

.message-history-tip {
  padding: 4px 0 12px;
  text-align: center;
  font-size: 12px;
  color: #999;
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
