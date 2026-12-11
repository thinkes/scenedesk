"""Speech in audio, with faster-whisper, offline. JSON in on stdin, JSON out on stdout.

  {"op": "detect", "lib", "model": "small", "items": [{"audio": path}]}
      -> {"results": [{"words": [str], "text": heard}]}       words heard, after voice-activity detection
  {"op": "compare", "lib", "language", "model": "small", "score": bool, "items": [{"audio": path, "expected": text}]}
      -> {"results": [{"heard": text, "differences": [{"expected", "heard", "gap"?, "soundAlike"?}]}]}

`detect` keeps voices out of the sound pack: a take in which words are heard is refused. `compare` is the
speech check of a finished film: each line, cut from the master, is transcribed and compared with its script
after normalising both (NFKC, case, punctuation, digit grouping; CJK compared character by character). Chinese is
compared by sound when pypinyin is installed: a recogniser writes what it hears, and for a syllable with many
characters (塞 and 赛, 失 and 施) it may choose another one than the script's, which is no misreading. Numbers are
compared as numbers in English and Chinese (two thousand, 两千, 2000), and an English date as a day and its month
however it was said ("September 7", "the 7th of September"). With `score`, each difference is also weighed against
the audio: the recogniser scores its transcript with the script's words put back, and a short difference it finds
nearly as likely (a homophone, a name spelt another way, words run together) is `soundAlike` (see SOUND_ALIKE_NATS).
The expected text is never edited to match what was heard.
"""
import difflib
import json
import math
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


MONTHS = {m: i + 1 for i, m in enumerate("january february march april may june july august september october november december".split())}
ORDINAL_WORDS = {w: i + 1 for i, w in enumerate((
    "first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth "
    "fifteenth sixteenth seventeenth eighteenth nineteenth twentieth").split())}
ORDINAL_WORDS["thirtieth"] = 30


def _day(words, i):
    """A day of the month starting at words[i], as (day, words used), or None: 7, 7th, seventh, 20 first."""
    w = words[i] if i < len(words) else ""
    if w in ("20", "30") and i + 1 < len(words) and words[i + 1] in ORDINAL_WORDS and ORDINAL_WORDS[words[i + 1]] < 10:
        return int(w) + ORDINAL_WORDS[words[i + 1]], 2
    m = re.fullmatch(r"(\d{1,2})(st|nd|rd|th)?", w)
    if m and 1 <= int(m.group(1)) <= 31:
        return int(m.group(1)), 1
    if w in ORDINAL_WORDS:
        return ORDINAL_WORDS[w], 1
    return None


def en_dates(words):
    """A day and its month in one form, however it was said or written: "September 7", "7 September",
    "the 7th of September", "September the seventh" -> ["september", "7"]. Both sides of a comparison are mapped."""
    out = []
    i = 0
    while i < len(words):
        w = words[i]
        # the 7th of september / 7 september / seventh of september
        j = i + 1 if w == "the" else i
        d = _day(words, j) if (w == "the" or _day(words, i)) else None
        if d:
            k = j + d[1]
            if k < len(words) and words[k] == "of":
                k += 1
            if k < len(words) and words[k] in MONTHS:
                out += [words[k], str(d[0])]
                i = k + 1
                continue
        # september 7 / september the 7th
        if w in MONTHS:
            j = i + 2 if i + 1 < len(words) and words[i + 1] == "the" else i + 1
            d = _day(words, j)
            if d:
                out += [w, str(d[0])]
                i = j + d[1]
                continue
        out.append(w)
        i += 1
    return out


# past forms spelt with -t in British English and -ed in American: one word either way
EN_PAST_T = {"burnt": "burned", "learnt": "learned", "spelt": "spelled", "dreamt": "dreamed", "leapt": "leaped",
             "spoilt": "spoiled", "smelt": "smelled", "spilt": "spilled", "dwelt": "dwelled", "knelt": "kneeled"}


def en_spelling(w):
    """One spelling for British and American forms (neighbours/neighbors, realise/realize, centre/center,
    burnt/burned). Both sides of a comparison are mapped, so a rule only has to be consistent, not correct."""
    if w == "grey":
        return "gray"
    if w in EN_PAST_T:
        return EN_PAST_T[w]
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


def compared(expected, heard, language="en"):
    """The script and the transcript as the tokens compared (a, b), the places where they differ as spans
    (i1, i2, j1, j2) of a and b, and the joiner that writes tokens as text. In English, spelling variants and
    numbers written as words or digits are made one; in Chinese, numbers written either way, and characters that
    sound the same are compared as one."""
    a = tokens(expected)
    b = tokens(heard)
    lang = str(language)
    keys_a, keys_b = a, b
    if lang.startswith("en"):
        a = keys_a = [en_spelling(w) for w in en_dates(en_numbers(a))]
        b = keys_b = [en_spelling(w) for w in en_dates(en_numbers(b))]
    elif lang.startswith("zh"):
        a = keys_a = zh_numbers(a)
        b = keys_b = zh_numbers(b)
        sa, sb = zh_sounds(a), zh_sounds(b)
        if sa is not None and sb is not None:
            keys_a, keys_b = sa, sb
    joiner = "" if lang.startswith(("zh", "ja", "ko")) else " "
    spans = [(i1, i2, j1, j2) for op, i1, i2, j1, j2 in difflib.SequenceMatcher(a=keys_a, b=keys_b, autojunk=False).get_opcodes() if op != "equal"]
    return a, b, spans, joiner


def diff_tokens(expected, heard, language="en"):
    """The places where what was heard differs from what was expected: [{"expected", "heard"}]. In English,
    spelling variants and numbers written as words or digits are not differences; in Chinese, numbers written
    either way and characters that sound the same are not."""
    a, b, spans, joiner = compared(expected, heard, language)
    return [{"expected": joiner.join(a[i1:i2]), "heard": joiner.join(b[j1:j2])} for i1, i2, j1, j2 in spans]


# A difference is "sound-alike" when the recogniser itself finds the script's words, put back in its transcript, at
# most e^4 (about 55) times less likely than the words it wrote: a homophone (fir, fur), a name spelt another way
# (Susannah Eley, Susanna Ely), words run together ("if I were starting" heard as "was starting", "pump water" as
# "pumped water"). Measured with the system voices on the examples' lines: such differences came to 3.6 nats or less,
# and every word a voice said instead of the script's (seventeen for seventy, can for can't, she for he, was for were,
# 1845 for 1854, 四 for 十, 好 for 骏, a word dropped or added) to 4.97 or more. Only short replacements qualify: a word
# or two on each side, never a word missing or added, so a line cut short, where the recogniser makes up an ending,
# is still heard.
SOUND_ALIKE_NATS = 4.0
SOUND_ALIKE_TOKENS = 2


def scored_differences(expected, heard, language, logp):
    """diff_tokens' differences, each with `gap` and `soundAlike`. `gap` is how much less likely (in nats, natural
    log) the recogniser finds the script's words there than what it wrote: log P(transcript with the script's words
    put back) - log P(transcript), both scored against the same audio by `logp(texts) -> [log P] | None`. Differences
    with the same words on both sides are put back together, as a repeated word is heard in the light of its other
    mention. Without scores (logp gives None), gap is None and nothing is sound-alike."""
    a, b, spans, joiner = compared(expected, heard, language)
    out = [{"expected": joiner.join(a[i1:i2]), "heard": joiner.join(b[j1:j2]), "gap": None, "soundAlike": False} for i1, i2, j1, j2 in spans]
    if not spans:
        return out
    groups = {}
    for n, (i1, i2, j1, j2) in enumerate(spans):
        groups.setdefault((tuple(a[i1:i2]), tuple(b[j1:j2])), []).append(n)
    texts = [joiner.join(b)]
    for members in groups.values():
        put_back = list(b)
        # from the end, so each span's place in the transcript is still where it was
        for n in sorted(members, key=lambda m: -spans[m][2]):
            i1, i2, j1, j2 = spans[n]
            put_back[j1:j2] = a[i1:i2]
        texts.append(joiner.join(put_back))
    scores = logp(texts)
    if scores is None:
        return out
    for g, members in enumerate(groups.values()):
        gap = scores[g + 1] - scores[0]
        for n in members:
            i1, i2, j1, j2 = spans[n]
            short = 0 < i2 - i1 <= SOUND_ALIKE_TOKENS and 0 < j2 - j1 <= SOUND_ALIKE_TOKENS
            out[n]["gap"] = round(gap, 2)
            out[n]["soundAlike"] = bool(short and gap >= -SOUND_ALIKE_NATS)
    return out


def _byte_chars():
    """Whisper's vocabulary writes text as bytes, each byte as a printable character: printable ASCII and Latin-1
    stand for themselves, every other byte for a character from U+0100 on, in byte order (a space is "Ġ")."""
    own = set(range(0x21, 0x7F)) | set(range(0xA1, 0xAD)) | set(range(0xAE, 0x100))
    table = {}
    extra = 0
    for byte in range(256):
        if byte in own:
            table[byte] = chr(byte)
        else:
            table[byte] = chr(0x100 + extra)
            extra += 1
    return table


BYTE_CHARS = _byte_chars()
# the pieces a text is cut into before it is tokenized: a word with the space before it, a number, punctuation, spaces
PIECES = re.compile(r"'s|'t|'re|'ve|'m|'ll|'d| ?[^\W\d_]+| ?\d+| ?[^\s\w]+|\s+(?!\S)|\s+")


def vocab_ids(vocab, text):
    """Text as Whisper token ids, each piece written with the longest entries of the vocabulary: the way the decoder
    writes the words it knows (" tiny" is one token). The model folder's tokenizer is not used for this: it splits
    some words otherwise than the decoder writes them (" tiny" into three tokens), which makes them look unlikely."""
    ids = []
    for piece in PIECES.findall(text):
        chars = "".join(BYTE_CHARS[byte] for byte in piece.encode("utf-8"))
        i = 0
        while i < len(chars):
            for j in range(len(chars), i, -1):
                if chars[i:j] in vocab:
                    ids.append(vocab[chars[i:j]])
                    i = j
                    break
            else:
                raise ValueError(f"no token for {chars[i]!r}")
    return ids


def line_scorer(model, audio_file, language):
    """logp(texts) for one line's audio: log P(text | audio) of each text, by forced alignment (the sum of the log
    probabilities of its tokens, each given the audio and the tokens before it). None when the line is longer than
    the recogniser's 30 s window or its language has no token: then nothing is called sound-alike."""
    from faster_whisper.audio import decode_audio
    from faster_whisper.tokenizer import Tokenizer

    state = {}

    def logp(texts):
        if "encoded" not in state:
            extractor = model.feature_extractor
            features = extractor(decode_audio(audio_file, sampling_rate=extractor.sampling_rate))
            frames = features.shape[-1]
            try:
                tokenizer = Tokenizer(model.hf_tokenizer, model.model.is_multilingual, task="transcribe", language=language)
            except (KeyError, ValueError):
                tokenizer = None
            if frames > extractor.nb_max_frames or tokenizer is None:
                state["encoded"] = None
            else:
                import numpy as np

                padded = np.zeros((features.shape[0], extractor.nb_max_frames), dtype=features.dtype)
                padded[:, :frames] = features
                state.update(encoded=model.encode(padded), frames=frames, tokenizer=tokenizer, vocab=model.hf_tokenizer.get_vocab())
        if state["encoded"] is None:
            return None
        lead = "" if str(language).startswith(("zh", "ja", "ko")) else " "
        out = []
        for text in texts:
            ids = vocab_ids(state["vocab"], lead + text)
            result = model.model.align(state["encoded"], state["tokenizer"].sot_sequence, [ids], state["frames"])[0]
            out.append(sum(math.log(max(p, 1e-12)) for p in result.text_token_probs))
        return out

    return logp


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
            if req.get("score"):
                # the deciding pass: how far each difference is from what the audio supports
                differences = scored_differences(item["expected"], heard, lang or "en", line_scorer(model, item["audio"], lang or "en"))
            else:
                differences = diff_tokens(item["expected"], heard, lang or "en")
            results.append({"heard": heard, "differences": differences, "by": compared_by(lang or "en")})
    else:
        raise SystemExit(f"unknown op {req['op']}")
    json.dump({"results": results}, sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()
