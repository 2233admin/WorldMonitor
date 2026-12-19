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
| 行情类：markets、forex、bonds、commodities、energy-complex、crypto*、heatmap、etf-flows、stablecoins 等 | src/services/* 经 toApiUrl 调 /api/market/* 等 serverless RPC | ⚠️ 原面板仍空 | ✅ 聚合面板已覆盖：Yahoo 行情 19 标的（股指/外汇/商品/加密，含涨跌幅）、美债收益率 4 期限、DeFiLlama 稳定币前 8 市值与 1d/7d 变化。heatmap 无独立区块（quotes 涨跌幅即其素材）；etf-flows 已接 BTC ETF 净流入近 6 日（CoinGlass reader 原始 token，etfFlows 段）；StockAnalysis flows 路径 404×2、ETFDB 404、Farside 无静态表、SoSoValue 403 均实测排除 |
| 宏观/政策类：economic、macro-signals、macro-tiles、yield-curve、consumer-prices、fsi、cot-positioning 等 | bootstrap keys + /api 宏观端点 | ⚠️ 原面板仍空 | ✅ 聚合面板已接：美债收益率（Yahoo ^IRX/^FVX/^TNX/^TYX）+ CFTC COT 持仓（Socrata 6dca-aqww，非商业净头寸+周变化）→ aggregated.json macro 段。CPI/失业率已用世行替代：World Bank API（FP.CPI.TOTL.ZG / NY.GDP.MKTP.KD.ZG / SL.UEM.TOTL.ZS，美国/中国/日本/德国/英国最新年值）→ worldbank 段；直连 api.worldbank.org 本机超时/502（>120s 实测），经 r.jina.ai reader 取得，单请求失败跳过、部分行可接受。IMF 已接：DataMapper NGDP_RPCH / LUR / BCA_NGDPD（实际GDP增长/失业率/经常账户占GDP，五国最新实际年 ≤2026、预测年已排除）→ imf 段，经 r.jina.ai reader（直连 403）；CPI 指标经 reader 返回空值未接，通胀由世行段覆盖。FRED 已单独处理接入：直连主机超时、fredgraph.csv 被 reader 以 csv 类型拒绝（422）、DBnomics 无 FRED provider（404 实测，三路 2026-12-18），改经 r.jina.ai 取系列页 HTML 解析最新观测行（DGS10/DGS2/T10Y2Y/PAYEMS/CPIAUCSL/UNRATE/WALCL/M2SL）→ fred 段。BLS 仍不可达作备考 |
| 情绪/预测类：fear-greed、aaii-sentiment、polymarket、wsb-ticker-scanner | bootstrap + 外部 API 代理 | ⚠️ 原面板仍空 | ✅ 已聚合接入：alternative.me Fear&Greed（7日）、Polymarket Gamma 热门市场、AAII 散户情绪周调查（www.aaii.com/sentiment-survey，本周看涨/中性/看跌% 及历史均值，需浏览器头）→ `scripts/aggregate_sources.py` → `public/data/aggregated.json` → aggregated-sources 面板。WSB 提及扫描已接：Reddit 直连三路全封（www 403 / old 登录墙 / reader 403）、pullpush 403、arctic-shift 路径 404、hot.rss 404/429 五路实测排除后，改经 ApeWisdom 免 key API（filter/wallstreetbets，前 12 名 ticker 提及数/赞数/24h 前名次）→ wsb 段 |
| 事件/日历类：earnings-calendar、economic-calendar、ipo、material-events | /api serverless（material-events 另有 SEC 源） | ⚠️ 原面板仍空 | ✅ 四类已聚合接入聚合面板同一事件日历区块：经济事件（faireconomy ForexFactory 周 JSON，本周+下周未来 20 条）、今日财报（StockAnalysis，15 条）、近期 IPO（StockAnalysis，最近 12 条）、SEC 8-K 重大事件（EDGAR Atom 最新 10 份，count 上限 10）→ aggregated.json calendar 段 + materialEvents 段。Nasdaq 财报/IPO 日历 API 本机三次超时不可达 |
| 天气类（其他变体）：weather alerts（NWS+ECCC+WMO，经 api/climate 与 bootstrap weatherAlerts） | bootstrap 注入 | ❌ /api/weather/v1/alerts 404 | ✅ 已自取补全：Open-Meteo 免key接口 → `scripts/export-weather.py` → `public/data/local-weather.json` → local-weather 面板（18 城，含湿度/体感/阵风/AQI/日出日落） |
| 地图/静态类：map、world-clock | public/data 地图数据 + 本地时间计算 | ✅ | — |
| TGB 热点榜单（自建） | public/data/tgb-hot.json（tgb-scraper 导出） | ✅ | 运行 tgb-scraper/export_worldmonitor_hot.py 刷新 |
| 训练集（自建） | data/cn-news-history.jsonl（sina 历史库 11594 条：zhibo 7×24 + roll 财经，2026-12-14 起每日增量，最新 2026-12-19）+ data/clean-corpus.jsonl（81231 行：sina 全文 + TDX jhzx 标题索引 73979 条，NFKC 规整化、【】标题/正文分离、去重、官方分类、规则实体抽取） | ✅ | 获取层调度（2026-12-19 盘点后补齐）：cn-news-daily 每日 09:00（backfill --inc + build_clean_corpus）；tdx-jhzx-daily 每日 08:30（tdx_news_history.py --days 3，tgb-scraper）；hot-boards-daily 每日 08:00（hot_crawler --run-all，tgb-scraper；13 板块中 cn-eastmoney-kline 无配置 job，停在 11-27 待定去留）；pull_cn_news 三源每 6h（cn-news-reference.sqlite，xinhua/rmrb/qiushi）。新鲜度一键查：tgb-scraper/data/news-roll/acquisition_report.py。深度结论（2026-12-18 实测）：zhibo ps=100 约 103 页到 clamp floor ≈4.4 天；roll 约 53 页到 floor ≈2.5 天，两窗口独立可叠加；roll 历史项 id=docid（无 docid 用 oid/标题兜底）。刷新：python scripts/backfill_cn_news.py（full 重写）或 --inc（增量）；清洗 python scripts/build_clean_corpus.py（离线）。旧价格对齐产物 training-set.jsonl 与 build_training_set.py 已移除（2026-12-18 用户定：先新闻数据，不做价格 label） |
| 主要城市天气（自建） | public/data/local-weather.json（Open-Meteo 快照） | ✅ | 运行 scripts/export-weather.py 刷新 |
| 公开源聚合（自建） | public/data/aggregated.json：Yahoo 行情 22 标的、ECB 汇率、Fear&Greed 7日、Polymarket 前 8、RSS 13 源各 8 条、美债收益率 4 期限、CFTC COT 7 市场、faireconomy 经济事件未来 20 条、StockAnalysis 今日财报 15 条与近期 IPO 12 条、DeFiLlama 稳定币前 8、AAII 散户情绪、SEC 8-K 最新 10 份、USGS 地震前 15、CoinGecko 市值前 10、世行宏观五国最新年、NASA 今日近地小行星按直径前 8、IMF 宏观三指标五国最新年、FRED 八序列最新观测、CoinGlass 未平仓与资金费率十币种、WSB 提及排行前 12、BTC ETF 净流入近 6 日、HN 前页/arXiv cs.AI/GitHub Trending/OWID 进步指标/世界时钟/实时天气/AQI/EONET 灾害/GitHub·Cloudflare 状态/本地模板简报、中国行情 13 行（A股指数、恒指、国债指数与 10Y ETF、USDCNY、沪金/铜/螺纹/原油主力）、中国宏观（LPR/CPI/PPI/PMI/GDP/M2·M1·社融）、新浪 7×24 中文快讯 40 条（官方多标签） | ✅ | 运行 scripts/aggregate_sources.py 刷新（faireconomy 限流时内置退避重试；世行/IMF/FRED/CoinGlass-ETF/PBOC 报告页经 r.jina.ai；CoinGlass 未平仓页面 SSR JSON 抓取；中国行情经 sina hq GBK+Referer（无 Referer 403）、宏观经 chinamoney LPR + eastmoney datacenter 镜像（stats.gov.cn easyquery 403）、快讯经 sina zhibo 7×24）；实测不可用：Stooq 全变体 404（含 reader 路线，服务终止）、CoinDesk RSS 429、Yahoo RSS 404 与 screener earnings 404、FRED 直连主机超时（系列页中转已绕行）、BLS v1+v2 配额耗尽、TradingEconomics guest 410、DBnomics 无 FRED provider、Nasdaq 日历 API 超时、Reddit 直连全封（ApeWisdom 已绕行）、Farside 无静态表、SoSoValue 403、CoinGlass 官方 API 需 key（401 实测，网页抓取已绕行）、push2.eastmoney.com 断连、chinabond 曲线 405/空、wallstcn SSL EOF、cls telegraph 404 |

结论：本地空白不是面板坏了，是缺后端。要在本地把 finance 真正喂满，路只有两条：(1) 把 api/ serverless 函数在本地跑起来（需各上游 key 与运行环境）；(2) 逐个把免 key 公开接口做静态导出接面板（天气、聚合行情/恐贪/预测市场/RSS/美债·COT/经济·财报·IPO 日历/稳定币/AAII/SEC 8-K/地震/CoinGecko/世行宏观/NASA/IMF/FRED/CoinGlass ETF/WSB/中国行情·宏观·7×24 快讯已做）。WSB 与 ETF 资金流已分别经 ApeWisdom 与 CoinGlass reader 绕行接入，无常驻缺口。CPI/失业率年度值已由世行+IMF 段替代，月度/日度值由 FRED 段（系列页中转）补齐，无需 FRED/BLS key。拿到任一凭据即可按现有 fetch_* 模式补进聚合脚本，无需改面板架构。

## 各变体覆盖（六变体，2026-12-18 核对）

计数口径：`src/config/panels.ts` 各变体面板表中的原生面板数 / `enabled:true` 数（与上文盘点时点不同，旧数字不回改）。本地数据状态指 vite dev（无 `/api/*` serverless 后端）下：原生 RPC 面板空白，只有 `public/data/*` 静态快照真正可用。

| 变体 | 原生面板数 | 默认启用数 | 自建面板注册：aggregated-sources / local-weather / tgb-hot | 本地数据状态 | 对应补源说明 |
|---|---|---|---|---|---|
| full | 117 | 16 | ✅ / ✅ / ❌ | 静态快照可用（聚合+天气）；其余原生 RPC 面板 API 空白 | aggregated.json 全段（quotes/ecbFx/fearGreed/polymarket/macro/calendar/stablecoins/aaii/materialEvents/news）+ local-weather.json 覆盖行情/宏观/情绪/RSS/日历/天气；无 tgb-hot（仅 finance）。原生面板要喂满仍需本地跑起 `/api/*` 后端 |
| tech | 42 | 36 | ✅ / ✅ / ❌ | 静态快照可用（聚合+天气）；原生 RPC 面板 API 空白 | 聚合面板的 quotes（AAPL/MSFT/NVDA 等）与 news 段 TechCrunch RSS 为主要补源；科技类原生面板（榜单/热度等）无静态对应物，仍空白 |
| finance | 73 | 55 | ✅ / ✅ / ✅（仅此变体） | 静态快照可用（聚合+天气+TGB）；原生 RPC 面板 API 空白 | 三个自建面板齐全：aggregated-sources（全段）+ local-weather + tgb-hot（`public/data/tgb-hot.json`，板块排名见上文 TGB 表，刷新跑 tgb-scraper 导出脚本） |
| commodity | 37 | 32 | ✅ / ✅ / ❌ | 静态快照可用（聚合+天气）；原生 RPC 面板 API 空白 | quotes 中的黄金 GC=F、原油 CL=F、天然气 NG=F、铜 HG=F、白银 SI=F 与 macro 段 CFTC COT（原油/黄金/白银/天然气等 8 市场）为核心补源；商品原生面板的深度数据仍空白 |
| energy | 31 | 26 | ✅ / ✅ / ❌ | 静态快照可用（聚合+天气）；原生 RPC 面板 API 空白 | quotes 中 CL=F/NG=F、CFTC COT 原油/天然气、以及 local-weather（12 金融中心天气）为主要补源；能源原生面板的市场深度/新闻类仍空白 |
| happy | 11 | 10 | ✅ / ✅ / ❌ | 静态快照可用（聚合+天气）；原生 RPC 面板 API 空白 | news 段 BBC World / Good News Network / Guardian Science 三路正面新闻 RSS + local-weather 为补源；原生 positive 类面板仍走 RPC，本地空白 |

## 信源清单（aggregate_sources.py / export-weather.py 实际用到的上游）

URL 以脚本文件实际为准（2026-12-18 核对 `scripts/aggregate_sources.py`、`scripts/export-weather.py`）。全部免 key。聚合脚本的统一失败隔离：顶层 `run(name, fn)` 对每个段名 try/except，失败记入 `errors[段名]` 并跳过该段，其余段仍写入 `public/data/aggregated.json`（段内还有更细隔离的在备注中指出）。「建议刷新」为人工运行节奏建议，脚本本身不含定时器：`python scripts/aggregate_sources.py`（聚合）、`python scripts/export-weather.py`（天气，写 `public/data/local-weather.json`）。

| 上游 | 接口 / URL 模式 | 需要 key | 产出段名 | 建议刷新频率 | 失败隔离方式 |
|---|---|---|---|---|---|
| Yahoo Finance chart API | `https://query1.finance.yahoo.com/v8/finance/chart/{symbol}?range=5d&interval=1d`（QUOTES 21 标的：股指/个股/外汇/商品/加密，URL 编码 symbol） | 否 | quotes | 交易时段 15–30 分钟 | 段级隔离（run()）；单标的价格缺失时该行 price/changePct 为 null，不整段丢弃 |
| Yahoo Finance chart API（收益率） | 同上，标的 ^IRX/^FVX/^TNX/^TYX（13周/5年/10年/30年美债） | 否 | macro.yields | 交易时段 15–30 分钟 | 段级隔离（run()）；单标的缺值时 yield/changeBp 为 null |
| ECB eurofxref | `https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml`（日度 XML，取 USD/JPY/CNY/GBP/CHF 等 vs EUR） | 否 | ecbFx | 每日 1 次（TARGET 工作日） | 段级隔离（run()），失败只丢 ecbFx 段 |
| alternative.me Fear & Greed | `https://api.alternative.me/fng/?limit=7` | 否 | fearGreed | 每日 1 次 | 段级隔离（run()） |
| Polymarket Gamma API | `https://gamma-api.polymarket.com/markets?limit=8&order=volume24hr&ascending=false&active=true&closed=false` | 否 | polymarket | 15–30 分钟 | 段级隔离（run()） |
| CFTC Socrata（COT 持仓） | `https://publicreporting.cftc.gov/resource/6dca-aqww.json?$limit=600&$where=report_date_as_yyyy_mm_dd = '{date}'`（先取最新+上一期报告日，8 个市场取 open_interest 最大行，算非商业净头寸与周变化） | 否 | macro.cot | 每周 1 次（COT 周报发布后） | 段级隔离（run()）：与同段 yields 一起作为 macro 段，CFTC 失败会丢整段 macro（yields 也丢） |
| CNBC Markets RSS | `https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114` | 否 | news（source=CNBC Markets） | 30 分钟 | 段内逐源隔离：每路 RSS 单独 run()，失败记 errors[源名]、不影响其他源与全快照 |
| MarketWatch RSS | `https://feeds.content.dowjones.io/public/rss/mw_topstories` | 否 | news（source=MarketWatch） | 30 分钟 | 逐源隔离，同上 |
| TechCrunch RSS | `https://techcrunch.com/feed/` | 否 | news（source=TechCrunch） | 30 分钟 | 逐源隔离，同上 |
| BBC World RSS | `https://feeds.bbci.co.uk/news/world/rss.xml` | 否 | news（source=BBC World） | 30 分钟 | 逐源隔离，同上 |
| Good News Network RSS | `https://www.goodnewsnetwork.org/feed/` | 否 | news（source=Good News Network） | 30 分钟 | 逐源隔离，同上 |
| Guardian Science RSS | `https://www.theguardian.com/science/rss` | 否 | news（source=Guardian Science） | 30 分钟 | 逐源隔离，同上 |
| Al Jazeera RSS | `https://www.aljazeera.com/xml/rss/all.xml` | 否 | news（source=Al Jazeera） | 30 分钟 | 逐源隔离，同上 |
| DW News RSS | `https://rss.dw.com/rdf/rss-en-all`（RSS 1.0 RDF 命名空间，解析器按 local-name 匹配 item） | 否 | news（source=DW News） | 30 分钟 | 逐源隔离，同上 |
| NPR News RSS | `https://feeds.npr.org/1001/rss.xml` | 否 | news（source=NPR News） | 30 分钟 | 逐源隔离，同上 |
| faireconomy 日历（ForexFactory） | `https://nfs.faireconomy.media/ff_calendar_{thisweek\|nextweek}.json`（本周+下周，过滤今日起未来 20 条） | 否 | calendar.events | 每日 1 次 | 段内退避重试：每路 3 次尝试、间隔 20s/40s；thisweek 第三次失败向上抛 → 整段 calendar 丢弃（段级隔离兜底），nextweek 失败静默跳过仅丢下周部分 |
| StockAnalysis 财报日历 | `https://stockanalysis.com/stocks/earnings-calendar/`（HTML 首表解析，取前 15 行） | 否 | calendar.earnings | 每日 1 次（交易日） | 段内隔离：calendar 函数内单独 run(earnings)，失败降级为空列表 []，不丢 calendar.events |
| StockAnalysis IPO 列表 | `https://stockanalysis.com/ipos/`（HTML 首表解析，取前 12 行） | 否 | calendar.ipos | 每日 1 次 | 段内隔离，同财报：失败降级 [] |
| DeFiLlama stablecoins | `https://stablecoins.llama.fi/stablecoins?includePrices=true`（按 circulating USD 降序取前 8，含 1d/7d 变化） | 否 | stablecoins | 每小时–每日 1 次 | 段级隔离（run()） |
| AAII 散户情绪（经 r.jina.ai reader） | `https://r.jina.ai/https://www.aaii.com/sentiment-survey`（reader 转文本后正则提取本周 Bullish/Neutral/Bearish % 与历史均值） | 否 | aaii | 每周 1 次（周调查发布后） | 函数内重试 2 次、间隔 10s，仍失败向上抛 → 段级隔离丢 aaii 段 |
| SEC EDGAR 8-K | `https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=8-K&count=10&output=atom`（Atom，声明式 UA `worldmonitor-local aggregator admin@example.com`） | 否 | materialEvents | 30–60 分钟 | 段级隔离（run()） |
| Open-Meteo 天气 | `https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m,apparent_temperature,wind_gusts_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&timezone={tz}&forecast_days=2`（18 城，export-weather.py 逐城请求） | 否 | local-weather.json（独立文件，非 aggregated.json 段） | 每小时 | 无段级隔离：任一城市失败即整体中止、不写文件（旧快照原地保留）；需整轮重跑 |
| USGS 地震 | `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson`（近月 M4.5+，~500 条；按 mag 降序取前 15，含 place/time/tsunami） | 否 | quakes | 每小时 | 段级隔离（run()） |
| Open-Meteo 空气质量 | `https://air-quality-api.open-meteo.com/v1/air-quality?latitude={lat}&longitude={lon}&current=pm2_5,us_aqi`（export-weather.py 逐城附带，失败该城 aqi=null 不丢天气） | 否 | local-weather.json cities[].aqi | 每小时 | 城级降级（单城 try/except） |
| CoinGecko markets | `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=10&price_change_percentage=24h` | 否（免费层有限流） | coingecko | 每小时 | 段级隔离（run()），限流失败丢整段 |
| World Bank API（经 r.jina.ai reader） | `https://r.jina.ai/https://api.worldbank.org/v2/country/{USA,CHN,JPN,DEU,GBR}/indicator/{FP.CPI.TOTL.ZG,NY.GDP.MKTP.KD.ZG,SL.UEM.TOTL.ZS}?format=json&per_page=20&date=2019:2026`（逐国小请求取最新非空年；直连多国查询 >120s 超时、单国 502 实测） | 否 | worldbank | 每日 1 次 | 请求级隔离：单请求失败跳过该行、间隔 1s 避 reader 限流，部分行可接受 |
| NASA NeoWs | `https://api.nasa.gov/neo/rest/v1/feed?start_date={today}&end_date={today}&api_key=DEMO_KEY`（今日近地小行星按直径降序前 8） | DEMO_KEY（共享演示额度） | nasa | 每日 1 次 | 段级隔离（run()），演示额度限流失败丢整段 |
| IMF DataMapper（经 r.jina.ai reader） | `https://r.jina.ai/https://www.imf.org/external/datamapper/api/v1/{NGDP_RPCH,LUR,BCA_NGDPD}`（reader 丢弃国家过滤返回全量，脚本取 USA/CHN/JPN/DEU/GBR 最新实际年 ≤2026、排除预测年；直连 403 实测；CPI 指标经 reader 返回空值，通胀由世行段覆盖） | 否 | imf | 每日 1 次 | 段级隔离（run()） |
| FRED 系列页（经 r.jina.ai reader，单独处理） | `https://r.jina.ai/https://fred.stlouisfed.org/series/{DGS10,DGS2,T10Y2Y,PAYEMS,CPIAUCSL,UNRATE,WALCL,M2SL}`（HTML 最新观测行 `DATE: VALUE \| Units...` 正则提取；直连主机超时、fredgraph.csv 被 reader 以 422 csv 类型拒绝、DBnomics 无 FRED provider 三路实测排除） | 否 | fred | 每日 1 次 | 请求级隔离：单序列失败跳过、间隔 1s，部分行可接受 |
| CoinGlass 未平仓（页面抓取） | `https://www.coinglass.com/open-interest` 页面 SSR `__NEXT_DATA__` JSON：`props.pageProps.initial.summary.market`（全市场 OI/24h变化/成交量）+ `initial.markets.list`（逐币种 price/openInterest/h24OiChangePercent/avgFundingRateByOi，按 OI 前 10）；官方 API `open-api-v4.coinglass.com/api/futures/open-interest/history` 等路径正确但需 CG-API-KEY（401 API key missing 实测） | 否（网页抓取路线） | coinglass | 每小时 | 段级隔离（run()）；页面结构变更时整段丢弃 |
| ApeWisdom WSB 提及（免 key） | `https://apewisdom.io/api/v1.0/filter/wallstreetbets/page/1`（results 前 12：ticker/name/mentions/upvotes/mentions_24h_ago，name HTML 实体脚本内 unescape；Reddit 直连三路、pullpush、arctic-shift、hot.rss 五路实测排除后选定） | 否 | wsb | 每小时 | 段级隔离（run()） |
| CoinGlass BTC ETF 净流入（经 r.jina.ai reader） | `https://r.jina.ai/https://www.coinglass.com/etf/bitcoin`（reader 渲染两张表 BTC/USD，取 USD 表表头优先、否则末表头；reader 折叠单元格日期行以 token 粘连，脚本保留原始 token 不换算，Total 取末 token、GBTC/IBIT/FBTC 仅 token≥12 时映射；kind 由表头上方最近标题行判定写入 tableKind；Farside 无静态表、StockAnalysis flows 404、SoSoValue 403 三路排除） | 否 | etfFlows | 每日 1 次 | 段级隔离（run()）；reader 渲染波动时整段丢弃 |
| Hacker News 首页热帖（Algolia） | `https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=10`（title/points/num_comments；免 key JSON） | 否 | hn | 每小时 | 段级隔离（run()） |
| arXiv cs.AI 最新（Atom API） | `http://export.arxiv.org/api/query?search_query=cat:cs.AI&sortBy=submittedDate&sortOrder=descending&max_results=8`（Atom entry 标题/发表日期） | 否 | arxiv | 每日 1 次 | 段级隔离（run()） |
| GitHub Trending 今日 | `https://github.com/trending?since=daily` 页面抓取（按 article.Box-row 分块，正则 repo/stars today/描述去标签截 90 字，上限 10） | 否 | github | 每小时 | 段级隔离（run()）；页面结构变更时整段丢弃 |
| OWID 人类进步指标 | `https://ourworldindata.org/grapher/{life-expectancy,child-mortality,extreme-poverty-rate}.csv`（取 World 最新行；extreme-poverty-rate slug 实测无数据行、段内隔离跳过） | 否 | progress | 每日 1 次 | 指标级隔离：单指标失败跳过 |
| 世界时钟（本地计算） | 无网络：生成时刻按六城固定标准时偏移计算（北京 UTC+8/东京 +9/伦敦 +0/纽约 -5/洛杉矶 -8/悉尼 +11）；Windows 无 tzdata 实测（ZoneInfoNotFoundError），故不用 zoneinfo，夏令时期间伦敦/纽约/洛杉矶/悉尼差 1 小时 | 否 | worldclock | 随快照 | 跟随生成时刻 |

| 六城天气（Open-Meteo） | `https://api.open-meteo.com/v1/forecast?current=temperature_2m,weather_code,wind_speed_10m`（六城°/WMO 中文标签/风速，逐城隔离） | 否 | weatherNow | 每小时 | 逐城隔离（try 跳过） |
| 空气质量（Open-Meteo AQ） | `https://air-quality-api.open-meteo.com/v1/air-quality?current=us_aqi,pm2_5`（北京/上海/德里/洛杉矶） | 否 | airQuality | 每小时 | 逐城隔离 |
| 全球灾害事件（NASA EONET） | `https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=8`（标题/类别/首个几何日期） | 否 | disasters | 每小时 | 段级隔离（run()） |
| 服务状态（statuspage） | `https://www.githubstatus.com/api/v2/status.json`、`cloudflarestatus.com` 同路径（indicator/description） | 否 | serviceStatus | 每小时 | 逐服务隔离 |
未接且已实测不可用（备考，见上文缺口表）：BLS 匿名配额耗尽、Nasdaq 日历 API 超时、Stooq 404（含 reader 路线）、CoinDesk RSS 429、Reddit 直连三路全封与 pullpush/arctic-shift/hot.rss 归档路线均不可用（WSB 已由 ApeWisdom 绕行接入）、Farside 无静态表与 SoSoValue 403（ETF 流已由 CoinGlass reader 绕行接入）、CoinGlass 官方 API 需 key。FRED 直连不可达已由系列页中转绕行接入。按现有 `fetch_*` + `run()` 模式加段即可继续扩源。

2026-12-18 探针（蜂群 SourceScout，SHA 04bb59b）：USGS ✅ 已接（上表 quakes）；Open-Meteo AQ ✅ 已接；CoinGecko ping/price ✅ 200 但免费层限流未实测、与 Yahoo BTC-USD 重复，未接；NASA NeoWs 需 DEMO_KEY（共享演示额度），未接；EIA 周报页仅 HTML 门户（数值在关联 CSV/JSON 子链接），未接；open.er-api.com 汇率 ✅ 但与 ECB 段重复，未接。

2026-12-18 二次接入：CoinGecko 已接（coingecko 段，市值前 10）；天气扩至 18 城（加首尔/孟买/圣保罗/开罗/约翰内斯堡/莫斯科）并加湿度/体感/阵风字段；FRED 三路仍不可达（直连超时、r.jina.ai 403、DBnomics 404），CPI/失业率维持未接。

2026-12-18 三次接入：World Bank 已接（worldbank 段，经 r.jina.ai reader；直连 >120s 超时与 502 交替实测、单请求隔离后 8/15 行）；NASA NeoWs 已接（nasa 段，DEMO_KEY，按直径前 8）；RSS 扩至 13 源（加 Guardian World / The Hill / Axios / SCMP，各 8 条）；天气加 sunrise/sunset 字段（面板显示日出日落）；IMF DataMapper 直连 403、经 reader 200，未接（与世行指标重复）；Stooq 经 reader 仍 404，确认服务终止非网络问题。

2026-12-18 四次接入：IMF DataMapper 已接（imf 段，NGDP_RPCH 实际GDP增长 / LUR 失业率 / BCA_NGDPD 经常账户占GDP，五国最新实际年 ≤2026 共 15 行，经 r.jina.ai；直连 403，CPI 指标 reader 空值未接、通胀由世行覆盖）；Reddit WSB 复测三路全封未接（www.reddit.com 403、old.reddit.com 登录墙 HTML、r.jina.ai reader 403）；Stooq / CoinDesk / FRED / Nasdaq 复测仍不可达（404 服务终止 / 429 / 超时 / 超时）。

2026-12-18 五次接入：FRED 已单独处理接入（fred 段，八序列最新观测经 r.jina.ai 系列页 HTML：直连超时、CSV 被 reader 422 拒绝、DBnomics 无 FRED provider 三路排除后走通）；CoinGlass 已接（coinglass 段，官方 API 正确路径 open-api-v4 需 CG-API-KEY 实测 401，改抓 open-interest 页 SSR __NEXT_DATA__：全市场未平仓约 $93.6B + BTC/ETH 等十币种 OI/24h变化/加权资金费率）。

2026-12-18 六次接入：WSB 提及扫描已接（wsb 段，ApeWisdom wallstreetbets 前 12：提及数/赞数/24h 前对比；Reddit 直连、pullpush、arctic-shift、hot.rss 五路实测排除）；BTC ETF 净流入已接（etfFlows 段，CoinGlass ETF 页经 r.jina.ai reader 取表，近 6 日原始 token 行 + Total，tableKind 标注 BTC/USD 表；Farside/StockAnalysis/SoSoValue 三路排除）。至此 finance 聚合段 19 段全通（errors={}），无常驻缺口。

2026-12-18 七次接入（六变体审计后补齐）：先建可复跑审计脚本 `scripts/audit_variant_gaps.py` 静态解析 `src/config/panels.ts` 六变体面板块并与本地喂养集合（aggregated-sources/local-weather/tgb-hot）比对，阳性对照断言已接面板存在，跑通后清点：FULL 119 定义/19 启用/17 未喂养、TECH 44/40/38、FINANCE 73/56/53、COMMODITY 39/35/33、ENERGY 33/29/27、HAPPY 13/12/10——启用共 218，仅 3 个本地喂养面板，其余原生面板依赖 /api 后端、本地 dev 空白（如 map/insights/latest-brief/monitors/world-clock 等）。按各变体主题补公开源到同一聚合面板（变体无关渲染）：hn（HN Algolia 首页热帖）、arxiv（cs.AI 最新 8 篇）、github（GitHub Trending 今日前 10，stars today）、progress（OWID 世界值：预期寿命 73.17 岁@2023、5 岁以下死亡率 3.74%@2024）、worldclock（六城本地时间）；RSS 扩至 15 源（加 OilPrice / Mining.com，均 200 实测）。聚合段总数 24，errors={}；typecheck 与 lint:boundaries 通过；六变体（full/tech/finance/happy/commodity/energy）浏览器逐个核验新段可见（聚合面板文本 19662 字符，HN/进步指标/世界时钟标记全真）。

2026-12-18 八次接入（215 未喂养面板逐项探完）：审计脚本导出启用未喂养共 215 个（218 启用减 3 本地喂养，完整名单由脚本复跑得到），结论分三类。一、同类已由聚合段覆盖（原生面板空白但数据已在聚合面板呈现）：fear-greed、aaii-sentiment、cot-positioning、polymarket、stablecoins、etf-flows、github、world-clock、yield-curve（FRED DGS10/DGS2/T10Y2Y）、earnings-calendar 与 ipo（calendar 段）、commodities/energy-complex（OilPrice/Mining.com RSS 与 macro 段）、regional 的 us/europe/middleeast/asia（本轮加 BBC 四地区 RSS 后共 19 源）。二、本轮新增补齐：weatherNow（六城天气）、airQuality（四城 AQI/PM2.5）、disasters（EONET 开放事件 8 条）、serviceStatus（GitHub/Cloudflare 状态，Cloudflare 实测 minor 降级），覆盖 weather 类环境面板与 service-status。三、不可替代（本地无 key/无后端）：复合面板 map/insights/latest-brief/monitors/daily-market-brief/stock-analysis/stock-backtest 等依赖 `/api` serverless 后端（`api/` 目录几百个函数）与 LLM key（OpenRouter 摘要/预测），vite dev 下 404；EIA 能源数据无 key 实测 403；Product Hunt RSS 404、IODA 接口路径 404、adsb.fi 有免 key 接口但近北京半径内无机（200 空数组），均未接。附带修复：聚合脚本顺序执行 28 任务超 600 秒被杀（快照未写出），改 ThreadPoolExecutor 8 线程并行（job 与 RSS 两段，顺序与错误隔离不变）；NASA NeoWs DEMO_KEY 共享额度耗尽（429、无 key 403 实测），换 JPL CAD 免 key 接口（ssd-api.jpl.nasa.gov/cad.api，未来 7 天 0.05AU 内近地小行星按距离前 8，直径由 H 绝对星等按反照率 0.14 估算、hazardous 以 ≥0.14km 近似）。上游全数据形态（供对照）：前端 336 个 services 调 `/api/*`，后端函数聚合外部源，key 在 `.env` 按功能可选（缺 key 禁用对应功能）；地图天气雷达走 RainViewer 公共接口（api.rainviewer.com/weather-maps.json 拉帧拼瓦片）加 basemap 瓦片，非自有卫星数据。本地静态聚合是该架构的免 key 替代层。本轮聚合段 28（errors={}），typecheck 与 lint:boundaries 通过，finance 变体浏览器核验六城天气/空气质量/EONET/服务状态/JPL CAD/BBC Europe 标记全真（面板文本 23015 字符）。

2026-12-18 十次接入（eval+爬山找问题→修）：按 claude.dev《Automating eval design and hillclimbing》方法先测再改。回放评估两套：tgb-scraper `data/news-roll/eval_replay.py`（history_finishes 全量行回放退出门与健康状态机，train/test 切分防过拟合：旧门 36 条判失败 3 条、新门 0 条，合成整源零验证新门仍拦）；worldmonitor `scripts/eval_aggregate_history.py`（git 历史中 aggregated.json 快照逐段可用率：28 段 100%，唯一真问题 fred 段 5 快照仅 1 次非空=20%，且静默为空不进 errors）。爬山改动一轮一个根因：① pull_cn_news.py 单篇文章报错（404/日期不一致）不再让整轮调度退出码失败，只有整源 verified=0 才返回 1，另加 source_health 熔断表（连续 3 次整源失败→down 跳过 3 轮后自动试探恢复，ok/degraded/down 状态逐轮落库）；② aggregate_sources.py fetch_fred 改多路由（WALCL=美联储 H.4.1 直连页 Total assets；PAYEMS/CPIAUCSL/UNRATE=BLS public API v2 免 key，实测当天配额会中途耗尽 REQUEST_NOT_PROCESSED；DGS10/DGS2/T10Y2Y/M2SL=reader 系列页，实测 403），并加 scripts/fred-cache.json 空抓回退：全部路由空转时返回上次成功值并标 stale=true，fred 不再以空列表进快照。复跑 errors={}、29 段全非空，fred=WALCL 6,749,679（Dec 16, 2026）。

2026-12-18 九次接入（复合面板管线 + 本地全栈）：上游数据进来的方式已查清（代码证据）：`docker-compose.yml` 五服务（worldmonitor/ais-relay/seeders/redis/redis-rest），seeders 容器按 `scripts/run-seeders.sh` 顺序跑各 `seed-*.mjs`，从外部源抓数写 Redis（经 redis-rest 代理，REDIS_TOKEN 鉴权；单 seeder 上限 SEED_TIMEOUT 默认 1800s，缺 key 的 seeder 跳过，整轮间隔 SEED_INTERVAL_SECONDS=1800）；前端经容器内 LOCAL_API（46123 端口）与 ais-relay（船舶 AIS 长连接中继，WS_RELAY_URL）读数；LLM 类（insights/forecast/brief）走 OPENROUTER_API_KEY 或任意 OpenAI 兼容端点（LLM_API_URL/KEY/MODEL）。注意 latest-brief 端点（api/latest-brief.ts）要 Clerk JWT 且 PRO 档门控，上游本地栈也点不亮。本机实测：Docker 29.10.1 在，生成 4 个本地密钥入 .gitignore 的 `.env`（RELAY_SHARED_SECRET/REDIS_PASSWORD/REDIS_TOKEN/WM_SESSION_SECRET，compose 缺任一直接拒绝启动），`WM_PORT=3100 docker compose pull && up -d` 五服务 healthy，3100 首页 200；`docker compose --profile seeders up -d seeders` 后 seeders 逐个灌数（实测 DBSIZE 1207+ 键、OK 远远多于 FAIL，FAIL 如 aviation/bigmac/bls 系列为源端问题降级），浏览器核验 Docker 版 FULL 变体：cii 面板 914 字符、markets 面板 1770 字符已有真实数据，insights 仍显示"正在等待新闻数据"（新闻类 seeders 按字母序未跑到，seeders 在后台继续整轮并循环）。结论：复合面板全亮的正道是这套 Docker 全栈（key 可选叠加），vite dev 静态聚合是其免 key 替代层。本轮同时新增 digest 段（本地模板简报：main() 内从已聚合段拼前 4 个新闻源各 2 条标题 + 前 4 条 FRED 最新值，无 LLM 无额外网络），聚合段 29（errors={}），typecheck 与 lint:boundaries 通过。Docker 版镜像为上游发布版（ghcr.io/koala73/worldmonitor-selfhosted:main），不含本地聚合面板等 commit；两套并行：3100 看上游全栈（原生面板随 seeders 填充），3000 vite dev 看本地聚合。seeders 全轮完成时间未测（顺序执行、单项最长 1800s），以 Redis 键数与面板文本增长为进度信号。

## 训练语料链路（2026-12-18）

- `data/cn-news-history.jsonl`：中国财经快讯历史库（sina zhibo 7×24 + roll 财经滚新闻双路由），单次回灌天花板 ≈ 2026-12-14 起（zhibo ~4.4 天 / roll ~2.5 天；eastmoney/wallstcn/jin10 历史路全死），之后由定时任务自然增长。
- `scripts/backfill_cn_news.py`：full 模式保留存量行并入重建；`--inc` 增量模式（zhibo 前 5 页 + roll 前 10 页，id 去重）。
- 定时采集：schedule job `cn-news-daily`（id d7cff93adf55）每天 09:00 跑 `--inc` 并自动重建语料（`python backfill_cn_news.py --inc && python build_clean_corpus.py`，catch_up_one 补跑，深度每天 +1 天复利）。
- `scripts/build_clean_corpus.py`：离线清洗（NFKC、【】标题提取、去重、官方 tag 分类 primary=首标签、规则实体 title/pcts/money/companies/policy/indices）→ `data/clean-corpus.jsonl`（10325 行：公司 3404/市场 1530/国际 1622/宏观 232/焦点 58/其他 3479）。
- `scripts/make_split.py`：固定 seed=42 的 90/10 train/val 切分，id 而非行号，重建语料后 id 集合稳定可复评 → `data/split.json`（train 9293 / val 1032，disjoint+coverage 已验证）。

## 新闻热源扩展（2026-12-18 十一次接入，定位=热新闻爬虫/数据接口）

RSS 19 → 28 源，`errors={}`、news 段 28 源可见。新源（均 200 实测）：

- 中文：人民日报（feedx 镜像）、人民网时政/财经/国际（people.com.cn 官方 RSS）。注意 people.com.cn 频道 RSS 实测停在 2025-06 更新（时政/财经/国际首条 2025-06-05，house 停 2024-08），feedx 人民日报镜像为当日更新——官方 RSS 半停更，热新闻主力仍是 sina zhibo/roll 段。
- 财经快讯：Investing.com news、FXStreet。
- 加密：CoinTelegraph、Decrypt（CoinDesk 429 复测仍拒）。
- 科技：Ars Technica。

本轮死路记录（不重试）：财联社 nodeapi 404 + rsshub.cls 403、澎湃 rsshub 403、界面 403、AP rsshub 403、证券时报/中证网/21财经/每经/一财/yicai/ifeng/zaobao 官网 RSS 404、wallstcn/cnBeta/dwnews/cnstock SSL EOF、QQ news 重定向页非 feed、雪球 listV2 400、gov.cn 404、cs.com.cn 404。

## TDX 精华资讯历史（2026-12-18 接入，向前补全主力）

- 源：tdx-cli `news-zx --query jhzx_list --key {2,3,4} --date YYYYMMDD`（TQLEX page3.tdx.com.cn:7615），**历史可拉到 2019-12-16**，标题+rec_id+info_type（201要闻/202政策/203市场/206海外/207公司），旧版无正文。
- 抓取：`scripts/fetch_tdx_history.py --start YYYY-MM-DD --end YYYY-MM-DD [--keys 2,3,4]`——逐版 subprocess 调 tdx-cli（1s 节流、20s 超时），去重 = 本文件已有 id + tgb-scraper `data/news-roll/tdx-jhzx/*/index.jsonl` 的 upstream_id（前缀 tdx-jhzx-）；输出 `data/tdx-jhzx-history.jsonl`（id/source/title/text/createdAt 日粒度/editionKey/infoType），追加式幂等可续跑。
- 已抓：2026-12-08→12-18 缺口 1451 行；2025-01-01→2026-12-07 back catalog 进行中（tgb-scraper 另有已核对索引 72329 行：2025 39088 + 2026 33241，fetch 时自动跳过）。
- 清洗：`build_clean_corpus.py` 把 TDX 行（标题当 body、infoType 当 tag、日粒度时间）与 sina 历史库同构并入 clean-corpus.jsonl。
- OpenForesight（HF nikhilchandak/OpenForesight，MIT）为下一层参照：文章+可解析问题+答案三件套，中文化改造，不含 K 线。

## OpenForesight 式问题+答案层（2026-12-18 接入）

- 生成：`scripts/build_qa_layer.py` 离线读 `data/clean-corpus.jsonl`（80061 行）+ `data/split.json`，纯模板抽取，无网络、无 K 线对齐 → `data/qa-layer.jsonl`（39031 条，来自 31484 行语料，覆盖率 39.3%；48577 行无可抽取事实被跳过并计数）。
- 字段（中文化对齐 OpenForesight）：question_title（模板问题）/ background / resolution_criteria（答案以 article_maintext 原文为准）/ answer / article_maintext / article_publish_date / data_source / resolution_date / pattern / evidence / qa_id / split（继承语料 seed42 切分：train 35079 / val 3952）。
- 模式与计数：涨跌幅 18176 / 金额 14828 / 政策主体 5357 / 政策发布 389 / 利率动作 198 / 回购 50 / 数据发布 33。正文无可解析数值/实体/机构的行不产 QA，行数在运行输出中报告。

## LLM 开放式问答层（2026-12-18 启动，生成中）

- 动因：模板 7 类封闭问题覆盖窄（39.3%），开放式问题交给 LLM 生成，覆盖其余语料。
- 生成：tgb-scraper `data/news-roll/gen_qa_llm.py` 读 `data/clean-corpus.jsonl`（66173 行合格语料，text=title+body 截 1500），调 magpie 本地端点 `http://127.0.0.1:3425/v1/chat/completions`（免 key，模型 `futureppo/glm-4.7-flash`，批 20，约 7s/批），输出 `data/news-roll/qa-llm.jsonl` 追加写、按 source_id 断点续跑；带 msvcrt 单例锁（`qa-llm.lock`，防并发追加撕裂输出）。
- 字段：与模板层同构（question_title/answer/article_maintext/article_publish_date/data_source 等），另加 `qa_id=qa-llm-<id>`、`generator=open-question`、`llm`。
- 质量守卫：badq（非疑问句判定）、echo（问题复读原文判定，len>80 或字符集重叠>0.85）；实测数值保真 227/228（answer 中数字必须出现在 maintext，唯一例外为跨文档错配）。
- 交叉污染治理（2026-12-19）：全量扫描答案数字不在对应 maintext 的行（跨文档错配特征）共 54 条（0.79%），隔离至 `qa-llm.jsonl.quarantine`，主文件换入前由标记文件 `qa-llm.cleanup-pending.txt` 记录；被隔离 id 的语料续跑时会重新生成。
- 状态：200 条实测批通过后全量 66173 条单写者后台生成中（断点续跑）；完成数量与最终行数以 `qa-llm.jsonl` 实际行数为准。

## Data Catalog + Discovery（M1 普查 / M2 主动发现，2026-12-19）

- 动因：训练数据生产之前先建观测边界地图——已知有什么、能获得什么、什么不可观测，按现实变量而非接口数量定覆盖。
- M1 扫描器：tgb-scraper `data/news-roll/build_catalog.py` 扫四仓与本地库生成 `catalog.json`（28 项资产：行数/字段/新鲜度/调度），可重跑刷新；worldmonitor 侧登记 33 个 `fetch_*` 聚合段与三个数据文件。
- 变量映射：同目录 `variable_map.json` 以 25 个现实变量为键（价格/全文/标题/实体/事件/预期/库存/航运/产能等），状态四级 observed 9 / partial 6 / missing 8 / unobservable 2；未公开政策安排与交易员真实意图单列不可观测，不编造。
- M2 需求单：`discovery_intake.py` 从 missing/partial 生成 `discovery_queue.json`（14 单，按动作分自取/自标注/外部key），状态机 queued → verifying → registered | unobservable；接入成功后回填资产地图并把变量状态改 observed。
- RazorMind 身份：F:/projects 无同名目录（glob 实测），按 futappo 本地端点登记为 LLM 访问层并标注待确认，未编造仓库。
- 入仓说明：news-roll 目录默认被 tgb-scraper .gitignore 吞，用文件级否定规则只放行脚本与地图产物（见 tgb-scraper 提交 d5e368d）。
