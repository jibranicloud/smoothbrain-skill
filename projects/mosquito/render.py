#!/usr/bin/env python3
"""Render scene.js headless. usage: render.py stills [t ...] | render.py frames OUT.mp4 [f0 n] [--jobs N]
Frames are captured with a raw CDP Page.captureScreenshot call (~3x cheaper than page.screenshot()).
--jobs N splits [f0, n) across N child processes (one Chromium each); each child recycles the page
every CHUNK frames (SwiftShader/WebGL state grows until the tab dies) and retries a chunk once."""
import sys, os, subprocess, functools, http.server, socketserver, base64
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); FPS, DUR = 30, 48.64
CHUNK = 240

def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=HERE))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s.server_address[1]

import threading

def new_browser(p):
    return p.chromium.launch(args=['--headless', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader',
                                   '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])

def render_range(p, port, f0, n, wid, sink, log_every=30):
    b = new_browser(p)
    done = 0
    while f0 + done < n:
        a0 = f0 + done; a1 = min(n, a0 + CHUNK)
        try:
            pg = b.new_page(viewport={'width': 1080, 'height': 1920})
            cdp = pg.context.new_cdp_session(pg)
            pg.on('pageerror', lambda e: print('[pageerror]', e))
            pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.evaluate('window.ready')
            for i in range(a0, a1):
                pg.evaluate(f'window.render({i / FPS})')
                sink(base64.b64decode(cdp.send('Page.captureScreenshot', {'format': 'png'})['data']))
                if wid == 0 and i % log_every == 0: print('frame', i, '/', n, flush=True)
            pg.close(); done = a1 - f0
        except Exception as e:
            print(f'[retry] chunk {a0}-{a1}: {e}', flush=True)
            try: b.close()
            except Exception: pass
            b = new_browser(p)                     # fresh browser, retry the chunk once
            try:
                pg = b.new_page(viewport={'width': 1080, 'height': 1920})
                cdp = pg.context.new_cdp_session(pg)
                pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.evaluate('window.ready')
                for i in range(a0, a1):
                    pg.evaluate(f'window.render({i / FPS})')
                    sink(base64.b64decode(cdp.send('Page.captureScreenshot', {'format': 'png'})['data']))
                pg.close(); done = a1 - f0
            except Exception as e2:
                raise SystemExit(f'chunk {a0}-{a1} failed twice: {e2}')
    try: b.close()
    except Exception: pass

def main():
    mode = sys.argv[1]; port = serve()
    args = [a for a in sys.argv[2:] if not a.startswith('--')]
    jobs = int(sys.argv[sys.argv.index('--jobs') + 1]) if '--jobs' in sys.argv else 1
    if mode == 'stills':
        with sync_playwright() as p:
            pg = new_browser(p).new_page(viewport={'width': 1080, 'height': 1920})
            pg.on('console', lambda m: print('[page]', m.text)); pg.on('pageerror', lambda e: print('[err]', e))
            pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.evaluate('window.ready')
            os.makedirs(f'{HERE}/stills', exist_ok=True)
            for t in (args or ['1', '6', '10', '15', '19.5', '22', '27', '32', '37']):
                pg.evaluate(f'window.render({t})'); pg.screenshot(path=f'{HERE}/stills/t{t}.png'); print('still', t)
        return
    out, n = args[0], int(FPS * DUR)
    f0 = int(args[1]) if len(args) > 1 else 0
    n = int(args[2]) if len(args) > 2 else n
    if jobs <= 1:
        ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', str(FPS), '-i', '-',
                               '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
        with sync_playwright() as p:
            render_range(p, port, f0, n, 0, ff.stdin.write)
        ff.stdin.close(); rc = ff.wait()
        if rc: raise SystemExit(f'ffmpeg failed ({rc})')
    else:
        step = (n - f0 + jobs - 1) // jobs
        parts = []
        for k in range(jobs):
            a0 = f0 + k * step
            if a0 >= n: break
            parts.append((a0, min(n, a0 + step), f'{out}.part{k}.mp4'))
        procs = [subprocess.Popen([sys.executable, os.path.abspath(__file__), 'frames', po, str(a0), str(a1)], cwd=HERE)
                 for a0, a1, po in parts]
        errs = [p.wait() for p in procs]
        if any(errs): raise SystemExit(f'part render failed: {errs}')
        open(f'{out}.list', 'w').write('\n'.join(f"file '{os.path.basename(po)}'" for _, _, po in parts))
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', f'{out}.list',
                        '-c', 'copy', out], check=True)
        for _, _, po in parts: os.remove(po)
        os.remove(f'{out}.list')

main()
