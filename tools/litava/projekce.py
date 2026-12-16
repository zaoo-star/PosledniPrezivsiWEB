"""Po exportu ze svet.py spustit python tools/litava/projekce.py (Playwright, Chromium)."""
import base64
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

TOOLS = Path(__file__).resolve().parent
REZ = TOOLS.parents[1] / 'hra' / 'rez'
OUT = REZ / 'litava'


def save(name, url):
    prefix, data = url.split(',', 1)
    if prefix != 'data:image/webp;base64':
        raise ValueError(prefix)
    (OUT / f'{name}.webp').write_bytes(base64.b64decode(data, validate=True))


def main():
    keys = ['smarket', 'stavern', 'shotel', 'sinfirmary', 'sworkshop']
    keys += [f'h{i}{suffix}' for i in range(5) for suffix in ('', '-w')]
    keys += [f'c{i}.{chip}' for i in range(4) for chip in range(2)]
    rects = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None, args=[
            '--disable-gpu', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--enable-webgl'])
        p = browser.new_page(offline=True)
        for script in [REZ / 'teren.js', OUT / 'bloky.js', TOOLS / 'projektor.js', TOOLS / 'povrchy.js']:
            p.add_script_tag(path=str(script))
        p.evaluate('Projektor.prepare()')
        for key in keys:
            for light, state in [('den', 0), ('dest', -.9), ('noc', 1)]:
                result = p.evaluate('([k,s])=>Projektor.render(k,s)', [key, state])
                if rects.setdefault(key, result['rect']) != result['rect']:
                    raise ValueError(f'Jiné rozměry pro {key} {light}')
                save(f'{key}-{light}', result['url'])
        for key, url in p.evaluate('povrchy()').items():
            save(key, url)
        browser.close()
    model = REZ / 'litava-modely.js'
    src = model.read_text()
    start, end = '    const bounds=', ';\n    // Konec souřadnic'
    table = '{\n' + ',\n'.join('        ' + json.dumps(k) + ':' + json.dumps(v) for k, v in rects.items()) + '\n    }'
    model.write_text(src[:src.index(start)] + start + table + src[src.index(end):])


if __name__ == '__main__':
    main()
