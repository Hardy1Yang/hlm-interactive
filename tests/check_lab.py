#!/usr/bin/env python3
"""Check the published page docs/index.html (HLM 互動內容): no JS errors, all four cards mounted,
no MathJax errors, the right title, a solid-colour heading, and no links to the lecture site or slides.
Usage: python3 tests/check_lab.py [--shot FILE.png]"""
import asyncio, pathlib, sys
from playwright.async_api import async_playwright

PAGE = pathlib.Path(__file__).resolve().parents[1] / "docs" / "index.html"

async def main():
    shot = sys.argv[sys.argv.index("--shot") + 1] if "--shot" in sys.argv else None
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1280, "height": 900})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(PAGE.as_uri(), wait_until="networkidle")
        await pg.wait_for_function("window.MathJax && MathJax.startup && MathJax.startup.promise", timeout=30000)
        await pg.evaluate("MathJax.startup.promise"); await pg.wait_for_timeout(1500)
        info = await pg.evaluate("""() => {
          const h1 = document.querySelector('h1'), cs = getComputedStyle(h1);
          return { title: document.title, h1: h1.textContent.trim(), gradient: cs.backgroundImage !== 'none' || cs.color === 'rgba(0, 0, 0, 0)',
                   cards: document.querySelectorAll('.hlm-card').length, mounted: document.querySelectorAll('.hlm-card[data-mounted]').length,
                   merror: document.querySelectorAll('mjx-merror').length,
                   outLinks: [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).filter(h => /index\\.html|slides|\\.\\./.test(h)) };
        }""")
        if shot: await pg.screenshot(path=shot, full_page=True)
        await b.close()
    bad = []
    if errs: bad.append("JS errors: " + "; ".join(errs))
    if info["title"] != "HLM 互動內容" or info["h1"] != "HLM 互動內容": bad.append(f"title {info['title']!r} / h1 {info['h1']!r}")
    if info["gradient"]: bad.append("heading uses a gradient")
    if info["cards"] != 4 or info["mounted"] != 4: bad.append(f"cards mounted {info['mounted']}/{info['cards']}")
    if info["merror"]: bad.append(f"{info['merror']} MathJax errors")
    if info["outLinks"]: bad.append(f"links to pages outside the interactive content: {info['outLinks']}")
    if bad:
        print("✗ docs/index.html"); [print("  " + x) for x in bad]; sys.exit(1)
    print("✓ docs/index.html: HLM 互動內容, 4 cards mounted, solid heading, no outside links, no errors")

asyncio.run(main())
