"""Submit VeloFocus URLs to IndexNow (Bing, Yahoo, Yandex and other engines).

The key file d3cb5619a5596bae7d08620ccaaf1549.txt lives in this folder and is served at
https://velofocus.xyz/d3cb5619a5596bae7d08620ccaaf1549.txt.

Usage:
    python indexnow.py                    # every URL in sitemap.xml
    python indexnow.py index.html ...     # only the pages you changed
"""
import json
import os
import re
import sys
import urllib.error
import urllib.request

BASE = 'https://velofocus.xyz/'
HOST = 'velofocus.xyz'
KEY_FILE = 'd3cb5619a5596bae7d08620ccaaf1549.txt'
ENDPOINT = 'https://api.indexnow.org/indexnow'


def sitemap_urls():
    with open('sitemap.xml', encoding='utf-8') as f:
        return re.findall(r'<loc>(.*?)</loc>', f.read())


def main():
    key = KEY_FILE[:-4]
    args = [a for a in sys.argv[1:] if not a.startswith('-')]
    if args:
        urls = [a if a.startswith('http') else BASE + a.lstrip('/') for a in args]
    else:
        urls = sitemap_urls()
    payload = {
        'host': HOST,
        'key': key,
        'keyLocation': BASE + KEY_FILE,
        'urlList': urls,
    }
    body = json.dumps(payload).encode()
    req = urllib.request.Request(
        ENDPOINT, data=body,
        headers={'Content-Type': 'application/json; charset=utf-8'})
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            print(f'IndexNow: HTTP {resp.status} for {len(urls)} URLs')
            return 0
    except urllib.error.HTTPError as e:
        print(f'IndexNow: HTTP {e.code} {e.reason}')
        print(e.read().decode(errors='replace')[:500])
        return 1
    except OSError as e:
        print(f'IndexNow: could not reach {ENDPOINT}: {e}')
        return 1


if __name__ == '__main__':
    sys.exit(main())
