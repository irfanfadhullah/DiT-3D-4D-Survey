from playwright.sync_api import sync_playwright
import os
BASE = "http://127.0.0.1:8191/"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots") + "/"
errs=[]
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 360, "height": 740}, is_mobile=True, has_touch=True)
    pg = ctx.new_page(); pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE, wait_until="networkidle")
    print("home overflow-x:", pg.evaluate("document.documentElement.scrollWidth"), )
    pg.screenshot(path=OUT+"n360_home.png")
    pg.locator(".fig-card").nth(0).click(); pg.wait_for_timeout(700); pg.screenshot(path=OUT+"n360_lightbox.png"); pg.keyboard.press("Escape")
    pg.click(".menu-btn"); pg.wait_for_timeout(200); pg.screenshot(path=OUT+"n360_menu.png")
    pg.goto(BASE+"map/?view=timeline", wait_until="networkidle"); pg.wait_for_timeout(500)
    print("map overflow-x:", pg.evaluate("document.documentElement.scrollWidth"))
    pg.locator("#chart-panel").screenshot(path=OUT+"n360_timeline.png")
    pg.goto(BASE+"map/?view=tokens", wait_until="networkidle"); pg.wait_for_timeout(500)
    pg.locator("#chart-panel").screenshot(path=OUT+"n360_tokens.png")
    pg.locator("#chart path.mark").nth(5).tap(force=True) if False else pg.locator("#chart path.mark").nth(5).click(force=True)
    pg.wait_for_timeout(500); pg.screenshot(path=OUT+"n360_sheet.png")
    b.close()
print(errs or "no errors")
