import json
import sys
import wave
import numpy as np


def write_wav(path, audio, sample_rate):
    arr = np.asarray(audio, dtype=np.float32).reshape(-1)
    if arr.size == 0:
        raise ValueError("empty audio")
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

            chunks = []
            sr = default_sr
            for result in model.generate_custom_voice(
                text=text,
                speaker=speaker,
                language=language,
                instruct=instruct,
                max_tokens=600,
                verbose=False,
            ):
                if getattr(result, "sample_rate", None):
                    sr = int(result.sample_rate)
                if getattr(result, "audio", None) is not None:
                    chunks.append(np.asarray(result.audio, dtype=np.float32).reshape(-1))

            if not chunks:
                raise ValueError("no audio generated")
            merged = np.concatenate(chunks) if len(chunks) > 1 else chunks[0]
            samples = write_wav(output, merged, sr)
            send({"id": req_id, "ok": True, "sample_rate": sr, "samples": samples})
        except Exception as exc:
            send({"id": req_id, "ok": False, "error": str(exc)[:200]})


if __name__ == "__main__":
    main()
