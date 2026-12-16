import json
import sys
import wave
import re
import subprocess
from pathlib import Path
from difflib import SequenceMatcher
import numpy as np


def speech_bounds(text):
    # Allow for pauses, slower voices and spoken numbers. Reject gross timing errors only.
    han = len(re.findall(r"[一-鿿]", text))
    words = len(re.findall(r"[a-zA-Z]+", text))
    digits = len(re.findall(r"\d", text))
    units = han + words * 1.6 + digits
    return max(0.18, units * 0.055), min(44, 2.8 + units * 0.62 + digits * 0.35)


def check_speech(audio, sr, text):
    low, high = speech_bounds(text)
    if not low <= len(audio) / sr <= high or not np.isfinite(audio).all():
        raise ValueError("abnormal speech length or samples")
    if np.max(np.abs(audio)) < 0.003:
        raise ValueError("silent speech")
    # Repeated identical PCM chunks indicate a stuck decoder.
    size = int(sr * 0.4)
    blocks = audio[:len(audio) // size * size].reshape(-1, size)
    for i in range(2, len(blocks)):
        if (np.max(np.abs(blocks[i])) > 0.02
                and np.array_equal(blocks[i], blocks[i-1])
                and np.array_equal(blocks[i], blocks[i-2])):
            raise ValueError("looped speech")


def matches_english(text, heard):
    # Tolerate small recognition errors ("ears" / "years"), reject non-speech.
    if re.search(r"\b(?:laugh(?:ter|s|ing)?|chuckles?|giggles?)\b", heard, re.I) and not re.search(
            r"laugh|chuckl|giggl", text, re.I):
        return False
    heard = re.sub(r"\[[^\]]*\]|\([^)]*\)", "", heard)
    source, result = (re.sub("[^a-z]", "", s.lower()) for s in (text, heard))
    return bool(result) and SequenceMatcher(None, source, result, autojunk=False).ratio() >= 0.55


def verify_english(text, output):
    # Local-only verification. Audio is the worker's temporary file, never microphone input.
    home = Path.home()
    cli = home / ".npm-global/bin/whisper-cli"
    model = home / ".whisper-models/ggml-base.bin"
    if not cli.is_file() or not model.is_file() or not re.search("[a-zA-Z]", text):
        return
    result = subprocess.run(
        [str(cli), "-m", str(model), "-l", "en", "-nt", "-np", "-ng", "-t", "3", "-bs", "1", "-bo", "1", output],
        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, stdin=subprocess.DEVNULL,
        text=True, timeout=12, check=True,
    )
    if not matches_english(text, result.stdout):
        raise ValueError("speech mismatch")


def write_wav(path, audio, sample_rate):
    arr = np.asarray(audio, dtype=np.float32).reshape(-1)
    if arr.size == 0:
        raise ValueError("empty audio")
    # Raise quiet speech by at most 6 dB. Soften only peaks above the knee.
    rms = float(np.sqrt(np.mean(arr * arr)))
    if 0 < rms < 0.126:
        arr = arr * min(2.0, 0.126 / rms)
        mag = np.abs(arr)
        arr = np.where(mag > 0.72, np.sign(arr) * (0.72 + 0.24 * np.tanh((mag - 0.72) / 0.24)), arr)
    arr = np.clip(arr, -1.0, 1.0)
    pcm = (arr * 32767.0).astype("<i2")
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(int(sample_rate))
        wf.writeframes(pcm.tobytes())
    return int(arr.size)


def main():
    proto = sys.stdout
    sys.stdout = sys.stderr

    model_path = sys.argv[1] if len(sys.argv) > 1 else ".qwen-model"
    from mlx_audio.tts.utils import load_model

    model = load_model(model_path)
    default_sr = int(getattr(model, "sample_rate", 24000) or 24000)

    def send(payload):
        proto.write(json.dumps(payload, ensure_ascii=False) + "\n")
        proto.flush()

    send({"ready": True, "sample_rate": default_sr})

    for raw in sys.stdin:
        line = raw.strip()
        if not line:
            continue
        req_id = None
        try:
            req = json.loads(line)
            req_id = req.get("id")
            text = str(req["text"]).strip()
            speaker = str(req["speaker"])
            language = str(req.get("language") or "chinese")
            instruct = req.get("instruct") or None
            output = str(req["output"])
            if not text or not speaker or not output:
                raise ValueError("invalid request")

            chinese = language == "chinese"
            design = model.config.tts_model_type == 'voice_design'
            if design or chinese:
                import mlx.core as mx
                mx.random.seed(42 if design else 20261214)
            generate = model.generate_voice_design if design else model.generate_custom_voice
            chunks = []
            sr = default_sr
            for result in generate(
                text=text,
                **({} if design else {"speaker": speaker}),
                language=language,
                instruct=instruct,
                temperature=0.75 if design else (0.38 if chinese else 0.65),
                top_p=0.8 if chinese and not design else 0.9,
                repetition_penalty=1.08 if design else 1.1,
                max_tokens=min(600, int(speech_bounds(text)[1] * 12.5) + 12),
                verbose=False,
            ):
                if getattr(result, "sample_rate", None):
                    sr = int(result.sample_rate)
                if getattr(result, "audio", None) is not None:
                    chunks.append(np.asarray(result.audio, dtype=np.float32).reshape(-1))

            if not chunks:
                raise ValueError("no audio generated")
            merged = np.concatenate(chunks) if len(chunks) > 1 else chunks[0]
            check_speech(merged, sr, text)
            samples = write_wav(output, merged, sr)
            if language == "english":
                verify_english(text, output)
            send({"id": req_id, "ok": True, "sample_rate": sr, "samples": samples})
        except Exception as exc:
            send({"id": req_id, "ok": False, "error": str(exc)[-180:]})


if __name__ == "__main__":
    main()
