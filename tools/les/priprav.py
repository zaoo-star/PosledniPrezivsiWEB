"""Přepočítá textury pro izometrické lokace. Vyžaduje Chromium a Playwright."""
import os
import sys
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    page = browser.new_page()
    page.add_script_tag(path=root / 'krajina.js')
    page.add_script_tag(path=root / 'oblasti.js')
    page.add_script_tag(path=root / 'spaleniste.js')
    page.add_script_tag(path=root / 'ruiny.js')
    for layer in ['ruiny','ohen','trosky','zem', 'objekty', 'svet', 'mesto', 'laborator', 'dul', 'sopka', 'pole', 'snih',
                  'tovarna', 'pustina', 'mocal', 'pristav', 'pevnost', 'hrbitov']:
        if len(sys.argv)>1 and layer not in sys.argv[1:]:
            continue
        data = page.evaluate('layer => krajina(layer)', layer)
        (root.parents[1] / 'hra' / 'rez' / f'les-{layer}.webp').write_bytes(base64.b64decode(data))
    browser.close()
