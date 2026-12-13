#!/usr/bin/env python3
"""Rewrite ?v= on local css/js/image references to a short hash of the file content.
Run before every deploy:  python3 bump.py"""
import re, hashlib, pathlib
root = pathlib.Path(__file__).parent
pat = re.compile(r'((?:src|href|content)=["\'](?:https://ddadasoft\.com)?/?)([\w\-./]+\.(?:css|js|png|svg|ico))\?v=[\w\-]+')
def h(f): return hashlib.sha1(f.read_bytes()).hexdigest()[:8]
for page in root.glob('*.html'):
    t = page.read_text(); n = pat.sub(lambda m: m.group(0) if not (root/m.group(2)).exists() else f"{m.group(1)}{m.group(2)}?v={h(root/m.group(2))}", t)
    if n != t: page.write_text(n); print('updated', page.name)
js = root/'home.js'; t = js.read_text()
n = re.sub(r"(['\"])(service-preview|estimate-preview)\.js\?v=[\w\-]+", lambda m: f"{m.group(1)}{m.group(2)}.js?v={h(root/(m.group(2)+'.js'))}", t)
if n != t: js.write_text(n); print('updated home.js')
