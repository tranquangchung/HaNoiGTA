#!/usr/bin/env python3
"""Phục vụ một bản đóng gói (dist) cho test studio: python3 tools/release/serve_test.py <dist> <repo> [port]

Bản phát hành không chứa cây src/. Trước đây mission.py import trực tiếp
src/addons/story_data.js từ trang game; từ khi script đọc window.__HN_STORY__
(hook gắn trong story_data.js) thì trang game không còn request đường dẫn
src/ hoặc tools/ nào — fallback lấy từ cây repo dưới đây chỉ còn cho các
probe vẫn import các đường dẫn đó, và bảo đảm bản đóng gói được giữ nguyên
từng byte khi mang đi test.
In ra dòng GAME=http://127.0.0.1:<port>/index.html rồi phục vụ đến khi bị hủy.
"""
import functools, http.server, os, sys
from http.server import ThreadingHTTPServer

DIST = os.path.abspath(sys.argv[1])
REPO = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.getcwd())
PORT = int(sys.argv[3]) if len(sys.argv) > 3 else 0

class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        p = super().translate_path(path)
        if not os.path.exists(p) and p.startswith(DIST + os.sep):
            rel = os.path.relpath(p, DIST)
            top = rel.split(os.sep)[0]
            if top in ('src', 'tools'):
                q = os.path.join(REPO, rel)
                if os.path.exists(q):
                    return q
        return p
    def log_message(self, *a):
        pass

if __name__ == '__main__':
    srv = ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(H, directory=DIST))
    print('GAME=http://127.0.0.1:%d/index.html' % srv.server_address[1], flush=True)
    srv.serve_forever()