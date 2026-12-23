"""Builds public/sounds/pull_up.mp3, the sleigh's ground proximity warning: "whoop, whoop, PULL UP".

    apt install flite ffmpeg;  pip install numpy scipy;  python3 tools/gen_pull_up.py

The whoops are synthesized; the voice is the speech synthesizer Flite (its male voice "rms"). gen_sounds.py runs this too.
"""
import json, os, subprocess, tempfile
import numpy as np
import scipy.io.wavfile as wavfile
import scipy.signal as sig

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR, LEAD = 44100, 0.12


def fade(x, a=0.012, b=0.03):
    e = np.ones(len(x)); a, b = int(a * SR), int(b * SR)
    e[:a] = np.linspace(0, 1, a); e[-b:] = np.linspace(1, 0, b)
    return x * e


def whoop(secs=0.34, lo=420, hi=1150):
    t = np.arange(int(secs * SR)) / SR
    phase = 2 * np.pi * np.cumsum(lo * (hi / lo) ** ((t / secs) ** 1.3)) / SR
    return fade(sum(np.sin(phase * n) / n ** 1.6 for n in range(1, 6)))


def word(text, pitch, stretch):
    with tempfile.TemporaryDirectory() as d:
        f = os.path.join(d, 'v.wav')
        subprocess.run(['flite', '-voice', 'rms', '--setf', f'int_f0_target_mean={pitch}', '--setf', f'duration_stretch={stretch}', '-t', text, '-o', f], check=True)
        sr, x = wavfile.read(f)
    x = sig.resample_poly(x / 32768, SR, sr)
    loud = np.nonzero(np.abs(x) > 0.02 * np.abs(x).max())[0]
    x = fade(x[loud[0]:loud[-1]], 0.004, 0.02)
    # a cockpit loudspeaker: no bass, not much treble, and everything equally loud
    x = sig.sosfilt(sig.butter(2, [320, 4800], 'bandpass', fs=SR, output='sos'), x)
    return np.tanh(3.5 * x / np.abs(x).max())


def level(x, rms):
    return x * rms / np.sqrt(np.mean(x ** 2))


def make():
    """Write the file; returns its entry in src/sounds.json."""
    gap = lambda s: np.zeros(int(s * SR))
    x = np.concatenate([level(whoop(), 0.2), gap(0.07), level(whoop(), 0.2), gap(0.1), level(word('Pull up!', 125, 1.15), 0.27)])
    x = np.clip(x, -0.98, 0.98)
    pcm = (np.concatenate([gap(LEAD), x, gap(LEAD)]) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-q:a', '4', os.path.join(HERE, 'public/sounds/pull_up.mp3')], input=pcm, check=True)
    return dict(takes=[[0, round(len(x) / SR, 4)]], lead=LEAD)


if __name__ == '__main__':
    path = os.path.join(HERE, 'src/sounds.json')
    sounds = json.load(open(path))
    sounds['pull_up'] = make()
    json.dump(sounds, open(path, 'w'), separators=(',', ':'))
    print(sounds['pull_up'])
