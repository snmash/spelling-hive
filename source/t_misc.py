# Real audio playback, offline support, microphone recording, custom words, backup/restore.
import sys, json, time
from playwright.sync_api import sync_playwright
URL = "http://localhost:8765/index.html?debug=1"
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--disable-sync", "--no-first-run",
        "--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
    ctx = b.new_context(viewport={"width": 1180, "height": 820}, permissions=["microphone"])
    pg = ctx.new_page()
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
    pg.goto(URL); pg.wait_for_selector(".screen.start"); pg.click(".play-big", force=True); pg.wait_for_selector(".screen.home"); pg.wait_for_timeout(7000)   # let the spoken greeting finish
    # 1. real audio: decode clips out of the packs and play them
    r = pg.evaluate("""async () => {
      const A = Hive.Audio, out = {};
      for (const id of ['ui:hello', 'w:cat', 's:cat', 'ls:c-k_1', 'ph:m', 'x:cat:1', 'x:cat:2', 'ui:game_intro', 'ui:game_done']) {
        const t = performance.now(); const ok = await A.say([id]); out[id] = [ok, Math.round(performance.now() - t)];
      }
      return out; }""")
    print("real audio (finished?, ms):", r)
    assert all(v[0] for v in r.values()) and r["w:cat"][1] > 300 and r["s:cat"][1] > r["w:cat"][1] and r["ui:hello"][1] > 1500
    assert r["x:cat:1"][1] > 1000 and r["x:cat:2"][1] > 1000, r   # sentences are real clips, longer than a single word
    # interruption: a new say() cancels the old one
    r2 = pg.evaluate("async () => { const A = Hive.Audio; const p1 = A.say(['ui:build_help']); await new Promise(r => setTimeout(r, 300)); const p2 = A.say(['w:cat']); return [await p1, await p2]; }")
    print("interrupt:", r2); assert r2 == [False, True]
    # a full real-audio word: play the first placement word with sound on
    pg.click(".play-big", force=True); pg.wait_for_selector(".screen.play")
    pg.wait_for_function("() => Hive.App.debug().cur && document.querySelector('.tray .tile.glow')", timeout=30000)   # intro lines finished, first tile glows
    c = pg.evaluate("() => Hive.App.debug().cur.units")
    assert pg.query_selector(".round.sent:not(.hidden)"), "sentence button missing"
    w0 = pg.evaluate("() => Hive.App.debug().cur.w")
    pg.evaluate("() => { const A = Hive.Audio, o = A.say; window.__last = null; A.say = function (ids) { const p = o.apply(A, arguments); window.__last = {ids: ids, ok: null, t: performance.now()}; const me = window.__last; p.then(ok => { me.ok = ok; me.ms = Math.round(performance.now() - me.t); }); return p; }; }")
    pg.click(".round.sent", force=True); pg.wait_for_function("() => window.__last && window.__last.ok !== null", timeout=15000)
    r3 = pg.evaluate("() => window.__last"); print("sentence button, real audio:", r3["ids"], r3["ok"], r3["ms"], "ms")
    assert r3["ids"] == [f"x:{w0}:1", 250, f"w:{w0}"] and r3["ok"] is True and r3["ms"] > 1800, r3
    for u in c: pg.click(f".tray .tile[data-u='{u}']", force=True); pg.wait_for_timeout(260)
    pg.wait_for_function("() => Hive.App.debug().sess.i === 1 && !Hive.App.debug().cur.locked", timeout=20000)
    print("played first word with real audio; next:", pg.evaluate("() => Hive.App.debug().cur.w"))
    pg.click(".topbar .ibtn", force=True); pg.wait_for_selector(".screen.home")
    # 1b. bubble game with real sound: earn a ticket, play it through, land back on the hive
    pg.evaluate("() => { const S = Hive.App.state(); S.placed = true; S.tickets = 2; Hive.App.save(); Hive.App.showHome(); }")
    pg.wait_for_selector(".home .gamebtn"); assert pg.inner_text(".home .gamebtn .badge") == "2"
    pg.click(".home .gamebtn", force=True); pg.wait_for_selector(".screen.game")
    for _ in range(300):
        if not pg.query_selector(".screen.game"): break
        pg.evaluate("() => { const g = Hive.Game.current.state(); const hit = [...document.querySelectorAll('.bubble:not(.pop):not(.fade)')].find(b => b.textContent === g.target && b.getBoundingClientRect().top < innerHeight - 40); if (hit) hit.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})); }")
        pg.wait_for_timeout(200)
    pg.wait_for_selector(".screen.home", timeout=20000); assert pg.evaluate("() => Hive.App.state().tickets") == 1
    print("bubble game finished with real audio")
    # leaving the game early costs the ticket but never traps him
    pg.click(".home .gamebtn", force=True); pg.wait_for_selector(".screen.game"); pg.wait_for_timeout(800); pg.click(".g-exit", force=True); pg.wait_for_selector(".screen.home")
    assert pg.evaluate("() => Hive.App.state().tickets") == 0 and not pg.query_selector(".home .gamebtn")
    # setting off: no game button even with a ticket
    pg.evaluate("() => { const S = Hive.App.state(); S.tickets = 1; S.settings.game = false; Hive.App.save(); Hive.App.showHome(); }"); pg.wait_for_timeout(300)
    assert not pg.query_selector(".home .gamebtn")
    pg.evaluate("() => Hive.Parent.open()"); pg.wait_for_selector(".parent"); pg.click(".p-tabs button[data-tab='settings']")
    assert pg.eval_on_selector("select[data-set='game']", "e => e.value") == "false"
    pg.select_option("select[data-set='game']", "true"); pg.wait_for_timeout(200); assert pg.evaluate("() => Hive.App.state().settings.game") is True
    pg.click("button[data-act='close']"); pg.wait_for_selector(".screen.home"); pg.wait_for_selector(".home .gamebtn")
    pg.evaluate("() => { const S = Hive.App.state(); S.tickets = 0; Hive.App.save(); Hive.App.showHome(); }")
    # an old save from before this update (no tickets, no game setting) loads cleanly and keeps its progress
    old = pg.evaluate("() => { const s = JSON.parse(JSON.stringify(Hive.App.state())); delete s.tickets; delete s.settings.game; s.honey = 77; s.words.cat = {b:3,d:99999,n:4,c:4,m:0,ld:0,s:0}; localStorage.setItem('spelling-hive-v1', JSON.stringify(s)); Hive.App.reload(); const n = Hive.App.state(); return [n.tickets, n.settings.game, n.honey, n.words.cat.b]; }")
    print("old save migrated:", old); assert old == [0, True, 77, 3], old
    # 2. grown-ups: custom word, recording with a (fake) microphone, backup and restore
    pg.evaluate("() => Hive.Parent.open()"); pg.wait_for_selector(".parent")
    pg.click(".p-tabs button[data-tab='words']"); pg.fill("#cw", "Yak"); pg.fill("#ce", "🐂"); pg.click("button[data-act='addword']"); pg.wait_for_timeout(200)
    assert pg.evaluate("() => Hive.App.state().custom.length === 1 && !!Hive.App.data.words.yak")
    pg.fill("#cw", "cat"); pg.click("button[data-act='addword']"); assert "already" in pg.inner_text("#cmsg")
    pg.click(".p-tabs button[data-tab='voice']"); pg.click("button[data-act='rec'][data-id='ph:a']")
    pg.wait_for_function("() => Hive.Audio.Rec.has('ph:a')", timeout=8000); print("recorded ph:a with fake mic:", pg.evaluate("() => Hive.Audio.Rec.ids()"))
    ok = pg.evaluate("async () => await Hive.Audio.say(['ph:a'])"); assert ok
    pg.fill("#rw", "ship"); pg.click("button[data-act='findword']"); pg.click("#rwout button[data-act='rec'][data-id='w:ship']")
    pg.wait_for_function("() => Hive.Audio.Rec.has('w:ship')", timeout=9000)
    slow = pg.evaluate("async () => { const t = performance.now(); const ok = await Hive.Audio.say(['s:ship']); return [ok, Math.round(performance.now() - t)]; }"); print("slow from own recording:", slow)
    pg.click(".p-tabs button[data-tab='settings']"); pg.select_option("select[data-set='len']", "10"); pg.click("button[data-act='export']"); code = pg.input_value("#bk")
    pg.click("button[data-act='reset']"); pg.click("button[data-act='reset']"); pg.wait_for_timeout(200)
    assert pg.evaluate("() => Hive.App.state().settings.len") == 8 and pg.evaluate("() => Hive.App.state().custom.length") == 0
    pg.fill("#bk", "not a code"); pg.click("button[data-act='import']"); assert "does not look" in pg.inner_text("#bmsg")
    pg.fill("#bk", code); pg.click("button[data-act='import']"); pg.wait_for_timeout(200)
    assert pg.evaluate("() => Hive.App.state().settings.len") == 10 and pg.evaluate("() => !!Hive.App.data.words.yak")
    pg.click("button[data-act='close']"); pg.wait_for_selector(".screen.home")
    # 3. offline: the service worker has cached everything
    pg.evaluate("() => navigator.serviceWorker.ready.then(() => true)")
    t0 = time.time()
    while time.time() - t0 < 60:
        n = pg.evaluate("async () => { const ks = await caches.keys(); let n = 0; for (const k of ks) n += (await (await caches.open(k)).keys()).length; return n; }")
        if n >= 60: break
        pg.wait_for_timeout(500)
    print("cached files:", n)
    ctx.set_offline(True); pg.reload(); pg.wait_for_selector(".screen.start"); pg.click(".play-big", force=True); pg.wait_for_selector(".screen.home"); pg.wait_for_timeout(7000)
    off = pg.evaluate("async () => { const ok = await Hive.Audio.say(['w:pig']); return [ok, Object.keys(Hive.Audio.index.clips).length, !!document.fonts.check('700 20px Andika')]; }")
    print("offline reload ok; audio, clips, font:", off); assert off[0]
    ctx.set_offline(False)
    print("errors:", errors); assert not errors
    b.close()
print("MISC OK")
