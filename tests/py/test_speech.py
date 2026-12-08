"""Task 26: the speech check's comparison."""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "audio", "py"))
from speech_check import diff_tokens, tokens, zh_numbers  # noqa: E402


class SpeechCompare(unittest.TestCase):
    def test_mixed_script_normalises_before_comparing(self):
        self.assertEqual(diff_tokens("AI 时代，1,000 人", "AI时代 1000人", "zh"), [])

    def test_reports_exactly_the_planted_difference(self):
        diffs = diff_tokens("The old man lost his horse at the frontier.", "the old man lost his house at the frontier", "en")
        self.assertEqual([d["expected"] for d in diffs], ["horse"])
        self.assertEqual([d["heard"] for d in diffs], ["house"])

    def test_english_spelling_variants_and_number_words_are_not_differences(self):
        self.assertEqual(diff_tokens("His neighbours came; two thousand years later, nine in ten", "His neighbors came, 2000 years later, 9 in 10", "en"), [])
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


if __name__ == "__main__":
    unittest.main()
