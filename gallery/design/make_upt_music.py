"""Render the original fingerpicked loop for the UPT stage. Requires Python 3 and FFmpeg."""
import array
from functools import lru_cache
import math
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
RATE = 24000
BEAT = 60 / 88
# Eight bars, each voiced from bass to treble. All notes and the arrangement were written for the gallery.
CHORDS = [(48, 55, 62, 64, 67), (47, 55, 59, 62, 69), (45, 52, 55, 60, 64), (41, 48, 57, 60, 67),
          (50, 53, 57, 60, 65), (43, 50, 57, 59, 62), (41, 48, 55, 57, 64), (48, 55, 60, 64, 67)]
PICK = (0, 2, 1, 3, 0, 4, 2, 3)

@lru_cache(maxsize=None)
def string_note(midi):
    hz = 440 * 2 ** ((midi - 69) / 12)
    return [min(1, t / .008) * math.exp(-2.4 * t) *
            sum(math.sin(2 * math.pi * hz * k * t) * weight * math.exp(-.9 * (k - 1) * t)
                for k, weight in [(1, 1), (2, .37), (3, .21), (4, .09), (6, .034)])
            for i in range(int(RATE * 2.2)) for t in [i / RATE]]

def main():
    length = round(len(CHORDS) * 4 * BEAT * RATE)
    mix = [0.] * length
    for bar, chord in enumerate(CHORDS):
        for i, string_idx in enumerate(PICK):
            note = chord[3] if bar % 2 and i == 7 else chord[string_idx]
            offset = round((bar * 4 + i / 2 + (.014 if i % 2 else 0)) * BEAT * RATE)
            gain = .95 if i in (0, 4) else .59 if i in (3, 5) else .48
            for j, v in enumerate(string_note(note)):
                mix[(offset + j) % length] += v * gain
    # Wrap the short room reflection around the bar line for continuous looping.
    delay = round(.083 * RATE)
    room = [v + .12 * mix[(i - delay) % length] for i, v in enumerate(mix)]
    scale = 24000 / max(abs(v) for v in room)
    pcm = array.array('h', (round(v * scale) for v in room))
    if sys.byteorder != 'little':
        pcm.byteswap()
    out = ROOT / 'web/assets/upt-ensemble.mp3'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1',
                    '-i', 'pipe:0', '-codec:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1',
                    '-metadata', 'title=겨울 뜰의 찬양 연주', str(out)], input=pcm.tobytes(), check=True)

if __name__ == '__main__':
    main()
