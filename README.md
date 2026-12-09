# 管线巡检台

巡检班组沿管线路线记录隐患点，按区段核对巡检完成状态。

界面使用 Vue 3 + Vite + TypeScript。业务数据由
`frontend/src/data/` 下的本地数据层提供：首次打开用示例数据播种，之后的登记、筛选与状态流转
结果都持久化在浏览器 `localStorage` 里，刷新或重开浏览器都还在。dev server 已关掉自动打开页面，
启动后按终端打印的地址手工打开。

## 目录结构

```text
.
├── frontend/                 Vue 3 + Vite + TypeScript 前端（唯一运行单元）
│   ├── desk.html             路线图册 MPA 入口（相对 base，可随包部署到任意站点目录）
│   ├── src/views/WorkbenchView.vue|tsx  全部模块共享工作台（含巡检剖面核对列与详情快照）
│   ├── src/atlas/            图册控制器、版本目录、按需加载器、版本剖面数据、核对凭证存储
│   ├── src/router/           路由 base 随部署站点目录运行时解析
│   ├── src/runtime/base.ts   站点目录/图册地址与 base 反推
│   ├── src/domain/           每个模块独立数据计算与状态逻辑（patrol 含剖面确认闸门）
│   ├── src/api/local-service.ts   本地数据服务：列表、筛选、动作流转、导出
│   ├── src/data/             模块元数据 / 示例数据 / localStorage 持久化
│   └── vite.config.ts        dev server 配置（open: false，无 /api 代理，base: './'）
├── .gitignore
└── docker-compose.yml
```

## 启动

```bash
cd frontend
npm ci
npm run dev
```

前端默认监听 `http://127.0.0.1:5173/`，dev server 不会自动打开浏览器，需要自己访问。

生产构建：

```bash
cd frontend
npm run build
```

## 站点目录与北站迁移（根目录 + /depots/north/inspection 双部署）

巡检工作台（`index.html` + Vue 应用）与路线图册（`desk.html`）使用同一套生产包，
构建时 `vite.config.ts` 的 `base` 为相对路径 `./`，因此**同一份 `dist/` 可以整包放到任意站点目录**：

```text
站点根（域名根目录部署）：
  /index.html                 工作台
  /desk.html                  路线图册
  /assets/app-*.js            工作台资源（相对引用）
  /assets/beiling-v1-*.js    北岭剖面 V1 懒加载资源
  /assets/beiling-v2-*.js    北岭剖面 V2 懒加载资源

北站目录部署（/depots/north/inspection）：
  /depots/north/inspection/index.html
  /depots/north/inspection/desk.html
  /depots/north/inspection/assets/...
```

- 工作台路由 base 在运行时从入口 chunk 的 URL（`<站点目录>/assets/app-*.js`）反推，
  所以直达 `https://host/depots/north/inspection/repair`（维修登记书签/深链）会正确挂载并显示
  「维修登记」标题；刷新同样可用。
- `index.html` 顶部「查阅路线图册」链接与图册页「返回工作台」链接都是站点目录内的相对地址；
  工作台巡检路线每行还有「查阅路线图册」入口，携带 `route / recordId / version / back` 上下文。
  页面、脚本与剖面请求都不会离开当前站点目录。
- 域名根目录与北站目录分别部署（同一份包复制两份，或分别以不同 base 构建）后，
  维修登记、图册往返和已保存的 `desk.html?...` 公开地址均可用。
- 静态服务器对无扩展名的 SPA 深链需要回退到对应部署目录的 `index.html`
  （对带扩展名但缺失的资源仍返回 404）。

## 路线图册版本与巡检确认闭环

- 图册打开时只加载外壳与版本元数据，**不下载剖面读数**；点击「查看沿线剖面」才按所选版本
  动态导入对应 chunk（`src/atlas/profiles/<路线>-<版本>.ts`），只加载当次版本所需内容。
- 北岭步道（`beiling`）有两个版本：V1 东谷终点 **127 米**（旧版读数），
  V2 东谷终点 **172 米**（当前发布，前两段不变）；西沟步道（`xigou`）是另一条完整三段路线。
  剖面结果始终展示版本徽标、版本号/发布日期与连续的三段文本
  （如「东谷：351 至 172 米」）和 `东谷终点：172 米`，巡检员可分清本次看到的版本。
- 已打开的图册遇到发布切换、所选版本 chunk 加载失败时，剖面区显示错误与恢复入口
  （重试同版本 / 查看当前发布版本 / 重新打开本站图册 / 返回工作台），不会留下空白。
- 从「待确认」的北岭巡检记录（seed `patrol` id=4，`图册路线=beiling`）进入图册并完整查看
  三段剖面后，图册把核对凭证写入 `localStorage` 键 `pipeline-patrol:profile-receipts`。
  回巡检路线点「确认记录」时，`src/domain/patrol.ts` 的 `guardAction` 强制校验：
  必须拿到完整三段、且凭证路线与该记录关联路线一致；缺剖面或来自另一条路线（如西沟）时
  动作返回失败，记录保持「待确认」。
- 确认成功后，版本号、版本说明、东谷终点与三段读数作为 `profileCheck` 快照固化到该巡检行
  （随 `pipeline-patrol:entries` 持久化）。列表的「剖面核对」列与「查看核对」详情弹窗可重开核对；
  之后再打开新版图册只会更新最新凭证，**不会改写已确认记录的快照读数**。

## 业务模块

| 模块 | 目录 | 业务对象 | 主要字段 |
| --- | --- | --- | --- |
| 管线区段 | `segment` | 管线区段 | 区段编号、起点桩号、终点桩号 |
| 巡检路线 | `patrol` | 巡检路线 | 路线名称、覆盖区段、巡检频次 |
| 隐患记录 | `finding` | 隐患记录 | 隐患类型、发现时刻、所在桩号 |
| 泄漏检测 | `leak` | 泄漏检测 | 检测方式、浓度读数、检测时刻 |
| 压力记录 | `pressure` | 压力记录 | 压力数值、记录桩号、记录时刻 |
| 腐蚀评估 | `corrosion` | 腐蚀评估 | 评估位置、腐蚀等级、检测方法 |
| 维修登记 | `repair` | 维修登记 | 维修编号、维修内容、下达时刻 |
| 阴极保护 | `cathodic` | 阴极保护 | 保护点位、电位读数、测量时刻 |
| 阀门台账 | `valve` | 阀门台账 | 阀门编号、开关状态、所在桩号 |
| 标志桩 | `marker` | 标志桩 | 桩号名称、桩体类型、埋设位置 |
| 穿越记录 | `crossing` | 穿越记录 | 穿越类型、穿越位置、防护措施 |
| 廊道巡查 | `rightofway` | 廊道巡查 | 巡查段落、侵占类型、发现时刻 |
| 涂层检测 | `coating` | 涂层检测 | 检测段落、涂层类型、破损程度 |
| 清管记录 | `pigging` | 清管记录 | 清管器编号、收发站名称、运行时刻 |
| 应急演练 | `drill` | 应急演练 | 演练主题、参与班组、演练日期 |
| 作业许可 | `permit` | 作业许可 | 许可编号、作业内容、有效期至 |
| 承包商日志 | `contractor` | 承包商日志 | 承包商名称、工作内容、施工日期 |
| 班组交接 | `turnover` | 班组交接 | 交班人员、接班人员、交接地点 |

## 约定

- 所有模块共享 `frontend/src/views/WorkbenchView.vue|tsx`，读写统一走
  `frontend/src/api/local-service.ts`。
- 字段、状态、动作与流转目标集中在 `frontend/src/data/modules.ts`；示例数据在
  `frontend/src/data/seed.ts`。
- 状态流转由 `local-service.ts` 统一落盘，模块级字段校验和动作规则在
  `frontend/src/domain/<模块>.ts`，共享页面不写业务判断。
- 想回到初始数据：清掉浏览器里 `pipeline-patrol:entries` 这一项，或调用 `resetModule(模块)`。
