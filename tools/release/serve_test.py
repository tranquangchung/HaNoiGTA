#!/usr/bin/env python3
"""Phục vụ một bản đóng gói (dist) cho test studio: python3 tools/release/serve_test.py <dist> <repo> [port]

Bản phát hành không chứa cây src/, nhưng mission.py (dòng 7) import trực tiếp
src/addons/story_data.js từ trang game để lấy danh sách nhiệm vụ. Server này
phục vụ dist làm gốc; request nào không tìm thấy trong dist và nằm dưới src/
hoặc tools/ thì lấy từ cây repo. Game thật không bao giờ request các đường dẫn
này nên bản đóng gói được giữ nguyên từng byte khi mang đi test.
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