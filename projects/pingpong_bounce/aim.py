import os, sys, functools, http.server, socketserver
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib.util
spec = importlib.util.spec_from_file_location('rendermod', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'render.py'))
rendermod = importlib.util.module_from_spec(spec)
import importlib
try:
    spec.loader.exec_module(rendermod)
except Exception:
    pass
serve, new_browser = rendermod.serve, rendermod.new_browser
from playwright.sync_api import sync_playwright
port = serve()
with sync_playwright() as p:
    b = new_browser(p)
    pg = b.new_page(viewport={'width': 1080, 'height': 1920})
    pg.on('pageerror', lambda e: print('[pageerror]', e))
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.evaluate('window.ready')
    for line in pg.evaluate('window.aim()'): print(line)
