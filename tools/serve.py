#!/usr/bin/env python3
"""Static server WITH HTTP Range support (206).

python3 -m http.server answers 200 to `Range:` requests, so <video>/players that
require byte ranges (Safari, QuickTime, most desktop players, seeking) fail or
stall. Usage: python3 tools/serve.py [dir] [port]
"""
import io
import os
import sys
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler


class RangeHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        rng = self.headers.get('Range')
        path = self.translate_path(self.path)
        if (rng and rng.startswith('bytes=') and not os.path.isdir(path)
                and os.path.isfile(path)):
            size = os.path.getsize(path)
            spec = rng[6:].split(',')[-1].strip()
            try:
                a, b = spec.split('-')
                start = int(a) if a else 0
                end = int(b) if b else size - 1
            except ValueError:
                self.send_error(416)
                return None
            start = max(0, min(start, size))
            end = max(start, min(end, size - 1))
            with open(path, 'rb') as f:
                f.seek(start)
                data = f.read(end - start + 1)
            self.send_response(206)
            self.send_header('Content-Type', self.guess_type(path))
            self.send_header('Content-Range', 'bytes %d-%d/%d' % (start, end, size))
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Accept-Ranges', 'bytes')
            self.end_headers()
            return io.BytesIO(data)
        return super().send_head()


if __name__ == '__main__':
    root = sys.argv[1] if len(sys.argv) > 1 else '.'
    port = int(sys.argv[2]) if len(sys.argv) > 2 else 8090
    os.chdir(root)
    ThreadingHTTPServer(('0.0.0.0', port), RangeHandler).serve_forever()