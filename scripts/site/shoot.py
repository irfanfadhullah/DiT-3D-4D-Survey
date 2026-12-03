import sys, json
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8191/"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots") + "/"
import os; os.makedirs(OUT, exist_ok=True)
which = sys.argv[1:] or ["all"]

errors = []

def page_for(browser, w, h, theme, mobile=False):
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1, is_mobile=mobile, has_touch=mobile)
    ctx.add_init_script(f"try{{localStorage.setItem('dit3d4d-theme','{theme}')}}catch(e){{}}")
    pg = ctx.new_page()
    pg.on("console", lambda m: errors.append(f"[{w}/{theme}] console.{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: errors.append(f"[{w}/{theme}] pageerror: {e}"))
    pg.on("requestfailed", lambda r: errors.append(f"[{w}/{theme}] requestfailed: {r.url}"))
    return ctx, pg

with sync_playwright() as p:
    b = p.chromium.launch()
    for theme in ("dark", "light"):
        for (w, h, mob, tag) in ((1440, 900, False, "desk"), (390, 844, True, "mob")):
            if "all" in which or "home" in which:
                ctx, pg = page_for(b, w, h, theme, mob)
                pg.goto(BASE, wait_until="networkidle")
                for yy in range(0, 14000, 600):
                    pg.evaluate(f"window.scrollTo(0,{yy})"); pg.wait_for_timeout(60)
                pg.evaluate("window.scrollTo(0,0)")
                pg.wait_for_load_state("networkidle")
                pg.wait_for_timeout(500)
                pg.screenshot(path=f"{OUT}home_{tag}_{theme}.png", full_page=True)
                ctx.close()
            if "all" in which or "map" in which:
                ctx, pg = page_for(b, w, h, theme, mob)
                pg.goto(BASE + "map/", wait_until="networkidle")
                pg.wait_for_timeout(600)
                pg.screenshot(path=f"{OUT}map_{tag}_{theme}.png", full_page=True)
                # click a mark
                mk = pg.locator("#chart path.mark").nth(60)
                mk.scroll_into_view_if_needed()
                mk.click(force=True)
                pg.wait_for_timeout(500)
                pg.screenshot(path=f"{OUT}drawer_{tag}_{theme}.png")
                ctx.close()
    b.close()
print("\n".join(errors) or "NO CONSOLE ERRORS")
