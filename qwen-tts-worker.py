import json
import sys
import wave
import re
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


def split_sentences(text):
    parts = []
    buf = ""
    closers = "”’」』）)》】"
    i = 0
    while i < len(text):
        ch = text[i]
        buf += ch
        if ch in "。！？!?；;\n":
            j = i + 1
            while j < len(text) and text[j] in closers:
                buf += text[j]
                j += 1
            rest = text[j:].strip()
            if rest and not re.fullmatch(r"[。！？!?；;，,、…~～\s]+", rest):
                parts.append(buf.strip())
                buf = ""
            i = j - 1
        i += 1
    if buf.strip():
        parts.append(buf.strip())
    return [p for p in parts if p] or [text]


def trim_pauses(audio, sample_rate, gap_cap=0.30, min_gap=0.12, lead=0.05, tail=0.10):
    # Trim lead/tail silence and cap long mid-line pauses without touching voiced audio.
    arr = np.asarray(audio, dtype=np.float32).reshape(-1)
    frame = max(1, int(sample_rate * 0.02))
    n = len(arr) // frame
    if n < 4:
        return arr
    rms = np.sqrt(np.mean(arr[:n * frame].reshape(n, frame) ** 2, axis=1))
    threshold = max(0.003, min(0.012, float(np.sqrt(np.mean(arr * arr))) * 0.2))
    voiced = rms > threshold
    idx = np.flatnonzero(voiced)
    if idx.size == 0:
        return arr
    out = [arr[idx[0] * frame: idx[0] * frame + int(sample_rate * lead)]]
    cur = int(idx[0])
    last = int(idx[-1])
    while cur <= last:
        if voiced[cur]:
            end = cur
            while end <= last and voiced[end]:
                end += 1
            out.append(arr[cur * frame: end * frame])
            cur = end
        else:
            end = cur
            while end <= last and not voiced[end]:
                end += 1
            gap = (end - cur) * 0.02
            keep = gap if gap < min_gap else min(gap, gap_cap)
            out.append(arr[cur * frame: cur * frame + int(sample_rate * keep)])
            cur = end
    out.append(arr[last * frame: last * frame + int(sample_rate * tail)])
    return np.concatenate(out)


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
            seed = req.get("seed", 42)
            if chinese and (not isinstance(seed, int) or isinstance(seed, bool) or seed < 0 or seed > 2147483647):
                raise ValueError("invalid seed")
            # Chinese runs sentence by sentence with a fixed seed so every sentence
            # starts from the same Serena timbre, then trims padded pauses for steady pacing.
            pieces = split_sentences(text) if chinese else [text]
            rendered = []
            sr = default_sr
            for index, piece in enumerate(pieces):
                if chinese:
                    import mlx.core as mx
                    mx.random.seed(seed)
                chunks = []
                for result in model.generate_custom_voice(
                    text=piece,
                    speaker=speaker,
                    language=language,
                    instruct=instruct,
                    temperature=0.38 if chinese else 0.65,
                    top_p=0.8 if chinese else 0.9,
                    repetition_penalty=1.1,
                    max_tokens=min(600, int(speech_bounds(piece)[1] * 12.5) + 12),
                    verbose=False,
                ):
                    if getattr(result, "sample_rate", None):
                        sr = int(result.sample_rate)
                    if getattr(result, "audio", None) is not None:
                        chunks.append(np.asarray(result.audio, dtype=np.float32).reshape(-1))

                if not chunks:
                    raise ValueError("no audio generated")
                seg = np.concatenate(chunks) if len(chunks) > 1 else chunks[0]
                if chinese:
                    seg = trim_pauses(seg, sr)
                    if index < len(pieces) - 1:
                        rendered.append(seg)
                        rendered.append(np.zeros(int(sr * 0.22), dtype=np.float32))
                    else:
                        rendered.append(seg)
                else:
                    rendered.append(seg)
            merged = np.concatenate(rendered) if len(rendered) > 1 else rendered[0]
            check_speech(merged, sr, text)
            samples = write_wav(output, merged, sr)
            send({"id": req_id, "ok": True, "sample_rate": sr, "samples": samples})
        except Exception as exc:
            send({"id": req_id, "ok": False, "error": str(exc)[-180:]})


if __name__ == "__main__":
    main()
