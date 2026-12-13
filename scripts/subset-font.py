#!/usr/bin/env python3
"""Subset Shippori Mincho (Regular) to the characters the site uses, as one small WOFF2.

Why: the @fontsource package ships the font as ~120 unicode-range slices behind a 132 kB stylesheet, and the
home page fetched about 450 kB of it to draw some 50 distinct kanji. One subset holds them all.

Run after changing any text that uses the serif face (content JSON, src/main.ts, index.html):
    pip install fonttools brotli
    python3 scripts/subset-font.py
`npm test` fails if content uses a character the subset lacks.

Licence: SIL Open Font License 1.1 with no Reserved Font Name, so a subset may keep the family name. OFL.txt
is copied next to the font and the copyright and licence name records are kept inside it.
"""
import hashlib, os, pathlib, subprocess, sys, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'src' / 'fonts'
UPSTREAM = 'https://raw.githubusercontent.com/google/fonts/main/ofl/shipporimincho/'
FONT = ('ShipporiMincho-Regular.ttf', '769b5269f0f9bc6534b352c0e6bd856a566e03ff788f107191c2d835863570b2')
LICENCE = 'OFL.txt'
CACHE = pathlib.Path(os.environ.get('XDG_CACHE_HOME', pathlib.Path.home() / '.cache')) / 'buki-fonts'

# Text that may be drawn in the serif face. Everything else on the page is in the system sans.
CONTENT = ['index.html', 'src/main.ts', *sorted(p.relative_to(ROOT).as_posix() for p in ROOT.glob('src/data/*.json'))]
# Always kept, so ordinary Latin edits (accents, macrons, typographic punctuation) never fall back mid-word.
BASE = ''.join(map(chr, range(0x20, 0x7F))) + ''.join(map(chr, range(0xA0, 0x100))) + \
    'ĀāĒēĪīŌōŪū‘’“”–—…•·°×′″€、。「」『』（）・ー〜'


def fetch(name: str, sha: str | None) -> pathlib.Path:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / name
    if not path.exists():
        urllib.request.urlretrieve(UPSTREAM + name, path)
    if sha:
        got = hashlib.sha256(path.read_bytes()).hexdigest()
        if got != sha:
            sys.exit(f'{name}: sha256 {got} does not match the pinned {sha}. Upstream changed; review it, then update FONT.')
    return path


def main() -> None:
    src = fetch(*FONT)
    text = ''.join((ROOT / f).read_text(encoding='utf8') for f in CONTENT)
    chars = sorted(set(BASE) | {c for c in text if ord(c) > 0x7E and not c.isspace()})
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'shippori-mincho-400-chars.txt').write_text(''.join(chars) + '\n', encoding='utf8')
    woff2 = OUT / 'shippori-mincho-400-subset.woff2'
    subprocess.run([
        sys.executable, '-m', 'fontTools.subset', str(src),
        f'--text-file={OUT / "shippori-mincho-400-chars.txt"}',
        '--flavor=woff2', f'--output-file={woff2}',
        # Vertical forms for the vertical period titles; proportional kana spacing.
        '--layout-features+=vert,vrt2,vkrn,palt',
        # Keep copyright (0), names (1-6) and licence (13, 14), as the OFL asks.
        '--name-IDs=0,1,2,3,4,5,6,13,14',
    ], check=True)
    (OUT / 'OFL.txt').write_bytes(fetch(LICENCE, None).read_bytes())
    print(f'{woff2.relative_to(ROOT)}: {woff2.stat().st_size / 1024:.1f} KiB, {len(chars)} characters')


if __name__ == '__main__':
    main()
