#!/usr/bin/env python3
"""VEGA holo-UI demo server: static files + JSON API for credits/store/deploy."""
import json
import os
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.dirname(os.path.abspath(__file__))
STATE_FILE = os.path.join(ROOT, "state.json")
PORT = 8321

CATALOG = {
    "overclock-core": {"name": "Overclock Core", "price": 2400},
    "loot-cache":     {"name": "Loot Cache Mk.II", "price": 900},
    "vip-pass":       {"name": "VIP Pass", "price": 7500},
    "repair-kit":     {"name": "Repair Kit", "price": 300},
}

DEFAULT_STATE = {"credits": 12480, "inventory": {}, "deployed": False, "deploys": 0}


def load_state():
    if os.path.exists(STATE_FILE):
        with open(STATE_FILE) as f:
            return json.load(f)
    return dict(DEFAULT_STATE)


def save_state(state):
    tmp = STATE_FILE + ".tmp"
    with open(tmp, "w") as f:
        json.dump(state, f, indent=2)
    os.replace(tmp, STATE_FILE)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def _json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if not n:
            return {}
        try:
            return json.loads(self.rfile.read(n) or b"{}")
        except json.JSONDecodeError:
            return {}

    def do_GET(self):
        if self.path == "/api/state":
            return self._json(200, load_state())
        if self.path == "/api/catalog":
            return self._json(200, CATALOG)
        return super().do_GET()

    def do_POST(self):
        state = load_state()
        body = self._body()

        if self.path == "/api/buy":
            item = body.get("item")
            if item not in CATALOG:
                return self._json(404, {"ok": False, "error": "unknown item"})
            price = CATALOG[item]["price"]
            if state["credits"] < price:
                return self._json(402, {"ok": False, "error": "insufficient credits",
                                        "credits": state["credits"], "price": price})
            state["credits"] -= price
            state["inventory"][item] = state["inventory"].get(item, 0) + 1
            save_state(state)
            return self._json(200, {"ok": True, "item": item, "price": price,
                                    "credits": state["credits"],
                                    "inventory": state["inventory"]})

        if self.path == "/api/reset":
            state = dict(DEFAULT_STATE)
            state["inventory"] = {}
            save_state(state)
            return self._json(200, {"ok": True, "state": state})

        if self.path == "/api/deploy":
            state["deployed"] = True
            state["deploys"] = state.get("deploys", 0) + 1
            save_state(state)
            return self._json(200, {"ok": True, "deploys": state["deploys"]})

        return self._json(404, {"ok": False, "error": "not found"})

    def log_message(self, fmt, *args):
        pass  # quiet


if __name__ == "__main__":
    print(f"Serving {ROOT} on http://0.0.0.0:{PORT}")
    print("API: GET /api/state | GET /api/catalog | POST /api/buy | POST /api/deploy")
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
