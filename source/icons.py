import sys
from playwright.sync_api import sync_playwright
out = sys.argv[1]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for size in (512, 192, 180):
        pg = b.new_page(viewport={"width": 512, "height": 512}, device_scale_factor=size / 512)
        pg.goto("file:///home/claude/hive/build/icon.html"); pg.wait_for_timeout(300)
        pg.locator("#i").screenshot(path=f"{out}/icon-{size}.png")
        pg.close()
    b.close()
print("icons ok")
