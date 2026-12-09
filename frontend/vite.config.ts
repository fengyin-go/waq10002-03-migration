import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// 各页面从本地数据服务读取记录，入口位于 src/api/local-service.ts。
//
// base 使用相对路径：同一份生产包既可以部署在域名根目录（/），也可以整包放到
// 北站站点目录（/depots/north/inspection/）。构建后的 HTML 与资源引用全部是
// 相对路径，运行时再由 src/router/base.ts 与图册页按自身位置反推站点目录，
// 保证页面、脚本与剖面资源请求都不离开当前站点目录。
export default defineConfig({
  // 允许通过环境变量覆盖（例如 CI 中显式指定绝对 base），默认相对 base。
  base: process.env.VITE_BASE ?? './',
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    // 关掉自动打开页面：起服务时只打印地址，不拉起浏览器
    open: false,
    strictPort: false,
  },
  build: {
    outDir: 'dist',
    rollupOptions: { input: { app: 'index.html', desk: 'desk.html' } },
    sourcemap: false,
  },
})
