<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { api, type ErrorItem } from '../api';

const router = useRouter();
const list = ref<ErrorItem[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 20;
const keyword = ref('');
const loading = ref(false);
const error = ref('');

const typeLabel: Record<string, { text: string; cls: string }> = {
  js_error: { text: 'JS错误', cls: 'danger' },
  promise_error: { text: 'Promise', cls: 'warning' },
  resource_error: { text: '资源错误', cls: 'warning' },
  vue_error: { text: 'Vue错误', cls: 'danger' },
  white_screen: { text: '白屏', cls: 'danger' },
};

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const res = await api.errors({ page: page.value, pageSize, keyword: keyword.value || undefined });
    list.value = res.list;
    total.value = res.total;
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
}

function search() {
  page.value = 1;
  load();
}

function resolveItem(item: ErrorItem) {
  api.resolveError(item._id).then(() => {
    item.resolved = true;
  });
}

watch(page, load);
onMounted(load);

function fmtTime(t?: number) {
  if (!t) return '--';
  return new Date(t).toLocaleString('zh-CN', { hour12: false });
}
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h2>错误监控</h2>
        <div class="sub">共 {{ total }} 条错误 · 点击行查看详情与用户行为栈</div>
      </div>
      <div class="row gap-8">
        <input v-model="keyword" class="input" placeholder="搜索错误信息 / 页面 / 组件" style="width: 260px" @keyup.enter="search" />
        <button class="btn btn-primary" @click="search">搜索</button>
      </div>
    </div>

    <div v-if="error" class="card"><div class="text-danger">{{ error }}</div></div>

    <div class="card" v-else>
      <table class="table">
        <thead>
          <tr>
            <th>类型</th>
            <th>错误信息</th>
            <th>页面</th>
            <th>用户</th>
            <th>设备</th>
            <th>时间</th>
            <th>状态</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in list" :key="item._id" style="cursor: pointer" @click="router.push(`/errors/${item._id}`)">
            <td>
              <span class="badge" :class="typeLabel[item.type]?.cls || 'dim'">{{ typeLabel[item.type]?.text || item.type }}</span>
            </td>
            <td class="text-ellipsis" style="max-width: 320px" :title="item.message">{{ item.message }}</td>
            <td class="text-ellipsis" style="max-width: 200px" :title="item.pageUrl">{{ item.pageUrl }}</td>
            <td>{{ item.userId || '--' }}</td>
            <td class="text-dim">{{ item.device?.browser || '--' }}</td>
            <td class="text-dim">{{ fmtTime(item.time) }}</td>
            <td>
              <span class="badge" :class="item.resolved ? 'success' : 'danger'">
                {{ item.resolved ? '已处理' : '未处理' }}
              </span>
            </td>
            <td>
              <button class="btn" @click.stop="resolveItem(item)" :disabled="item.resolved">处理</button>
            </td>
          </tr>
          <tr v-if="!loading && list.length === 0">
            <td colspan="8"><div class="empty">暂无错误数据</div></td>
          </tr>
        </tbody>
      </table>

      <div class="pagination">
        <button class="btn" :disabled="page <= 1" @click="page--">上一页</button>
        <span>第 {{ page }} 页 / 共 {{ Math.max(1, Math.ceil(total / pageSize)) }} 页（{{ total }} 条）</span>
        <button class="btn" :disabled="page * pageSize >= total" @click="page++">下一页</button>
      </div>
    </div>
  </div>
</template>
