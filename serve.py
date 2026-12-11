#!/usr/bin/env python3
"""Редактор живого дизайну: проксі, що відкриває справжню сторінку проєкту з панеллю правок.

  python3 serve.py http://localhost:8798 --project dominium [--port 8930]

Відкрий http://localhost:8930 — це та сама сторінка, але з панеллю (клавіша E вмикає правки).
Кнопка «Відправити Claude» пише JSON і MD у $DESIGN_EDIT_OUT/<project>/ (за замовчуванням ~/design-edits).
Тільки локально: слухає 127.0.0.1, знімає CSP лише у відповіді для свого браузера.
"""
import argparse, datetime, gzip, http.server, json, pathlib, re, socketserver, sys, urllib.error, urllib.parse, urllib.request, zlib

HERE = pathlib.Path(__file__).resolve().parent
ASSETS = HERE / 'overlay'
CATALOG = HERE / 'catalog'
import os  # noqa: E402
_BRAIN = pathlib.Path.home() / 'bankstore-brain' / 'outputs'
OUT = pathlib.Path(os.environ.get('DESIGN_EDIT_OUT') or (_BRAIN / 'design-edits' if _BRAIN.is_dir() else pathlib.Path.home() / 'design-edits')).expanduser()
DROP = {'content-security-policy', 'content-security-policy-report-only', 'x-frame-options', 'content-length',
        'content-encoding', 'transfer-encoding', 'connection', 'strict-transport-security'}
# overlay.css живе тільки в shadow root панелі: на сторінці його класи (.card, .bar, .tabs, .f) ламали чужу розкладку (CRM, 11.12)
INJECT = ('<link rel="stylesheet" href="/__de/tw.css">'
          + ''.join(f'<script src="/__de/{n}" defer></script>' for n in
                    ('core.js', 'select.js', 'fields.js', 'panel.js', 'harvest.js', 'vendor/kiwi.js', 'vendor/fzstd.js', 'figdecode.js', 'figrender.js', 'paste.js', 'redesign.js', 'modal.js', 'components.js', 'export.js')))


def catalog(project=''):
    items = []
    order = lambda f: (not f.stem.startswith('project-'), f.stem != 'mine', f.stem != 'base', f.stem)  # свій проєкт і Мої — першими
    for f in sorted(CATALOG.glob('*.json'), key=order):
        if f.stem.startswith('project-') and f.stem != f'project-{project}':
            continue  # каталог іншого проєкту не показуємо
        try:
            data = json.loads(f.read_text())
        except ValueError:
            continue
        for it in data.get('items', []):
            it.setdefault('source', data.get('source', f.stem))
            if data.get('license'):
                it.setdefault('license', data['license'])
            items.append(it)
    return items


def decode(body, enc):
    if enc == 'gzip':
        return gzip.decompress(body)
    if enc == 'deflate':
        return zlib.decompress(body)
    return body


class H(http.server.BaseHTTPRequestHandler):
    extra_css = ""
    target = ''
    project = 'site'

    def log_message(self, *a):
        pass

    def _send(self, code, body, ctype, extra=None):
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        for k, v in (extra or []):
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _own(self):
        path = urllib.parse.urlparse(self.path).path
        if path == '/__de/catalog.json':
            return self._send(200, json.dumps({'items': catalog(self.project)}, ensure_ascii=False).encode(), 'application/json')
        if path == '/__de/meta.json':
            meta = {'project': self.project, 'target': self.target, 'out': str(OUT / self.project)}
            return self._send(200, json.dumps(meta, ensure_ascii=False).encode(), 'application/json')
        name = path.split('/__de/', 1)[1]
        f = ASSETS / name
        if not re.fullmatch(r'(vendor/)?[a-z\-]+\.(js|css)', name) or not f.exists():
            return self._send(404, b'not found', 'text/plain')
        ctype = 'text/css' if name.endswith('.css') else 'text/javascript'
        self._send(200, f.read_bytes(), ctype + '; charset=utf-8')

    def _save(self):
        raw = self.rfile.read(int(self.headers.get('Content-Length', '0') or 0))
        try:
            data = json.loads(raw)
        except ValueError:
            return self._send(400, b'bad json', 'text/plain')
        stamp = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
        folder = OUT / self.project
        folder.mkdir(parents=True, exist_ok=True)
        jpath, mpath = folder / f'{stamp}.json', folder / f'{stamp}.md'
        jpath.write_text(json.dumps(data.get('json', data), ensure_ascii=False, indent=2))
        mpath.write_text(data.get('md', ''))
        (folder / 'latest.json').write_text(jpath.read_text())
        (folder / 'latest.md').write_text(mpath.read_text())
        print(f'[design-edit] збережено {jpath} і {mpath}', flush=True)
        self._send(200, json.dumps({'json': str(jpath), 'md': str(mpath)}).encode(), 'application/json')

    def _add(self):
        raw = self.rfile.read(int(self.headers.get('Content-Length', '0') or 0))
        try:
            data = json.loads(raw)
            item = data['item']
        except (ValueError, KeyError):
            return self._send(400, b'bad json', 'text/plain')
        stamp = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
        item['added'] = stamp
        item['project'] = self.project
        if data.get('figmaClip'):  # сирий буфер Figma — щоб Claude міг дістати компонент через Figma
            clips = CATALOG / 'figma-clips'
            clips.mkdir(exist_ok=True)
            (clips / f'{stamp}.html').write_text(data['figmaClip'])
            item['figma'] = {**(item.get('figma') or {}), 'clip': f'catalog/figma-clips/{stamp}.html'}
        f = CATALOG / 'mine.json'
        cur = json.loads(f.read_text()) if f.exists() else {'source': 'Мої', 'items': []}
        fk = (item.get('figma') or {})
        if fk.get('pasteID'):  # та сама копія з Figma вдруге — замінюємо, а не дублюємо
            cur['items'] = [i for i in cur['items'] if not ((i.get('figma') or {}).get('pasteID') == fk['pasteID'] and (i.get('figma') or {}).get('fileKey') == fk.get('fileKey'))]
        cur['items'].insert(0, item)
        f.write_text(json.dumps(cur, ensure_ascii=False, indent=1))
        print(f'[design-edit] у бібліотеку додано «{item.get("name")}» ({item.get("kind")})', flush=True)
        self._send(200, b'{"ok":true}', 'application/json')

    def _proxy(self, method):
        body = None
        if method in ('POST', 'PUT', 'PATCH', 'DELETE'):
            body = self.rfile.read(int(self.headers.get('Content-Length', '0') or 0))
        url = self.target.rstrip('/') + self.path
        req = urllib.request.Request(url, data=body, method=method)
        mine = f'http://{self.headers.get("Host", "")}'
        base = '{0.scheme}://{0.netloc}'.format(urllib.parse.urlparse(self.target))
        for k, v in self.headers.items():
            if k.lower() in ('origin', 'referer'):  # інакше захист CSRF бачить чужий сайт і дає 403
                v = v.replace(mine, base)
            if k.lower() not in ('host', 'accept-encoding', 'connection', 'content-length'):
                req.add_header(k, v)
        req.add_header('Accept-Encoding', 'identity')
        try:
            resp = urllib.request.urlopen(req, timeout=60)
        except urllib.error.HTTPError as e:
            resp = e
        except urllib.error.URLError as e:
            return self._send(502, f'Проєкт не відповідає: {url} ({e.reason})'.encode(), 'text/plain; charset=utf-8')
        data = decode(resp.read(), (resp.headers.get('Content-Encoding') or '').lower())
        ctype = resp.headers.get('Content-Type', '')
        if 'text/html' in ctype and b'</body>' in data.lower():
            i = data.lower().rfind(b'</body>')
            data = data[:i] + (INJECT + H.extra_css).encode() + data[i:]
        extra = [(k, v) for k, v in resp.headers.items() if k.lower() not in DROP and k.lower() != 'content-type']
        origin = urllib.parse.urlparse(self.target)
        extra = [(k, v.replace(f'{origin.scheme}://{origin.netloc}', '')) if k.lower() == 'location' else (k, v) for k, v in extra]
        self._send(resp.status, data, ctype or 'application/octet-stream', extra)

    def do_GET(self):
        if self.path.startswith('/__de/'):
            return self._own()
        self._proxy('GET')

    def do_POST(self):
        if self.path.startswith('/__de/save'):
            return self._save()
        if self.path.startswith('/__de/catalog/add'):
            return self._add()
        self._proxy('POST')

    def do_PUT(self):
        self._proxy('PUT')

    def do_PATCH(self):
        self._proxy('PATCH')

    def do_DELETE(self):
        self._proxy('DELETE')


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('target', help='адреса проєкту, напр. http://localhost:8798')
    ap.add_argument('--project', default='site', help='імʼя теки для правок')
    ap.add_argument('--port', type=int, default=8930)
    ap.add_argument('--css', help='свій CSS-файл поверх сторінки, напр. сховати меню й лишити тільки картку')
    a = ap.parse_args()
    if not re.match(r'https?://', a.target):
        sys.exit('target має починатися з http:// або https://')
    H.extra_css = f'<style id="__de-extra">{pathlib.Path(a.css).expanduser().read_text()}</style>' if a.css else ''
    H.target, H.project = a.target, re.sub(r'[^a-z0-9\-]', '-', a.project.lower())
    print(f'[design-edit] {a.target} → http://localhost:{a.port}  (правки: {OUT / H.project})', flush=True)
    Server(('127.0.0.1', a.port), H).serve_forever()


if __name__ == '__main__':
    main()
