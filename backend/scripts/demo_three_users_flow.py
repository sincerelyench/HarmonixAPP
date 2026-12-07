import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request


BASE_URL = os.getenv("BACKEND_BASE_URL", "http://localhost:8000/api/v1")

# Onboarding is now open-conversation (personal 社交 agent cadence).
# We simulate a typical short session with 5 user messages and contextual AI prompts.
STEPS = [
    "你好！我是 Harmonix AI，随便聊聊就好，你可以说说你自己，你的经历，或者感情上的想法。",
    "说说你工作和日常生活是什么样的？",
    "你想要的感情是什么样的？",
    "遇到矛盾或意见不同时，你通常怎么处理？",
    "你对家庭和婚姻有什么具体的期待吗？",
]

PERSONA_ANSWERS: dict[int, list[str]] = {
    101: [
        "我叫苏菲亚，现在在上海做品牌策略。性格外向，喜欢和不同背景的人交流。",
        "我想找认真且有成长型思维的关系，彼此能表达情绪，也能一起做长期规划，不是随便聊聊。",
        "有分歧时我会先把情绪和事实分开，再直接沟通需求，目标是一起解决问题而不是争输赢。",
        "我平时会去看展、和朋友聚会，也会安排运动和短途旅行；理想周末是白天户外、晚上深度聊天。",
        "我重视家庭温度，希望两年左右进入婚姻，未来想要孩子，也希望双方都能兼顾事业和家庭。",
    ],
    102: [
        "我叫詹姆斯，在北京做技术产品经理。平时理性务实，但对亲密关系很投入。",
        "理想关系是稳定、互相支持、可持续经营的，我希望双方都真诚负责，能一起面对现实问题。",
        "我倾向直接沟通，会先确认彼此诉求，再给可执行方案；我不喜欢冷战，问题最好当天收敛。",
        "我的生活方式比较平衡，工作日规律，周末会健身、做饭、和朋友小范围见面，也会读书充电。",
        "我对婚姻是积极态度，愿意在两到三年内进入婚姻，核心是建立稳定温暖、互相成就的家庭。",
    ],
    103: [
        "我叫艾米丽，在广州做插画相关工作。日常偏安静，熟悉以后会比较爱表达。",
        "我期待一段有安全感、情绪上被看见的关系，希望对方温柔可靠，愿意花时间经营日常陪伴。",
        "遇到冲突时我会先缓和气氛，确认对方情绪后再沟通，我不喜欢对抗，更希望彼此照顾感受。",
        "我比较宅，喜欢做饭、看电影、整理家里，理想周末是一起散步、喝咖啡、慢慢聊天。",
        "我很重视家庭，希望关系稳定后再谈婚姻，节奏可以稳一点，但希望双方都以长期为前提。",
    ],
    104: [
        "我叫凯文，在深圳创业做消费科技。节奏快，精力旺盛，喜欢和有想法的人相处。",
        "我想找既有情绪连接又有生活热情的关系，彼此鼓励探索，不把关系经营成打卡任务。",
        "冲突时我会先把核心分歧讲清楚，再给方案推进，我接受不同观点，但不喜欢反复内耗。",
        "我生活偏冒险，周末常去骑行、徒步、短途自驾，也会和朋友组织运动局。",
        "我并不排斥婚姻，但更看重关系质量和共同成长，时机成熟再进入婚姻会更稳。",
    ],
    105: [
        "我叫莉莉，在成都做视觉设计。平时慢热，但熟悉后会很细腻地照顾关系。",
        "我期待稳定而平等的长期关系，双方可以独立也可以互相依靠，愿意一起把生活过好。",
        "有矛盾时我会先倾听，再用温和方式表达底线，尽量找双方都能接受的解法。",
        "我的日常比较平衡，喜欢做饭、散步、看展，也会安排运动和短旅行，不追求极端节奏。",
        "我希望两到三年内考虑结婚，前提是价值观一致、沟通顺畅，并且能一起面对现实问题。",
    ],
}


def request_json(method: str, path: str, body: dict | None = None) -> dict:
    url = f"{BASE_URL}{path}"
    payload = None
    headers = {"Content-Type": "application/json"}
    if body is not None:
        payload = json.dumps(body, ensure_ascii=False).encode("utf-8")

    request = urllib.request.Request(
        url=url,
        data=payload,
        headers=headers,
        method=method,
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            raw = response.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8") if exc.fp else ""
        raise RuntimeError(f"{method} {path} failed: {exc.code} {raw}") from exc


def build_chat_history(answers: list[str]) -> str:
    return "\n\n".join(
        f"AI: {question}\n用户: {answer}"
        for question, answer in zip(STEPS, answers, strict=True)
    )


def main() -> int:
    users = [101, 102, 103, 104, 105]

    print("[1/5] onboarding 5 demo users with five-round answers")
    for user_id in users:
        answers = PERSONA_ANSWERS[user_id]
        if len(answers) != len(STEPS):
            raise RuntimeError(f"user {user_id} answer count mismatch")
        history = build_chat_history(answers)
        request_json(
            "POST",
            "/user/onboard",
            {"user_id": user_id, "chat_history": history},
        )
        print(f"  onboarded user {user_id}")

    print("[2/5] fetching match list for user 101")
    match_list = request_json("GET", "/match/101").get("matches", [])
    if not isinstance(match_list, list) or not match_list:
        raise RuntimeError("no matches returned for user 101")

    candidates = [m for m in match_list if m.get("candidate_user_id") in {102, 103, 104, 105}]
    if not candidates:
        raise RuntimeError("no candidate match among demo users 102/103/104/105")

    top = max(candidates, key=lambda m: float(m.get("score", 0.0)))
    match_id = int(top["id"])
    candidate_user_id = int(top["candidate_user_id"])
    top_score = float(top.get("score", 0.0))
    print(
        f"  selected pair 101 <-> {candidate_user_id}, match_id={match_id}, score={top_score:.3f}"
    )

    print("[3/5] confirming mutual interest")
    request_json("POST", f"/match/{match_id}/confirm", {"user_id": 101})
    request_json(
        "POST",
        f"/match/{match_id}/confirm",
        {"user_id": candidate_user_id},
    )

    print("[4/5] checking heartbeat eligibility")
    analysis = request_json("GET", f"/decision/{match_id}")
    if not analysis.get("eligible_for_heartbeat", False):
        raise RuntimeError(
            "selected match is not eligible for heartbeat; "
            f"rule_checks={analysis.get('rule_checks')}"
        )

    print("[5/5] completing heartbeat for both users")
    request_json("POST", f"/decision/{match_id}/heartbeat", {"user_id": 101})
    hb = request_json(
        "POST",
        f"/decision/{match_id}/heartbeat",
        {"user_id": candidate_user_id},
    )
    if hb.get("status") != "heartbeat":
        raise RuntimeError(f"heartbeat not completed: {hb}")

    print("demo five-user flow complete")
    print(f"final match_id={match_id}, users=101 & {candidate_user_id}, status=heartbeat")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"demo three-user flow failed: {exc}", file=sys.stderr)
        raise SystemExit(1)
