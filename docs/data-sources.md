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

## worldmonitor 信源缺口表（finance 面板实测，2026-12-17）

FINANCE_PANELS 共 71 项、默认启用 53 项（7 个新闻面板已默认关闭）。dev server（vite，localhost:3000）实测：`/api/bootstrap` 404；`/api/market/quote`、`/api/v1/bootstrap` 等回 200 但是 SPA fallback 的 text/html（不是 JSON），即本地没有真正的 API 后端——所有走 RPC/bootstrap 的面板数据为空或加载失败。真能用的本地路径只有 `public/data/*` 静态 JSON 和面板内纯本地计算（如 world-clock）。

| 面板组 | 数据源形态 | 本地状态 | 自取方案 |
|---|---|---|---|
| 行情类：markets、forex、bonds、commodities、energy-complex、crypto*、heatmap、etf-flows、stablecoins 等 | src/services/* 经 toApiUrl 调 /api/market/* 等 serverless RPC | ⚠️ 原面板仍空 | ✅ 聚合面板已覆盖：Yahoo 行情 19 标的（股指/外汇/商品/加密，含涨跌幅）、美债收益率 4 期限、DeFiLlama 稳定币前 8 市值与 1d/7d 变化。heatmap 无独立区块（quotes 涨跌幅即其素材）；etf-flows 无免 key 源（StockAnalysis flows 路径 404×2、ETFDB 404，实测），未接 |
| 宏观/政策类：economic、macro-signals、macro-tiles、yield-curve、consumer-prices、fsi、cot-positioning 等 | bootstrap keys + /api 宏观端点 | ⚠️ 原面板仍空 | ✅ 聚合面板已接：美债收益率（Yahoo ^IRX/^FVX/^TNX/^TYX）+ CFTC COT 持仓（Socrata 6dca-aqww，非商业净头寸+周变化）→ aggregated.json macro 段。CPI/失业率本轮四路实测全堵：FRED 主机超时、BLS v1+v2 均 REQUEST_NOT_PROCESSED（匿名日配额）、TradingEconomics guest 410、DBnomics 404×2。需 FRED 或 BLS 注册 API key 才能补，待 key |
| 情绪/预测类：fear-greed、aaii-sentiment、polymarket、wsb-ticker-scanner | bootstrap + 外部 API 代理 | ⚠️ 原面板仍空 | ✅ 已聚合接入：alternative.me Fear&Greed（7日）、Polymarket Gamma 热门市场、AAII 散户情绪周调查（www.aaii.com/sentiment-survey，本周看涨/中性/看跌% 及历史均值，需浏览器头）→ `scripts/aggregate_sources.py` → `public/data/aggregated.json` → aggregated-sources 面板。WSB：Reddit JSON 403 需登录态，未接 |
| 事件/日历类：earnings-calendar、economic-calendar、ipo、material-events | /api serverless（material-events 另有 SEC 源） | ⚠️ 原面板仍空 | ✅ 四类已聚合接入聚合面板同一事件日历区块：经济事件（faireconomy ForexFactory 周 JSON，本周+下周未来 20 条）、今日财报（StockAnalysis，15 条）、近期 IPO（StockAnalysis，最近 12 条）、SEC 8-K 重大事件（EDGAR Atom 最新 10 份，count 上限 10）→ aggregated.json calendar 段 + materialEvents 段。Nasdaq 财报/IPO 日历 API 本机三次超时不可达 |
| 天气类（其他变体）：weather alerts（NWS+ECCC+WMO，经 api/climate 与 bootstrap weatherAlerts） | bootstrap 注入 | ❌ /api/weather/v1/alerts 404 | ✅ 已自取补全：Open-Meteo 免key接口 → `scripts/export-weather.py` → `public/data/local-weather.json` → local-weather 面板（12 金融中心城市） |
| 地图/静态类：map、world-clock | public/data 地图数据 + 本地时间计算 | ✅ | — |
| TGB 热点榜单（自建） | public/data/tgb-hot.json（tgb-scraper 导出） | ✅ | 运行 tgb-scraper/export_worldmonitor_hot.py 刷新 |
| 主要城市天气（自建） | public/data/local-weather.json（Open-Meteo 快照） | ✅ | 运行 scripts/export-weather.py 刷新 |
| 公开源聚合（自建） | public/data/aggregated.json：Yahoo 行情 19 标的、ECB 汇率、Fear&Greed 7日、Polymarket 前 8、CNBC/MarketWatch RSS 各 8、美债收益率 4 期限、CFTC COT 7 市场、faireconomy 经济事件未来 20 条、StockAnalysis 今日财报 15 条与近期 IPO 12 条、DeFiLlama 稳定币前 8、AAII 散户情绪、SEC 8-K 最新 10 份 | ✅ | 运行 scripts/aggregate_sources.py 刷新（faireconomy 限流时内置退避重试）；实测不可用：Stooq 全变体 404、CoinDesk RSS 429、Yahoo RSS 404 与 screener earnings 404、FRED 主机超时、BLS v1+v2 配额耗尽、TradingEconomics guest 410、DBnomics 404、Nasdaq 日历 API 超时、Reddit 403、ETF flows 无免 key 源 |

结论：本地空白不是面板坏了，是缺后端。要在本地把 finance 真正喂满，路只有两条：(1) 把 api/ serverless 函数在本地跑起来（需各上游 key 与运行环境）；(2) 逐个把免 key 公开接口做静态导出接面板（天气、聚合行情/恐贪/预测市场/RSS/美债·COT/经济·财报·IPO 日历/稳定币/AAII/SEC 8-K 已做）。仍缺三项且均需凭据而非代码：CPI/失业率（FRED 或 BLS 注册 key，匿名配额已耗尽且 FRED 主机不可达）、WSB 散户热度（Reddit 登录态）、ETF 资金流（订阅源）。拿到任一 key 即可按现有 fetch_* 模式补进聚合脚本，无需改面板架构。
