"""Offline quality checks. Run with the local Qwen Python environment."""
from runpy import run_path
from pathlib import Path
import numpy as np

worker = run_path(str(Path(__file__).with_name('qwen-tts-worker.py')))
matches = worker['matches_english']
line = 'Something familiar for those sleepy ears.'
assert matches(line, line)
assert matches(line, 'Something familiar for those sleepy years.')
for text in ('', '[laughter]', '(chuckles)', 'HA HA HA HA', 'a totally different line', 'Something familiar [laughter]'):
    assert not matches(line, text), text
check = worker['check_speech']
check(np.random.default_rng(1).normal(size=48000), 24000, line)
for clip in (np.zeros(48000), np.ones(48000), np.full(48000,np.nan), np.ones(100),np.ones(480000)):
    try:
        check(clip, 24000, line)
    except ValueError:
        continue
    raise AssertionError('Accepted invalid audio')
print('PASS English speech comparison and abnormal audio rejection')

import tempfile
import wave
with tempfile.TemporaryDirectory() as folder:
    path = str(Path(folder) / 'speech.wav')
    audio = np.sin(np.arange(24000)*0.12)*0.08
    audio[100] = 0.9
    worker['write_wav'](path, audio, 24000)
    with wave.open(path, 'rb') as w:
        out = np.frombuffer(w.readframes(24000), '<i2') / 32768
    assert len(audio) == len(out) and np.max(abs(out)) <= 0.961
    assert np.std(out) > 1.8 * np.std(audio)
print('PASS quiet voice boost and peak control')
