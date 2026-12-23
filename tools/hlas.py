"""Namluví hlášky trenéra (Supertonic 3, hlas M2) a uloží je do js/hlas.js.

Potřebuje: pip install supertonic, ffmpeg. Hlášky vypíše `node tools/hlasky.js > hlasky.json`.
  python tools/hlas.py namluv hlasky.json slozka model [dil dilu]
  python tools/hlas.py zabal  hlasky.json slozka js/hlas.js
"""
import base64, hashlib, json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf

SR, VOICE, TAKES, STEPS = 44100, 'M2', 6, 24
syl = lambda t: max(1, sum(c in 'aeiouyáéíóúůýě' for c in t.lower()))
name = lambda t: hashlib.md5(t.encode()).hexdigest()[:12]  # nahrávka podle textu, namluví se jen nové
SPELL = {'speed': 'spíd', 'Speed': 'Spíd', 'Citiga': 'Sityga', 'Citigo': 'Sitygo'}  # cizí slova přepsaná podle výslovnosti


def spoken(t):
    for a, b in SPELL.items(): t = t.replace(a, b)
    return t


goal = lambda hot: 4.5 + (hot - 1) * 2.6  # slabik za vteřinu: klidně 4,5, křik nejvýš 5,4


def span(w):
    k = np.where(abs(w) > .02 * abs(w).max())[0]
    return (k[-1] - k[0]) / SR


def melody(w):  # rozsah výšky hlasu v půltónech a podíl znělých míst (šepot má málo)
    n, r, loud = int(.04 * SR), [], 0; top = .12 * max(np.sqrt((w[i:i + n] ** 2).mean()) for i in range(0, len(w) - n, n))
    for i in range(0, len(w) - n, n):
        x = w[i:i + n]
        if np.sqrt((x ** 2).mean()) < top: continue
        loud += 1; x = x - x.mean(); a = np.correlate(x, x, 'full')[n - 1:]; lo, hi = SR // 320, SR // 65; k = lo + int(np.argmax(a[lo:hi]))
        if a[k] > .4 * a[0]: r.append(12 * np.log2(SR / k / 100))
    return (float(np.percentile(r, 90) - np.percentile(r, 10)) if len(r) > 5 else 0.), len(r) / max(loud, 1)


def gaps(w):  # tichá místa uvnitř hlášky: [začátek, konec] ve vzorcích, od nejdelšího
    h = SR // 200; e = np.array([np.sqrt((w[i:i + h] ** 2).mean()) for i in range(0, len(w) - h, h)]); q = e > .025 * e.max(); k = np.where(q)[0]; r, a = [], None
    for i in range(k[0], k[-1] + 1):
        if not q[i] and a is None: a = i
        if q[i] and a is not None: r.append([a * h, i * h]); a = None
    return sorted(r, key=lambda g: g[0] - g[1])


def stray(t, w):  # nejdelší mezera tam, kde není žádné znaménko (s)
    n = len(re.findall(r'[.!?,]\s', t)); g = gaps(w)[n:]
    return (g[0][1] - g[0][0]) / SR if g else 0.


def tighten(t, w):  # za větou nejvýš 0,2 s (v křiku 0,17), uvnitř věty 0,07 s
    n = len(re.findall(r'[.!?,]\s', t)); f = int(.008 * SR)
    for i, (a, b) in sorted(enumerate(gaps(w)), key=lambda q: -q[1][0]):
        keep = int((.17 if '!' in t else .2) * SR) if i < n else int(.07 * SR)
        if b - a <= keep + f: continue
        x, y = a + keep // 2, b - keep // 2; u = np.linspace(0, 1, f)
        w = np.concatenate([w[:x - f], w[x - f:x] * (1 - u) + w[y - f:y] * u, w[y:]])
    return w


def namluv(lines, out, model, part=0, parts=1):
    from supertonic import TTS
    T = TTS(model_dir=model, auto_download=False, intra_op_num_threads=3); style = T.get_voice_style(voice_name=VOICE); os.makedirs(out, exist_ok=True)
    say = lambda t, sp, st: np.squeeze(T.synthesize(spoken(t), voice_style=style, lang='cs', total_steps=st, speed=sp)[0])

    def one(i):
        t, hot = lines[i]; want = goal(hot)
        sp = float(np.clip(want / (syl(t) / span(say(t, 1., 6))), .72, 1.15)); best = None
        for _ in range(TAKES):
            w = say(t, sp, STEPS); r = syl(t) / span(w); m, v = melody(w); s = min(m, 11) - 30 * max(0, .5 - v) - 60 * max(0, stray(t, w) - .1) - 4 * abs(np.log2(r / want))
            if best is None or s > best[0]: best = (s, w, r, m, sp)
        sf.write(f'{out}/{name(t)}.wav', best[1], SR); return t, round(best[2], 2), round(best[3], 1), round(best[4], 2)
    with ThreadPoolExecutor(2) as e: r = list(e.map(one, [i for i, (t, _) in enumerate(lines) if not os.path.exists(f'{out}/{name(t)}.wav')][part::parts]))
    json.dump(r, open(f'{out}/mereni{part}.json', 'w'))


def zabal(lines, src, dst):
    trim = 'silenceremove=start_periods=1:start_threshold=-48dB,areverse,silenceremove=start_periods=1:start_threshold=-48dB,areverse'
    af = trim + ',highpass=f=65,acompressor=threshold=-20dB:ratio=2:attack=12:release=160,equalizer=f=3000:t=q:w=1:g=1.5,loudnorm=I=-16:TP=-1.5:LRA=11,apad=pad_dur=0.06'

    def enc(i):
        t = lines[i][0]; n = name(t); p = f'{src}/{n}.mp3'; w = sf.read(f'{src}/{n}.wav')[0]; sf.write(f'{src}/{n}.tmp.wav', tighten(t, w), SR); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{src}/{n}.tmp.wav', '-af', af, '-ar', '44100', '-ac', '1', '-b:a', '56k', p], check=True)
        return base64.b64encode(open(p, 'rb').read()).decode()
    with ThreadPoolExecutor(6) as e: d = dict(zip([t for t, _ in lines], e.map(enc, range(len(lines)))))
    with open(dst, 'w', encoding='utf8', newline='\n') as f: f.write('// Strojově namluvené hlášky trenéra (Supertonic 3), vyrábí tools/hlas.py\nwindow.HLAS = ' + json.dumps(d, ensure_ascii=False, indent=0) + ';\n')
    print(dst, round(os.path.getsize(dst) / 1e6, 2), 'MB')


if __name__ == '__main__':
    L = json.load(open(sys.argv[2], encoding='utf8'))
    if sys.argv[1] == 'namluv': namluv(L, *sys.argv[3:5], *map(int, sys.argv[5:]))
    else: zabal(L, *sys.argv[3:5])
