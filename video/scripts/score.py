"""
DECEMBER CROWN — bande-son originale de la bande-annonce (48 s), synthétisée de zéro (aucun échantillon externe).
Tonalité : ré mineur, 100 BPM. Sections calées sur les scènes de la vidéo :
  0-5 logo · 5-12 les joueurs · 12-17 un mois · 17-24 équipes · 24-31 couronnes · 31-38 la course · 38-43 le Choc · 43-48 titre
Sortie : public/trailer/score.wav (stéréo, 44,1 kHz).
"""
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile

SR = 44100
DUR = 48.0
BPM = 100
BEAT = 60 / BPM
N = int(SR * DUR)
rng = np.random.default_rng(2026)
L = np.zeros(N)
R = np.zeros(N)

def t_(d): return np.arange(int(SR * d)) / SR
def note(n): return 440.0 * 2 ** ((n - 69) / 12)  # n = numéro MIDI
def lp(x, f, order=2): return sosfilt(butter(order, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, order=2): return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x)
def env(n, a, r):
    e = np.ones(n)
    na, nr = int(a * SR), int(r * SR)
    if na: e[:na] = np.linspace(0, 1, na)
    if nr: e[-nr:] *= np.linspace(1, 0, nr) ** 2
    return e
def place(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N: return
    s = sig[: N - i] * gain
    L[i:i + len(s)] += s * np.sqrt(0.5 * (1 - pan))
    R[i:i + len(s)] += s * np.sqrt(0.5 * (1 + pan))
def saw(f, d, detune=0.0):
    t = t_(d)
    return 2 * ((t * f * (1 + detune)) % 1) - 1

# --- Instruments -----------------------------------------------------
def pad(notes, d, gain=0.12, bright=900):
    x = sum(saw(note(n), d, dt) for n in notes for dt in (-0.004, 0.0, 0.0045))
    return lp(x, bright) * env(len(x), d * 0.35, d * 0.4) * gain / len(notes)

def braam(root, d=3.2):
    x = sum(saw(note(root + o), d, dt) for o in (0, 12, 7) for dt in (-0.006, 0, 0.006))
    t = t_(d)
    cutoff = 200 + 1400 * np.exp(-t * 1.6)
    y = np.zeros_like(x)
    # filtre balayé par blocs
    for k in range(0, len(x), 2048):
        y[k:k + 2048] = lp(x[k:k + 2048], float(cutoff[min(k, len(cutoff) - 1)]))
    return np.tanh(y * 1.6) * env(len(y), 0.01, d * 0.7) * 0.22

def taiko(gain=1.0):
    d = 1.1
    t = t_(d)
    f = 48 + 70 * np.exp(-t * 30)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5.5)
    skin = lp(rng.standard_normal(len(t)), 1800) * np.exp(-t * 38) * 0.5
    return np.tanh((body + skin) * 1.8) * 0.55 * gain

def snare(gain=1.0):
    d = 0.35
    t = t_(d)
    n = hp(rng.standard_normal(len(t)), 1500) * np.exp(-t * 18)
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 25)
    return (n * 0.5 + tone * 0.4) * gain * 0.5

def pluck(n, d=0.6, gain=0.25):
    # Karplus-Strong : corde pincée
    f = note(n)
    p = int(SR / f)
    buf = rng.uniform(-1, 1, p)
    out = np.zeros(int(SR * d))
    for i in range(len(out)):
        out[i] = buf[i % p]
        buf[i % p] = 0.5 * (buf[i % p] + buf[(i + 1) % p]) * 0.996
    return lp(out, 4000) * gain

def bell(n, d=2.6, gain=0.16):
    t = t_(d)
    f = note(n)
    x = sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * (1.2 + m * 0.6)) for m, a in ((1, 1), (2.76, 0.5), (5.4, 0.25), (8.9, 0.12)))
    return x * gain

def sleigh(d=0.18, gain=0.08):
    t = t_(d)
    return hp(rng.standard_normal(len(t)), 6000) * np.exp(-t * 30) * gain

def riser(d, gain=0.25):
    t = t_(d)
    n = rng.standard_normal(len(t))
    y = np.zeros_like(n)
    for k in range(0, len(n), 2048):
        fc = 300 + 7000 * (k / len(n)) ** 2
        y[k:k + 2048] = sosfilt(butter(2, [fc * 0.7, fc * 1.3], 'band', fs=SR, output='sos'), n[k:k + 2048])
    return y * (t / d) ** 2 * gain

def impact(gain=1.0):
    rumble = lp(rng.standard_normal(int(SR * 1.5)), 400) * np.exp(-t_(1.5) * 3) * 0.4
    hit = np.zeros(len(rumble))
    tk = taiko(1.4)
    hit[: len(tk)] += tk
    return (hit + rumble) * gain

# --- Arrangement ----------------------------------------------------
Dm, Bb, F, C, Gm, A = (50, 57, 62, 65), (46, 53, 58, 62), (41, 53, 57, 60), (48, 55, 60, 64), (43, 55, 58, 62), (45, 52, 57, 61)

# 0-5 s : le logo — nappe, cloche, montée, impact à 2 s
place(pad(Dm, 5.5, 0.10, 600), 0)
place(bell(74, 4), 0.2, 0.6, -0.3)
place(riser(1.8, 0.2), 0.2)
place(impact(1.1), 2.0)
place(braam(26, 3), 2.0)
place(bell(81, 3), 2.05, 0.5, 0.3)

# 5-12 s : les joueurs — pulsation, cordes pincées, petites frappes
for i, ch in enumerate([Dm, Bb, F, C]):
    place(pad(ch, 1.9, 0.09, 1300), 5 + i * 1.75)
k = 0
for b in np.arange(5, 12, BEAT / 2):
    place(pluck([62, 65, 69, 72, 69, 65][k % 6], 0.45, 0.17), b, 1.0, 0.3 * ((k % 2) * 2 - 1)); k += 1
for b in np.arange(5, 12, BEAT):
    place(taiko(0.5), b)

# 12-17 s : un mois — impact, tic-tac des jours
place(impact(1.0), 12)
place(pad(Gm, 5, 0.10, 1500), 12)
for b in np.arange(12.3, 17, BEAT / 2):
    place(snare(0.35), b, 1.0, 0.4)
for b in np.arange(12, 17, BEAT):
    place(taiko(0.55), b)

# 17-24 s : équipes — 4 frappes de blasons, tambours de guerre
for i, b in enumerate((17.0, 17.6, 18.2, 18.8)):
    place(impact(0.7 + i * 0.1), b)
for i, ch in enumerate([Dm, Gm, Bb, A]):
    place(pad(ch, 1.9, 0.11, 1600), 17 + i * 1.75)
for b in np.arange(19.4, 24, BEAT):
    place(taiko(0.75), b)
    place(taiko(0.35), b + BEAT / 2)
for b in np.arange(19.4 + BEAT, 24, BEAT * 2):
    place(snare(0.8), b, 1.0, 0.2)
place(braam(26, 2.4), 21.2, 0.7)

# 24-31 s : les couronnes — cloches et grelots de Noël
place(impact(0.9), 24)
for i, ch in enumerate([Dm, Bb, F, A]):
    place(pad(ch, 1.9, 0.10, 2100), 24 + i * 1.75)
for i, n in enumerate([74, 72, 70, 69, 70, 72, 74, 77, 76, 74, 72, 69]):
    place(bell(n, 1.6, 0.12), 24 + i * BEAT, 1.0, 0.35 * np.sin(i))
for b in np.arange(24, 31, BEAT / 2):
    place(sleigh(), b, 1.0, 0.5)
for b in np.arange(24, 31, BEAT):
    place(taiko(0.5), b)

# 31-38 s : la course — ostinato rapide, montée continue
place(braam(26, 2.5), 31)
for i, ch in enumerate([Dm, C, Bb, A]):
    place(pad(ch, 1.9, 0.12, 1600 + i * 400), 31 + i * 1.75)
k = 0
for b in np.arange(31, 37.6, BEAT / 4):
    place(pluck([62, 74, 69, 74][k % 4] + (0 if b < 34.5 else 2), 0.22, 0.10), b, 1.0, 0.4 * ((k % 2) * 2 - 1)); k += 1
for b in np.arange(31, 37.6, BEAT):
    place(taiko(0.85 if b > 34.5 else 0.6), b)
for b in np.arange(34.5, 37.6, BEAT / 2):
    place(snare(0.4 + 0.5 * (b - 34.5) / 3), b)
place(riser(3.2, 0.32), 34.6)

# 38-43 s : le Choc — demi-temps de silence, deux chocs massifs
place(impact(1.6), 38)
place(braam(24, 3), 38)
place(impact(1.4), 40.4)
place(braam(26, 2.6), 40.4)
for b in np.arange(41.0, 43, BEAT / 2):
    place(taiko(0.7), b)
place(riser(1.4, 0.3), 41.6)

# 43-48 s : titre — accord majeur, cloches, résonance
place(impact(1.6), 43)
place(pad((50, 57, 62, 66, 69), 5, 0.16, 2600), 43)
for i, n in enumerate([74, 78, 81, 86]):
    place(bell(n, 3.5, 0.16), 43 + i * 0.16, 1.0, -0.4 + i * 0.25)

# --- Mixage : réverbération, compression douce, normalisation -------
ir_t = t_(2.6)
ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t * 2.4)
ir = lp(ir, 5000)
ir /= np.sqrt(np.sum(ir ** 2))
wetL = fftconvolve(L, ir)[:N]
wetR = fftconvolve(R, ir[::-1].copy())[:N]
mixL = L + wetL * 0.35
mixR = R + wetR * 0.35
fade = np.ones(N)
fade[-int(SR * 1.5):] = np.linspace(1, 0, int(SR * 1.5))
mix = np.stack([mixL, mixR], axis=1) * fade[:, None]
mix = np.tanh(mix * 1.4 / np.max(np.abs(mix))) 
mix = mix / np.max(np.abs(mix)) * 0.89
wavfile.write('public/trailer/score.wav', SR, (mix * 32767).astype(np.int16))
print('score.wav', round(N / SR, 1), 's')
