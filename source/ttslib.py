import os, re, subprocess, numpy as np, soundfile as sf
import sherpa_onnx
from kokoro_onnx import Kokoro
from misaki import en
ROOT = os.path.dirname(os.path.abspath(__file__))
SR = 24000
VOICE = "af_heart"
_g2p = en.G2P(trf=False, british=False, fallback=None)
_k = Kokoro(f"{ROOT}/models/kokoro-v1.0.onnx", f"{ROOT}/models/voices-v1.0.bin")
_w = sherpa_onnx.OfflineRecognizer.from_whisper(
    encoder=f"{ROOT}/asr/sherpa-onnx-whisper-small.en/small.en-encoder.int8.onnx",
    decoder=f"{ROOT}/asr/sherpa-onnx-whisper-small.en/small.en-decoder.int8.onnx",
    tokens=f"{ROOT}/asr/sherpa-onnx-whisper-small.en/small.en-tokens.txt", num_threads=2)
_pd = f"{ROOT}/asr/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8"
_p = sherpa_onnx.OfflineRecognizer.from_transducer(
    encoder=f"{_pd}/encoder.int8.onnx", decoder=f"{_pd}/decoder.int8.onnx", joiner=f"{_pd}/joiner.int8.onnx",
    tokens=f"{_pd}/tokens.txt", num_threads=2, model_type="nemo_transducer")

def g2p(text):
    return _g2p(text)[0]

def synth(phonemes, speed=1.0):
    a, sr = _k.create(phonemes, voice=VOICE, speed=speed, lang="en-us", is_phonemes=True)
    assert sr == SR
    return a.astype(np.float32)

def _run(rec, a, pad=0.35):
    z = np.zeros(int(pad * SR), np.float32)
    s = rec.create_stream(); s.accept_waveform(SR, np.concatenate([z, a, z])); rec.decode_stream(s)
    return s.result.text.strip()

def asr_w(a): return _run(_w, a)
def asr_p(a): return _run(_p, a)

def norm(t): return re.sub(r"[^a-z' ]", "", t.lower()).strip()
def phkey(text):
    """phoneme key for homophone-tolerant comparison"""
    t = norm(text)
    if not t: return ""
    try: p = g2p(t)
    except Exception: return t
    return re.sub(r"[ˈˌ\s\.,!?]", "", p)

def frames_db(a, win_ms=10):
    win = int(SR * win_ms / 1000); n = len(a) // win
    if n == 0: return np.array([]), win
    rms = np.sqrt((a[:n * win].reshape(n, win) ** 2).mean(1) + 1e-12)
    return 20 * np.log10(rms / (np.abs(a).max() + 1e-9)), win

def trim(a, thr=-42, pad_ms=25):
    db, win = frames_db(a)
    idx = np.where(db > thr)[0]
    if len(idx) == 0: return a
    p = int(SR * pad_ms / 1000)
    return a[max(0, idx[0] * win - p): min(len(a), (idx[-1] + 1) * win + p)]

def split3(a, thr=-30, min_valley=3):
    """split a 'w. w. w.' render into three by the two best energy valleys"""
    db, win = frames_db(a)
    v = np.where(db > -42)[0]
    if len(v) == 0: return None
    lo, hi = v[0], v[-1]
    runs = []; i = lo
    while i <= hi:
        if db[i] < thr:
            j = i
            while j <= hi and db[j] < thr: j += 1
            if j - i >= min_valley: runs.append((i, j))
            i = j
        else: i += 1
    if len(runs) < 2: return None
    span = hi - lo + 1; best = None
    for x in range(len(runs)):
        for y in range(x + 1, len(runs)):
            (a0, a1), (b0, b1) = runs[x], runs[y]
            segs = [a0 - lo, b0 - a1, hi + 1 - b1]
            if min(segs) < 0.18 * span: continue
            imb = (max(segs) - min(segs)) / span
            score = min(a1 - a0, b1 - b0) - 40 * imb
            if best is None or score > best[0]: best = (score, (a0, a1), (b0, b1))
    if best is None: return None
    _, (a0, a1), (b0, b1) = best
    cuts = [(lo, a0), (a1, b0), (b1, hi + 1)]
    out = [trim(a[max(0, s * win - win * 2): min(len(a), e * win + win * 2)]) for s, e in cuts]
    return out, (a1 - a0, b1 - b0)

def finish(a, peak=0.89, fade_ms=8):
    """trim, fade edges, peak-normalise"""
    a = trim(a).copy()
    f = int(SR * fade_ms / 1000)
    if len(a) > 2 * f:
        a[:f] *= np.linspace(0, 1, f); a[-f:] *= np.linspace(1, 0, f)
    m = np.abs(a).max()
    return a * (peak / m) if m > 0 else a

def stretch(a, tempo):
    """high-quality time stretch via ffmpeg rubberband, pitch unchanged"""
    p = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
                        "-af", f"rubberband=tempo={tempo}:formant=preserved", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-"],
                       input=a.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.float32)

def mp3(a, path, kbps=48):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
                    "-codec:a", "libmp3lame", "-b:a", f"{kbps}k", "-ar", str(SR), "-ac", "1", path],
                   input=a.astype(np.float32).tobytes(), check=True)
