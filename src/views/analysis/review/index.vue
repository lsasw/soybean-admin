<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { fetchOrderAnalysis, fetchSuggestionQueue, reviewOrderSuggestions } from '@/service/api';
import {
  KIND_OPTIONS,
  LIMIT_OPTIONS,
  ROLE_OPTIONS,
  STAGE_OPTIONS,
  STATUS_OPTIONS,
  createEmptyReviewFilters,
  formatTimestamp,
  getStatusLabel,
  getStatusTagType,
  readReviewKey,
  saveReviewKey,
  toReviewFilters
} from '../shared';
import type { ReviewFilterForm } from '../shared';
import SuggestionCard from '../modules/suggestion-card.vue';

defineOptions({
  name: 'AnalysisReview'
});

function buildApprovedList(suggestions: Api.Analysis.DraftSuggestion[], selectedIds: string[]): string[] {
  const selected = new Set(selectedIds);

  return suggestions.map(item => item.suggestion_id).filter(id => selected.has(id));
}

const initialReviewKey = readReviewKey();

const reviewKeyInput = ref(initialReviewKey);

const savedReviewKey = ref(initialReviewKey);

const filters = reactive<ReviewFilterForm>(createEmptyReviewFilters());

const limit = ref(20);

const suggestions = ref<Api.Analysis.ReviewSuggestion[]>([]);

const loading = ref(false);

const hasLoaded = ref(false);

const queueFailed = ref(false);

const drawerShow = ref(false);

const drawerOrderNumber = ref('');

const detailLoading = ref(false);

const detailError = ref(false);

const detail = ref<Api.Analysis.OrderAnalysisDetail | null>(null);

const selectedSuggestionIds = ref<string[]>([]);

const savingReview = ref(false);

let queueRequestId = 0;

let detailRequestId = 0;

const reviewKeyReady = computed(() => Boolean(savedReviewKey.value));

const detailSuggestions = computed(() => detail.value?.analysis?.suggestions ?? []);

const selectedCount = computed(() => selectedSuggestionIds.value.length);

const saveDisabled = computed(
  () =>
    !detail.value || detail.value.stale || detailLoading.value || savingReview.value || !detailSuggestions.value.length
);

const saveConfirmText = computed(() => {
  const total = detailSuggestions.value.length;
  const selected = selectedCount.value;

  if (!selected) {
    return '将撤下本单全部已通过建议，顾问检索中不再显示。确认保存？';
  }

  if (selected === total) {
    return `将把本单全部 ${total} 条建议发布给顾问。确认保存？`;
  }

  return `将发布 ${selected} 条建议，其余 ${total - selected} 条保持不公开。确认保存？`;
});

async function applyReviewKey() {
  const nextKey = reviewKeyInput.value.trim();

  if (!nextKey) {
    window.$message?.warning('请输入审核密钥');
    return;
  }

  savedReviewKey.value = nextKey;
  reviewKeyInput.value = nextKey;

  if (!saveReviewKey(nextKey)) {
    window.$message?.warning('当前浏览器未允许会话存储，刷新页面后需要重新输入审核密钥');
  }

  await loadSuggestions();
}

async function loadSuggestions() {
  const reviewKey = savedReviewKey.value;

  if (!reviewKey) {
    suggestions.value = [];
    hasLoaded.value = false;
    return;
  }

  const requestId = ++queueRequestId;

  loading.value = true;
  queueFailed.value = false;

  const { data, error } = await fetchSuggestionQueue(toReviewFilters(filters, limit.value), reviewKey);

  if (requestId !== queueRequestId) return;

  loading.value = false;
  hasLoaded.value = true;

  if (error) {
    suggestions.value = [];
    queueFailed.value = true;
    return;
  }

  suggestions.value = data.items;
}

function resetFilters() {
  Object.assign(filters, createEmptyReviewFilters());
  limit.value = 20;

  if (savedReviewKey.value) {
    loadSuggestions();
  } else {
    suggestions.value = [];
    hasLoaded.value = false;
  }
}

function openOrderReview(orderNumber: string) {
  if (!savedReviewKey.value) {
    window.$message?.warning('请先输入并保存审核密钥');
    return;
  }

  drawerOrderNumber.value = orderNumber;
  drawerShow.value = true;

  loadOrderDetail(orderNumber);
}

async function loadOrderDetail(orderNumber: string) {
  const requestId = ++detailRequestId;

  detailLoading.value = true;
  detailError.value = false;
  detail.value = null;
  selectedSuggestionIds.value = [];

  const { data, error } = await fetchOrderAnalysis(orderNumber, savedReviewKey.value);

  if (requestId !== detailRequestId) return;

  detailLoading.value = false;

  if (error) {
    detailError.value = true;
    return;
  }

  detail.value = data;

  const approved = new Set(data.approved_suggestions ?? []);
  const nextSuggestions = data.analysis?.suggestions ?? [];

  selectedSuggestionIds.value = nextSuggestions.map(item => item.suggestion_id).filter(id => approved.has(id));
}

function reloadDetail() {
  if (!drawerOrderNumber.value) return;

  loadOrderDetail(drawerOrderNumber.value);
}

function isSuggestionSelected(suggestionId: string) {
  return selectedSuggestionIds.value.includes(suggestionId);
}

function updateSuggestionSelection(suggestionId: string, checked: boolean) {
  if (checked) {
    if (isSuggestionSelected(suggestionId)) return;

    selectedSuggestionIds.value = [...selectedSuggestionIds.value, suggestionId];
    return;
  }

  selectedSuggestionIds.value = selectedSuggestionIds.value.filter(id => id !== suggestionId);
}

async function saveReview() {
  const current = detail.value;
  const orderNumber = drawerOrderNumber.value;

  if (!current || current.stale || saveDisabled.value) return;

  savingReview.value = true;

  const { data, error } = await reviewOrderSuggestions(
    orderNumber,
    {
      revision: current.revision,
      approved: buildApprovedList(detailSuggestions.value, selectedSuggestionIds.value)
    },
    savedReviewKey.value
  );

  savingReview.value = false;

  if (error || drawerOrderNumber.value !== orderNumber) return;

  detail.value = {
    ...current,
    approved_suggestions: data.approved
  };
  selectedSuggestionIds.value = data.approved.filter(id =>
    detailSuggestions.value.some(item => item.suggestion_id === id)
  );

  window.$message?.success('审核结果已保存');

  await loadSuggestions();
}

function closeDrawer() {
  drawerShow.value = false;
}

loadSuggestions();
</script>

<template>
  <div class="analysis-page">
    <NCard :bordered="false" class="card-wrapper mb-16px">
      <div class="flex flex-wrap items-start justify-between gap-16px">
        <div class="min-w-0 flex-1">
          <h2 class="m-0 text-20px font-600">销售建议审核</h2>
          <p class="mb-0 mt-6px text-14px line-height-6 text-gray-500">
            审核 AI 从订单复盘中提炼的销售建议。审核通过且证据仍有效的建议，才会出现在顾问检索中。
          </p>
        </div>
        <div class="flex flex-wrap items-end gap-8px">
          <div>
            <div class="mb-6px text-13px text-gray-500">审核密钥（仅保存在当前浏览器会话）</div>
            <NInput
              v-model:value="reviewKeyInput"
              type="password"
              show-password-on="click"
              clearable
              placeholder="输入审核密钥"
              class="w-280px"
              @keyup.enter="applyReviewKey"
            />
          </div>
          <NButton type="primary" :loading="loading" @click="applyReviewKey">保存并加载</NButton>
        </div>
      </div>
      <NAlert type="info" :bordered="false" class="mt-16px">
        审核按整单保存。请进入“审核本单”核对最新版本下的全部建议，避免只提交筛选结果而误撤下其他已通过建议。
      </NAlert>
    </NCard>

    <NCard :bordered="false" class="card-wrapper mb-16px">
      <NForm :show-feedback="false" label-placement="left" class="flex flex-wrap gap-12px">
        <NFormItem label="状态">
          <NSelect
            v-model:value="filters.status"
            :options="STATUS_OPTIONS"
            clearable
            placeholder="全部状态"
            class="w-140px"
          />
        </NFormItem>
        <NFormItem label="类型">
          <NSelect
            v-model:value="filters.kind"
            :options="KIND_OPTIONS"
            clearable
            placeholder="全部类型"
            class="w-180px"
          />
        </NFormItem>
        <NFormItem label="阶段">
          <NSelect
            v-model:value="filters.stage"
            :options="STAGE_OPTIONS"
            clearable
            placeholder="全部阶段"
            class="w-150px"
          />
        </NFormItem>
        <NFormItem label="城市">
          <NInput
            v-model:value="filters.city"
            clearable
            placeholder="如 London"
            class="w-150px"
            @keyup.enter="loadSuggestions"
          />
        </NFormItem>
        <NFormItem label="大楼">
          <NInput
            v-model:value="filters.housing_name"
            clearable
            placeholder="大楼全名"
            class="w-190px"
            @keyup.enter="loadSuggestions"
          />
        </NFormItem>
        <NFormItem label="房型">
          <NInput
            v-model:value="filters.house_name"
            clearable
            placeholder="房型全名"
            class="w-160px"
            @keyup.enter="loadSuggestions"
          />
        </NFormItem>
        <NFormItem label="房号">
          <NInput
            v-model:value="filters.room_number"
            clearable
            placeholder="房号"
            class="w-120px"
            @keyup.enter="loadSuggestions"
          />
        </NFormItem>
        <NFormItem label="角色">
          <NSelect
            v-model:value="filters.role"
            :options="ROLE_OPTIONS"
            clearable
            placeholder="全部角色"
            class="w-140px"
          />
        </NFormItem>
        <NFormItem label="数量">
          <NSelect v-model:value="limit" :options="LIMIT_OPTIONS" class="w-100px" />
        </NFormItem>
        <NFormItem>
          <NSpace>
            <NButton type="primary" :loading="loading" :disabled="!reviewKeyReady" @click="loadSuggestions">
              查询
            </NButton>
            <NButton @click="resetFilters">重置</NButton>
          </NSpace>
        </NFormItem>
      </NForm>
    </NCard>

    <NCard :bordered="false" class="card-wrapper">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-12px">
          <div class="flex items-center gap-8px">
            <strong class="text-16px">建议审核队列</strong>
            <NTag v-if="hasLoaded" size="small" round>{{ suggestions.length }} 条</NTag>
          </div>
          <NButton size="small" :loading="loading" :disabled="!reviewKeyReady" @click="loadSuggestions">
            刷新队列
          </NButton>
        </div>
      </template>

      <NEmpty v-if="!reviewKeyReady" description="请输入审核密钥后加载待审核建议" class="py-32px" />
      <div v-else-if="loading && !suggestions.length" class="flex justify-center py-48px">
        <NSpin size="large" />
      </div>
      <NAlert v-else-if="queueFailed" type="error" :bordered="false">
        审核队列加载失败，请检查审核密钥或稍后重试。
      </NAlert>
      <NEmpty v-else-if="hasLoaded && !suggestions.length" description="暂无符合条件的销售建议" class="py-32px" />
      <NSpace v-else vertical size="large">
        <div v-for="item in suggestions" :key="`${item.order_number}-${item.revision}-${item.suggestion_id}`">
          <div class="order-review-bar">
            <div class="flex flex-wrap items-center gap-8px">
              <span class="font-600">订单 {{ item.order_number }}</span>
              <span class="text-12px text-gray-500">版本 #{{ item.revision }}</span>
              <NTag :type="getStatusTagType(item.status)" size="small" round>
                {{ getStatusLabel(item.status) }}
              </NTag>
            </div>
            <NButton size="small" type="primary" secondary @click="openOrderReview(item.order_number)">
              审核本单
            </NButton>
          </div>
          <SuggestionCard
            :suggestion="item"
            :code="item.suggestion_id"
            :order-number="item.order_number"
            :evidence="item.evidence"
          />
        </div>
      </NSpace>
    </NCard>

    <NDrawer v-model:show="drawerShow" :width="860" placement="right">
      <NDrawerContent :title="`审核订单 ${drawerOrderNumber}`" closable>
        <div v-if="detailLoading" class="flex justify-center py-48px">
          <NSpin size="large" />
        </div>
        <NAlert v-else-if="detailError" type="error" :bordered="false">
          订单复盘加载失败，请检查审核密钥或稍后重试。
        </NAlert>
        <NAlert v-else-if="detail?.stale" type="warning" :bordered="false">
          该订单最新复盘的证据已经失效，当前不能审核。请重新分析并生成新版本后再处理。
        </NAlert>
        <template v-else-if="detail">
          <div class="mb-16px flex flex-wrap items-center justify-between gap-12px">
            <div class="text-13px text-gray-500">
              复盘版本 #{{ detail.revision }} · {{ formatTimestamp(detail.created_at) }}
            </div>
            <NTag :type="selectedCount ? 'success' : 'default'" size="small" round>
              已选 {{ selectedCount }} / {{ detailSuggestions.length }} 条
            </NTag>
          </div>

          <NEmpty v-if="!detailSuggestions.length" description="本单最新复盘没有结构化销售建议" class="py-32px" />
          <NSpace v-else vertical size="large">
            <SuggestionCard
              v-for="item in detailSuggestions"
              :key="item.suggestion_id"
              :suggestion="item"
              :code="item.suggestion_id"
              :order-number="drawerOrderNumber"
              :evidence="item.evidence"
              selectable
              :selected="isSuggestionSelected(item.suggestion_id)"
              @update:selected="updateSuggestionSelection(item.suggestion_id, $event)"
            />
          </NSpace>

          <NCollapse v-if="detail.analysis" class="mt-20px">
            <NCollapseItem title="查看材料范围与完整复盘报告" name="report">
              <div class="mb-12px rounded-6px bg-#f7f8fa p-12px text-13px line-height-6 dark:bg-#242429">
                <strong>材料范围：</strong>
                {{ detail.analysis.coverage }}
              </div>
              <div class="report-content">{{ detail.analysis.report }}</div>
            </NCollapseItem>
          </NCollapse>
        </template>

        <template #footer>
          <div class="flex flex-wrap items-center justify-between gap-12px">
            <span class="text-13px text-gray-500">
              {{ detail && !detail.stale ? `当前勾选 ${selectedCount} 条` : '保存前会按整单完整清单提交' }}
            </span>
            <NSpace>
              <NButton :disabled="detailLoading || !drawerOrderNumber" @click="reloadDetail">重新加载</NButton>
              <NButton @click="closeDrawer">关闭</NButton>
              <NPopconfirm @positive-click="saveReview">
                <template #trigger>
                  <NButton type="primary" :disabled="saveDisabled" :loading="savingReview">保存审核结果</NButton>
                </template>
                {{ saveConfirmText }}
              </NPopconfirm>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.order-review-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border: 1px solid #e5e7eb;
  border-bottom: 0;
  border-radius: 8px 8px 0 0;
  background-color: #f7f8fa;
}

.order-review-bar + .suggestion-card {
  border-radius: 0 0 8px 8px;
}

.report-content {
  max-height: 480px;
  padding: 12px 14px;
  overflow: auto;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background-color: #fff;
  font-size: 13px;
  line-height: 1.7;
  color: #374151;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.dark .order-review-bar {
  border-color: #3a3a3a;
  background-color: #242429;
}

.dark .report-content {
  border-color: #3a3a3a;
  background-color: #18181c;
  color: #d4d4d4;
}
</style>
