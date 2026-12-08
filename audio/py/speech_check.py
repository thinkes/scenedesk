"""Speech in audio, with faster-whisper, offline. JSON in on stdin, JSON out on stdout.

  {"op": "detect", "lib", "model": "small", "items": [{"audio": path}]}
      -> {"results": [{"words": [str], "text": heard}]}       words heard, after voice-activity detection
  {"op": "compare", "lib", "language", "model": "small", "items": [{"audio": path, "expected": text}]}
      -> {"results": [{"heard": text, "differences": [{"expected", "heard"}]}]}

`detect` keeps voices out of the sound pack: a take in which words are heard is refused. `compare` is the
speech check of a finished film: each line, cut from the master, is transcribed and compared with its script
after normalising both (NFKC, case, punctuation, digit grouping; CJK compared character by character). Chinese is
compared by sound when pypinyin is installed: a recogniser writes what it hears, and for a syllable with many
characters (塞 and 赛, 失 and 施) it may choose another one than the script's, which is no misreading. Numbers are
compared as numbers in English and Chinese (two thousand, 两千, 2000). The expected text is never edited to match
what was heard.
"""
import difflib
import json
import os
import re
import sys
import unicodedata

os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")

CJK_RANGES = "\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af"
CJK = re.compile(f"[{CJK_RANGES}]")
# a CJK character is a token on its own; any other run of letters and digits is one token
TOKEN = re.compile(f"[{CJK_RANGES}]|[^\\W_{CJK_RANGES}]+", re.UNICODE)


def tokens(text):
    """Words and numbers, and CJK characters one by one, normalised for comparing."""
    t = unicodedata.normalize("NFKC", text).lower()
    t = re.sub(r"(?<=\d)[,，](?=\d{3})", "", t)
    # what a transcript writes as signs, said as words: 97% is "ninety-seven percent", $5.83 "five dollars eighty-three"
    t = re.sub(r"(?<=\d)\s*%", " percent", t)
    t = re.sub(r"\$\s*(\d+)(?:\.(\d\d))?", lambda m: f"{m.group(1)} dollars" + (f" {int(m.group(2))}" if m.group(2) and int(m.group(2)) else ""), t)
    return TOKEN.findall(t)


UNITS = {w: i for i, w in enumerate("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split())}
TENS = {w: 10 * (i + 2) for i, w in enumerate("twenty thirty forty fifty sixty seventy eighty ninety".split())}
SCALES = {"hundred": 100, "thousand": 1000, "million": 1000000}


def en_numbers(words):
    """Runs of number words as one number, as a transcript writes them: "two thousand" -> "2000", "twenty-one" -> "21".
    Words that do not add up are said digit group by digit group, and are written together: a year in pairs
    ("nineteen fifty-six" -> "1956", "nineteen oh five" -> "1905") and a number read out ("four oh nine" -> "409")."""
    out = []
    i = 0
    while i < len(words):
        # "a hundred" is 100
        lead = 1 if words[i] == "a" and i + 1 < len(words) and words[i + 1] in SCALES else 0
        if not lead and words[i] not in UNITS and words[i] not in TENS:
            out.append(words[i])
            i += 1
            continue
        run = []
        j = i + lead
        while j < len(words):
            w = words[j]
            # "oh" is a zero only between number words: "four oh nine", never "oh, four"
            oh = w == "oh" and run and j + 1 < len(words) and (words[j + 1] in UNITS or words[j + 1] == "oh")
            if w in UNITS or w in TENS or oh or (w in SCALES and (run or lead)):
                run.append("zero" if oh else w)
                j += 1
            else:
                break
        if lead or any(w in SCALES for w in run):
            # a number with a scale adds up: "two thousand three hundred", "a hundred"
            total, current = 0, lead
            for w in run:
                if w in UNITS:
                    current += UNITS[w]
                elif w in TENS:
                    current += TENS[w]
                elif SCALES[w] == 100:
                    current *= 100
                else:
                    total += current * SCALES[w]
                    current = 0
            out.append(str(total + current))
        else:
            # groups that add up on their own (a ten and its unit, "fifty six"), one after another
            groups = []
            k = 0
            while k < len(run):
                if run[k] in TENS and k + 1 < len(run) and run[k + 1] in UNITS and 0 < UNITS[run[k + 1]] < 10:
                    groups.append(TENS[run[k]] + UNITS[run[k + 1]])
                    k += 2
                else:
                    groups.append(TENS.get(run[k], UNITS.get(run[k])))
                    k += 1
            out.append("".join(str(g) for g in groups))
        i = j
    return out


def en_spelling(w):
    """One spelling for British and American forms (neighbours/neighbors, realise/realize, centre/center).
    Both sides of a comparison are mapped, so a rule only has to be consistent, not correct."""
    if w == "grey":
        return "gray"
    if len(w) >= 6:
        w = re.sub(r"our(s|ed|ing|ite|ites|able|ful)?$", r"or\1", w)
        w = re.sub(r"is(e|es|ed|ing|ation|ations)$", r"iz\1", w)
    if len(w) >= 5 and re.search(r"[^aeiou]re$", w):
        w = w[:-2] + "er"
    return w


ZH_DIGITS = {"零": 0, "〇": 0, "一": 1, "二": 2, "两": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9}
ZH_UNITS = {"十": 10, "百": 100, "千": 1000}
ZH_GROUPS = {"万": 10000, "亿": 100000000}


def zh_numbers(chars):
    """Runs of Chinese numerals as one number in digits, as a transcript writes them: 十 -> 10, 两千 -> 2000."""
    out = []
    i = 0
    while i < len(chars):
        if chars[i] not in ZH_DIGITS and chars[i] not in ZH_UNITS and chars[i] not in ZH_GROUPS:
            out.append(chars[i])
            i += 1
            continue
        total = section = digit = 0
        while i < len(chars) and (chars[i] in ZH_DIGITS or chars[i] in ZH_UNITS or chars[i] in ZH_GROUPS):
            c = chars[i]
            if c in ZH_DIGITS:
                digit = ZH_DIGITS[c]
            elif c in ZH_UNITS:
                section += (digit or (1 if c == "十" else 0)) * ZH_UNITS[c]
                digit = 0
            else:
                total += (section + digit) * ZH_GROUPS[c]
                section = digit = 0
            i += 1
        out.append(str(total + section + digit))
    return out


HAN = re.compile("[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]")


def zh_sounds(chars):
    """Each token's sound: a Chinese character's toneless pinyin, read in the context of the characters around it
    (so 边塞 is bian sai); anything else as it is. None when pypinyin is not installed."""
    try:
        from pypinyin import lazy_pinyin
    except ImportError:
        return None
    out = []
    run = []

    def flush():
        if run:
            # one syllable per character; a character pypinyin does not know stands for itself
            out.extend(lazy_pinyin("".join(run), errors=lambda x: list(x)))
            run.clear()

    for c in chars:
        if HAN.fullmatch(c):
            run.append(c)
        else:
            flush()
            out.append(c)
    flush()
    return out if len(out) == len(chars) else None


def diff_tokens(expected, heard, language="en"):
    """The places where what was heard differs from what was expected: [{"expected", "heard"}]. In English,
    spelling variants and numbers written as words or digits are not differences; in Chinese, numbers written
    either way and characters that sound the same are not."""
    a = tokens(expected)
    b = tokens(heard)
    lang = str(language)
    keys_a, keys_b = a, b
    if lang.startswith("en"):
        a = keys_a = [en_spelling(w) for w in en_numbers(a)]
        b = keys_b = [en_spelling(w) for w in en_numbers(b)]
    elif lang.startswith("zh"):
        a = keys_a = zh_numbers(a)
        b = keys_b = zh_numbers(b)
        sa, sb = zh_sounds(a), zh_sounds(b)
        if sa is not None and sb is not None:
            keys_a, keys_b = sa, sb
    joiner = "" if lang.startswith(("zh", "ja", "ko")) else " "
    out = []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(a=keys_a, b=keys_b, autojunk=False).get_opcodes():
        if op == "equal":
            continue
        out.append({"expected": joiner.join(a[i1:i2]), "heard": joiner.join(b[j1:j2])})
    return out


def compared_by(language):
    """How a language's lines are compared: by sound (Chinese with pypinyin) or by written form."""
    if not str(language).startswith("zh"):
        return "words"
    try:
        import pypinyin  # noqa: F401
    except ImportError:
        return "characters"
    return "sound"


def load(req):
    from faster_whisper import WhisperModel

    model_dir = os.path.join(req["lib"], "models", "whisper", req.get("model", "small"))
    threads = int(req.get("threads", max(1, (os.cpu_count() or 4) - 2)))
    return WhisperModel(model_dir, device="cpu", compute_type="int8", cpu_threads=threads)


def transcribe(model, audio, language=None, vad=True, prompt=None):
    segments, _info = model.transcribe(
        audio,
        language=language,
        initial_prompt=prompt,
        beam_size=5,
        vad_filter=vad,
        condition_on_previous_text=False,
        temperature=0.0,
    )
    kept = [s.text for s in segments if s.no_speech_prob < 0.6]
    return "".join(kept).strip()


def main():
    req = json.load(sys.stdin)
    model = load(req)
    results = []
    if req["op"] == "detect":
        for item in req["items"]:
            heard = transcribe(model, item["audio"])
            words = [w for w in tokens(heard) if not w.isdigit()]
            results.append({"words": words, "text": heard})
    elif req["op"] == "compare":
        lang = req.get("language")
        for item in req["items"]:
            # a neutral prompt in simplified Chinese keeps the transcript in simplified characters without
            # hinting at the words expected (which would hide the very mistakes this check looks for)
            prompt = "以下是普通话的句子。" if str(lang or "").startswith("zh") else None
            heard = transcribe(model, item["audio"], language=lang, vad=False, prompt=prompt)
            results.append({"heard": heard, "differences": diff_tokens(item["expected"], heard, lang or "en"), "by": compared_by(lang or "en")})
    else:
        raise SystemExit(f"unknown op {req['op']}")
    json.dump({"results": results}, sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()
