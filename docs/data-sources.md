# 本机数据源汇总（worldmonitor finance 接入）

盘点时间：2026-12-17。结论先行：本地真正可用的是静态 JSON 路径（`public/data/`）；worldmonitor 的 RPC 服务（`src/services/*`，336 个）依赖 `/api/*` serverless 函数，vite dev 下 404；tradinghot 的公开 API 接口层可用但数据层为空（未 seed 信源、未开启采集）。

## TGB（F:/projects/tgb-scraper，data/hot 快照 parquet）

统一 schema：title/text/created_at/source/board + 数值列（close/ratio/amount/volume/change）。绝大多数板块数值列全 0.0、change 空字符串——只有行序排名可用，面板条形明示"仅表示排名"。

| 板块 | 行数 | 新鲜度 | 数值可用性 | 接入 |
|---|---|---|---|---|
| cn-ths-hot-rank 同花顺热榜 | 50 | 2026-11-29 | 仅排名 | ✅ thsHotRank×20 |
| cn-eastmoney-money-flow 东财资金流 | 50 | 2026-11-29 | 仅排名 | ✅ moneyFlow×20 |
| cn-eastmoney-longhu 龙虎榜 | 66 | 2026-11-27 | 仅排名 | ✅ longhu×12 |
| cn-eastmoney-announcement 公告 | 50 | 2026-11-30 | 仅排名 | ✅ announcements×12 |
| cn-eastmoney-kuaixun 快讯 | 149 | 2026-12-06 20:43 | 仅排名（时间线） | ✅ kuaixun×10 |
| cn-sina-finance-roll 新浪财经快讯 | 150 | 2026-12-06 15:38 | 仅时间线（有 published_at 等扩展列） | ✅ sinaFinanceRoll×12 |
| cn-toutiao-hot 今日头条热榜 | 50 | 2026-11-29 | 仅排名 | ✅ toutiaoHot×12 |
| cn-sina-rolling 新浪滚动 | 53 | 2026-11-29 | 仅排名 | ✅ sinaRolling×12 |
| cn-eastmoney-holders 股东变动 | 459 | 2026-09-30 | ratio/change/hold_num 真实非零（change 为股数变化字符串） | ✅ holders×12（按 \|ratio\| 排序，meta 显示持股与变化） |
| cn-eastmoney-us-kline 美股 K 线 | 1500 | 2026-11-27 | close/volume 真实（change 空，title 为日期） | ✅ usKline×3 系列（按 ticker 分组近 60 日收盘折线） |
| cn-eastmoney-kline A股 K 线 | 500 | 2026-11-27 | 数值全 0 | ❌ 不接入 |
| cn-eastmoney-northbound 北向 | 20 | 2026-11-29 | title 只是时刻，数值全 0 | ❌ 不接入 |
| cn-xiaohongshu-asset-search | 0 | — | 空 | ❌ |

主仓（未接入本面板）：`data/parquet`（board=bbs/doc/jinghua/news/shenghuoba/zongban，38492 文件）、`data/prepared`（按月 2007-11 起）、`data/news-roll`、`data/index/*`、`labels_news.parquet`、`heat.parquet`，及大型 sqlite（pipeline 6.8GB、acquisition-cache 3.4GB 等）。接入方式：运行 `tgb-scraper/export_worldmonitor_hot.py`（`uv run --no-project --with pyarrow python export_worldmonitor_hot.py`）刷新 `public/data/tgb-hot.json`。

## tradinghot（F:/projects/tradinghot，aihot 框架"股市热点"）

本地已拉起验证（2026-12-17）：Postgres 16（scoop，数据目录 `C:/Users/Administrator/scoop/persist/postgresql/data`）原本未跑，`pg_ctl start` 后新建 `aihot` 库，`npm run db:migrate`（80 migrations applied）后 `npm run dev:api` 监听 127.0.0.1:3001。

- 可用接口层：`GET /api/v1/items`、` /sources`、`/hot-topics`、`/stories/:publicId`、`/dailies(/latest|/:date)`、`/selected/snapshot|changes`、`/openapi-v1.json`（OpenAPI 3.1，title=股市热点 Public API v4.0.0），加 `/api/site/*` 站点接口、RSS feeds、MCP（`routes/mcp.ts`）、agent markdown（`publication/agent.ts`）。读取层统一在 `packages/backend/src/publication/`。
- 当前状态：全部返回 200 但 count=0——新库无信源、无采集数据。要有内容需 seed 信源（`npm run sources -- list/add/...`，见 tradinghot AGENTS.md）并开启采集（`.env` 的 `COLLECT_ENABLED`，默认安全阀关闭）与模型筛选（`MODEL_CALLS_ENABLED`）。
- 拉起配方：
  1. `pg_ctl -D C:/Users/Administrator/scoop/persist/postgresql/data -l <log> start`
  2. `createdb -h 127.0.0.1 -U postgres aihot`（密码取 .env POSTGRES_PASSWORD）
  3. `DATABASE_URL=postgres://postgres:<pw>@127.0.0.1:5432/aihot npm run db:migrate`
  4. `DATABASE_URL=postgres://postgres:<pw>@127.0.0.1:5432/aihot npm run dev:api`
  注意：默认 DATABASE_URL 无用户名会落到 OS 用户 `Administrator` 并报 role does not exist，必须显式带 `postgres:` 用户。

## worldmonitor 自身（F:/projects/worldmonitor）

- 本地路径真正可用的：`public/data/*` 静态 JSON（countries、data-centers、v1/、tgb-hot.json），dev server（`npm run dev:finance`，localhost:3000）直接服务。
- 不可用（vite dev）：`/api/bootstrap` 404；`/api/*` serverless 函数与 336 个 RPC services 需生产/预览部署环境。
- 免费层（localStorage `worldmonitor-panels`）：40 面板上限 clamp 会关掉超限 priority 2 面板（proGated）。源码在本地仓库，`src/config/panels.ts` 的 FINANCE_PANELS 可直接改 priority/enabled（tgb-hot 已用此法提至 priority 1 并前置；7 个新闻面板已默认关闭）。

## 面板现状（finance 默认）

TGB 热点榜单（id `tgb-hot`）已注册（FINANCE_PANELS priority 1、panel-layout lazyDefaultPanel、panel-scope global、finMarkets 类别），数据由 `App.ts` primeTask 清单调用 `fetchData()` 拉取 `/data/tgb-hot.json`。布局：7 个新闻类面板默认关闭，市场数据面板与 TGB 保留。
