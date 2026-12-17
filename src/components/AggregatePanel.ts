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

interface AggregatePayload {
  generatedAt: string;
  sections: {
    quotes?: QuoteRow[];
    ecbFx?: { date: string; rates: Record<string, number> };
    fearGreed?: FearGreedRow[];
    polymarket?: PolymarketRow[];
    news?: NewsFeed[];
  };
  errors?: Record<string, string>;
}

const FS = 'calc(var(--fs-sm) * var(--wm-panel-effective-scale, 1))';
const FS_XS = 'calc(var(--fs-xs) * var(--wm-panel-effective-scale, 1))';

function sectionTitle(text: string): string {
  return `<div style="font-size:${FS};font-weight:var(--fw-strong);color:var(--text);margin:8px 0 4px">${escapeHtml(text)}</div>`;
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

export class AggregatePanel extends Panel {
  private data: AggregatePayload | null = null;

  constructor() {
    super({
      id: 'aggregated-sources',
      title: '公开源聚合',
      showCount: true,
      infoTooltip:
        '本地聚合的免费公开源静态快照（scripts/aggregate_sources.py）：Yahoo 行情、ECB 汇率、加密恐贪指数、Polymarket 热门市场、CNBC/MarketWatch RSS 头条。本地 dev 下原生 /api 不可用，故用免 key 公开接口直取替代。',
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
    const count = (s.quotes?.length ?? 0) + (s.polymarket?.length ?? 0) + (s.news?.reduce((n, f) => n + f.items.length, 0) ?? 0);
    this.setCount(count);
    const html = `<div style="padding:2px 2px 0">
      <div style="font-size:${FS_XS};color:var(--text-dim);margin-bottom:4px">
        生成时间 ${escapeHtml(this.data.generatedAt || '未知')}
      </div>
      ${s.quotes ? quotesSection(s.quotes) : ''}
      ${s.fearGreed ? fearGreedSection(s.fearGreed) : ''}
      ${s.ecbFx ? ecbSection(s.ecbFx) : ''}
      ${s.polymarket ? polymarketSection(s.polymarket) : ''}
      ${s.news ? newsSection(s.news) : ''}
    </div>`;
    this.setSafeContent(unsafeRawHtml(html, 'AggregatePanel renders escaped aggregated snapshot fields'));
  }
}
