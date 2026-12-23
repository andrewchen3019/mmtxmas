"""Builds public/sounds/*.mp3 and src/sounds.json from public-domain (CC0) recordings.

    pip install numpy scipy;  python3 tools/gen_sounds.py [cache folder]        (also needs ffmpeg and flite)

The recordings are clips of FSD50K (Fonseca et al., 2020), a published set of Freesound recordings with a licence for
each clip. Only clips that are CC0 are used, and the script stops if one is not. public/sounds/CREDITS.md lists them all.

LOOPS are beds that repeat without a seam: the end is cross-faded into the start, and a little of the loop is repeated at
both ends because MP3 shifts the sound by a few milliseconds. SHOTS are one-shots with several takes in one file. STEPS
are single footsteps, found in recordings of somebody walking.
"""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import scipy.io.wavfile as wavfile
import scipy.signal as sig
import gen_pull_up

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT, MANIFEST = os.path.join(HERE, 'public/sounds'), os.path.join(HERE, 'src/sounds.json')
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '.sound-cache')
BASE = 'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main'
SR, PAD, GAP = 44100, 0.1, 0.12

# name: (clip, from, to, options). hp/lp: filters in Hz, rate: speed and pitch, nr: noise reduction 0..1,
# mix: more clips laid over a loop, as (clip, from, to, loudness, options),
# beat: the loop is rhythmic, so it is cut to a whole number of beats, xf: cross-fade in seconds
LOOPS = {
    # wind
    'wind_low': (162252, 0, 16.6, dict(hp=60)),               # at sea: a steady, heavy blow
    'wind_mid': (69509, 0.3, 9.7, dict(hp=60, xf=2)),         # round a ruin
    'wind_trees': (380941, 6.4, 19, dict(hp=140, xf=2)),      # hard gusts through bushes
    'wind_hollow': (180328, 0.1, 6.6, dict(hp=90, xf=1.5)),   # over an empty field, with a low moan in it
    'wind_window': (182904, 0, 7.2, dict(hp=70, xf=1.5)),     # gusts against a window, from inside
    'chimney': (26189, 0, 9.4, dict(hp=45, xf=2)),            # down a chimney at night
    'snowstorm': (393003, 0.6, 5.1, dict(hp=300, xf=1.2)),    # a whistling snowstorm
    # city
    'city_far': (212146, 0, 27.3, dict(hp=50, xf=2)),         # Manhattan at night from across the river
    'city_near': (344573, 0, 22.5, dict(hp=60, xf=2)),
    # volcano
    'mudpots': (352904, 0, 14.9, dict(hp=40, rate=0.72)),     # bubbling mud in Yellowstone, slower and deeper
    'churn': (415892, 0, 16, dict(rate=0.5, lp=1800)),        # a cauldron on the boil, an octave down
    'furnace': (151853, 0, 8.5, dict(hp=28, xf=2, mix=[(415892, 0, 4.4, 0.35, dict(rate=0.5, lp=1800)), (400407, 0, 8.7, 0.13, dict(hp=500))])), # a rumbling gale, with boiling and crackling in it
    'crust': (400407, 0, 11, dict(hp=500, xf=1.5)),           # fire crackling at night
    'steam': (174628, 2.5, 7.3, dict(hp=300)),
    # inside
    'hearth': (70895, 1, 12.6, dict(hp=90, xf=2, mix=[(400407, 0, 11, 0.4, dict(hp=500))])), # an open fireplace in Somerset, and a crackling log
    'vent': (219488, 0.5, 12.6, dict(hp=70, lp=3000, rate=0.92)),
    'fridge': (413566, 0, 15.9, {}),
    'compressor': (253628, 0, 14, dict(hp=40)),
    'generator': (367175, 0, 12, dict(hp=35)),
    'fans': (219488, 2, 12.6, dict(hp=80)),
    'pool': (399137, 0, 10.6, dict(hp=80)),
    'clock': (426221, 0.5, 14, dict(hp=300, nr=0.8, beat=True, xf=0.15)),
    'clock_small': (414469, 0.3, 11.8, dict(hp=300, nr=0.7, beat=True, xf=0.15)),
    'pen': (387926, 6.3, 14.6, dict(hp=300, nr=0.7)),         # a pencil on paper: the seismographs
    # the sleigh
    'sleighbells': (235465, 0.9, 6.5, dict(hp=300, beat=True, xf=0.12)),
}
# name: takes; a take is one or more layers (clip, from, to, options). Options as above, plus gain and at (delay in seconds)
SHOTS = {
    'car': [[(233470, 4.6, 14.4, dict(hp=40))], [(233471, 2, 11.6, dict(hp=40))], [(233465, 0.6, 7.7, dict(hp=40))], [(223476, 0.4, 6.4, dict(hp=80))]],
    'horn': [[(175846, 0.12, 1.75, dict(hp=200, nr=0.6))], [(179861, 0.14, 0.75, dict(hp=200, nr=0.6))]],
    'siren': [[(322205, 0.1, 9.4, dict(hp=250, lp=2500))]],
    'bell': [[(219047, 0.08, 3.75, dict(hp=120, rate=0.8, nr=0.5))]],
    'owl': [[(157870, 2.75, 6.0, dict(hp=250, lp=1200, nr=0.9))], [(415153, 0.42, 1.75, dict(hp=300))], [(415153, 3.05, 5.4, dict(hp=300))]],
    'wolf': [[(380156, 2.2, 7.9, dict(hp=150))], [(380156, 8, 13.4, dict(hp=150))]],
    'rumble': [[(414064, 0.5, 3.4, {})], [(414064, 3.8, 6, {})], [(414064, 6, 8.6, {})], [(414064, 8.8, 13, {})], [(236996, 1, 9, dict(lp=600, nr=0.4))]],
    'blast': [[(147584, 0.05, 3.2, dict(gain=0.8)), (186951, 0, 1.7, dict(rate=0.8, gain=0.7))], [(401628, 0.14, 2.3, dict(rate=0.75)), (147584, 0.05, 2.6, dict(gain=0.4))]],
    'splatter': [[(352904, 2.2, 3.5, dict(hp=60, rate=0.8, nr=0.6))], [(352904, 3.6, 4.5, dict(hp=60, rate=0.7, nr=0.6))], [(352904, 13.2, 14.7, dict(hp=60, rate=0.8, nr=0.6))]],
    'sear': [[(405756, 1.9, 8.5, dict(hp=80))]],
    'jingle': [[(261006, 1.5, 2.6, dict(hp=700))], [(261006, 4.35, 5.4, dict(hp=700))], [(261006, 11, 12, dict(hp=700))], [(261006, 16.6, 17.6, dict(hp=700))], [(369506, 0, 0.8, dict(hp=700))]],
    'chime': [[(388310, 3, 12, dict(hp=100, nr=0.5))]],
    'door_open': [[(216881, 0.42, 3.9, dict(hp=70, nr=0.4))], [(402464, 0.85, 3, dict(hp=90, nr=0.5))]],
    'door_close': [[(367221, 0.24, 2.4, dict(hp=40))], [(153558, 2.2, 3.1, dict(hp=50))]],
    'creak': [[(273466, 3, 4.3, dict(hp=120, nr=0.4))], [(273466, 4.98, 5.45, dict(hp=120, nr=0.4))], [(273466, 3, 4.3, dict(hp=120, rate=0.86, nr=0.4))]],
    'lift_open': [[(341191, 0.8, 3.6, dict(hp=70))]],
    'lift_close': [[(257900, 2.2, 4.7, dict(hp=70))]],
    'click': [[(414763, 0.13, 0.27, {})], [(249931, 0.69, 0.85, dict(hp=200))]],
    'cork': [[(434143, 0.64, 1.2, dict(nr=0.5))], [(434143, 2.07, 2.6, dict(nr=0.5))], [(434143, 3.44, 4, dict(nr=0.5))]],
    'gulp': [[(418853, 0.08, 0.48, {})], [(418853, 0.92, 1.42, {})], [(418853, 1.9, 2.3, {})], [(418853, 2.8, 3.25, {})]],
    'clink': [[(346697, 0.05, 0.35, {})], [(346699, 0, 0.6, {})], [(346696, 0, 0.6, {})]],
    'coin': [[(393777, 0.05, 0.54, dict(hp=300))], [(393908, 0.05, 0.5, dict(hp=300))], [(349277, 0.08, 0.5, dict(hp=300))]],
    # the bears' guns: a pneumatic valve and a blast of compressed air
    'grinchgun': [[(386356, 0, 0.36, dict(rate=r, hp=50)), (401609, 0, 0.8, dict(rate=r * 0.9, gain=0.7))] for r in (0.8, 0.87, 0.94)],
    # the Jolly Blaster: a cork, a puff of air and a shake of bells
    'jollygun': [[(434143, a, a + 0.3, dict(rate=r, gain=0.9)), (401609, 0.02, 0.32, dict(rate=1.35, hp=250, gain=0.5)), (369506, 0, 0.7, dict(hp=900, gain=0.4, at=0.02))] for a, r in ((0.64, 1.5), (2.07, 1.6), (3.44, 1.42))],
    'whiz': [[(395357, 0.05, 0.8, dict(hp=200, rate=1.3))]],
    'thump': [[(187136, 0.33, 0.65, dict(hp=40))], [(187136, 0.65, 0.95, dict(hp=40))], [(389665, 0.44, 0.95, dict(hp=40))]],
    'bodyfall': [[(346692, 0.45, 1, dict(hp=35))], [(346694, 0.45, 1.05, dict(hp=35))]],
    'punch': [[(348243, 0, 0.3, dict(hp=40))]],
    'roar': [[(270383, 1.22, 2.35, dict(hp=40))], [(270383, 3.38, 4.6, dict(hp=40))]],
    'growl': [[(270383, 0.33, 1.18, dict(hp=40, nr=0.3))], [(372534, 0, 0.6, dict(hp=60, rate=0.62))]],
    'grunt': [[(389638, 0.03, 0.35, {})], [(389638, 0.03, 0.35, dict(rate=0.88))], [(372534, 0.05, 0.4, dict(hp=60, rate=0.72))]],
    'croak': [[(354132, 0.6, 0.98, dict(hp=200, nr=0.5))]],
    'rustle': [[(106130, 0.12, 0.95, dict(hp=250))], [(168423, 0.5, 1.35, dict(hp=300, nr=0.4))], [(168423, 0.98, 1.6, dict(hp=300, nr=0.4, rate=0.9))]],
    'cloth': [[(396429, 0.36, 0.72, dict(hp=200, lp=5000))], [(396429, 0.9, 1.32, dict(hp=200, lp=5000))]],
    'drip': [[(418009, 0.28, 0.7, dict(hp=250, nr=0.6))], [(418009, 1.35, 1.7, dict(hp=250, nr=0.6))], [(418009, 5.2, 5.6, dict(hp=250, nr=0.6))]],
    # instruments for the chimes and the alarm
    'glock': [[(373367, 0, 3.4, dict(hp=200, nr=0.3))]],
    'timpani': [[(373914, 0, 2.4, {})]],
}
# name: how many steps to keep, seconds of each, and the walks to take them from
STEPS = {
    'step_snow': (12, 0.42, [(422630, 0.3, 6, dict(hp=110, nr=0.6)), (231852, 0.4, 6.3, dict(hp=110, nr=0.6, lp=11000))]),
    'step_gravel': (10, 0.4, [(364702, 0.6, 7, dict(hp=130, nr=0.6)), (398778, 0.6, 8, dict(hp=110, nr=0.6))]),
    'step_stone': (10, 0.32, [(431902, 1, 4, dict(hp=60)), (219673, 1, 8.2, dict(hp=90, nr=0.8))]),
    'step_tile': (9, 0.3, [(138095, 1.2, 5.6, dict(hp=80, nr=0.7)), (371015, 0.2, 2.7, dict(hp=80, nr=0.7))]),
    'step_wood': (11, 0.4, [(405112, 0, 9.3, dict(hp=45)), (405114, 0, 5.1, dict(hp=45))]),
    'step_carpet': (10, 0.32, [(271925, 0, 25, dict(hp=70, lp=4500, nr=0.7))]),
    'step_metal': (8, 0.5, [(50724, 0.5, 4.8, dict(hp=70, nr=0.4)), (258140, 0.4, 2.4, dict(hp=90, nr=0.4))]),
    'step_grass': (10, 0.36, [(179339, 0.2, 5.3, dict(hp=110, lp=6500, nr=0.6)), (362249, 0.8, 8.2, dict(hp=110, nr=0.7))]),
    'step_leaves': (9, 0.45, [(421791, 0.4, 7.9, dict(hp=150, nr=0.5))]),
    'step_ice': (8, 0.35, [(405632, 0.05, 1.75, dict(hp=120)), (263931, 0.2, 2.2, dict(hp=120, nr=0.4)), (263905, 0, 2, dict(hp=120, nr=0.4))]),
}


# ---------------------------------------------------------------------- the clips
def fetch(url, path):
    if not os.path.exists(path):
        subprocess.run(['curl', '-sfL', '--retry', '6', '--retry-max-time', '300', '-o', path + '.part', url], check=True)
        os.replace(path + '.part', path)


INFO = {}
def clips():
    os.makedirs(CACHE, exist_ok=True)
    for part in ('dev', 'eval'):
        p = os.path.join(CACHE, f'{part}_clips_info_FSD50K.json')
        fetch(f'{BASE}/metadata/{part}_clips_info_FSD50K.json', p)
        for k, v in json.load(open(p)).items():
            INFO[int(k)] = dict(v, part=part)
    used = {c for c, *_ in LOOPS.values()} | {m[0] for *_, o in LOOPS.values() for m in o.get('mix', [])} | {l[0] for takes in SHOTS.values() for t in takes for l in t} | {w[0] for *_, walks in STEPS.values() for w in walks}
    for c in used:
        assert 'publicdomain/zero' in INFO[c]['license'], f'{c} is not CC0: {INFO[c]["license"]}'
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(lambda c: fetch(f'{BASE}/clips/{INFO[c]["part"]}/{c}.wav', os.path.join(CACHE, f'{c}.wav')), sorted(used)))
    return sorted(used)


# ---------------------------------------------------------------------- treatment
def denoise(x, k):
    """Spectral gate: turns each band down while it is near its own noise floor."""
    f, t, S = sig.stft(x, SR, nperseg=1024, noverlap=768)
    mag = np.abs(S)
    floor = np.percentile(mag, 15, axis=1, keepdims=True) * 2.2
    gain = np.clip((mag - floor) / (mag + 1e-9), 0, 1) ** 0.7
    gain = sig.convolve2d(gain, np.ones((3, 3)) / 9, 'same', 'symm')
    y = sig.istft(S * (1 - k + k * gain), SR, nperseg=1024, noverlap=768)[1]
    return np.pad(y, (0, max(0, len(x) - len(y))))[:len(x)]


def cut(clip, a, b, o):
    sr, x = wavfile.read(os.path.join(CACHE, f'{clip}.wav'))
    assert sr == SR
    x = x.astype(float) / 32768
    x = x if x.ndim == 1 else x.mean(1)
    if o.get('nr'):
        x = denoise(x, o['nr'])
    for kind, name in (('highpass', 'hp'), ('lowpass', 'lp')):
        if o.get(name):
            x = sig.sosfiltfilt(sig.butter(2, o[name], kind, fs=SR, output='sos'), x)
    x = x[int(a * SR):int(b * SR)]
    r = o.get('rate', 1)
    if r != 1:
        x = sig.resample_poly(x, 200, round(200 * r))
    return x


def fade(x, a=0.003, b=0.05):
    x, n, m = x.copy(), int(a * SR), min(len(x) // 2, int(b * SR))
    x[:n] *= np.linspace(0, 1, n)
    x[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2
    return x


def db(v): return 10 ** (v / 20)
def loud(x, win=0.05):
    """The loudest 50 ms."""
    n = min(len(x), int(win * SR))
    return np.sqrt(sig.oaconvolve(x * x, np.ones(n) / n, 'valid').max())
def level(x, target=-16): return x * min(db(target) / loud(x), db(-1.5) / np.abs(x).max())


def loop(clip, a, b, o):
    x = cut(clip, a, b, o)
    x -= x.mean()
    for c, ca, cb, g, co in o.get('mix', []):
        y = cut(c, ca, cb, co)
        m = min(len(x), len(y))
        x = x[:m] + y[:m] * g * np.sqrt((x * x).mean() / (y * y).mean())
    k = int(o.get('xf', 1) * SR)
    n = len(x) - k
    if o.get('beat'):  # the length at which the end lines up best with the start
        e = sig.decimate(np.sqrt(sig.oaconvolve(x * x, np.ones(441) / 441, 'same').clip(0)), 10)
        w = min(len(e) // 3, SR // 5)
        best = max(range(len(e) // 2, len(e) - w), key=lambda i: np.corrcoef(e[:w], e[i:i + w])[0, 1])
        n = best * 10
    u = np.linspace(0, np.pi / 2, k)
    y = x[:n].copy()
    y[:k] = y[:k] * np.sin(u) + x[n:n + k] * np.cos(u)
    y *= min(db(-24) / np.sqrt((y * y).mean()), db(-1.5) / np.abs(y).max())
    p = int(PAD * SR)
    return np.concatenate([y[-p:], y, y[:p]]), n / SR


def take(layers):
    parts = []
    for clip, a, b, o in layers:
        x = fade(cut(clip, a, b, o), b=max(0.05, min(0.4, (b - a) * 0.25)))
        parts.append((int(o.get('at', 0) * SR), x * o.get('gain', 1) * (db(-16) / loud(x))))
    y = np.zeros(max(d + len(x) for d, x in parts))
    for d, x in parts:
        y[d:d + len(x)] += x
    return level(y)


def steps(n, dur, walks):
    """Single footsteps: peaks of the envelope that stand clear of their neighbours, the typical ones first."""
    found = []
    for walk in walks:
        x = cut(*walk)
        e = np.sqrt(sig.oaconvolve(x * x, np.ones(1323) / 1323, 'same').clip(1e-14))
        peaks, _ = sig.find_peaks(20 * np.log10(e), distance=int(0.26 * SR), prominence=9)
        if not len(peaks):
            continue
        mid = np.median(20 * np.log10(e[peaks]))
        got = []
        for p in peaks:
            low = max(0, p - int(0.12 * SR))
            quiet = np.nonzero(e[low:p] < e[p] * 0.12)[0]
            s = low + (quiet[-1] if len(quiet) else int(0.05 * SR))
            y = x[s:s + int(dur * SR)]
            if len(y) > 0.7 * dur * SR:
                got.append((abs(20 * np.log10(e[p]) - mid), level(fade(y, 0.004, dur * 0.45), -18)))
        got.sort(key=lambda g: g[0])
        found.append([y for _, y in got])
    out = []
    while len(out) < n and any(found):  # in turn from each walk
        for f in found:
            if f and len(out) < n:
                out.append(f.pop(0))
    return out


def sprite(takes):
    """All takes in one file: [start, length] of each, counted from the start of the first."""
    gap, parts, at, t = np.zeros(int(GAP * SR)), [], [], 0
    for y in takes:
        at.append([round(t, 4), round(len(y) / SR, 4)])
        parts += [gap, y]
        t += GAP + len(y) / SR
    return np.concatenate(parts + [gap]), at


def save(name, x):
    os.makedirs(OUT, exist_ok=True)
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-q:a', '4', os.path.join(OUT, name + '.mp3')], input=pcm, check=True)


def build(job):
    kind, name, spec = job
    if kind == 'loop':
        x, n = loop(*spec)
        entry = dict(loop=round(n, 6), pad=PAD)
    else:
        x, at = sprite(steps(*spec) if kind == 'step' else [take(t) for t in spec])
        entry = dict(takes=at, lead=GAP)
    save(name, x)
    return name, entry


if __name__ == '__main__':
    used = clips()
    jobs = [('loop', k, v) for k, v in LOOPS.items()] + [('shot', k, v) for k, v in SHOTS.items()] + [('step', k, v) for k, v in STEPS.items()]
    with ThreadPoolExecutor(4) as pool:
        made = dict(pool.map(build, jobs))
    made['pull_up'] = gen_pull_up.make()
    json.dump(made, open(MANIFEST, 'w'), separators=(',', ':'))
    with open(os.path.join(OUT, 'CREDITS.md'), 'w') as f:
        f.write('# Sound credits\n\nEvery sound here but one is cut from a recording that its author put in the public domain\n([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)) on Freesound. They were taken from the\n[FSD50K](https://doi.org/10.5281/zenodo.4060432) dataset (Fonseca, Favory, Pons, Font and Serra, 2020) and edited by\n`tools/gen_sounds.py`. Thank you to everyone who recorded them.\n\nThe exception is `pull_up.mp3`, made by `tools/gen_pull_up.py` with the speech synthesizer\n[Flite](http://cmuflite.org) (Carnegie Mellon University).\n\n| Recording | By | Freesound id |\n| --- | --- | --- |\n')
        for c in used:
            title = INFO[c]['title'].replace('|', '/').strip()
            f.write(f'| {title} | {INFO[c]["uploader"]} | {c} |\n')
    size = sum(os.path.getsize(os.path.join(OUT, n + '.mp3')) for n in made)
    print(f'{len(made)} sounds from {len(used)} recordings, {size / 1e6:.1f} MB')
    for n, e in made.items():
        print(f'  {n:14}', f'loop {e["loop"]:.2f} s' if 'loop' in e else f'{len(e["takes"])} takes')
