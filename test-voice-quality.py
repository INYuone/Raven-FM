"""Offline quality checks. Run with the local Qwen Python environment."""
from runpy import run_path
from pathlib import Path
import numpy as np

worker = run_path(str(Path(__file__).with_name('qwen-tts-worker.py')))
line = 'Something familiar for those sleepy ears.'
check = worker['check_speech']
check(np.random.default_rng(1).normal(size=48000), 24000, line)
for clip in (np.zeros(48000), np.ones(48000), np.full(48000,np.nan), np.ones(100),np.ones(480000)):
    try:
        check(clip, 24000, line)
    except ValueError:
        continue
    raise AssertionError('Accepted invalid audio')
print('PASS abnormal audio rejection')
assert worker['split_sentences']('“你好！”再见。') == ['“你好！”', '再见。']
tone = np.full(2400, 0.2)
clip = np.concatenate([tone, np.zeros(24000), tone])
trimmed = worker['trim_pauses'](clip, 24000)
assert np.count_nonzero(trimmed == 0) == 7200
print('PASS Chinese sentence boundaries and pause trimming')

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
