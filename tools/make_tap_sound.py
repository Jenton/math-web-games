"""Makes assets/kenney/sfx/card_soft.m4a: a soft, low wooden tap (our own sound, no source file). Needs ffmpeg. Run from the repo root."""
import math, random, struct, subprocess, wave, tempfile, os
R, N = 44100, int(44100 * 0.17)
random.seed(4)
# partials of a small wooden bar: (Hz, loudness, seconds to fade); the lowest one carries the sound, nothing is above 1.3 kHz
BARS = [(330, 1.0, 0.045), (495, 0.35, 0.030), (1290, 0.10, 0.010)]
out, low = [], 0.0
for n in range(N):
    t = n / R
    low += 0.08 * (random.uniform(-1, 1) - low)  # a muffled knock at the very start
    v = sum(a * math.exp(-t / d) * math.sin(2 * math.pi * f * t) for f, a, d in BARS) + 1.2 * low * math.exp(-t / 0.008)
    out.append(v * min(1, t / 0.002) * min(1, (N - n) / 400))
top = max(map(abs, out))
with tempfile.TemporaryDirectory() as d:
    p = os.path.join(d, 'tap.wav')
    with wave.open(p, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(R)
        w.writeframes(b''.join(struct.pack('<h', int(v / top * 0.6 * 32767)) for v in out))
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', p, '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', 'assets/kenney/sfx/card_soft.m4a'], check=True)
