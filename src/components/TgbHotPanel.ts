import { Panel } from './Panel';
import { escapeHtml, unsafeRawHtml } from '@/utils/sanitize';

interface TgbItem {
  rank: number;
  title: string;
  text: string;
  createdAt: string;
  source: string;
}

interface TgbPayload {
  generatedFrom: string;
  snapshotAt: string;
  boards: Record<string, { label: string; items: TgbItem[] }>;
}

const FS = 'calc(var(--fs-sm) * var(--wm-panel-effective-scale, 1))';
const FS_XS = 'calc(var(--fs-xs) * var(--wm-panel-effective-scale, 1))';

function rankSection(board: { label: string; items: TgbItem[] }): string {
  if (board.items.length === 0) return '';
  const rows = board.items
    .map((it) => {
      const pct = Math.max(4, Math.round(((board.items.length - it.rank + 1) / board.items.length) * 100));
      const detail = it.text && it.text !== it.title ? ` <span style="color:var(--text-dim)">· ${escapeHtml(it.text.slice(0, 60))}</span>` : '';
      return `<div style="display:flex;align-items:center;gap:6px;margin:3px 0;font-size:${FS}">
        <span style="width:20px;text-align:right;color:var(--text-dim);font-weight:var(--fw-strong)">${it.rank}</span>
        <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text)">${escapeHtml(it.title || it.text)}${detail}</span>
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

export class TgbHotPanel extends Panel {
  private data: TgbPayload | null = null;

  constructor() {
    super({
      id: 'tgb-hot',
      title: 'TGB 热点榜单',
      showCount: true,
      infoTooltip: '数据来自本地 tgb-scraper (data/hot 快照)：同花顺热榜、东财资金流/龙虎榜/公告/快讯。条形仅表示榜单排名，不代表数值大小。运行 tgb-scraper 的 export_worldmonitor_hot.py 刷新。',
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
    const total = Object.values(b).reduce((n, board) => n + board.items.length, 0);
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
        ${b.kuaixun ? feedSection(b.kuaixun) : ''}
      </div>`;
    this.setSafeContent(unsafeRawHtml(html, 'TgbHotPanel renders escaped TGB snapshot fields'));
  }
}
