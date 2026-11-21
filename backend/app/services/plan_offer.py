"""When the AI Tab「提升计划」chip appears.

Visibility is a content extract, not match scoring or a status transition.
`pending → mutual → heartbeat → closed` stays in the decision engine.

Two gates:
1. The user, in archive or companion chat, talks about their own shortcoming
   or something they want to improve.
2. Someone else's rejection reason was shown to the user, and that reason
   names a practiceable interpersonal habit. Distance, age, timing, taste,
   and a bare「不合适」do not open the tab.

The chip's copy is grounded in that excerpt. Callers must not replace it
with one fixed script. LLM may explain or suggest; it must not score,
rank, or move match state.
"""

from __future__ import annotations

import re

_GROWTH_CUE = re.compile(
    r"缺点|短板|不足|弱点|毛病|不擅长|不太会|做不好|控制不住|"
    r"想提升|想改进|想改变|提升自己|改变自己|变得更好|改掉|克服|"
    r"希望自己(?:能|更|可以|以后|慢慢|学会)|"
    r"不够自信|不够主动|不够体贴|不够成熟|不够稳定|拖延|自卑"
)
_SELF = re.compile(r"我(?!们)|自己")
_NEGATED = re.compile(r"不(想|要|打算)(提升|改进|改变)|没有(什么)?(缺点|短板|不足|弱点|毛病)")
_OTHER_ONLY = re.compile(r"[他她](的)?(缺点|短板|不足|弱点)")
_OTHER_HOPE = re.compile(r"希望(对方|对象|他|她)")
_SELF_HOPE = re.compile(r"希望自己")

# A clause suggests practice only when it names a habit the user could work on.
_DEFICITS = (
    "不太会",
    "不会表达",
    "不会沟通",
    "不会聊天",
    "不会倾听",
    "不会照顾",
    "总是打断",
    "爱打断",
    "不回消息",
    "回复太慢",
    "回复很慢",
    "很冷淡",
    "太冷淡",
    "敷衍",
    "情绪不稳",
    "脾气差",
    "脾气不好",
    "太黏",
    "黏人",
    "不够主动",
    "不主动",
    "拖延",
    "不靠谱",
    "不尊重",
    "控制欲",
    "不修边幅",
    "太自我",
    "不够体贴",
    "态度差",
    "态度不好",
    "不上进",
    "没有规划",
    "没规划",
    "没有边界",
    "说话冲",
    "说话太冲",
)
# Logistics and taste are not homework.
_LOGISTICS = (
    "距离",
    "太远",
    "异地",
    "年龄",
    "有对象",
    "有伴侣",
    "已婚",
    "不想恋爱",
    "暂时不想",
    "父母",
    "家里",
    "时机",
    "外貌",
    "没感觉",
    "没有感觉",
    "价值观",
    "三观",
    "兴趣",
    "性格不符",
    "性格不合",
    "不合适",
    "类型",
)


def clip_focus(text: str, limit: int = 80) -> str:
    compact = " ".join(text.split()).strip()
    if len(compact) <= limit:
        return compact
    return compact[: limit - 1] + "…"


def extract_own_growth_focus(text: str) -> str | None:
    """Return the user's own words when they name a shortcoming or a wish to improve."""
    raw = " ".join((text or "").split()).strip()
    if len(raw) < 4:
        return None
    clauses = [c.strip() for c in re.split(r"[。！？!?；;\n]", raw) if c.strip()]
    if not clauses:
        clauses = [raw]
    for clause in clauses:
        compact = clause.replace(" ", "")
        if not _SELF.search(compact):
            continue
        if _NEGATED.search(compact):
            continue
        if _OTHER_HOPE.search(compact) and not _SELF_HOPE.search(compact):
            continue
        if (
            _OTHER_ONLY.search(compact)
            and not re.search(r"我(的)?(缺点|短板|不足|弱点|毛病|不擅长)", compact)
            and "我想" not in compact
            and "自己" not in compact
        ):
            continue
        if not _GROWTH_CUE.search(compact):
            continue
        return clip_focus(raw)
    return None


def judge_rejection_for_growth(reason: str) -> tuple[bool, str]:
    """Whether a rejection reason told to the user should open 提升计划.

    Returns (suggest, focus). focus is the practiceable clause, not a fixed label.
    """
    raw = " ".join((reason or "").split()).strip()
    if len(raw) < 2:
        return False, ""
    clauses = [c.strip() for c in re.split(r"[。！？!?；;，,\n]", raw) if c.strip()]
    if not clauses:
        clauses = [raw]
    hits: list[str] = []
    for clause in clauses:
        if any(token in clause for token in _LOGISTICS):
            continue
        if any(token in clause for token in _DEFICITS):
            hits.append(clause)
    if not hits:
        return False, ""
    return True, clip_focus("；".join(hits))


def growth_focus_from_messages(messages: list[dict[str, str]] | None) -> str | None:
    """First user turn that names a personal shortcoming or improvement wish."""
    for message in messages or []:
        if str(message.get("role") or "") != "user":
            continue
        focus = extract_own_growth_focus(str(message.get("content") or ""))
        if focus:
            return focus
    return None
