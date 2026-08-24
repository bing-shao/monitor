import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5174,
    open: true, // 自动打开浏览器
    proxy: {
      // 演示页内的接口调用与上报都代理到本地数据服务
      '/api': { target: 'http://localhost:3001', changeOrigin: true },
      '/report': { target: 'http://localhost:3001', changeOrigin: true },
    },
  },
});
