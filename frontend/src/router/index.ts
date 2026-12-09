import { createRouter, createWebHistory } from 'vue-router'

import Overview from '@/views/Overview.vue'
import WorkbenchView from '@/views/WorkbenchView.vue'
import { resolveSiteBase } from '@/runtime/base'

const router = createRouter({
  // 部署在子目录（如 /depots/north/inspection）时，路由 base 跟随实际站点目录，
  // 深链直达 /depots/north/inspection/repair 也能正确解析到维修登记。
  history: createWebHistory(resolveSiteBase()),
  routes: [
    { path: '/', name: 'overview', component: Overview },
    { path: '/:moduleKey', name: 'module', component: WorkbenchView, props: true },
    // 未知路径回到当前站点的运营概览，避免子目录深链落到空白页。
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

export default router
