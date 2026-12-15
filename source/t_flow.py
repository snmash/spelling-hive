# End-to-end flow test in a real browser. usage: t_flow.py <shots_dir> <w> <h> <tag>
import sys, json
from playwright.sync_api import sync_playwright
shots, W, H, tag = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
URL = "http://localhost:8765/index.html?debug=1"
errors = []
def shot(pg, name): pg.screenshot(path=f"{shots}/{tag}-{name}.png")
def cur(pg): return pg.evaluate("() => { const d = Hive.App.debug(); return d.cur ? {w: d.cur.w, mode: d.cur.mode, units: d.cur.units, pos: d.cur.pos, locked: d.cur.locked, kind: d.cur.it.kind, i: d.sess.i, n: d.sess.items.length} : null }")
def wait_word(pg, prev=None):
    pg.wait_for_function("(p) => { const d = Hive.App.debug(); return !d.sess || (d.cur && !d.cur.locked && (p === null || d.sess.i + ':' + d.cur.mode !== p)); }", arg=prev, timeout=15000)
def solve(pg, wrong=0, bee_wrong=False):
    c = cur(pg); key = f"{c['i']}:{c['mode']}"
    if c["mode"] == "bee":
        letters = list(c["w"])
        if bee_wrong:
            for ch in letters[:-1]: pg.click(f".tray .tile[data-u='{ch}']", force=True)
            pg.click(".round.check", force=True); pg.wait_for_function("() => Hive.App.debug().cur.mode === 'build' && !Hive.App.debug().cur.locked", timeout=8000)
            return solve(pg)
        for ch in letters: pg.click(f".tray .tile[data-u='{ch}']", force=True)
        pg.click(".round.check", force=True)
    else:
        for k, u in enumerate(c["units"]):
            if k == 0 and wrong:
                bad = pg.evaluate("(u) => { const t = [...document.querySelectorAll('.tray .tile')].map(x => x.dataset.u).filter(x => x !== u); return t[0]; }", u)
                for _ in range(wrong): pg.click(f".tray .tile[data-u='{bad}']", force=True); pg.wait_for_timeout(60)
            pg.click(f".tray .tile[data-u='{u}']", force=True); pg.wait_for_timeout(240)
    wait_word(pg, key)
    return c
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--disable-sync", "--no-first-run", "--autoplay-policy=no-user-gesture-required"])
    ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=2)
    pg = ctx.new_page()
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
    pg.goto(URL); pg.wait_for_selector(".screen.start")
    pg.evaluate("() => { window.__said = []; const A = Hive.Audio; A.say = (ids) => { window.__said.push([].concat(ids).filter(x => typeof x === 'string')); return Promise.resolve(true); }; }")
    shot(pg, "01-start")
    pg.click(".play-big", force=True); pg.wait_for_selector(".screen.home"); pg.wait_for_timeout(500); shot(pg, "02-home-new")
    pg.click(".play-big", force=True); pg.wait_for_selector(".screen.play"); wait_word(pg); pg.wait_for_timeout(300); shot(pg, "03-play-build")
    log = []
    # placement stage 1: all clean; stage 2: two misses -> placed at 'c or k'
    for i in range(3): log.append(solve(pg)["w"])
    c = cur(pg); pg.click(f".tray .tile[data-u='{[u for u in ['m','t','s'] if u != c['units'][0]][0] if False else c['units'][0]}']", force=True) if False else None
    solve(pg, wrong=3); pg.wait_for_timeout(50)
    solve(pg, wrong=1)
    solve(pg)
    pg.wait_for_selector(".screen.end"); pg.wait_for_timeout(1800); shot(pg, "04-end-placement")
    st = pg.evaluate("() => { const s = Hive.App.state(); return {cur: s.cur, placed: s.placed, level: Hive.App.data.levels[s.cur].id, words: Object.keys(s.words).length, honey: s.honey}; }")
    print("after placement:", st); assert st["placed"] and st["level"] == "ck1", st
    pg.click(".end .ibtn.big", force=True); pg.wait_for_selector(".screen.home"); pg.wait_for_timeout(500); shot(pg, "05-home-placed")
    # play -> lesson for the new level
    pg.click(".play-big", force=True); pg.wait_for_selector(".screen.lesson"); pg.wait_for_timeout(400); shot(pg, "06-lesson-say")
    steps = pg.evaluate("() => Hive.App.data.lessons['c-k'].steps.map(s => s.choices ? s.ans : -1)")
    for k, ans in enumerate(steps):
        pg.wait_for_timeout(250)
        if k == 1: shot(pg, "07-lesson-rule")
        if ans < 0: pg.click(".round.next", force=True)
        else:
            if k == 3:
                shot(pg, "08-lesson-ask"); pg.click(f".ls-choices .choice:nth-child({1 if ans != 0 else 2})", force=True); pg.wait_for_timeout(400)
            pg.click(f".ls-choices .choice:nth-child({ans + 1})", force=True); pg.wait_for_timeout(1300)
    pg.wait_for_selector(".screen.play", timeout=10000); wait_word(pg)
    # session 1
    n = 0
    tiles = pg.evaluate("() => [...document.querySelectorAll('.tray .tile')].map(x => x.dataset.u)")
    assert all(len(t) == 1 for t in tiles) and len(tiles) >= 14, tiles          # single letters only, five vowels plus at least nine consonants
    w0 = cur(pg)["w"]; pg.click(".round.sent", force=True); pg.wait_for_timeout(100); pg.click(".round.sent", force=True); pg.wait_for_timeout(100)
    said = pg.evaluate("() => window.__said.slice(-2)"); assert said == [[f"x:{w0}:1", f"w:{w0}"], [f"x:{w0}:2", f"w:{w0}"]], said
    shot(pg, "08b-play-letters")
    while pg.query_selector(".screen.play") and n < 30:
        c = solve(pg, wrong=(2 if n == 1 else 0)); log.append(c["w"] + ":" + c["mode"] + ":" + c["kind"]); n += 1
        if pg.query_selector(".screen.end"): break
    pg.wait_for_selector(".screen.end"); pg.wait_for_timeout(1600); shot(pg, "09-end-session")
    print("session 1:", log)
    # the earned bubble game
    assert pg.evaluate("() => Hive.App.state().tickets") == 1
    pg.click(".end .gamebig", force=True); pg.wait_for_selector(".screen.game"); pg.wait_for_timeout(2500); shot(pg, "09b-game")
    for _ in range(200):
        if not pg.query_selector(".screen.game"): break
        pg.evaluate("() => { const g = Hive.Game.current.state(); const bs = [...document.querySelectorAll('.bubble:not(.pop):not(.fade)')]; const wrong = bs.find(b => b.textContent !== g.target); if (wrong && Math.random() < .2) wrong.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})); const hit = bs.find(b => b.textContent === g.target && b.getBoundingClientRect().top < innerHeight - 40); if (hit) hit.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})); }")
        pg.wait_for_timeout(250)
    pg.wait_for_selector(".screen.home", timeout=15000); assert pg.evaluate("() => Hive.App.state().tickets") == 0
    pg.wait_for_timeout(300); shot(pg, "09c-home-after-game")
    pg.evaluate("() => { const s = Hive.App.state(); s.dayOffset = 2; Hive.App.save(); }")
    pg.click(".home .play-big", force=True); pg.wait_for_selector(".screen.play, .screen.lesson"); wait_word(pg)
    # two days later: reviews come back as spelling-bee rounds
    log2 = []; n = 0; seen_bee = False
    while pg.query_selector(".screen.play") and n < 30:
        c = cur(pg)
        if c["mode"] == "bee" and not seen_bee:
            for ch in list(c["w"])[:2]: pg.click(f".tray .tile[data-u='{ch}']", force=True)
            pg.wait_for_timeout(200); shot(pg, "10-play-bee"); pg.click(".round.erase", force=True); pg.click(".round.erase", force=True); seen_bee = True
            c = solve(pg, bee_wrong=True)
        else: c = solve(pg)
        log2.append(c["w"] + ":" + c["mode"] + ":" + c["kind"]); n += 1
        if pg.query_selector(".screen.end"): break
    print("session 2:", log2); assert seen_bee
    pg.wait_for_selector(".screen.end")
    st = pg.evaluate("() => { const s = Hive.App.state(), E = Hive.Engine; return {cur: s.cur, sessions: s.nSessions, honey: s.honey, sleepy: E.sleepyWords(s), conf: s.conf, flags: s.flags, lessons: s.lessons}; }")
    print("state:", json.dumps(st))
    # persistence across reload
    pg.reload(); pg.wait_for_selector(".screen.start")
    st2 = pg.evaluate("() => Hive.App.state().nSessions"); assert st2 == st["sessions"], (st2, st)
    pg.click(".play-big", force=True); pg.wait_for_selector(".screen.home"); pg.wait_for_timeout(400)
    # grown-ups area by press-and-hold
    box = pg.locator(".ibtn.gear").bounding_box(); pg.mouse.move(box["x"] + 10, box["y"] + 10); pg.mouse.down(); pg.wait_for_timeout(1500); pg.mouse.up()
    pg.wait_for_selector(".parent"); pg.wait_for_timeout(200); shot(pg, "11-parent-progress")
    for t in ["words", "voice", "settings", "help"]:
        pg.click(f".p-tabs button[data-tab='{t}']", force=True); pg.wait_for_timeout(150); shot(pg, f"12-parent-{t}")
    pg.click(".p-tabs button[data-tab='settings']", force=True); pg.click("button[data-act='export']", force=True)
    code = pg.input_value("#bk"); assert '"words"' in code
    pg.click("button[data-act='close']", force=True); pg.wait_for_selector(".screen.home")
    said = pg.evaluate("() => window.__said ? window.__said.length : -1")
    print("errors:", errors)
    b.close()
print("FLOW OK", tag)
