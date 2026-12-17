"""Export current weather for major financial centers to public/data/local-weather.json.

Source: Open-Meteo forecast API (no key required).
Usage: python scripts/export-weather.py
"""
import json
import urllib.request
from pathlib import Path

CITIES = [
    ("北京", 39.90, 116.40, "Asia/Shanghai"),
    ("上海", 31.23, 121.47, "Asia/Shanghai"),
    ("深圳", 22.55, 114.06, "Asia/Shanghai"),
    ("香港", 22.32, 114.17, "Asia/Hong_Kong"),
    ("台北", 25.03, 121.57, "Asia/Taipei"),
    ("东京", 35.68, 139.69, "Asia/Tokyo"),
    ("新加坡", 1.35, 103.82, "Asia/Singapore"),
    ("迪拜", 25.27, 55.30, "Asia/Dubai"),
    ("伦敦", 51.51, -0.13, "Europe/London"),
    ("法兰克福", 50.11, 8.68, "Europe/Berlin"),
    ("纽约", 40.71, -74.01, "America/New_York"),
    ("悉尼", -33.87, 151.21, "Australia/Sydney"),
    ("首尔", 37.57, 126.98, "Asia/Seoul"),
    ("孟买", 19.08, 72.88, "Asia/Kolkata"),
    ("圣保罗", -23.55, -46.63, "America/Sao_Paulo"),
    ("开罗", 30.04, 31.24, "Africa/Cairo"),
    ("约翰内斯堡", -26.20, 28.05, "Africa/Johannesburg"),
    ("莫斯科", 55.76, 37.62, "Europe/Moscow"),
]

API = (
    "https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
    "&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m,apparent_temperature,wind_gusts_10m"
    "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset"
    "&timezone={tz}&forecast_days=2"
)

AQ_API = (
    "https://air-quality-api.open-meteo.com/v1/air-quality?latitude={lat}&longitude={lon}"
    "&current=pm2_5,us_aqi&forecast_days=1"
)


def main() -> int:
    out = Path(__file__).resolve().parent.parent / "public" / "data" / "local-weather.json"
    cities = []
    fetched_at = ""
    for name, lat, lon, tz in CITIES:
        url = API.format(lat=lat, lon=lon, tz=urllib.request.quote(tz))
        with urllib.request.urlopen(url, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        cur = data["current"]
        daily = data["daily"]
        fetched_at = max(fetched_at, cur["time"])
        aqi = None
        try:
            with urllib.request.urlopen(AQ_API.format(lat=lat, lon=lon), timeout=15) as resp:
                acur = (json.loads(resp.read().decode("utf-8")).get("current") or {})
            if acur.get("us_aqi") is not None:
                aqi = {"pm25": acur.get("pm2_5"), "usAqi": acur.get("us_aqi")}
        except Exception:
            pass
        cities.append({
            "name": name,
            "temp": cur["temperature_2m"],
            "code": cur["weather_code"],
            "wind": cur["wind_speed_10m"],
            "max": daily["temperature_2m_max"][0],
            "min": daily["temperature_2m_min"][0],
            "precipProb": daily["precipitation_probability_max"][0],
            "time": cur["time"],
            "aqi": aqi,
            "humidity": cur.get("relative_humidity_2m"),
            "feels": cur.get("apparent_temperature"),
            "gust": cur.get("wind_gusts_10m"),
            "sunrise": (daily.get("sunrise") or [None])[0],
            "sunset": (daily.get("sunset") or [None])[0],
        })
        print(f"{name}: {cur['temperature_2m']}C code={cur['weather_code']}")
    payload = {"source": "Open-Meteo (api.open-meteo.com)", "fetchedAt": fetched_at, "cities": cities}
    out.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"wrote {out} cities={len(cities)} fetchedAt={fetched_at}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
