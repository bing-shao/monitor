import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5175,
     open: true, // 自动打开浏览器
    proxy: {
      // 开发环境将 /api 代理到数据接收服务
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/report': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
