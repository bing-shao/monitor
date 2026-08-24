import { createRouter, createWebHashHistory } from 'vue-router';

const routes = [
  { path: '/', redirect: '/overview' },
  { path: '/overview', name: 'overview', component: () => import('../views/Overview.vue'), meta: { title: '总览' } },
  { path: '/errors', name: 'errors', component: () => import('../views/Errors.vue'), meta: { title: '错误监控' } },
  { path: '/errors/:id', name: 'error-detail', component: () => import('../views/ErrorDetail.vue'), meta: { title: '错误详情' } },
  { path: '/performance', name: 'performance', component: () => import('../views/Performance.vue'), meta: { title: '性能监控' } },
  { path: '/users', name: 'users', component: () => import('../views/Users.vue'), meta: { title: '用户行为' } },
  { path: '/network', name: 'network', component: () => import('../views/Network.vue'), meta: { title: '网络请求' } },
  { path: '/pages', name: 'pages', component: () => import('../views/Pages.vue'), meta: { title: '页面分析' } },
];

const router = createRouter({
  history: createWebHashHistory(),
  routes,
});

router.afterEach((to) => {
  document.title = `${String(to.meta.title || '')} - 前端监控平台`;
});

export default router;
