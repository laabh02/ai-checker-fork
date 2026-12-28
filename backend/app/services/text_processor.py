"""Split only when required, preserving every character of the original."""
import re
from ..core.config import MIN_WORDS


def count_words(text):
    return sum(any(char.isalpha() for char in token) for token in text.split())


class TextProcessor:
    def split_sections(self, text, token_count, limit):
        if not text.strip():
            return []
        sections = []

        def divide(start, end):
            passage = text[start:end]
            size = token_count(passage)
            if size <= limit:
                sections.append((passage, start, end))
                return

            # Find a balanced boundary in token space, leaving both halves
            # large enough to assess. Prefer a complete sentence or paragraph.
            words = list(re.finditer(r"\S+", passage))
            cuts = []
            seen = 0
            total = count_words(passage)
            for index, word in enumerate(words):
                if MIN_WORDS <= seen <= total - MIN_WORDS:
                    cuts.append(index)
                seen += any(ch.isalpha() for ch in word.group())
            if not cuts:
                raise ValueError("Too many tokens for this amount of prose. Remove long links, code or formulas and retry.")
            lo, hi = 0, len(cuts) - 1
            while lo < hi:
                mid = (lo + hi) // 2
                if token_count(passage[:words[cuts[mid]].start()]) < size / 2:
                    lo = mid + 1
                else:
                    hi = mid
            target = cuts[lo]
            radius = max(2, len(words) // 8)
            def priority(i):
                previous = words[i-1]
                gap = passage[previous.end():words[i].start()]
                boundary = "\n" in gap or previous.group().rstrip("\"')]}").endswith((".", "!", "?"))
                return (not boundary, abs(i-target))
            candidates = [i for i in cuts if abs(i-target) <= radius]
            # Avoid a third section just to end at punctuation.
            chosen = target
            if size <= 2 * limit:
                for i in sorted(candidates, key=priority)[:12] + [target]:
                    point = words[i].start()
                    if token_count(passage[:point]) <= limit and token_count(passage[point:]) <= limit:
                        chosen = i
                        break
            else:
                chosen = min(candidates, key=priority)
            split = start + words[chosen].start()
            divide(start, split)
            divide(split, end)

        divide(0, len(text))
        return sections
