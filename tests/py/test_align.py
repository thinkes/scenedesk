"""Task 13: forced alignment with faster-whisper, on speech made at test time by the computer's own voice."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
ALIGN = os.path.join(REPO, "audio", "py", "align.py")
EXPECTED_EN = "An old man who lived near the border lost his horse, and his neighbours came to comfort him."


def make_speech(folder, text):
    """A WAV of text in folder, from `say` (macOS) or `espeak-ng` (Linux), or None."""
    out = os.path.join(folder, "speech.wav")
    if shutil.which("say"):
        subprocess.run(["say", "-v", "Samantha", "--file-format=WAVE", "--data-format=LEI16@16000", "-o", out, text], check=True)
        return out
    if shutil.which("espeak-ng"):
        subprocess.run(["espeak-ng", "-w", out, text], check=True)
        return out
    return None


def run_align(audio, language, text):
    req = {"lib": REPO, "language": language, "model": "small", "items": [{"audio": audio, "text": text}]}
    out = subprocess.run([sys.executable, "-I", ALIGN], input=json.dumps(req).encode(), capture_output=True, check=True)
    return json.loads(out.stdout)["results"][0]


def match_ratio(words, expected):
    norm = lambda s: "".join(c for c in s.lower() if c.isalnum())
    heard = [norm(w["text"]) for w in words]
    want = [norm(w) for w in expected.split()]
    return sum(1 for w in want if w in heard) / len(want)


class AlignTest(unittest.TestCase):
    def test_align_english_in_cjk_path(self):
        root = tempfile.mkdtemp()
        folder = os.path.join(root, "对齐 测试")
        os.makedirs(folder)
        try:
            audio = make_speech(folder, EXPECTED_EN)
            if audio is None:
                self.skipTest("no system voice to make the test speech with")
            words = run_align(audio, "en", EXPECTED_EN)["words"]
            self.assertTrue(all(a["start"] <= b["start"] for a, b in zip(words, words[1:])))
            self.assertGreaterEqual(match_ratio(words, EXPECTED_EN), 0.9)
        finally:
            shutil.rmtree(root)


if __name__ == "__main__":
    unittest.main()
