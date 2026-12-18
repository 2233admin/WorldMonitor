import { Panel } from './Panel';
import { escapeHtml, unsafeRawHtml } from '@/utils/sanitize';

interface QuoteRow {
  symbol: string;
  label: string;
  price: number | null;
  changePct: number | null;
}

interface FearGreedRow {
  value: number;
  label: string;
  date: string;
}

interface PolymarketRow {
  question: string;
  yesPct: number | null;
  volume24hr: number | null;
}

interface NewsFeed {
  source: string;
  items: { title: string; link: string; pubDate: string }[];
}

interface YieldRow {
  symbol: string;
  label: string;
  yield: number | null;
  changeBp: number | null;
}

interface CotRow {
  market: string;
  noncommLong: number;
  noncommShort: number;
  net: number;
  netChangeWeek: number;
  openInterest: number;
}

interface MacroSection {
  asOf: string;
  yields: YieldRow[];
  cot: CotRow[];
}

interface CalendarEvent {
  title: string;
  country: string;
  date: string;
  impact: string;
  forecast: string;
  previous: string;
}

interface EarningsRow {
  symbol: string;
  company: string;
  time: string;
  marketCap: string;
  revenueEstimate: string;
  epsEstimate: string;
}

interface IpoRow {
  date: string;
  symbol: string;
  company: string;
  price: string;
  current: string;
  return: string;
}

interface CalendarSection {
  events: CalendarEvent[];
  earnings?: EarningsRow[];
  ipos?: IpoRow[];
}

interface StablecoinRow {
  symbol: string;
  name: string;
  price: number | null;
  circulating: number;
  change1dPct: number;
  change7dPct: number;
}

interface AaiiSection {
  weekEnding: string;
  bullish: number;
  bullishAvg: number;
  neutral: number;
  neutralAvg: number;
  bearish: number;
  bearishAvg: number;
}

interface MaterialRow {
  title: string;
  date: string;
}

interface QuakeRow {
  mag: number | null;
  place: string;
  time: string;
  url: string;
  tsunami: number;
}

interface CoinGeckoRow {
  symbol: string;
  name: string;
  price: number | null;
  change24hPct: number | null;
  marketCap: number | null;
}

interface WbRow {
  indicator: string;
  country: string;
  year: string;
  value: number;
}

interface NasaRow {
  name: string;
  diameterKm: number;
  hazardous: boolean;
  missKm: number | null;
  velocityKms: number | null;
}

interface FredRow {
  id: string;
  label: string;
  date: string;
  value: number;
}

interface CgSymbol {
  symbol: string;
  name: string;
  price: number | null;
  oi: number | null;
  oi24hPct: number | null;
  funding: number | null;
}

interface CoinGlassSection {
  totalOi: number | null;
  oi24hPct: number | null;
  volUsd: number | null;
  vol24hPct: number | null;
  symbols: CgSymbol[];
}

interface WsbRow {
  rank: number | null;
  ticker: string;
  name: string;
  mentions: number | null;
  mentions24hAgo: number | null;
  upvotes: number | null;
}

interface EtfFlowRow {
  date: string;
  total: string;
  GBTC: string | null;
  IBIT: string | null;
  FBTC: string | null;
}

interface EtfFlowsSection {
  columns: string[];
  rows: EtfFlowRow[];
  unitNote: string;
  tableKind?: string;
}

interface HnRow {
  title: string;
  points: number;
  comments: number;
}

interface ArxivRow {
  title: string;
  date: string;
}

interface GhRow {
  repo: string;
  starsToday: string;
  desc: string;
}

interface ProgressRow {
  label: string;
  year: string;
  value: number;
}

interface ClockRow {
  city: string;
  time: string;
  date: string;
}

interface WeatherRow {
  city: string;
  temp: number;
  label: string;
  wind: number | null;
}

interface AqRow {
  city: string;
  aqi: number | null;
  pm25: number | null;
}

interface DisasterRow {
  title: string;
  category: string;
  date: string;
}

interface StatusRow {
  name: string;
  indicator: string;
  desc: string;
}

interface DigestRow {
  label: string;
  text: string;
}

interface AggregatePayload {
  generatedAt: string;
  sections: {
    quotes?: QuoteRow[];
    ecbFx?: { date: string; rates: Record<string, number> };
    fearGreed?: FearGreedRow[];
    polymarket?: PolymarketRow[];
    macro?: MacroSection;
    calendar?: CalendarSection;
    stablecoins?: StablecoinRow[];
    aaii?: AaiiSection;
    materialEvents?: MaterialRow[];
    quakes?: QuakeRow[];
    coingecko?: CoinGeckoRow[];
    worldbank?: WbRow[];
    nasa?: NasaRow[];
    imf?: WbRow[];
    fred?: FredRow[];
    coinglass?: CoinGlassSection;
    wsb?: WsbRow[];
    etfFlows?: EtfFlowsSection;
    hn?: HnRow[];
    arxiv?: ArxivRow[];
    github?: GhRow[];
    progress?: ProgressRow[];
    worldclock?: ClockRow[];
    weatherNow?: WeatherRow[];
    airQuality?: AqRow[];
    disasters?: DisasterRow[];
    serviceStatus?: StatusRow[];
    digest?: DigestRow[];
    news?: NewsFeed[];
    cnMarkets?: CnMarketRow[];
    chinaMacro?: ChinaMacroSection;
    cnNews?: CnNewsRow[];
  };
  errors?: Record<string, string>;
}

const FS = 'calc(var(--fs-sm) * var(--wm-panel-effective-scale, 1))';
const FS_XS = 'calc(var(--fs-xs) * var(--wm-panel-effective-scale, 1))';

function sectionTitle(text: string): string {
  return `<div style="font-size:${FS};font-weight:var(--fw-strong);color:var(--text);margin:8px 0 4px">${escapeHtml(text)}</div>`;
}

interface CnMarketRow {
  kind: string;
  name: string;
  value: number;
  change: number | null;
  changePct: number | null;
}

function cnMarketsSection(rows: CnMarketRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map((r) => {
      const up = (r.changePct ?? 0) >= 0;
      const color = r.changePct === null ? 'var(--text-dim)' : up ? 'var(--error,#e05c5c)' : 'var(--success,#4caf7d)';
      // CN convention: red = up, green = down.
      const pct = r.changePct === null ? '—' : `${up ? '+' : ''}${r.changePct.toFixed(2)}%`;
      const value = r.value.toLocaleString('en-US', { maximumFractionDigits: 2 });
      return `<div style="display:flex;align-items:center;gap:6px;margin:2px 0;font-size:${FS}">
        <span style="width:96px;flex:none;color:var(--text)">${escapeHtml(r.name)}</span>
        <span style="width:96px;flex:none;text-align:right;color:var(--text)">${value}</span>
        <span style="width:64px;flex:none;text-align:right;color:${color}">${pct}</span>
      </div>`;
    })
    .join('');
  return `<div>${sectionTitle('中国市场（新浪行情）')}${body}</div>`;
}

interface ChinaMacroSection {
  lpr?: { date: string; '1y': number; '5y': number };
  cpi?: { same?: number; seq?: number; period?: string };
  ppi?: { same?: number; period?: string };
  pmi?: { make?: number; nmake?: number; period?: string };
  gdp?: { sum?: number; base?: number; period?: string };
  money?: { m2?: number; m2yoy?: number; m1?: number; m1yoy?: number; socialFinancing?: number; sfyoy?: number };
}

function chinaMacroSection(m: ChinaMacroSection): string {
  const rows: string[] = [];
  if (m.lpr) rows.push(`LPR ${m.lpr.date}：1年 <b>${m.lpr['1y']}%</b> · 5年 <b>${m.lpr['5y']}%</b>`);
  if (m.cpi) rows.push(`CPI ${m.cpi.period || ''}：同比 ${m.cpi.same ?? '—'}%${m.cpi.seq !== undefined ? ` · 环比 ${m.cpi.seq}%` : ''}`);
  if (m.ppi) rows.push(`PPI ${m.ppi.period || ''}：同比 ${m.ppi.same ?? '—'}%`);
  if (m.pmi) rows.push(`PMI ${m.pmi.period || ''}：制造业 ${m.pmi.make ?? '—'} · 非制造业 ${m.pmi.nmake ?? '—'}`);
  if (m.gdp) rows.push(`GDP ${m.gdp.period || ''}：累计 ${m.gdp.base ?? '—'} 亿元 · 同比 ${m.gdp.sum ?? '—'}%`);
  if (m.money) rows.push(`货币：M2 ${m.money.m2 ?? '—'} 万亿（+${m.money.m2yoy ?? '—'}%）· M1 ${m.money.m1 ?? '—'} 万亿 · 社融 ${m.money.socialFinancing ?? '—'} 万亿（+${m.money.sfyoy ?? '—'}%）`);
  if (!rows.length) return '';
  return `<div>${sectionTitle('中国宏观')}${rows.map((r) => `<div style="font-size:${FS};color:var(--text);margin:2px 0">${r}</div>`).join('')}</div>`;
}

interface CnNewsRow {
  time: string;
  text: string;
  tags: string[];
}

function cnNewsSection(rows: CnNewsRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .slice(0, 15)
    .map((r) => {
      const tag = r.tags.length ? `<span style="color:var(--accent,#e8b33d)">[${escapeHtml(r.tags.join('/'))}]</span> ` : '';
      return `<div style="margin:3px 0;font-size:${FS_XS};color:var(--text)">
        <span style="color:var(--text-dim)">${escapeHtml(r.time.slice(5, 16))}</span> ${tag}${escapeHtml(r.text.slice(0, 80))}</div>`;
    })
    .join('');
  return `<div>${sectionTitle('中国快讯（新浪 7×24）')}${body}</div>`;
}

function quotesSection(rows: QuoteRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map((r) => {
      const up = (r.changePct ?? 0) >= 0;
      const color = r.changePct === null ? 'var(--text-dim)' : up ? 'var(--success,#4caf7d)' : 'var(--error,#e05c5c)';
      const pct = r.changePct === null ? '—' : `${up ? '+' : ''}${r.changePct.toFixed(2)}%`;
      const price = r.price === null ? '—' : r.price.toLocaleString('en-US', { maximumFractionDigits: 2 });
      return `<div style="display:flex;align-items:center;gap:6px;margin:2px 0;font-size:${FS}">
        <span style="width:86px;flex:none;color:var(--text)">${escapeHtml(r.label)}</span>
        <span style="width:92px;flex:none;text-align:right;color:var(--text)">${price}</span>
        <span style="width:64px;flex:none;text-align:right;color:${color}">${pct}</span>
      </div>`;
    })
    .join('');
  return `<div>${sectionTitle('行情报价（Yahoo）')}${body}</div>`;
}

function fearGreedSection(rows: FearGreedRow[]): string {
  if (!rows.length) return '';
  const cur = rows[0];
  if (!cur) return '';
  const history = rows.map((r) => r.value).join(' · ');
  return `<div>${sectionTitle('加密恐惧贪婪')}
    <div style="font-size:${FS};color:var(--text)">当前 <b>${cur.value}</b> · ${escapeHtml(cur.label)}</div>
    <div style="font-size:${FS_XS};color:var(--text-dim)">近7日：${history}</div>
  </div>`;
}

function polymarketSection(rows: PolymarketRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map((r) => {
      const pct = r.yesPct === null ? '—' : `${r.yesPct.toFixed(1)}%`;
      return `<div style="display:flex;align-items:center;gap:6px;margin:2px 0;font-size:${FS}">
        <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text)">${escapeHtml(r.question)}</span>
        <span style="flex:none;color:var(--accent,#e8b33d)">${pct}</span>
      </div>`;
    })
    .join('');
  return `<div>${sectionTitle('Polymarket 热门预测')}${body}</div>`;
}

function ecbSection(fx: { date: string; rates: Record<string, number> }): string {
  const parts = Object.entries(fx.rates)
    .map(([cur, rate]) => `${cur} ${rate}`)
    .join(' · ');
  return `<div>${sectionTitle(`ECB 汇率（${fx.date}，每欧元）`)}
    <div style="font-size:${FS_XS};color:var(--text-dim)">${escapeHtml(parts)}</div>
  </div>`;
}

function newsSection(feeds: NewsFeed[]): string {
  if (!feeds.length) return '';
  const body = feeds
    .map(
      (f) =>
        `<div style="font-size:${FS_XS};font-weight:var(--fw-strong);color:var(--text-dim);margin-top:6px">${escapeHtml(f.source)}</div>` +
        f.items
          .map(
            (it) =>
              `<div style="margin:2px 0;font-size:${FS};color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(it.title)}</div>`,
          )
          .join(''),
    )
    .join('');
  return `<div>${sectionTitle('财经头条 RSS')}${body}</div>`;
}

function macroSection(m: MacroSection): string {
  const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
  const color = (n: number) => (n >= 0 ? 'var(--success)' : 'var(--error)');
  const yields = m.yields
    .map(
      (y) =>
        `<span style="margin-right:10px">${escapeHtml(y.label)} <b>${y.yield ?? '—'}%</b> ` +
        `<span style="color:${color(y.changeBp ?? 0)}">${signed(y.changeBp ?? 0)}bp</span></span>`,
    )
    .join('');
  const cot = m.cot
    .map((c) => {
      const name = escapeHtml(c.market.split(' - ')[0] ?? c.market);
      return `<div style="display:flex;justify-content:space-between;gap:8px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${name}</span>` +
        `<span style="white-space:nowrap"><span style="color:${color(c.net)}">净 ${signed(c.net).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}</span> ` +
        `<span style="color:${color(c.netChangeWeek)}">周 ${signed(c.netChangeWeek).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}</span></span></div>`;
    })
    .join('');
  return `<div>${sectionTitle(`宏观：美债收益率 + CFTC COT（${m.asOf}）`)}
    <div style="font-size:${FS}">${yields}</div>
    <div style="font-size:${FS_XS};color:var(--text-dim);margin:4px 0 2px">非商业（管理基金）净头寸 / 周变化</div>
    ${cot}
  </div>`;
}

function calendarSection(cal: CalendarSection): string {
  const impactColor = (i: string) => (i === 'High' ? 'var(--error)' : i === 'Medium' ? 'var(--warning)' : 'var(--text-dim)');
  const rows = cal.events
    .map((e) => {
      const when = escapeHtml(e.date.slice(5, 16).replace('T', ' '));
      const extra = [e.forecast ? `预期 ${e.forecast}` : '', e.previous ? `前值 ${e.previous}` : ''].filter(Boolean).join(' · ');
      return `<div style="display:flex;justify-content:space-between;gap:8px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><span style="color:var(--text-dim)">${when}</span> ${escapeHtml(e.country)} ${escapeHtml(e.title)}</span>` +
        `<span style="white-space:nowrap"><span style="color:${impactColor(e.impact)}">${escapeHtml(e.impact)}</span>` +
        (extra ? ` <span style="color:var(--text-dim)">${escapeHtml(extra)}</span>` : '') +
        `</span></div>`;
    })
    .join('');
  const subTitle = (t: string) => `<div style="font-size:${FS_XS};color:var(--text-dim);margin:6px 0 2px">${t}</div>`;
  const earnings = (cal.earnings ?? [])
    .map(
      (e) =>
        `<div style="display:flex;justify-content:space-between;gap:8px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b>${escapeHtml(e.symbol)}</b> ${escapeHtml(e.company)}</span>` +
        `<span style="white-space:nowrap"><span style="color:var(--text-dim)">${escapeHtml(e.time)}</span> EPS ${escapeHtml(e.epsEstimate)}</span></div>`,
    )
    .join('');
  const ipos = (cal.ipos ?? [])
    .map(
      (p) =>
        `<div style="display:flex;justify-content:space-between;gap:8px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><span style="color:var(--text-dim)">${escapeHtml(p.date)}</span> <b>${escapeHtml(p.symbol)}</b> ${escapeHtml(p.company)}</span>` +
        `<span style="white-space:nowrap">${escapeHtml(p.price)} → ${escapeHtml(p.current)}</span></div>`,
    )
    .join('');
  return `<div>${sectionTitle('事件日历（经济事件，未来 20 条）')}${rows}` +
    (earnings ? `${subTitle('今日财报（StockAnalysis）')}${earnings}` : '') +
    (ipos ? `${subTitle('近期 IPO（StockAnalysis，按日期倒序）')}${ipos}` : '') +
    `</div>`;
}

function stablecoinsSection(rows: StablecoinRow[]): string {
  const signedPct = (n: number) => (n >= 0 ? `+${n.toFixed(2)}%` : `${n.toFixed(2)}%`);
  const color = (n: number) => (n >= 0 ? 'var(--success)' : 'var(--error)');
  const body = rows
    .map(
      (r) =>
        `<div style="display:flex;justify-content:space-between;gap:8px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b>${escapeHtml(r.symbol)}</b> ${escapeHtml(r.name)}</span>` +
        `<span style="white-space:nowrap">${(r.circulating / 1e9).toFixed(1)}B ` +
        `<span style="color:${color(r.change1dPct)}">${signedPct(r.change1dPct)}</span> ` +
        `<span style="color:${color(r.change7dPct)}">${signedPct(r.change7dPct)}</span></span></div>`,
    )
    .join('');
  return `<div>${sectionTitle('稳定币（DeFiLlama，前 8 市值）')}${body}</div>`;
}

function aaiiSection(a: AaiiSection): string {
  return `<div>${sectionTitle(`AAII 散户情绪（截至 ${a.weekEnding}）`)}` +
    `<div style="font-size:${FS};color:var(--text)">看涨 <b>${a.bullish}%</b> <span style="color:var(--text-dim)">(均值 ${a.bullishAvg}%)</span> · ` +
    `中性 <b>${a.neutral}%</b> <span style="color:var(--text-dim)">(${a.neutralAvg}%)</span> · ` +
    `看跌 <b>${a.bearish}%</b> <span style="color:var(--text-dim)">(${a.bearishAvg}%)</span></div></div>`;
}

function materialSection(rows: MaterialRow[]): string {
  const body = rows
    .map(
      (r) =>
        `<div style="margin:2px 0;font-size:${FS};color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">` +
        `<span style="color:var(--text-dim)">${escapeHtml(r.date)}</span> ${escapeHtml(r.title)}</div>`,
    )
    .join('');
  return `<div>${sectionTitle('SEC 8-K 重大事件（最新 10 份）')}${body}</div>`;
}

function quakesSection(rows: QuakeRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map(
      (r) =>
        `<div style="display:flex;gap:6px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="flex:none;font-weight:var(--fw-strong);color:${(r.mag ?? 0) >= 6 ? 'var(--error,#e05c5c)' : 'var(--accent,#e8b33d)'}">M${r.mag ?? '—'}</span>` +
        `<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(r.place)}${r.tsunami ? ' · 海啸预警' : ''}</span>` +
        `<span style="flex:none;color:var(--text-dim)">${escapeHtml(r.time)}</span></div>`,
    )
    .join('');
  return `<div>${sectionTitle('近月强震（USGS，M4.5+ 前 15）')}${body}</div>`;
}

function coingeckoSection(rows: CoinGeckoRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map((r) => {
      const pct = r.change24hPct === null ? '—' : `${r.change24hPct >= 0 ? '+' : ''}${r.change24hPct.toFixed(2)}%`;
      const color = r.change24hPct === null ? 'var(--text-dim)' : r.change24hPct >= 0 ? 'var(--success,#4caf7d)' : 'var(--error,#e05c5c)';
      const price = r.price === null ? '—' : `$${r.price.toLocaleString('en-US', { maximumFractionDigits: r.price < 1 ? 4 : 2 })}`;
      return `<div style="display:flex;align-items:center;gap:6px;margin:2px 0;font-size:${FS}">
        <span style="width:74px;flex:none;color:var(--text)"><b>${escapeHtml(r.symbol)}</b></span>
        <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text-dim)">${escapeHtml(r.name)}</span>
        <span style="flex:none;text-align:right;color:var(--text)">${price}</span>
        <span style="width:64px;flex:none;text-align:right;color:${color}">${pct}</span>
      </div>`;
    })
    .join('');
  return `<div>${sectionTitle('加密市值前 10（CoinGecko）')}${body}</div>`;
}

function worldbankSection(rows: WbRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map(
      (r) =>
        `<div style="display:flex;gap:6px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="width:118px;flex:none;color:var(--text-dim)">${escapeHtml(r.indicator)}</span>` +
        `<span style="width:52px;flex:none">${escapeHtml(r.country)}</span>` +
        `<span style="flex:none;text-align:right"><b>${r.value}%</b> <span style="color:var(--text-dim)">(${escapeHtml(r.year)})</span></span></div>`,
    )
    .join('');
  return `<div>${sectionTitle('世行宏观指标（最新年，FRED 替代）')}${body}</div>`;
}

function nasaSection(rows: NasaRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map(
      (r) =>
        `<div style="display:flex;gap:6px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(r.name)}${r.hazardous ? ' <span style="color:var(--error,#e05c5c)">潜在危险</span>' : ''}</span>` +
        `<span style="flex:none;color:var(--text-dim)">Ø${r.diameterKm}km${r.velocityKms !== null ? ` · ${r.velocityKms}km/s` : ''}</span></div>`,
    )
    .join('');
  return `<div>${sectionTitle('未来7日近地小行星（JPL CAD，按距离前 8）')}${body}</div>`;
}

function imfSection(rows: WbRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map(
      (r) =>
        `<div style="display:flex;gap:6px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="width:118px;flex:none;color:var(--text-dim)">${escapeHtml(r.indicator)}</span>` +
        `<span style="width:52px;flex:none">${escapeHtml(r.country)}</span>` +
        `<span style="flex:none;text-align:right"><b>${r.value}%</b> <span style="color:var(--text-dim)">(${escapeHtml(r.year)})</span></span></div>`,
    )
    .join('');
  return `<div>${sectionTitle('IMF 宏观指标（最新实际年，预测年份已排除）')}${body}</div>`;
}

function fredSection(rows: FredRow[]): string {
  if (!rows.length) return '';
  const fmt = (v: number): string =>
    Math.abs(v) >= 10000 ? v.toLocaleString('en-US', { maximumFractionDigits: 0 }) : v.toFixed(2);
  const body = rows
    .map(
      (r) =>
        `<div style="display:flex;gap:6px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(r.label)}</span>` +
        `<span style="flex:none;text-align:right"><b>${fmt(r.value)}</b> <span style="color:var(--text-dim)">(${escapeHtml(r.date)})</span></span></div>`,
    )
    .join('');
  return `<div>${sectionTitle('FRED 最新观测（经中转取系列页，8 序列）')}${body}</div>`;
}

function coinglassSection(cg: CoinGlassSection): string {
  if (!cg.symbols?.length) return '';
  const usdB = (v: number | null): string => (v === null ? '—' : `$${(v / 1e9).toFixed(2)}B`);
  const pct = (v: number | null): string => (v === null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`);
  const pctColor = (v: number | null): string =>
    v === null ? 'var(--text-dim)' : v >= 0 ? 'var(--success)' : 'var(--error)';
  const body = cg.symbols
    .map(
      (r) =>
        `<div style="display:flex;gap:6px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="width:64px;flex:none"><b>${escapeHtml(r.symbol)}</b> <span style="color:var(--text-dim)">${escapeHtml(r.name)}</span></span>` +
        `<span style="flex:none">${r.price === null ? '—' : `$${r.price.toLocaleString('en-US', { maximumFractionDigits: 2 })}`}</span>` +
        `<span style="flex:none;text-align:right">OI ${usdB(r.oi)}</span>` +
        `<span style="flex:none;text-align:right;color:${pctColor(r.oi24hPct)}">${pct(r.oi24hPct)}</span>` +
        `<span style="flex:none;text-align:right;color:var(--text-dim)">费率 ${r.funding === null ? '—' : `${r.funding.toFixed(4)}%`}</span></div>`,
    )
    .join('');
  const head =
    `<div style="margin:2px 0 4px;font-size:${FS};color:var(--text)">全市场未平仓 <b>${usdB(cg.totalOi)}</b> ` +
    `<span style="color:${pctColor(cg.oi24hPct)}">24h ${pct(cg.oi24hPct)}</span></div>`;
  return `<div>${sectionTitle('CoinGlass 未平仓与资金费率（页面抓取）')}${head}${body}</div>`;
}

function wsbSection(rows: WsbRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map((r) => {
      const diff = r.mentions !== null && r.mentions24hAgo !== null ? r.mentions - r.mentions24hAgo : null;
      const delta =
        diff === null
          ? ''
          : ` <span style="color:${diff >= 0 ? 'var(--success)' : 'var(--error)'}">${diff >= 0 ? '+' : ''}${diff}</span>`;
      return (
        `<div style="display:flex;gap:6px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="width:22px;flex:none;color:var(--text-dim);text-align:right">${r.rank ?? ''}</span>` +
        `<span style="width:52px;flex:none"><b>${escapeHtml(r.ticker)}</b></span>` +
        `<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text-dim)">${escapeHtml(r.name)}</span>` +
        `<span style="flex:none;text-align:right">提及 ${r.mentions ?? '—'}${delta}</span></div>`
      );
    })
    .join('');
  return `<div>${sectionTitle('WSB 热门提及（ApeWisdom，r/wallstreetbets）')}${body}</div>`;
}

function etfFlowsSection(etf: EtfFlowsSection): string {
  if (!etf.rows?.length) return '';
  const flowColor = (tok: string | null): string =>
    tok === null ? 'var(--text-dim)' : tok.startsWith('-') ? 'var(--error)' : 'var(--success)';
  const body = etf.rows
    .map(
      (r) =>
        `<div style="display:flex;gap:6px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="width:76px;flex:none;color:var(--text-dim)">${escapeHtml(r.date)}</span>` +
        `<span style="flex:none;text-align:right">Total <b style="color:${flowColor(r.total)}">${escapeHtml(r.total)}</b></span>` +
        `<span style="flex:none;text-align:right;color:${flowColor(r.IBIT)}">IBIT ${escapeHtml(r.IBIT ?? '—')}</span>` +
        `<span style="flex:none;text-align:right;color:${flowColor(r.FBTC)}">FBTC ${escapeHtml(r.FBTC ?? '—')}</span>` +
        `<span style="flex:none;text-align:right;color:${flowColor(r.GBTC)}">GBTC ${escapeHtml(r.GBTC ?? '—')}</span></div>`,
    )
    .join('');
  const note = etf.unitNote
    ? `<div style="font-size:${FS_XS};color:var(--text-dim);margin-top:2px">${escapeHtml(etf.unitNote)}</div>`
    : '';
  return `<div>${sectionTitle(`BTC ETF 净流入（CoinGlass ${etf.tableKind ?? ''} 表，近6日原始值）`)}${body}${note}</div>`;
}

function hnSection(rows: HnRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map(
      (r) =>
        `<div style="display:flex;gap:6px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(r.title)}</span>` +
        `<span style="flex:none;color:var(--text-dim)">▲${r.points.toLocaleString()} 💬${r.comments.toLocaleString()}</span></div>`,
    )
    .join('');
  return `<div>${sectionTitle('Hacker News 热帖（Algolia 首页）')}${body}</div>`;
}

function arxivSection(rows: ArxivRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map(
      (r) =>
        `<div style="display:flex;gap:6px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="flex:none;color:var(--text-dim)">${escapeHtml(r.date)}</span>` +
        `<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(r.title)}</span></div>`,
    )
    .join('');
  return `<div>${sectionTitle('arXiv 最新 cs.AI 论文')}${body}</div>`;
}

function githubSection(rows: GhRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map(
      (r) =>
        `<div style="display:flex;gap:6px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="flex:none"><b>${escapeHtml(r.repo)}</b></span>` +
        `<span style="flex:none;color:var(--success)">⭐${escapeHtml(r.starsToday)}</span>` +
        `<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text-dim)">${escapeHtml(r.desc)}</span></div>`,
    )
    .join('');
  return `<div>${sectionTitle('GitHub Trending 今日（stars today）')}${body}</div>`;
}

function progressSection(rows: ProgressRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map(
      (r) =>
        `<div style="display:flex;gap:6px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(r.label)}</span>` +
        `<span style="flex:none;text-align:right"><b>${r.value}</b> <span style="color:var(--text-dim)">(${escapeHtml(r.year)})</span></span></div>`,
    )
    .join('');
  return `<div>${sectionTitle('人类进步指标（OWID 世界值）')}${body}</div>`;
}

function clockSection(rows: ClockRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map(
      (r) =>
        `<span style="display:inline-block;margin:2px 8px 2px 0;font-size:${FS};color:var(--text)">${escapeHtml(r.city)} <b>${escapeHtml(r.time)}</b> <span style="color:var(--text-dim)">${escapeHtml(r.date)}</span></span>`,
    )
    .join('');
  return `<div>${sectionTitle('世界时钟（本地计算）')}<div>${body}</div></div>`;
}

function weatherNowSection(rows: WeatherRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map(
      (r) =>
        `<span style="display:inline-block;margin:2px 8px 2px 0;font-size:${FS};color:var(--text)">${escapeHtml(r.city)} <b>${r.temp}°</b> ${escapeHtml(r.label)} <span style="color:var(--text-dim)">风${r.wind ?? '-'}km/h</span></span>`,
    )
    .join('');
  return `<div>${sectionTitle('六城天气（Open-Meteo 实时）')}<div>${body}</div></div>`;
}

function airQualitySection(rows: AqRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map(
      (r) =>
        `<span style="display:inline-block;margin:2px 8px 2px 0;font-size:${FS};color:var(--text)">${escapeHtml(r.city)} AQI <b>${r.aqi ?? '-'}</b> <span style="color:var(--text-dim)">PM2.5 ${r.pm25 ?? '-'}</span></span>`,
    )
    .join('');
  return `<div>${sectionTitle('空气质量（Open-Meteo）')}<div>${body}</div></div>`;
}

function disastersSection(rows: DisasterRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map(
      (r) =>
        `<div style="display:flex;gap:6px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="flex:none;color:var(--text-dim)">${escapeHtml(r.date)}</span>` +
        `<span style="flex:none;color:var(--error)">${escapeHtml(r.category)}</span>` +
        `<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(r.title)}</span></div>`,
    )
    .join('');
  return `<div>${sectionTitle('全球自然灾害事件（NASA EONET）')}${body}</div>`;
}

function serviceStatusSection(rows: StatusRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map(
      (r) =>
        `<div style="display:flex;gap:6px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="flex:none"><b>${escapeHtml(r.name)}</b></span>` +
        `<span style="flex:none;color:${r.indicator === 'none' ? 'var(--success)' : 'var(--error)'}">${escapeHtml(r.desc)}</span></div>`,
    )
    .join('');
  return `<div>${sectionTitle('服务状态（GitHub/Cloudflare）')}${body}</div>`;
}

function digestSection(rows: DigestRow[]): string {
  if (!rows.length) return '';
  const body = rows
    .map(
      (r) =>
        `<div style="display:flex;gap:6px;margin:2px 0;font-size:${FS};color:var(--text)">` +
        `<span style="flex:none;color:var(--text-dim)">${escapeHtml(r.label)}</span>` +
        `<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(r.text)}</span></div>`,
    )
    .join('');
  return `<div>${sectionTitle('今日简报（本地模板生成）')}${body}</div>`;
}


export class AggregatePanel extends Panel {
  private data: AggregatePayload | null = null;

  constructor() {
    super({
      id: 'aggregated-sources',
      title: '公开源聚合',
      showCount: true,
      infoTooltip:
        '本地聚合的免费公开源静态快照（scripts/aggregate_sources.py）：Yahoo 行情、ECB 汇率、加密恐贪指数、AAII 散户情绪、Polymarket 热门市场、CNBC/MarketWatch RSS 头条、美债收益率与 CFTC COT 持仓、faireconomy 经济事件日历、StockAnalysis 今日财报与近期 IPO、DeFiLlama 稳定币市值、SEC 8-K 重大事件。本地 dev 下原生 /api 不可用，故用免 key 公开接口直取替代。',
    });
  }

  public async fetchData(): Promise<boolean> {
    this.showLoading();
    try {
      const resp = await fetch('/data/aggregated.json', { signal: this.signal });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      this.data = (await resp.json()) as AggregatePayload;
      this.renderPanel();
      return true;
    } catch (e) {
      if (!this.isAbortError(e)) {
        this.showError(e instanceof Error ? e.message : '聚合数据加载失败', () => void this.fetchData());
      }
      return false;
    }
  }

  private renderPanel(): void {
    if (!this.data) return;
    const s = this.data.sections;
    const count = (s.quotes?.length ?? 0) + (s.polymarket?.length ?? 0) + (s.macro?.cot.length ?? 0) + ((s.calendar?.events.length ?? 0) + (s.calendar?.earnings?.length ?? 0) + (s.calendar?.ipos?.length ?? 0)) + (s.stablecoins?.length ?? 0) + (s.materialEvents?.length ?? 0) + (s.quakes?.length ?? 0) + (s.coingecko?.length ?? 0) + (s.worldbank?.length ?? 0) + (s.nasa?.length ?? 0) + (s.imf?.length ?? 0) + (s.fred?.length ?? 0) + (s.coinglass?.symbols.length ?? 0) + (s.wsb?.length ?? 0) + (s.etfFlows?.rows.length ?? 0) + (s.hn?.length ?? 0) + (s.arxiv?.length ?? 0) + (s.github?.length ?? 0) + (s.progress?.length ?? 0) + (s.worldclock?.length ?? 0) + (s.weatherNow?.length ?? 0) + (s.airQuality?.length ?? 0) + (s.disasters?.length ?? 0) + (s.serviceStatus?.length ?? 0) + (s.digest?.length ?? 0) + (s.news?.reduce((n, f) => n + f.items.length, 0) ?? 0) + (s.cnMarkets?.length ?? 0) + (s.cnNews?.length ?? 0) + (s.chinaMacro ? Object.keys(s.chinaMacro).length : 0);
    this.setCount(count);
    const html = `<div style="padding:2px 2px 0">
      <div style="font-size:${FS_XS};color:var(--text-dim);margin-bottom:4px">
        生成时间 ${escapeHtml(this.data.generatedAt || '未知')}
      </div>
      ${s.quotes ? quotesSection(s.quotes) : ''}
      ${s.fearGreed ? fearGreedSection(s.fearGreed) : ''}
      ${s.aaii ? aaiiSection(s.aaii) : ''}
      ${s.ecbFx ? ecbSection(s.ecbFx) : ''}
      ${s.macro ? macroSection(s.macro) : ''}
      ${s.stablecoins ? stablecoinsSection(s.stablecoins) : ''}
      ${s.calendar ? calendarSection(s.calendar) : ''}
      ${s.materialEvents ? materialSection(s.materialEvents) : ''}
      ${s.quakes ? quakesSection(s.quakes) : ''}
      ${s.coingecko ? coingeckoSection(s.coingecko) : ''}
      ${s.worldbank ? worldbankSection(s.worldbank) : ''}
      ${s.imf ? imfSection(s.imf) : ''}
      ${s.fred ? fredSection(s.fred) : ''}
      ${s.coinglass ? coinglassSection(s.coinglass) : ''}
      ${s.wsb ? wsbSection(s.wsb) : ''}
      ${s.etfFlows ? etfFlowsSection(s.etfFlows) : ''}
      ${s.hn ? hnSection(s.hn) : ''}
      ${s.arxiv ? arxivSection(s.arxiv) : ''}
      ${s.github ? githubSection(s.github) : ''}
      ${s.progress ? progressSection(s.progress) : ''}
      ${s.worldclock ? clockSection(s.worldclock) : ''}
      ${s.weatherNow ? weatherNowSection(s.weatherNow) : ''}
      ${s.airQuality ? airQualitySection(s.airQuality) : ''}
      ${s.disasters ? disastersSection(s.disasters) : ''}
      ${s.serviceStatus ? serviceStatusSection(s.serviceStatus) : ''}
      ${s.digest ? digestSection(s.digest) : ''}
      ${s.nasa ? nasaSection(s.nasa) : ''}
      ${s.polymarket ? polymarketSection(s.polymarket) : ''}
      ${s.news ? newsSection(s.news) : ''}
      ${s.cnMarkets ? cnMarketsSection(s.cnMarkets) : ''}
      ${s.chinaMacro ? chinaMacroSection(s.chinaMacro) : ''}
      ${s.cnNews ? cnNewsSection(s.cnNews) : ''}
    </div>`;
    this.setSafeContent(unsafeRawHtml(html, 'AggregatePanel renders escaped aggregated snapshot fields'));
  }
}
