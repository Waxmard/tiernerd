"""Fractional indexing for ordered items using Base-62 lexicographic keys.

Keys consist of digits and letters: 0-9, A-Z, a-z (62 characters total).
This provides lexicographic ordering where "a0" < "a1" < "b0" etc.
"""

ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
BASE = len(ALPHABET)


def _char_to_index(c: str) -> int:
    return ALPHABET.index(c)


def _index_to_char(i: int) -> str:
    return ALPHABET[i]


def _increment_char(c: str) -> str | None:
    idx = _char_to_index(c)
    if idx >= BASE - 1:
        return None
    return _index_to_char(idx + 1)


def _decrement_char(c: str) -> str | None:
    idx = _char_to_index(c)
    if idx <= 0:
        return None
    return _index_to_char(idx - 1)


def generate_key_between(a: str | None, b: str | None) -> str:
    """
    Generate a key that sorts between a and b.

    Args:
        a: The lower bound key (None means generate key before b)
        b: The upper bound key (None means generate key after a)

    Returns:
        A string key that sorts lexicographically between a and b

    Raises:
        ValueError: If a >= b when both are provided

    Examples:
        generate_key_between(None, None) -> "a0"
        generate_key_between(None, "a0") -> "Z0"
        generate_key_between("a0", None) -> "a1"
        generate_key_between("a0", "a2") -> "a1"
        generate_key_between("a0", "a1") -> "a0a0"
    """
    if a is None:
        if b is None:
            return "a0"
        first_dec = _decrement_char(b[0])
        if first_dec is not None:
            return first_dec + b[1:]
        if len(b) == 1:
            raise ValueError(f"cannot generate key before minimum key {b!r}")
        return ALPHABET[0] + generate_key_between(None, b[1:])

    if b is None:
        last_inc = _increment_char(a[-1])
        if last_inc is not None:
            return a[:-1] + last_inc
        return a + ALPHABET[BASE // 2]

    if a >= b:
        raise ValueError(f"a must be less than b: {a!r} >= {b!r}")

    p = 0
    while p < min(len(a), len(b)) and a[p] == b[p]:
        p += 1

    prefix = a[:p]
    a_tail = a[p:]
    b_tail = b[p:]

    if not a_tail:
        return prefix + generate_key_between(None, b_tail)

    a_char, b_char = a_tail[0], b_tail[0]
    a_idx, b_idx = _char_to_index(a_char), _char_to_index(b_char)

    if b_idx - a_idx > 1:
        return prefix + _index_to_char((a_idx + b_idx) // 2)

    rest = a_tail[1:] if len(a_tail) > 1 else None
    return prefix + a_char + generate_key_between(rest, None)
