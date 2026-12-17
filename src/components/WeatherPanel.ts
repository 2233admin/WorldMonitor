import { Panel } from './Panel';
import { escapeHtml, unsafeRawHtml } from '@/utils/sanitize';

interface WeatherCity {
  name: string;
  temp: number;
  code: number;
  wind: number;
  max: number;
  min: number;
  precipProb: number | null;
  time: string;
  aqi?: { pm25: number | null; usAqi: number } | null;
  humidity?: number | null;
  feels?: number | null;
  gust?: number | null;
  sunrise?: string | null;
  sunset?: string | null;
}

interface WeatherPayload {
  source: string;
  fetchedAt: string;
  cities: WeatherCity[];
}

const FS = 'calc(var(--fs-sm) * var(--wm-panel-effective-scale, 1))';
const FS_XS = 'calc(var(--fs-xs) * var(--wm-panel-effective-scale, 1))';

const CODE_DESC: Record<number, string> = {
  0: '晴',
  1: '多云',
  2: '多云',
  3: '阴',
  45: '雾',
  48: '雾凇',
  51: '毛毛雨',
  53: '毛毛雨',
  55: '毛毛雨',
  56: '冻雨',
  57: '冻雨',
  61: '小雨',
  63: '中雨',
  65: '大雨',
  66: '冻雨',
  67: '冻雨',
  71: '小雪',
  73: '中雪',
  75: '大雪',
  77: '雪粒',
  80: '阵雨',
  81: '阵雨',
  82: '暴雨',
  85: '阵雪',
  86: '阵雪',
  95: '雷暴',
  96: '雷暴冰雹',
  99: '雷暴冰雹',
};

export class WeatherPanel extends Panel {
  private data: WeatherPayload | null = null;

  constructor() {
    super({
      id: 'local-weather',
      title: '主要城市天气',
      showCount: true,
      infoTooltip:
        '本地自取数据：Open-Meteo 免 key 接口（api.open-meteo.com），12 个金融中心城市当前温度/天气/风速/今日高低温/降水概率。本地 dev 下 worldmonitor 原生 /api 天气告警端点不可用，故用静态快照替代，运行 scripts/export-weather.py 刷新。',
    });
  }

  public async fetchData(): Promise<boolean> {
    this.showLoading();
    try {
      const resp = await fetch('/data/local-weather.json', { signal: this.signal });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      this.data = (await resp.json()) as WeatherPayload;
      this.renderPanel();
      return true;
    } catch (e) {
      if (!this.isAbortError(e)) {
        this.showError(e instanceof Error ? e.message : '天气数据加载失败', () => void this.fetchData());
      }
      return false;
    }
  }

  private renderPanel(): void {
    if (!this.data) return;
    this.setCount(this.data.cities.length);
    const rows = this.data.cities
      .map((c) => {
        const desc = CODE_DESC[c.code] ?? '未知';
        const precip = c.precipProb === null ? '' : ` · 降水 ${c.precipProb}%`;
        const aqi = c.aqi ? ` · AQI ${c.aqi.usAqi}` : '';
        const hum = c.humidity != null ? ` · 湿度 ${c.humidity}%` : '';
        const feels = c.feels != null ? ` · 体感 ${c.feels.toFixed(0)}°` : '';
        const sun = c.sunrise && c.sunset ? ` · 日出 ${c.sunrise.slice(11, 16)} 日落 ${c.sunset.slice(11, 16)}` : '';
        return `<div style="display:flex;align-items:center;gap:6px;margin:3px 0;font-size:${FS}">
          <span style="width:52px;flex:none;font-weight:var(--fw-strong);color:var(--text)">${escapeHtml(c.name)}</span>
          <span style="width:64px;flex:none;color:var(--text)">${c.temp.toFixed(1)}°C</span>
          <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text-dim)">${escapeHtml(desc)} · 高 ${c.max.toFixed(0)}° 低 ${c.min.toFixed(0)}° · 风 ${c.wind.toFixed(0)}km/h${precip}${aqi}${hum}${feels}${sun}</span>
        </div>`;
      })
      .join('');
    const html = `<div style="padding:2px 2px 0">
      <div style="font-size:${FS_XS};color:var(--text-dim);margin-bottom:8px">
        来源 ${escapeHtml(this.data.source)} · 观测时间 ${escapeHtml(this.data.fetchedAt || '未知')}
      </div>
      ${rows}
    </div>`;
    this.setSafeContent(unsafeRawHtml(html, 'WeatherPanel renders escaped Open-Meteo snapshot fields'));
  }
}
