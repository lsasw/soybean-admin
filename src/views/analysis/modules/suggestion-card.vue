<script setup lang="ts">
import { computed } from 'vue';
import { useClipboard } from '@vueuse/core';
import {
  buildCitationLink,
  formatPropertyScope,
  formatTimestamp,
  getEvidenceTypeLabel,
  getKindTagType
} from '../shared';

defineOptions({
  name: 'SuggestionCard'
});

interface Props {
  suggestion: Api.Analysis.SuggestionContent;
  orderNumber?: string;
  code?: string;
  evidence?: Api.Analysis.Evidence[];
  selectable?: boolean;
  selected?: boolean;
}

interface Emits {
  (e: 'update:selected', value: boolean): void;
}

const props = withDefaults(defineProps<Props>(), {
  orderNumber: '',
  code: '',
  evidence: () => [],
  selectable: false,
  selected: false
});

const emit = defineEmits<Emits>();

const kindTagType = computed(() => getKindTagType(props.suggestion.kind));

const replySource = computed(() => props.suggestion.suggested_reply);

const { copied, copy } = useClipboard({
  source: replySource,
  legacy: true
});

const showEvidence = computed(() => Boolean(props.orderNumber && props.evidence.length));

function handleSelection(value: boolean) {
  emit('update:selected', value);
}

async function copySuggestedReply() {
  await copy();
}

function citationLink(evidence: Api.Analysis.Evidence) {
  return buildCitationLink(evidence, props.orderNumber);
}
</script>

<template>
  <article class="suggestion-card" :class="{ 'is-selected': selectable && selected }">
    <header class="flex flex-wrap items-start justify-between gap-12px">
      <div class="min-w-0 flex-1">
        <div v-if="selectable" class="mb-10px">
          <NCheckbox :checked="selected" @update:checked="handleSelection">审核通过后发布给顾问</NCheckbox>
        </div>
        <div class="mb-8px flex flex-wrap items-center gap-8px">
          <NTag :type="kindTagType" size="small" round>{{ suggestion.kind }}</NTag>
          <NTag size="small" :bordered="false">{{ suggestion.stage }}</NTag>
          <NTag v-if="code" size="small" :bordered="false">#{{ code }}</NTag>
        </div>
        <h3 class="m-0 text-16px font-600">{{ suggestion.title }}</h3>
      </div>
      <NButton size="small" :type="copied ? 'success' : 'default'" secondary @click="copySuggestedReply">
        {{ copied ? '已复制' : '复制话术' }}
      </NButton>
    </header>

    <div class="mt-12px flex flex-wrap gap-8px">
      <NTag
        v-for="property in suggestion.properties"
        :key="formatPropertyScope(property)"
        size="small"
        :bordered="false"
      >
        {{ formatPropertyScope(property) }}
      </NTag>
      <NTag v-if="!suggestion.properties.length" size="small" :bordered="false">未限定具体房源</NTag>
    </div>

    <div class="suggestion-content-grid mt-14px">
      <section>
        <div class="suggestion-label">客户信号</div>
        <p class="suggestion-text">{{ suggestion.customer_signal }}</p>
      </section>
      <section>
        <div class="suggestion-label">当前状态与卡点</div>
        <p class="suggestion-text">{{ suggestion.current_state }}</p>
      </section>
      <section>
        <div class="suggestion-label">建议动作</div>
        <p class="suggestion-text">{{ suggestion.suggested_action }}</p>
      </section>
      <section>
        <div class="suggestion-label">停止推进或改用的条件</div>
        <p class="suggestion-text">{{ suggestion.stop_condition }}</p>
      </section>
    </div>

    <section class="mt-14px">
      <div class="suggestion-label">建议话术</div>
      <div class="reply-box">{{ suggestion.suggested_reply }}</div>
    </section>

    <section v-if="suggestion.branches.length" class="mt-14px">
      <div class="suggestion-label">客户回应分支</div>
      <div class="branch-list">
        <div v-for="(branch, index) in suggestion.branches" :key="index" class="branch-item">
          <div>
            <span class="branch-key">如果</span>
            {{ branch.when }}
          </div>
          <div class="mt-4px">
            <span class="branch-key">则</span>
            {{ branch.then }}
          </div>
        </div>
      </div>
    </section>

    <footer v-if="showEvidence" class="evidence-box mt-14px">
      <div class="suggestion-label">证据来源</div>
      <div class="mt-6px flex flex-wrap gap-8px">
        <a
          v-for="item in evidence"
          :key="`${item.conversation_type}-${item.chat_id}-${item.sequence}`"
          :href="citationLink(item)"
          class="evidence-link"
        >
          查看原消息 · {{ getEvidenceTypeLabel(item) }} · {{ formatTimestamp(item.message_at) }}
        </a>
      </div>
    </footer>
  </article>
</template>

<style scoped>
.suggestion-card {
  padding: 16px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  background-color: #fff;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.suggestion-card.is-selected {
  border-color: #18a058;
  box-shadow: 0 0 0 2px rgba(24, 160, 88, 0.12);
}

.suggestion-content-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 24px;
}

.suggestion-label {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #6b7280;
}

.suggestion-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.7;
  color: #374151;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.reply-box {
  padding: 12px 14px;
  border-left: 3px solid #18a058;
  border-radius: 0 6px 6px 0;
  background-color: #f6fbf8;
  font-size: 14px;
  line-height: 1.7;
  color: #1f2937;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.branch-list {
  display: grid;
  gap: 8px;
}

.branch-item {
  padding: 10px 12px;
  border-radius: 6px;
  background-color: #f7f8fa;
  font-size: 13px;
  line-height: 1.6;
  color: #374151;
}

.branch-key {
  margin-right: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #2563eb;
}

.evidence-box {
  padding-top: 12px;
  border-top: 1px dashed #d1d5db;
}

.evidence-link {
  font-size: 13px;
  color: #2563eb;
  text-decoration: none;
}

.evidence-link:hover {
  text-decoration: underline;
}

.dark .suggestion-card {
  border-color: #3a3a3a;
  background-color: #18181c;
}

.dark .suggestion-card.is-selected {
  border-color: #63e2b7;
  box-shadow: 0 0 0 2px rgba(99, 226, 183, 0.14);
}

.dark .suggestion-label {
  color: #a3a3a3;
}

.dark .suggestion-text,
.dark .branch-item {
  color: #d4d4d4;
}

.dark .reply-box {
  background-color: #1f2d24;
  color: #e5e7eb;
}

.dark .branch-item {
  background-color: #242429;
}

.dark .branch-key,
.dark .evidence-link {
  color: #70c0e8;
}

.dark .evidence-box {
  border-color: #3a3a3a;
}

@media (max-width: 640px) {
  .suggestion-content-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
