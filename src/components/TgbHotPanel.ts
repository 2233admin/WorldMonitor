import { Panel } from './Panel';
import { escapeHtml, unsafeRawHtml } from '@/utils/sanitize';

interface TgbItem {
  rank: number;
  title: string;
  text: string;
  createdAt: string;
  source: string;
  meta?: string;
}

interface TgbSeries {
  ticker: string;
  last: number;
  changePct: number;
  points: [string, number][];
}

interface TgbBoard {
  label: string;
  items: TgbItem[];
  type?: string;
  series?: TgbSeries[];
}

interface TgbPayload {
  generatedFrom: string;
  snapshotAt: string;
  boards: Record<string, TgbBoard>;
}

const FS = 'calc(var(--fs-sm) * var(--wm-panel-effective-scale, 1))';
const FS_XS = 'calc(var(--fs-xs) * var(--wm-panel-effective-scale, 1))';

function rankSection(board: { label: string; items: TgbItem[] }): string {
  if (board.items.length === 0) return '';
  const rows = board.items
    .map((it) => {
      const pct = Math.max(4, Math.round(((board.items.length - it.rank + 1) / board.items.length) * 100));
      const detail = it.text && it.text !== it.title ? ` <span style="color:var(--text-dim)">· ${escapeHtml(it.text.slice(0, 60))}</span>` : '';
      const meta = it.meta ? ` <span style="color:var(--text-dim)">· ${escapeHtml(it.meta)}</span>` : '';
      return `<div style="display:flex;align-items:center;gap:6px;margin:3px 0;font-size:${FS}">
        <span style="width:20px;text-align:right;color:var(--text-dim);font-weight:var(--fw-strong)">${it.rank}</span>
        <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text)">${escapeHtml(it.title || it.text)}${detail}${meta}</span>
        <span style="width:56px;height:4px;background:var(--overlay-medium);border-radius:2px;overflow:hidden;flex:none"><span style="display:block;height:100%;width:${pct}%;background:var(--accent,#e8b33d)"></span></span>
      </div>`;
    })
    .join('');
  return `<div style="margin-bottom:12px">
    <div style="font-size:${FS};font-weight:var(--fw-strong);color:var(--text);margin:6px 0 4px">${escapeHtml(board.label)}</div>
    ${rows}
  </div>`;
}

function feedSection(board: { label: string; items: TgbItem[] }): string {
  if (board.items.length === 0) return '';
  const rows = board.items
    .map((it) => `<div style="margin:5px 0;font-size:${FS};color:var(--text)">
      <span style="color:var(--text-dim);font-size:${FS_XS};margin-right:6px">${escapeHtml(it.createdAt)}</span>${escapeHtml(it.text || it.title)}
    </div>`)
    .join('');
  return `<div>
    <div style="font-size:${FS};font-weight:var(--fw-strong);color:var(--text);margin:6px 0 4px">${escapeHtml(board.label)}</div>
    ${rows}
  </div>`;
}
function seriesSection(board: TgbBoard): string {
  if (!board.series || board.series.length === 0) return '';
  const rows = board.series
    .map((s) => {
      const vals = s.points.map((p) => p[1]);
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const range = max - min || 1;
      const line = s.points
        .map((p, i) => `${((i / Math.max(1, s.points.length - 1)) * 240).toFixed(1)},${(36 - ((p[1] - min) / range) * 32).toFixed(1)}`)
        .join(' ');
      const up = s.changePct >= 0;
      const color = up ? 'var(--success,#4caf7d)' : 'var(--error,#e05c5c)';
      const lastPoint = s.points[s.points.length - 1];
      return `<div style="display:flex;align-items:center;gap:8px;margin:6px 0;font-size:${FS}">
        <span style="width:52px;flex:none;font-weight:var(--fw-strong);color:var(--text)">${escapeHtml(s.ticker)}</span>
        <svg width="240" height="40" viewBox="0 0 240 40" style="flex:none" aria-hidden="true"><polyline points="${line}" fill="none" stroke="${color}" stroke-width="1.5"/></svg>
        <span style="color:var(--text)">${s.last.toFixed(2)}</span>
        <span style="color:${color}">${up ? '+' : ''}${s.changePct.toFixed(2)}%</span>
        <span style="color:var(--text-dim);font-size:${FS_XS}">${escapeHtml(lastPoint ? lastPoint[0] : '')}</span>
      </div>`;
    })
    .join('');
  return `<div style="margin-bottom:12px">
    <div style="font-size:${FS};font-weight:var(--fw-strong);color:var(--text);margin:6px 0 4px">${escapeHtml(board.label)}</div>
    ${rows}
  </div>`;
}


export class TgbHotPanel extends Panel {
  private data: TgbPayload | null = null;

  constructor() {
    super({
      id: 'tgb-hot',
      title: 'TGB 热点榜单',
      showCount: true,
      infoTooltip: '数据来自本地 tgb-scraper (data/hot 快照)：同花顺热榜、东财资金流/龙虎榜/公告/快讯/股东变动、今日头条热榜、新浪财经快讯与滚动资讯、美股收盘走势。榜单条形仅表示排名；美股为真实收盘序列。运行 tgb-scraper 的 export_worldmonitor_hot.py 刷新。',
    });
  }

  public async fetchData(): Promise<boolean> {
    this.showLoading();
    try {
      const resp = await fetch('/data/tgb-hot.json', { signal: this.signal });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      this.data = (await resp.json()) as TgbPayload;
      this.renderPanel();
      return true;
    } catch (e) {
      if (!this.isAbortError(e)) {
        this.showError(e instanceof Error ? e.message : 'TGB 数据加载失败', () => void this.fetchData());
      }
      return false;
    }
  }

  private renderPanel(): void {
    if (!this.data) return;
    const b = this.data.boards;
    const total = Object.values(b).reduce((n, board) => n + (board.items?.length ?? 0) + (board.series?.length ?? 0), 0);
    this.setCount(total);
    const html = `
      <div style="padding:2px 2px 0">
        <div style="font-size:${FS_XS};color:var(--text-dim);margin-bottom:8px">
          来源 ${escapeHtml(this.data.generatedFrom)} · 快照时间 ${escapeHtml(this.data.snapshotAt || '未知')}
        </div>
        ${b.thsHotRank ? rankSection(b.thsHotRank) : ''}
        ${b.moneyFlow ? rankSection(b.moneyFlow) : ''}
        ${b.longhu ? rankSection(b.longhu) : ''}
        ${b.announcements ? rankSection(b.announcements) : ''}
        ${b.holders ? rankSection(b.holders) : ''}
        ${b.toutiaoHot ? rankSection(b.toutiaoHot) : ''}
        ${b.sinaRolling ? rankSection(b.sinaRolling) : ''}
        ${b.usKline ? seriesSection(b.usKline) : ''}
        ${b.sinaFinanceRoll ? feedSection(b.sinaFinanceRoll) : ''}
        ${b.kuaixun ? feedSection(b.kuaixun) : ''}
      </div>`;
    this.setSafeContent(unsafeRawHtml(html, 'TgbHotPanel renders escaped TGB snapshot fields'));
  }
}
