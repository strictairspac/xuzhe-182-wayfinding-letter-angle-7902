# 路字制牌组·侧视字高复核

路字制牌组的两名打样员在山脚公共步道试装方向牌。箭头旁的汉字沿侧边接近时会缩窄，单看字高样张会漏掉细笔画，现场量的距离还常被混作正视距。工地人员给出首次可见位置与视线方向，制牌师用复核结果标记需加粗的版面。

## 业务模块

1. 样牌桌
2. 路口测点
3. 侧视验字
4. 制牌交样
5. 演算对照

核心数据包括 样牌试装点、角尺寸门槛、制版复核签样。

## 浏览器计算

输入首次读牌点到牌面的直线距离、视线偏角、字高与最窄竖笔宽。假设牌面竖直且眼睛与牌中心近似同高，字高不受水平偏转压缩，竖笔横向表观宽乘横偏角余弦。以 2 × atan(投影尺寸 / 2视距) 换算角分。门槛为本次印样的内部比较标准。

预置方案和演示资料由 `src/domain/` 提供。记录、演算快照和交接凭证存入当前站点的浏览器存储。每次演算保存输入名称、参数和结果，已有签发记录可随结果导出 JSON。首次打开时装载样例，刷新时保留浏览器状态。

## 多标签页并发与记录保全

同一台电脑的两个标签页通过 `storage` 事件互相同步，状态写入采用结构化合并（`src/core/merge.ts`）：

- **演算与签发是 append-only 事件**：按 id 取并集，录入员在签发后才保存复测时，原签发与最新复测同时保留，任何一边都不丢记录。
- **测点记录带版本号**：保存时做乐观并发校验，编辑期间该记录已被另一标签页更新则拒绝覆盖并提示重新打开；同版本竞争按 `updatedAt` 后写胜出（LWW）。
- **删除带墓碑**：记录删除版本号，避免另一标签页的旧副本让记录“删后复活”。
- **角色独立存储**：演示身份只影响本标签页权限，不会把另一标签页的身份弹回。
- 从点“保存记录”到已打开的交样页刷新开印决定，链路为同源 `storage` 事件 → 合并 → Pinia 浅层响应式更新，无网络往返；`npm test` 内含 500ms 预算的传播时延测试。

## 开印资格与底版决定（`src/domain/print.ts`）

- 每面牌同时满足字高视角与最细竖笔视角门槛才有资格开印；任一项不达标即停印整改。
- **共用底版**（冷杉岔口与北坡回弯共用 `P-FB`）须各面全部达标才能同版一次印完。
- 共用底版停印但其中仍有达标面牌时，按测点顺序占用备用底版（车间常备 1 张）单独开印，并保留原共用底版，待整改复核后同版补印；备用底版用尽则标记缺口、不强行开印。
- 复核员签发时，开印决定（每面牌视角、达标结论、底版安排、备用底版用量、理由）随交接说明**冻结进原单**；制牌交样页同时展示冻结原单与按原单门槛对最新测点的实时复核，导出 JSON 两份结论都在。

## 自动化测试

```sh
npm test     # node:test：领域判定、并发合并、400 次演算、500ms 时延、v1 迁移
npm run replay  # 题面剧本回放：23°→75° 晚保存、原签发保留、北坡回弯备用底版开印
```

测试用内存持久总线（`tests/helpers/memory-transport.ts`）模拟多标签页，不依赖浏览器；Node 22 的 strip-types 配合 `tests/helpers/ts-loader.mjs` 直接运行 TypeScript。

## 使用方式

```sh
docker compose up -d --build --wait
```

访问 http://localhost:18911。可在命令前添加 `FRONTEND_PORT=其他端口`。容器运行生产版静态页面，NGINX 对前端路由做回落。结束使用后执行 `docker compose down`。

本地开发使用 Node.js 22.23.4。执行 `npm ci` 和 `npm run dev`，生产构建执行 `npm run build`。

| 演示身份 | 录入记录 | 运行演算 | 签发 | 导出签发凭证 |
|---|---|---|---|---|
| 录入员 | 是 | 是 | 否 | 是 |
| 复核员 | 否 | 是 | 是 | 是 |
| 访客 | 否 | 否 | 否 | 否 |

这些身份用于离线演示流程和页面权限。同一浏览器站点上的人可通过页面切换身份，生产部署需要另行引入身份验证才能强制实施访问控制。

## 业务演练

1. 08:40 到冷杉岔口记录首次可见点。
2. 用卷尺确认字高和细竖笔宽，记录牌面正向偏角。
3. 在路口测点中按林径分组找到样牌。
4. 跑一次晴天常规试样，核对角分和侧视折减。
5. 改用远端提前读牌计划，查看需加粗的版面。
6. 签发复核单，把建议线宽发给制牌师。

## 技术栈

Vue 3.5.47, Vue Router 5.6.1, Pinia 4.1.0, Element Plus 2.14.9, Vite 8.4.1, TypeScript 6.0.3, Node.js 22.23.4, Web Storage, NGINX, Docker Compose

## 目录结构

```text
src/                         浏览器端应用
  main.ts                    挂载 Vue、Pinia、路由和 Element Plus 组件
  Shell.vue                  全局导航与演示身份切换
  router.ts                  五个业务页面的路由与默认跳转
  store.ts                   Pinia 工作区状态与更新订阅
  library.ts                 Element Plus 按钮与状态标签封装
  library-components.d.ts    全局组件的模板类型声明
  domain/                    本项目的业务数据和计算
    records.ts               「路口测点」的录入字段、底版归属与初始样例
    controls.ts              「侧视验字」的参数与对比方案
    analysis.ts              按最近可读点的视距和斜视投影校验最窄笔画的角尺寸，产出演算输入快照
    print.ts                 每面牌达标判定、共用/备用底版安排与整张开印决定
  pages/                     路由页面
    Overview.vue             「样牌桌」的示例图与当前进度
    Records.vue              「路口测点」的维护、检索和分组筛选
    Workbench.vue            「侧视验字」的参数调整、选样与复核结果
    Handoff.vue              「制牌交样」的历史、签发与凭证下载
    Compare.vue              「演算对照」对照两次演算的参数、输入、指标和发现
  components/                跨页面的界面组件
    FieldInput.vue           按字段类型显示数值、文本或选项输入
    MetricsStrip.vue         显示关键指标及读数口径
    PlotPanel.vue            把计算结果绘制成条形图或几何图
    RecordEditor.vue         编辑记录与确认删除
    RecordTable.vue          显示业务明细并进入编辑
    ResultPanel.vue          组织计算结论、指标、图表与逐项发现
    PrintPlanPanel.vue       每面牌视角/达标结论与底版安排（冻结原单或实时复核）
    ScenarioPicker.vue       切换业务预设
    SectionHead.vue          统一页面标题与操作区
  core/                      共享数据模型与本地工作流
    types.ts                 录入记录、计算结果、快照、签发、开印计划与身份类型
    fresh-state.ts           初始工作区状态
    workspace.ts             项目信息、路由路径、角色权限与数字显示
    state.ts                 记录更新、演算与交接签发的协调层（乐观版本号、惰性单例）
    merge.ts                 多标签页状态合并：append-only 并集、LWW 与删除墓碑
    storage.ts               站点隔离存储、v1→v2 迁移、角色键与读写保护
    validation.ts            字段范围、选项和输入转换规则
    records.ts               记录查找、分组与选样
    exports.ts               创建和下载交接 JSON（含冻结原单与当前复核）
tests/                       node:test 自动化测试与内存多标签页总线
  domain.test.ts             视角口径、达标判定与底版开印决定
  merge.test.ts              并发合并、LWW、墓碑与幂等
  concurrency.test.ts        题面剧本、乐观并发、交叉保存与权限
  runs-400.test.ts           400 次晴天常规样与最后一次签发
  latency.test.ts            保存→交样页刷新的 500ms 传播时延预算
  migration.test.ts          v1 存储迁移
  scenario-replay.ts         题面完整剧本手工回放
  helpers/                   TS loader 与内存持久总线
  styles/                    界面样式
    base.css                 配色、字体、表单元素与通用样式
    layout.css               导航、页面栅格和响应式布局
    results.css              指标、分析图和复核结果的样式
brief.json                   场景信息、页面标题、主题色与演示流程
index.html                   Vite 应用入口文档
package.json                 运行脚本与锁定的直接依赖
package-lock.json            npm ci 使用的完整依赖锁
vite.config.ts               Vue 插件及生产构建配置
tsconfig.json                TypeScript 和 Vue 模板类型检查配置
Dockerfile                   Node.js 构建与 NGINX 静态发布
compose.yaml                 前端服务、监听端口与健康检查
nginx.conf                   静态资源缓存、健康检查和前端路由回落
.env.example                 前端端口 FRONTEND_PORT 的配置样例
.dockerignore                排除依赖、日志和本地构建目录
.gitignore                   排除本地开发产物与环境文件
```
