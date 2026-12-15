# A virtual child plays many days in the real UI (audio stubbed) to catch stalls anywhere in the ladder.
import sys, random
from playwright.sync_api import sync_playwright
start_level, sessions, seed = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3])
random.seed(seed); errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--disable-sync", "--no-first-run"])
    pg = b.new_context(viewport={"width": 1024, "height": 768}, reduced_motion="reduce").new_page()
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None); pg.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
    pg.goto("http://localhost:8765/index.html"); pg.wait_for_selector(".screen.start")
    pg.evaluate("""(lv) => { Hive.Audio.say = () => Promise.resolve(true); const _st = window.setTimeout; window.setTimeout = (f, ms, ...a) => _st(f, Math.min(ms || 0, 30), ...a);
        const S = Hive.App.state(); if (lv >= 0) { S.placed = true; S.cur = lv; S.flags = {tut: 1}; for (let i = 0; i < lv; i++) S.levels[i] = {att: [], out: 1, passed: 0}; Hive.App.save(); } }""", start_level)
    pg.click(".play-big", force=True); pg.wait_for_selector(".screen.home")
    words = lessons = bee = wrongs = 0; ups = []
    for s in range(sessions):
        pg.click(".play-big", force=True)
        pg.wait_for_selector(".screen.play, .screen.lesson", timeout=10000)
        if pg.query_selector(".screen.lesson"):
            lessons += 1
            for _ in range(40):
                if not pg.query_selector(".screen.lesson"): break
                ch = pg.query_selector_all(".ls-choices .choice")
                if ch: random.choice(ch).click(force=True)
                elif pg.query_selector(".round.next:not(.hidden)"): pg.click(".round.next", force=True)
                pg.wait_for_timeout(120)
            pg.wait_for_selector(".screen.play", timeout=10000)
        for _ in range(60):
            pg.wait_for_function("() => document.querySelector('.screen.end') || (Hive.App.debug().cur && !Hive.App.debug().cur.locked)", timeout=10000)
            if pg.query_selector(".screen.end"): break
            c = pg.evaluate("() => { const d = Hive.App.debug(); return {w: d.cur.w, mode: d.cur.mode, units: d.cur.units, i: d.sess.i, pos: d.cur.pos}; }")
            words += 1; oops = random.random() < 0.22
            if c["mode"] == "bee":
                bee += 1; letters = list(c["w"])
                if oops: letters = letters[:-1] or ["a"]; wrongs += 1
                for ch in letters: pg.click(f".tray .tile[data-u='{ch}']", force=True)
                if random.random() < 0.2: pg.click(".round.erase", force=True); pg.click(f".tray .tile[data-u='{letters[-1]}']", force=True)
                pg.click(".round.check", force=True)
                if oops: pg.wait_for_function("() => Hive.App.debug().cur && Hive.App.debug().cur.mode === 'build' && !Hive.App.debug().cur.locked", timeout=8000); c = pg.evaluate("() => { const d = Hive.App.debug(); return {w: d.cur.w, mode: d.cur.mode, units: d.cur.units, i: d.sess.i}; }")
            if c["mode"] == "build":
                for u in c["units"]:
                    if oops and random.random() < 0.5:
                        tiles = pg.evaluate("(u) => [...document.querySelectorAll('.tray .tile')].map(x => x.dataset.u).filter(x => x !== u)", u)
                        for _ in range(random.choice([1, 2, 3])): pg.click(f".tray .tile[data-u='{random.choice(tiles)}']", force=True); wrongs += 1
                    pg.click(f".tray .tile[data-u='{u}']", force=True)
            pg.wait_for_function("(k) => document.querySelector('.screen.end') || (Hive.App.debug().sess && Hive.App.debug().sess.i !== k)", arg=c["i"], timeout=10000)
        pg.wait_for_selector(".screen.end", timeout=10000)
        if pg.query_selector(".new-cell"): ups.append(s)
        pg.evaluate("() => { const S = Hive.App.state(); S.dayOffset = (S.dayOffset || 0) + 1; Hive.App.save(); }")
        pg.click(".end .ibtn.big", force=True); pg.wait_for_selector(".screen.home")
    st = pg.evaluate("() => { const S = Hive.App.state(), D = Hive.App.data; const ws = Object.values(S.words); return {level: D.levels[S.cur].id, cur: S.cur, seen: ws.filter(x => x.n).length, heart: ws.filter(x => x.b >= 3).length, sleepy: ws.filter(x => x.s).length, sessions: S.nSessions, lessons: Object.keys(S.lessons), friends: S.friends}; }")
    print(f"start L{start_level}: {sessions} sessions, {words} words ({bee} bee rounds, {wrongs} wrong taps), {lessons} lessons, level-ups at {ups}\n   -> {st}\n   errors: {errors}")
    assert not errors and st["sessions"] == sessions
    b.close()
print("LONG OK")
