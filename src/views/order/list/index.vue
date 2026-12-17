<script setup lang="ts">
import { h, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NButton } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchOrders } from '@/service/api';
import ConversationDrawer from './modules/conversation-drawer.vue';

interface OrderQuery {
  order_number: string;
  country: string[];
  city: string;
  housing_name: string;
  house_name: string;
}

const orders = ref<Api.Order.Record[]>([]);

// 每页的游标，null 为第一页
const orderCursors = ref<(string | null)[]>([null]);

const orderPage = ref(0);

const hasMore = ref(false);

const query = reactive<OrderQuery>({ order_number: '', country: [], city: '', housing_name: '', house_name: '' });

const dateRange = ref<[string, string] | null>(null);

const drawerShow = ref(false);

const drawerOrderNumber = ref('');

const countryOptions = [
  { label: '英国 (uk)', value: 'uk' },
  { label: '澳洲 (au)', value: 'au' }
];

// 引用链接：/order/list?order=…&type=private&chat=…&at=…&seq=…&source=…&job=…
const route = useRoute();

const deepLink = ref<Api.Conversation.DeepLink | null>(null);

if (route.query.order && route.query.chat) {
  const source = String(route.query.source);

  deepLink.value = {
    type: route.query.type === 'group' ? 'group' : 'private',
    chatId: String(route.query.chat),
    // 链接被转述时冒号可能变成全角 `：`，后端解析不了时间
    at: String(route.query.at ?? '').replaceAll('：', ':'),
    seq: Number(route.query.seq),
    source: source === 'archive' || source === 'synced' ? source : 'live',
    job: route.query.job ? String(route.query.job) : undefined
  };
  drawerOrderNumber.value = String(route.query.order);
  drawerShow.value = true;
}

function openDrawer(orderNumber: string) {
  deepLink.value = null;
  drawerOrderNumber.value = orderNumber;
  drawerShow.value = true;
}

const columns: DataTableColumns<Api.Order.Record> = [
  {
    title: '订单号',
    key: 'order_number',
    render: row =>
      h(
        NButton,
        { text: true, type: 'primary', onClick: () => openDrawer(row.order_number) },
        { default: () => row.order_number }
      )
  },
  { title: '国家', key: 'country_name' },
  { title: '城市', key: 'city_name' },
  { title: '大楼', key: 'housing_name' },
  { title: '房型', key: 'house_name' },
  { title: '创建时间', key: 'created_at', render: row => row.created_at.split('.')[0] }
];

function getParams(): Api.Order.Query {
  return {
    order_number: query.order_number.trim() || undefined,
    country: query.country.length ? query.country : undefined,
    city: query.city || undefined,
    housing_name: query.housing_name || undefined,
    house_name: query.house_name || undefined,
    start_date: dateRange.value?.[0],
    end_date: dateRange.value?.[1]
  };
}

async function loadOrders() {
  const { data, error } = await fetchOrders({
    ...getParams(),
    limit: 50,
    cursor: orderCursors.value[orderPage.value] ?? undefined
  });

  if (error) return;

  orders.value = data.items;
  hasMore.value = data.has_more;

  if (data.has_more && orderCursors.value.length === orderPage.value + 1) {
    orderCursors.value.push(data.next_cursor);
  }
}

function prevPage() {
  if (orderPage.value > 0) {
    orderPage.value -= 1;

    loadOrders();
  }
}

function nextPage() {
  if (hasMore.value) {
    orderPage.value += 1;

    loadOrders();
  }
}

function search() {
  orderCursors.value = [null];
  orderPage.value = 0;

  loadOrders();
}

function resetQuery() {
  query.order_number = '';
  query.country = [];
  query.city = '';
  query.housing_name = '';
  query.house_name = '';
  dateRange.value = null;

  search();
}

loadOrders();
</script>

<template>
  <NCard :bordered="false" class="card-wrapper">
    <NForm :show-feedback="false" label-placement="left" class="mb-16px flex flex-wrap gap-12px">
      <NFormItem label="订单号">
        <NInput
          v-model:value="query.order_number"
          class="w-200px"
          placeholder="完整订单号"
          clearable
          @keyup.enter="search"
        />
      </NFormItem>
      <NFormItem label="国家">
        <NSelect v-model:value="query.country" :options="countryOptions" multiple class="w-220px" />
      </NFormItem>
      <NFormItem label="城市">
        <NInput v-model:value="query.city" class="w-160px" placeholder="如 London" />
      </NFormItem>
      <NFormItem label="大楼">
        <NInput v-model:value="query.housing_name" class="w-200px" placeholder="大楼全名" />
      </NFormItem>
      <NFormItem label="房型">
        <NInput v-model:value="query.house_name" class="w-160px" placeholder="房型全名" />
      </NFormItem>
      <NFormItem label="创建日期">
        <NDatePicker v-model:formatted-value="dateRange" type="daterange" value-format="yyyy-MM-dd" class="w-260px" />
      </NFormItem>
      <NFormItem>
        <NSpace>
          <NButton type="primary" @click="search">查询</NButton>
          <NButton @click="resetQuery">重置</NButton>
        </NSpace>
      </NFormItem>
    </NForm>
    <NDataTable :data="orders" :columns="columns" :row-key="row => row.order_id" />
    <NSpace justify="space-between" align="center" class="mt-12px">
      <NButton :disabled="orderPage === 0" @click="prevPage">上一页</NButton>
      <span>第 {{ orderPage + 1 }} 页</span>
      <NButton :disabled="!hasMore" @click="nextPage">下一页</NButton>
    </NSpace>
    <ConversationDrawer v-model:show="drawerShow" v-model:order-number="drawerOrderNumber" :deep-link="deepLink" />
  </NCard>
</template>

<style scoped></style>
