# Screenshots of states that the main flow does not reach quickly.
import sys
from playwright.sync_api import sync_playwright
shots = sys.argv[1]; W = int(sys.argv[2]); H = int(sys.argv[3]); tag = sys.argv[4]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--disable-sync", "--no-first-run"])
    pg = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=2).new_page()
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto("http://localhost:8765/index.html"); pg.wait_for_selector(".screen.start")
    pg.evaluate("() => { Hive.Audio.say = () => Promise.resolve(true); }")
    pg.click(".play-big", force=True); pg.wait_for_selector(".screen.home")
    def word(w, mode, name, taps=0, sleepy=False):
        pg.evaluate("""([w, mode, sleepy]) => { const S = Hive.App.state(), D = Hive.App.data; S.placed = true; S.flags = {tut:1, bee:1, sleepy:1}; S.cur = Math.max(0, D.words[w].l);
            if (sleepy) S.words[w] = {b:0,d:0,n:2,c:1,m:1,ld:0,s:1};
            const orig = Hive.Engine.buildSession; Hive.Engine.buildSession = () => [{w, kind: 'review', mode}]; Hive.App.beginSession(); Hive.Engine.buildSession = orig; }""", [w, mode, sleepy])
        pg.wait_for_function("() => Hive.App.debug().cur && !Hive.App.debug().cur.locked"); pg.wait_for_timeout(350)
        units = pg.evaluate("() => Hive.App.debug().cur.units")
        for u in units[:taps]: pg.click(f".tray .tile[data-u='{u}']", force=True); pg.wait_for_timeout(280)
        pg.wait_for_timeout(250); pg.screenshot(path=f"{shots}/{tag}-{name}.png")
    word("ship", "build", "w-ship", 1)
    word("cake", "build", "w-cake", 3)
    word("yellow", "build", "w-yellow", 2, sleepy=True)
    word("church", "build", "w-church", 0)
    word("strong", "bee", "w-strong-bee", 4)
    word("thin", "build", "w-thin-nopic", 0)
    for lid, step, name in [("magic-e", 2, "l-magic"), ("ai-ay", 1, "l-aiay"), ("doubles", 0, "l-doubles"), ("magic-e", 3, "l-magic-ask")]:
        pg.evaluate("([lid]) => Hive.App.showLesson(lid, () => Hive.App.showHome(), true)", [lid]); pg.wait_for_selector(".screen.lesson")
        for i in range(step):
            if pg.query_selector(".round.next:not(.hidden)"): pg.click(".round.next", force=True)
            pg.wait_for_timeout(200)
        pg.wait_for_timeout(300); pg.screenshot(path=f"{shots}/{tag}-{name}.png")
    # hive with progress, friends, sleepy bees, lessons shelf, level-up end screen
    pg.evaluate("""() => { const S = Hive.App.state(), D = Hive.App.data, E = Hive.Engine; S.placed = true; S.cur = 11; S.friends = 5; S.honey = 214;
        for (let i = 0; i < 11; i++) { D.levels[i].words.forEach((w, k) => { const b = i < 7 ? 3 : (k % 4); S.words[w] = {b, d: 99999, n: 3, c: 3, m: 0, ld: 0, s: (i === 9 && k < 2) ? 1 : 0}; }); S.levels[i] = {att: [1,1,1,1,1,1,1,1,1,1,1,1], out: 0, passed: 1}; }
        ['vowels','c-k','ck','doubles','digraphs'].forEach(id => S.lessons[id] = {n:1, at:0, sess:0}); Hive.App.save(); Hive.App.showHome(); }""")
    pg.wait_for_timeout(500); pg.screenshot(path=f"{shots}/{tag}-home-progress.png")
    pg.click(".ibtn.crown", force=True); pg.wait_for_selector(".screen.shelf"); pg.wait_for_timeout(300); pg.screenshot(path=f"{shots}/{tag}-shelf.png")
    pg.evaluate("""() => { const S = Hive.App.state(), D = Hive.App.data, E = Hive.Engine; S.levels[11] = {att: [1,1,1,1,1,1,1,1,1,1,1,1], out: 0, passed: 0}; D.levels[11].words.forEach(w => S.words[w] = {b:2,d:99999,n:1,c:1,m:0,ld:0,s:0});
        const orig = E.buildSession; E.buildSession = () => [{w: 'moth', kind: 'review', mode: 'build'}]; Hive.App.beginSession(); E.buildSession = orig; }""")
    pg.wait_for_function("() => Hive.App.debug().cur && !Hive.App.debug().cur.locked")
    for u in ["m", "o", "t", "h"]: pg.click(f".tray .tile[data-u='{u}']", force=True); pg.wait_for_timeout(280)
    pg.wait_for_selector(".screen.end", timeout=10000); pg.wait_for_timeout(1500); pg.screenshot(path=f"{shots}/{tag}-end-levelup.png")
    print("errors:", errs); b.close()
print("SHOTS OK", tag)
