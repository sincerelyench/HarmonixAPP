import Foundation

struct StructuredReviewSection: Identifiable {
    let id: String
    let title: String
    let subtitle: String
    let emptyText: String
    let tags: [String]
}

func classifyTraits(_ traits: [UserTraitItem]) -> [String: [String]] {
    var result: [String: [String]] = [
        "strength": [],
        "challenge": [],
        "ideal": [],
        "priority": [],
    ]

    for trait in traits {
        let key = trait.traitKey.lowercased()
        let value = trait.traitText ?? translatedValue(for: trait)
        if key.contains("anxious") || key.contains("avoidant") || key.contains("conflict") || key.contains("financial") {
            result["challenge", default: []].append(value)
        } else if key.contains("ideal") || key.contains("partner") || key.contains("family_vision") || key.contains("values") {
            result["ideal", default: []].append(value)
        } else if key.contains("goal") || key.contains("priority") || key == "marriage_priority" {
            result["priority", default: []].append(value)
        } else {
            result["strength", default: []].append(value)
        }
    }

    if result["strength"]?.isEmpty == true { result["strength"] = ["待补充"] }
    if result["challenge"]?.isEmpty == true { result["challenge"] = ["待补充"] }
    if result["ideal"]?.isEmpty == true { result["ideal"] = ["真诚可靠"] }
    if result["priority"]?.isEmpty == true { result["priority"] = ["认真交往"] }

    return result
}

func translatedValue(for trait: UserTraitItem) -> String {
    if let text = trait.traitText, !text.isEmpty {
        return text
    }
    if trait.traitKey == "extroversion", let v = trait.traitValue {
        if v >= 0.7 { return "外向开朗" }
        if v >= 0.4 { return "内外向均衡" }
        return "内向安静"
    }
    if trait.traitKey == "marriage_priority", let v = trait.traitValue {
        if v >= 0.7 { return "结婚意愿强烈" }
        if v >= 0.4 { return "对婚姻持开放态度" }
        return "不急于结婚"
    }
    let map: [String: String] = [
        "secure": "安全型依恋",
        "anxious": "焦虑型依恋",
        "avoidant": "回避型依恋",
        "direct": "直接表达",
        "indirect": "间接表达",
        "expressive": "情感外露",
        "reserved": "内敛克制",
        "words": "言语肯定",
        "acts": "行动支持",
        "gifts": "礼物表达",
        "time": "高质量陪伴",
        "touch": "身体接触",
    ]
    if let text = trait.traitText, let translated = map[text] {
        return translated
    }
    return trait.traitText ?? trait.traitKey
}

func buildStructuredReviewSections(from traits: [UserTraitItem]) -> [StructuredReviewSection] {
    let grouped = classifyTraits(traits)
    return [
        StructuredReviewSection(
            id: "self_profile",
            title: "我理解的你",
            subtitle: "帮助你更清楚自己在关系里的真实样子",
            emptyText: "继续多聊一些，我会更了解你的特质和状态",
            tags: grouped["strength"] ?? []
        ),
        StructuredReviewSection(
            id: "ideal_partner_profile",
            title: "你的理想对象画像",
            subtitle: "我会把你真正看重的特质慢慢收敛出来",
            emptyText: "目前还缺少理想对象线索，可以在后续继续补充",
            tags: grouped["ideal"] ?? []
        ),
        StructuredReviewSection(
            id: "relationship_priorities",
            title: "你的婚恋优先级",
            subtitle: "这些会影响后续推荐和关系推进建议",
            emptyText: "目前优先级信息还不够完整",
            tags: grouped["priority"] ?? []
        ),
        StructuredReviewSection(
            id: "growth_plan",
            title: "给你的提升建议",
            subtitle: "先从最值得优先调整的方向开始",
            emptyText: "我还需要更多上下文才能形成更稳定的建议",
            tags: grouped["challenge"] ?? []
        ),
    ]
}
