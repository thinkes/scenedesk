"""Task 26: the speech check's comparison."""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "audio", "py"))
from speech_check import SOUND_ALIKE_NATS, diff_tokens, scored_differences, tokens, vocab_ids, zh_numbers  # noqa: E402


class SpeechCompare(unittest.TestCase):
    def test_mixed_script_normalises_before_comparing(self):
        self.assertEqual(diff_tokens("AI 时代，1,000 人", "AI时代 1000人", "zh"), [])

    def test_reports_exactly_the_planted_difference(self):
        diffs = diff_tokens("The old man lost his horse at the frontier.", "the old man lost his house at the frontier", "en")
        self.assertEqual([d["expected"] for d in diffs], ["horse"])
        self.assertEqual([d["heard"] for d in diffs], ["house"])

    def test_english_spelling_variants_and_number_words_are_not_differences(self):
        self.assertEqual(diff_tokens("His neighbours came; two thousand years later, nine in ten", "His neighbors came, 2000 years later, 9 in 10", "en"), [])
        # a British -t past form and its -ed spelling are one word
        self.assertEqual(diff_tokens("the piston pushes the burnt gas out", "the piston pushes the burned gas out", "en"), [])
        self.assertEqual(diff_tokens("the centre of the colour grey", "the center of the color gray", "en"), [])
        self.assertEqual(diff_tokens("twenty-one horses and a hundred men", "21 horses and 100 men", "en"), [])
        # a year said in pairs, and a number read out digit by digit, as a transcript writes them
        self.assertEqual(diff_tokens("In nineteen fifty-six, Case Four-Oh-Nine", "In 1956, case 409", "en"), [])
        self.assertEqual(diff_tokens("nineteen oh five and twenty twenty-four", "1905 and 2024", "en"), [])
        self.assertEqual(diff_tokens("five dollars eighty-three a ton", "5 dollars 83 a ton", "en"), [])
        # signs a transcript writes for words said
        self.assertEqual(diff_tokens("cut costs by ninety-seven percent", "cut costs by 97%", "en"), [])
        self.assertEqual(diff_tokens("for five dollars eighty-three a ton, or fifteen dollars", "for $5.83 a ton, or $15", "en"), [])
        # "oh" is a word unless it sits between numbers
        self.assertEqual(diff_tokens("oh, four horses", "Oh, 4 horses", "en"), [])
        # a date, however it is said or written
        self.assertEqual(diff_tokens("On the evening of September 7, Snow laid", "On the evening of the 7th of September, Snow laid", "en"), [])
        self.assertEqual(diff_tokens("The next morning, September 8, 1854,", "The next morning, the 8th of September, 1854,", "en"), [])
        self.assertEqual(diff_tokens("on 21 March", "on March the twenty-first", "en"), [])
        self.assertEqual(diff_tokens("on September 7", "on September 8th", "en"), [{"expected": "7", "heard": "8"}])
        # a real difference survives the normalising
        self.assertEqual(diff_tokens("nine in ten died", "nine and ten died", "en"), [{"expected": "in", "heard": "and"}])

    def test_cjk_is_compared_character_by_character(self):
        self.assertEqual(tokens("塞翁失马"), ["塞", "翁", "失", "马"])
        self.assertEqual(diff_tokens("塞翁失马", "塞翁失了马", "zh"), [{"expected": "", "heard": "了"}])

    def test_chinese_numbers_written_either_way_are_not_differences(self):
        self.assertEqual(zh_numbers(list("十之九")), ["10", "之", "9"])
        self.assertEqual(zh_numbers(list("两千多年前")), ["2000", "多", "年", "前"])
        self.assertEqual(zh_numbers(list("一万二千三百零五")), ["12305"])
        self.assertEqual(diff_tokens("十个里死了九个", "10个里死了9个", "zh"), [])
        self.assertEqual(diff_tokens("两千多年前", "2000多年前", "zh"), [])

    def test_chinese_is_compared_by_sound(self):
        try:
            import pypinyin  # noqa: F401
        except ImportError:
            self.skipTest("pypinyin is not installed (scenedesk setup installs it)")
        # the recogniser wrote homophones: the same syllables, so nothing to listen for
        self.assertEqual(diff_tokens("边塞一带的人，十个里死了九个。", "编赛一带的人10个离死了9个", "zh"), [])
        self.assertEqual(diff_tokens("《淮南子》里说", "怀男子李说", "zh"), [])
        # another syllable is a difference, reported in characters
        self.assertEqual(diff_tokens("还带回一匹塞外的骏马", "还带回一匹塞外的巨马", "zh"), [{"expected": "骏", "heard": "巨"}])
        self.assertEqual(diff_tokens("塞翁失马", "塞翁失了马", "zh"), [{"expected": "", "heard": "了"}])


class SoundAlike(unittest.TestCase):
    """The last pass weighs each difference against the audio; a scorer stands in for the recogniser here."""

    @staticmethod
    def scorer(scores):
        """logp for texts: the transcript scores 0, a text with the script's words put back what `scores` says."""
        def logp(texts):
            return [0.0] + [scores[t] for t in texts[1:]]
        return logp

    def test_a_homophone_the_audio_supports_is_sound_alike(self):
        d = scored_differences("a tiny fir sapling", "a tiny fur sapling", "en", self.scorer({"a tiny fir sapling": -1.3}))
        self.assertEqual(d, [{"expected": "fir", "heard": "fur", "gap": -1.3, "soundAlike": True}])

    def test_a_word_the_audio_does_not_support_is_not(self):
        d = scored_differences("more than seventy men", "more than 17 men", "en", self.scorer({"more than 70 men": -SOUND_ALIKE_NATS - 0.5}))
        self.assertEqual([(x["expected"], x["heard"], x["soundAlike"]) for x in d], [("70", "17", False)])

    def test_a_repeated_word_is_put_back_in_both_places_at_once(self):
        seen = []

        def logp(texts):
            seen.extend(texts)
            return [0.0] + [-0.5 for _ in texts[1:]]
        d = scored_differences("失马换来了骏马，骏马摔断了腿", "失马换来了巨马巨马摔断了腿", "zh", logp)
        self.assertEqual([(x["expected"], x["heard"], x["soundAlike"]) for x in d], [("骏", "巨", True), ("骏", "巨", True)])
        # one text for the transcript, one with both 骏 put back: never 骏马 beside 巨马
        self.assertEqual(seen, ["失马换来了巨马巨马摔断了腿", "失马换来了骏马骏马摔断了腿"])

    def test_a_missing_or_added_word_or_a_long_change_is_never_sound_alike(self):
        # every put-back text as likely as the transcript: only the shape of the difference decides
        def alike(texts):
            return [0.0] * len(texts)
        self.assertFalse(scored_differences("they drank beer", "they drank the beer", "en", alike)[0]["soundAlike"])
        self.assertFalse(scored_differences("not one of them died", "not one of died", "en", alike)[0]["soundAlike"])
        # a line cut short, where the recogniser makes an ending up
        self.assertFalse(scored_differences("she had a cart bring it daily", "she had a cart bringing her to her grave", "en", alike)[0]["soundAlike"])

    def test_without_scores_nothing_is_sound_alike(self):
        d = scored_differences("a tiny fir sapling", "a tiny fur sapling", "en", lambda texts: None)
        self.assertEqual(d, [{"expected": "fir", "heard": "fur", "gap": None, "soundAlike": False}])
        self.assertEqual(scored_differences("as written", "As written.", "en", lambda texts: self.fail("no differences, no scoring")), [])

    def test_text_is_tokenised_with_the_longest_vocabulary_entries(self):
        # bytes as Whisper's vocabulary writes them: a space is "Ġ"
        vocab = {"Ġ": 0, "t": 1, "i": 2, "n": 3, "y": 4, "Ġt": 5, "Ġtiny": 6, "iny": 7, "Ġf": 8, "u": 9, "r": 10, "Ġfur": 11, "!": 12}
        self.assertEqual(vocab_ids(vocab, " tiny fur!"), [6, 11, 12])
        self.assertEqual(vocab_ids(vocab, " tin"), [5, 2, 3])
        # a CJK character is its UTF-8 bytes, each written as one of the vocabulary's characters
        chars = {"æ": 20, "Ĺ": 21, "¬": 22}
        with self.assertRaises(ValueError):
            vocab_ids(chars, "失")


if __name__ == "__main__":
    unittest.main()
