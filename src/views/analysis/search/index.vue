<script setup lang="ts">
import { reactive, ref } from 'vue';
import { fetchPublishedSuggestions } from '@/service/api';
import {
  KIND_OPTIONS,
  LIMIT_OPTIONS,
  ROLE_OPTIONS,
  STAGE_OPTIONS,
  createEmptySuggestionFilters,
  toSuggestionFilters
} from '../shared';
import type { SuggestionFilterForm } from '../shared';
import SuggestionCard from '../modules/suggestion-card.vue';

defineOptions({
  name: 'AnalysisSearch'
});

const filters = reactive<SuggestionFilterForm>(createEmptySuggestionFilters());

const limit = ref(20);

const suggestions = ref<Api.Analysis.PublishedSuggestion[]>([]);

const loading = ref(false);

const hasLoaded = ref(false);

const loadFailed = ref(false);

let requestId = 0;

async function loadSuggestions() {
  const currentRequestId = ++requestId;

  loading.value = true;
  loadFailed.value = false;

  const { data, error } = await fetchPublishedSuggestions({
    ...toSuggestionFilters(filters),
    limit: limit.value
  });

  if (currentRequestId !== requestId) return;

  loading.value = false;
  hasLoaded.value = true;

  if (error) {
    suggestions.value = [];
    loadFailed.value = true;
    return;
  }

  suggestions.value = data.items;
}

function resetFilters() {
  Object.assign(filters, createEmptySuggestionFilters());
  limit.value = 20;

  loadSuggestions();
}

loadSuggestions();
</script>

<template>
  <div class="analysis-page">
    <NCard :bordered="false" class="card-wrapper mb-16px">
      <h2 class="m-0 text-20px font-600">销售建议检索</h2>
      <p class="mb-0 mt-6px text-14px line-height-6 text-gray-500">
        按销售阶段、建议类型和房源范围查找经过人工审核的真实销售经验。每条建议都可以直接复制话术，也可以继续展开查看推进思路与回应分支。
      </p>
      <NAlert type="warning" :bordered="false" class="mt-16px">
        这里仅展示人工审核通过且证据仍有效的 AI 建议，历史报价、库存、政策须重新核实。
      </NAlert>

      <NForm :show-feedback="false" label-placement="left" class="mt-16px flex flex-wrap gap-12px">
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
            <NButton type="primary" :loading="loading" @click="loadSuggestions">检索</NButton>
            <NButton @click="resetFilters">重置</NButton>
          </NSpace>
        </NFormItem>
      </NForm>
    </NCard>

    <NCard :bordered="false" class="card-wrapper">
      <template #header>
        <div class="flex flex-wrap items-center justify-between gap-12px">
          <div class="flex items-center gap-8px">
            <strong class="text-16px">已发布建议</strong>
            <NTag v-if="hasLoaded" size="small" round>{{ suggestions.length }} 条</NTag>
          </div>
          <NButton size="small" :loading="loading" @click="loadSuggestions">刷新结果</NButton>
        </div>
      </template>

      <div v-if="loading && !suggestions.length" class="flex justify-center py-48px">
        <NSpin size="large" />
      </div>
      <NAlert v-else-if="loadFailed" type="error" :bordered="false">建议检索失败，请稍后重试。</NAlert>
      <NEmpty v-else-if="hasLoaded && !suggestions.length" description="暂无符合条件的已发布建议" class="py-32px" />
      <NSpace v-else vertical size="large">
        <SuggestionCard
          v-for="(item, index) in suggestions"
          :key="`${item.kind}-${item.title}-${index}`"
          :suggestion="item"
        />
      </NSpace>
    </NCard>
  </div>
</template>

<style scoped>
.analysis-page {
  min-width: 0;
}
</style>
