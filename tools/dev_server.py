"""Local dev server: serves the project folder and lets compile.html save assets/targets.mind.

Usage:  python tools/dev_server.py   ->  http://localhost:8000
"""
import http.server
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
MIND_PATH = ROOT / "assets" / "targets.mind"


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_POST(self):
        if self.path != "/save-mind":
            self.send_error(404)
            return
        length = int(self.headers.get("Content-Length", 0))
        MIND_PATH.write_bytes(self.rfile.read(length))
        self.send_response(200)
        self.end_headers()
        self.wfile.write(f"saved {length} bytes".encode())


if __name__ == "__main__":
    http.server.ThreadingHTTPServer(("127.0.0.1", 8000), Handler).serve_forever()
