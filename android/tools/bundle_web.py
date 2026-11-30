#!/usr/bin/env python3
"""Copie le jeu dans android/app/src/main/assets/www pour l'embarquer dans l'APK.

- three.js r128 est téléchargé et servi en local (le jeu marche sans Internet) ;
- les polices Google sont embarquées si possible (sinon : polices du système) ;
- le service worker n'est pas utilisé dans l'appli (les fichiers sont déjà dans l'APK).
Lancé par GitHub Actions (.github/workflows/android-apk.yml).
"""
import pathlib
import re
import shutil
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
WWW = ROOT / 'android' / 'app' / 'src' / 'main' / 'assets' / 'www'
THREE_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'
THREE_MIRRORS = [THREE_CDN, 'https://unpkg.com/three@0.128.0/build/three.min.js',
                 'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js']
UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36'


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def main():
    shutil.rmtree(WWW, ignore_errors=True)
    WWW.mkdir(parents=True)
    for name in ['index.html', 'privacy.html', 'suppression.html', 'manifest.webmanifest']:
        if (ROOT / name).exists():
            shutil.copy2(ROOT / name, WWW / name)
    for d in ['css', 'js', 'icons']:
        shutil.copytree(ROOT / d, WWW / d, ignore=shutil.ignore_patterns('.DS_Store', 'feature-graphic*'))

    html = (WWW / 'index.html').read_text('utf-8')

    # --- three.js en local
    data = None
    for u in THREE_MIRRORS:
        try:
            data = fetch(u)
            if len(data) > 400000:
                break
        except Exception as e:  # noqa: BLE001
            print('three.js : échec', u, e)
            data = None
    if not data:
        print('ERREUR : impossible de télécharger three.js r128', file=sys.stderr)
        sys.exit(1)
    vendor = WWW / 'js' / 'vendor'
    vendor.mkdir(parents=True, exist_ok=True)
    (vendor / 'three.min.js').write_bytes(data)
    assert THREE_CDN in html, 'balise three.js introuvable dans index.html'
    html = html.replace(THREE_CDN, 'js/vendor/three.min.js')
    print('three.js embarqué :', len(data), 'octets')

    # --- polices Google en local (facultatif)
    m = re.search(r'<link href="(https://fonts\.googleapis\.com/css2\?[^"]+)" rel="stylesheet">', html)
    if m:
        try:
            css = fetch(m.group(1).replace('&amp;', '&')).decode('utf-8')
            fonts = WWW / 'fonts'
            fonts.mkdir(exist_ok=True)
            urls = sorted(set(re.findall(r'url\((https://fonts\.gstatic\.com/[^)]+)\)', css)))
            for i, u in enumerate(urls):
                ext = u.rsplit('.', 1)[-1].split('?')[0]
                fn = 'f%02d.%s' % (i, ext)
                (fonts / fn).write_bytes(fetch(u))
                css = css.replace(u, 'f%02d.%s' % (i, ext))
            (fonts / 'fonts.css').write_text(css, 'utf-8')
            html = html.replace(m.group(0), '<link href="fonts/fonts.css" rel="stylesheet">')
            html = re.sub(r'<link rel="preconnect" href="https://fonts\.(googleapis|gstatic)\.com"[^>]*>\n?', '', html)
            print('polices embarquées :', len(urls), 'fichiers')
        except Exception as e:  # noqa: BLE001
            print('polices : gardées en ligne (', e, ')')

    (WWW / 'index.html').write_text(html, 'utf-8')
    n = sum(1 for _ in WWW.rglob('*') if _.is_file())
    size = sum(p.stat().st_size for p in WWW.rglob('*') if p.is_file())
    print('fichiers du jeu :', n, '·', round(size / 1e6, 1), 'Mo')


if __name__ == '__main__':
    main()
