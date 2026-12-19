"""Read-only HTTP API over the aggregated worldmonitor data.

Serves public/data/aggregated.json, produced by aggregate_sources.py:
  /api/v1/health          generation time and per-section freshness
  /api/v1/data            the whole payload
  /api/v1/section/<name>  one section
"""

from __future__ import annotations

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

DATA = Path(__file__).resolve().parent.parent / "public" / "data" / "aggregated.json"


def load() -> dict:
    return json.loads(DATA.read_text(encoding="utf-8"))


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _send(self, payload: dict, status: int = 200) -> None:
        body = json.dumps(payload, ensure_ascii=False, default=str).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:  # noqa: N802 - http.server naming
        path = urlparse(self.path).path
        try:
            payload = load()
        except OSError:
            self._send({"error": f"no data at {DATA}"}, status=503)
            return
        if path == "/api/v1/health":
            self._send(
                {
                    "ok": True,
                    "generatedAt": payload.get("generatedAt"),
                    "freshness": (payload.get("meta") or {}).get("freshness") or {},
                }
            )
            return
        if path == "/api/v1/data":
            self._send(payload)
            return
        if path.startswith("/api/v1/section/"):
            name = unquote(path.removeprefix("/api/v1/section/"))
            section = (payload.get("sections") or {}).get(name)
            if section is None:
                self._send({"error": f"unknown section: {name}"}, status=404)
                return
            self._send({"name": name, "data": section})
            return
        self._send({"error": "not found"}, status=404)


def serve(port: int = 8788) -> None:
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"worldmonitor api on http://127.0.0.1:{port} data={DATA}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.shutdown()


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8788)
    serve(parser.parse_args().port)
