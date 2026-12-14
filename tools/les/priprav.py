"""Přepočítá textury pro izometrické lokace. Vyžaduje Chromium a Playwright."""
import os
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    page = browser.new_page()
    page.add_script_tag(path=root / 'krajina.js')
    page.add_script_tag(path=root / 'oblasti.js')
    for layer in ['zem', 'objekty', 'svet', 'mesto', 'laborator', 'dul', 'sopka', 'pole', 'snih',
                  'tovarna', 'pustina', 'mocal', 'pristav', 'pevnost', 'hrbitov']:
        data = page.evaluate('layer => krajina(layer)', layer)
        (root.parents[1] / 'hra' / 'rez' / f'les-{layer}.webp').write_bytes(base64.b64decode(data))
    browser.close()
