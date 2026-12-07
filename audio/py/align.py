"""Word times for narration lines, with faster-whisper. JSON in on stdin, JSON out on stdout.

  {"lib": <library root>, "language": "zh", "model": "small" | "medium",
   "items": [{"audio": path, "text": expected text}, ...]}
  -> {"results": [{"words": [{"text", "start", "end", "prob"}], "text": heard}, ...]}

The model is loaded once from <lib>/models/whisper/<model> and runs on the CPU in int8, offline. The expected
text is the initial prompt, which keeps Chinese in simplified characters and helps names; nothing is
"corrected" to match it.
"""
import json
import os
import sys

os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")

from faster_whisper import WhisperModel  # noqa: E402


def main():
    req = json.load(sys.stdin)
    model_dir = os.path.join(req["lib"], "models", "whisper", req.get("model", "small"))
    threads = int(req.get("threads", max(1, (os.cpu_count() or 4) - 2)))
    model = WhisperModel(model_dir, device="cpu", compute_type="int8", cpu_threads=threads)
    results = []
    for item in req["items"]:
        segments, _info = model.transcribe(
            item["audio"],
            language=req.get("language"),
            initial_prompt=item.get("text") or None,
            word_timestamps=True,
            condition_on_previous_text=False,
            beam_size=5,
            vad_filter=False,
            temperature=0.0,
        )
        words = []
        heard = []
        for seg in segments:
            heard.append(seg.text)
            for w in seg.words or []:
                text = w.word.strip()
                if text:
                    words.append({"text": text, "start": round(float(w.start), 3), "end": round(float(w.end), 3), "prob": round(float(w.probability), 3)})
        results.append({"words": words, "text": "".join(heard).strip()})
    json.dump({"results": results}, sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()
