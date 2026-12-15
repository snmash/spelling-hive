# Renders all Spelling Hive audio. Resumable: skips clips already on disk.
# usage: render.py <content.json> <outdir> [--only ui|lessons|sounds|words] [--limit N]
import sys, os, json, re, time, difflib
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ttslib as T

content, out = json.load(open(sys.argv[1])), sys.argv[2]
only = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
limit = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else None
for d in ("w", "s", "ui", "ls", "ph", "x"): os.makedirs(f"{out}/{d}", exist_ok=True)
RES = f"{out}/results.jsonl"
done = {}
if os.path.exists(RES):
    for line in open(RES):
        r = json.loads(line); done[r["id"]] = r
def log(r):
    with open(RES, "a") as f: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    done[r["id"]] = r

NAMES = dict(A="ˈA", B="bˈi", C="sˈi", D="dˈi", E="ˈi", F="ˈɛf", G="ʤˈi", H="ˈAʧ", I="ˈI", J="ʤˈA", K="kˈA", L="ˈɛl", M="ˈɛm", N="ˈɛn", O="ˈO",
             P="pˈi", Q="kjˈu", R="ˈɑɹ", S="ˈɛs", T="tˈi", U="jˈu", V="vˈi", W="dˈʌbᵊljˌu", X="ˈɛks", Y="wˈI", Z="zˈi")
PLUR = dict(L="ˈɛlz", S="ˈɛsᵻz", F="ˈɛfs", Z="zˈiz", O="ˈOz")
def markup(text):
    """text -> phoneme string; {K} letter-name markers are inserted as phonemes, chunk by chunk"""
    if "{" not in text: return T.g2p(text)
    out = ""
    for p in re.split(r"(\{[A-Z]s?\}|[.,!?])", text):
        if not p.strip(): continue
        if p in ".,!?": out = out.rstrip() + p + " "
        elif p.startswith("{"):
            k = p[1:-1]; out += (PLUR[k[0]] if len(k) == 2 else NAMES[k]) + " "
        else: out += T.g2p(p.strip()).strip() + " "
    return out.strip()
def plain(text): return re.sub(r"\{([A-Z])(s?)\}", lambda m: m.group(1) + ("'s" if m.group(2) else ""), text)

def cut_last(a, min_start=0.45, min_gap_frames=9):
    """return audio after the longest internal silence (the sentence break before the target)"""
    db, win = T.frames_db(a); v = np.where(db > -42)[0]
    if len(v) == 0: return None
    lo, hi = v[0], v[-1]; best = None; i = lo
    while i <= hi:
        if db[i] < -35:
            j = i
            while j <= hi and db[j] < -35: j += 1
            if i * win >= min_start * T.SR and (hi - j) * win >= 0.15 * T.SR and j - i >= min_gap_frames and (best is None or j - i > best[1] - best[0]): best = (i, j)
            i = j
        else: i += 1
    if best is None: return None
    return a[max(0, (best[1] - 3) * win):], int((best[1] - best[0]) * 10)

CARRIERS = ["Spell this word. {w}.", "Here is the next word. {w}.", "Now spell this one. {w}."]
def render_word(w):
    key = T.phkey(w); cands = []
    for c in CARRIERS:
        ps = T.g2p(c.format(w=w)); a = T.synth(ps)
        cut = cut_last(a)
        if cut is None: continue
        clip, gap = cut
        normal = T.finish(T.stretch(T.trim(clip), 0.82))
        tw = T.asr_w(normal); okw = T.phkey(tw) == key
        tp = "" if okw else T.asr_p(normal); okp = (not okw) and T.phkey(tp) == key
        score = 2 if (okw or okp) else 0
        ctx = ""
        if score == 0:
            cw = T.norm(T.asr_w(a)).split(); ctx = cw[-1] if cw else ""
            if T.phkey(ctx) == key: score = 1
        cands.append(dict(score=score, clip=clip, normal=normal, tw=tw, tp=tp, ctx=ctx, gap=gap, ps=ps.split(". ")[-1], carrier=CARRIERS.index(c)))
        if score == 2: break
    if not cands: return None
    best = max(cands, key=lambda x: x["score"])
    slow = T.finish(T.stretch(T.trim(best["clip"]), 0.5))
    T.mp3(best["normal"], f"{out}/w/{w}.mp3"); T.mp3(slow, f"{out}/s/{w}.mp3")
    return dict(id="w:" + w, score=best["score"], asr=[best["tw"], best["tp"], best["ctx"]], ps=best["ps"], gap=best["gap"], carrier=best["carrier"],
                dur=round(len(best["normal"]) / T.SR, 2), slow=round(len(slow) / T.SR, 2), tried=len(cands))

def render_line(cid, text, path):
    mk = markup(text); nwords = len(plain(text).split())
    if nwords <= 3:
        ps = T.g2p("You spelled the word!") + " " + mk; a = T.synth(ps); cut = cut_last(a, min_start=0.6)
        a = cut[0] if cut else T.synth(mk)
    else:
        ps = mk; a = T.synth(ps)
    a = T.finish(T.stretch(T.trim(a), 0.92))
    tw = T.asr_w(a)
    ratio = difflib.SequenceMatcher(None, T.norm(plain(text)).split(), T.norm(tw).split()).ratio()
    T.mp3(a, path, kbps=56)
    return dict(id=cid, text=plain(text), asr=tw, ratio=round(ratio, 2), ps=ps, dur=round(len(a) / T.SR, 2))

t0 = time.time(); n = 0
def want(kind): return only in (None, kind)
if want("ui"):
    for k, text in content["ui"].items():
        cid = "ui:" + k
        if cid in done and os.path.exists(f"{out}/ui/{k}.mp3") and done[cid].get("text") == plain(text): continue
        log(render_line(cid, text, f"{out}/ui/{k}.mp3")); n += 1
if want("lessons"):
    for lid, les in content["lessons"].items():
        for i, st in enumerate(les["steps"]):
            for suffix, field in (("", "say"), ("a", "after")):
                if field not in st: continue
                name = f"{lid}_{i}{suffix}"; cid = "ls:" + name
                if cid in done and os.path.exists(f"{out}/ls/{name}.mp3"): continue
                log(render_line(cid, st[field], f"{out}/ls/{name}.mp3")); n += 1
if want("sounds"):
    for s in content["sounds"]:
        cid = "ph:" + s["k"]
        if cid in done and os.path.exists(f"{out}/ph/{s['k']}.mp3"): continue
        a = T.finish(T.synth("ˈ" + s["ph"] + ".")); T.mp3(a, f"{out}/ph/{s['k']}.mp3")
        log(dict(id=cid, dur=round(len(a) / T.SR, 2))); n += 1
if want("words"):
    for w in content["words"]:
        cid = "w:" + w
        if cid in done and os.path.exists(f"{out}/w/{w}.mp3") and os.path.exists(f"{out}/s/{w}.mp3"): continue
        r = render_word(w)
        log(r or dict(id=cid, score=-1)); n += 1
        if n % 25 == 0: print(f"{n} rendered, {time.time()-t0:.0f}s", flush=True)
        if limit and n >= limit: break
if want("sentences"):
    for w, pair in content.get("sentences", {}).items():
        key = T.phkey(w)
        for i, text in enumerate(pair, 1):
            cid = f"x:{w}:{i}"; path = f"{out}/x/{w}_{i}.mp3"
            if cid in done and os.path.exists(path) and done[cid].get("text") == text: continue
            a = T.finish(T.stretch(T.trim(T.synth(T.g2p(text))), 0.92))
            heard = T.asr_p(a); ok = key in [T.phkey(x) for x in T.norm(heard).split()]
            if not ok:
                heard = T.asr_w(a); ok = key in [T.phkey(x) for x in T.norm(heard).split()]
            T.mp3(a, path, kbps=32)
            log(dict(id=cid, text=text, asr=heard, ok=ok, dur=round(len(a) / T.SR, 2))); n += 1
            if n % 50 == 0: print(f"{n} rendered, {time.time()-t0:.0f}s", flush=True)
print(f"DONE {n} clips in {time.time()-t0:.0f}s", flush=True)
