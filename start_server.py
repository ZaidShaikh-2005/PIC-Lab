#!/usr/bin/env python3
"""Serve the complete local website without third-party dependencies."""
import argparse
import functools
import http.server
from pathlib import Path
import threading
import webbrowser


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    """Always revalidate files so edited engine/worker scripts are never served stale."""

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--simulation", action="store_true", help="Open the simulation window")
    parser.add_argument("--port", type=int, default=8000, help="Local port (default: 8000)")
    parser.add_argument("--no-browser", action="store_true", help="Print the URL without opening a browser")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("--port must be between 0 and 65535")
    public = Path(__file__).resolve().parent / "dist"
    if not (public / "index.html").is_file() or not (public / "simulation.html").is_file():
        parser.exit(1, "Website files are missing. Extract the entire ZIP before starting.\n")
    handler = functools.partial(NoCacheHandler, directory=str(public))
    server = None
    ports = [args.port] if args.port != 8000 else range(8000, 8011)
    for port in ports:
        try:
            server = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
            break
        except OSError as exc:
            last_error = exc
    if server is None:
        parser.exit(1, f"Could not start a local server: {last_error}\nUse --port with another free port.\n")
    page = "simulation.html" if args.simulation else "index.html"
    url = f"http://127.0.0.1:{server.server_port}/{page}"
    print(f"PIC18 Board Lab is ready: {url}", flush=True)
    print("Leave this terminal open. Press Ctrl+C to stop.", flush=True)
    if not args.no_browser:
        threading.Timer(0.3, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nWebsite stopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
