<script setup lang="ts">
import { useRouterPush } from '@/hooks/common/router';

const { routerPushByKey } = useRouterPush();

const features = [
  {
    key: 'order_list',
    title: '订单列表',
    tag: '订单与会话',
    description: '按订单号、国家、城市、大楼、房型和创建日期筛选订单，查看订单关联的私聊、群聊消息与历史归档。',
    points: ['订单号精确查询', '消息连续滚动加载', '引用链接直接定位原消息'],
    action: '进入订单列表'
  },
  {
    key: 'analysis_search',
    title: '销售建议检索',
    tag: '销售建议',
    description: '按销售阶段、建议类型和房源范围查找经过人工审核的真实销售经验，查看推进思路并直接复制话术。',
    points: ['多条件组合筛选', '覆盖不同销售阶段与角色', '仅展示审核通过且证据有效的建议'],
    action: '进入销售建议检索'
  },
  {
    key: 'analysis_review',
    title: '销售建议审核',
    tag: '销售建议',
    description: '审核 AI 从订单复盘中提炼的销售建议，核对材料范围与完整复盘报告，审核通过后才会进入检索。',
    points: ['待审核建议队列', '按整单提交审核结果', '查看证据材料与复盘报告'],
    action: '进入销售建议审核'
  }
] as const;
</script>

<template>
  <div class="home-page">
    <NCard :bordered="false" class="mb-16px">
      <div class="flex flex-wrap items-start justify-between gap-16px">
        <div class="min-w-0 flex-1">
          <div class="mb-8px text-13px font-500 text-primary">AWEHOME ADMIN</div>
          <h1 class="m-0 text-24px font-600">Awehome 管理系统</h1>
          <p class="mb-0 mt-10px max-w-720px text-14px line-height-7 text-gray-500">
            面向租房顾问与运营团队的内部工作台，集中处理订单会话查询与销售建议审核。
          </p>
        </div>
        <div class="flex flex-wrap gap-8px">
          <NTag type="primary" round>订单会话</NTag>
          <NTag type="success" round>销售建议</NTag>
        </div>
      </div>
    </NCard>

    <NGrid :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
      <NGi v-for="feature in features" :key="feature.key" span="24 m:8">
        <NCard :bordered="false" class="feature-card">
          <div class="flex flex-1 flex-col">
            <div class="flex items-center justify-between gap-8px">
              <h2 class="m-0 text-18px font-600">{{ feature.title }}</h2>
              <NTag size="small" :bordered="false" type="info">{{ feature.tag }}</NTag>
            </div>
            <p class="mb-0 mt-10px text-14px line-height-6 text-gray-500">{{ feature.description }}</p>
            <ul class="mb-0 mt-12px pl-18px text-13px line-height-6 text-gray-600">
              <li v-for="point in feature.points" :key="point">{{ point }}</li>
            </ul>
            <div class="mt-auto pt-16px">
              <NButton type="primary" secondary @click="routerPushByKey(feature.key)">
                {{ feature.action }}
              </NButton>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <NCard :bordered="false" class="mt-16px">
      <template #header>
        <span class="text-15px font-600">使用提示</span>
      </template>
      <ul class="mb-0 pl-18px text-14px line-height-7 text-gray-500">
        <li>在订单列表输入完整订单号可直接定位订单，再点开订单查看关联的私聊、群聊与归档。</li>
        <li>会话消息按时间顺序展示，向下滑动查看更早的历史消息，向上滑动回到最新消息。</li>
        <li>销售建议需经审核通过且证据有效，才会出现在“销售建议检索”的已发布列表中。</li>
      </ul>
    </NCard>
  </div>
</template>

<style scoped>
.feature-card {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.feature-card :deep(.n-card__content) {
  display: flex;
  flex: 1;
  flex-direction: column;
}
</style>
