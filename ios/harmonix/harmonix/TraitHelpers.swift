import Foundation

struct StructuredReviewSection: Identifiable {
    let id: String
    let title: String
    let subtitle: String
    let emptyText: String
    let tags: [String]
}

/// User-facing Chinese labels for backend keys / enum values shown as chips, badges, and tags.
enum DisplayLabels {

    // MARK: - Trait keys (snake_case / short aliases)

    static func traitKey(_ key: String) -> String {
        let normalized = key.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let map: [String: String] = [
            "attachment": "依恋风格",
            "attachment_style": "依恋风格",
            "extroversion": "性格倾向",
            "openness": "开放程度",
            "communication": "沟通风格",
            "communication_style": "沟通风格",
            "values": "价值观",
            "value_alignment": "价值观契合",
            "marriage_priority": "婚恋优先级",
            "love_language": "爱的语言",
            "conflict_style": "冲突处理",
            "conflict_approach": "冲突处理",
            "financial": "金钱观",
            "lifestyle": "生活方式",
            "lifestyle_fit": "生活方式契合",
            "lifestyle_values": "生活方式与价值观",
            "family": "家庭观",
            "family_timeline": "家庭与婚姻期待",
            "family_vision": "家庭愿景",
            "trait_similarity": "特质相似",
            "relationship_goal": "关系目标",
            "relationship_goals": "关系目标",
            "relationship_vision": "理想关系",
            "emotional_availability": "情感投入",
            "work_identity": "工作与日常",
            "self_awareness": "自我认识",
            "ideal_partner": "理想对象",
            "partner": "理想对象",
            "attraction": "双向吸引",
            "completeness": "档案完整度",
            "location": "偏好城市",
        ]
        return map[normalized] ?? humanizeKey(normalized)
    }

    // MARK: - Trait values (enum-like English → Chinese)

    static func traitValue(_ raw: String, forKey key: String? = nil) -> String {
        let text = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return text }
        let lower = text.lowercased()

        if let key {
            let keyLower = key.lowercased()
            if let byKey = valueMaps[keyLower]?[lower] {
                return byKey
            }
            // Alias keys share maps
            if keyLower.contains("attachment"), let v = valueMaps["attachment_style"]?[lower] {
                return v
            }
            if keyLower.contains("communication"), let v = valueMaps["communication_style"]?[lower] {
                return v
            }
            if keyLower.contains("love_language"), let v = valueMaps["love_language"]?[lower] {
                return v
            }
            if keyLower.contains("conflict"), let v = valueMaps["conflict_style"]?[lower] {
                return v
            }
            if keyLower.contains("lifestyle"), let v = valueMaps["lifestyle"]?[lower] {
                return v
            }
            if keyLower.contains("financial"), let v = valueMaps["financial_attitude"]?[lower] {
                return v
            }
        }

        for map in valueMaps.values {
            if let v = map[lower] { return v }
        }
        return text
    }

    private static let valueMaps: [String: [String: String]] = [
        "attachment_style": [
            "secure": "安全型依恋",
            "anxious": "焦虑型依恋",
            "avoidant": "回避型依恋",
            "disorganized": "混乱型依恋",
        ],
        "communication_style": [
            "direct": "直接沟通",
            "indirect": "含蓄表达",
            "expressive": "表达型",
            "reserved": "内敛型",
        ],
        "love_language": [
            "words": "言语肯定",
            "acts": "行动支持",
            "gifts": "礼物表达",
            "time": "高质量陪伴",
            "touch": "身体接触",
        ],
        "conflict_style": [
            "collaborative": "协作解决",
            "avoidant": "回避冲突",
            "competitive": "竞争型",
            "accommodating": "顺应型",
            "direct": "直接表达",
            "indirect": "间接表达",
            "expressive": "情感外露",
            "reserved": "内敛克制",
        ],
        "lifestyle": [
            "adventurous": "探险型",
            "homebody": "居家型",
            "balanced": "平衡型",
            "social": "社交型",
        ],
        "financial_attitude": [
            "balanced": "收支平衡",
            "saver": "偏储蓄",
            "risk_taker": "偏进取",
            "spender": "偏消费",
        ],
    ]

    // MARK: - Match / verify status badges

    static func matchStatus(_ status: String) -> String {
        switch status.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "heartbeat": return "心动"
        case "mutual": return "双向确认"
        case "pending": return "待确认"
        case "closed": return "已结束"
        case "declined", "rejected": return "已婉拒"
        default: return status.isEmpty ? "未知状态" : status
        }
    }

    static func verifyStatus(_ status: String) -> String {
        switch status.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "approved", "verified": return "已通过"
        case "pending": return "审核中"
        case "rejected": return "未通过"
        case "missing", "unverified", "": return "未上传"
        default: return status
        }
    }

    // MARK: - Location (demo seed used to store English city labels)

    static func location(_ raw: String) -> String {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return trimmed }
        let map: [String: String] = [
            "Shanghai, CN": "上海", "Shanghai": "上海",
            "Beijing, CN": "北京", "Beijing": "北京",
            "Guangzhou, CN": "广州", "Guangzhou": "广州",
            "Shenzhen, CN": "深圳", "Shenzhen": "深圳",
            "Chengdu, CN": "成都", "Chengdu": "成都",
            "Hangzhou, CN": "杭州", "Hangzhou": "杭州",
            "Nanjing, CN": "南京", "Nanjing": "南京",
            "Wuhan, CN": "武汉", "Wuhan": "武汉",
            "Xi'an, CN": "西安", "Xi'an": "西安", "Xian, CN": "西安", "Xian": "西安",
            "Chongqing, CN": "重庆", "Chongqing": "重庆",
            "Suzhou, CN": "苏州", "Suzhou": "苏州",
            "Xiamen, CN": "厦门", "Xiamen": "厦门",
            "Changsha, CN": "长沙", "Changsha": "长沙",
            "Qingdao, CN": "青岛", "Qingdao": "青岛",
            "Dalian, CN": "大连", "Dalian": "大连",
            "Tianjin, CN": "天津", "Tianjin": "天津",
            "Dongguan, CN": "东莞", "Dongguan": "东莞",
            "Shenyang, CN": "沈阳", "Shenyang": "沈阳",
        ]
        if let mapped = map[trimmed] { return mapped }
        if trimmed.hasSuffix(", CN") {
            let city = String(trimmed.dropLast(4)).trimmingCharacters(in: .whitespaces)
            return map[city] ?? city
        }
        return trimmed
    }

    /// Display helper for match card reasons. Localizes legacy English stubs that
    /// may still sit in DB/cache until the next regenerate/seed.
    static func matchReason(_ raw: String?) -> String? {
        guard let raw else { return nil }
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        if trimmed.hasPrefix("Overall compatibility") {
            return localizeLegacyEnglishReason(trimmed)
        }
        return trimmed
    }

    private static func localizeLegacyEnglishReason(_ raw: String) -> String {
        // "Overall compatibility 0.85; strongest alignment in attachment (0.90), communication (0.82)."
        var scorePct: Int?
        if let scoreRange = raw.range(of: #"Overall compatibility\s+([0-9]*\.?[0-9]+)"#, options: .regularExpression) {
            let token = String(raw[scoreRange])
                .replacingOccurrences(of: "Overall compatibility", with: "")
                .trimmingCharacters(in: .whitespaces)
            if let score = Double(token) {
                scorePct = Int(round(max(0, min(score, 1)) * 100))
            }
        }
        var factors: [String] = []
        let pattern = #"([a-zA-Z_]+)\s*\(([0-9]*\.?[0-9]+)\)"#
        if let regex = try? NSRegularExpression(pattern: pattern) {
            let ns = raw as NSString
            let matches = regex.matches(in: raw, range: NSRange(location: 0, length: ns.length))
            for match in matches.prefix(3) {
                guard match.numberOfRanges >= 3,
                      let keyRange = Range(match.range(at: 1), in: raw),
                      let valRange = Range(match.range(at: 2), in: raw),
                      let val = Double(raw[valRange]) else { continue }
                let key = String(raw[keyRange])
                let pct = Int(round(max(0, min(val, 1)) * 100))
                factors.append("\(scoreBreakdown(key)) \(pct)%")
            }
        }
        let pctText = scorePct.map { "\($0)" } ?? "—"
        if factors.isEmpty {
            return "规则估算：契合度约 \(pctText)%。"
        }
        return "规则估算：契合度约 \(pctText)%，较强维度为\(factors.joined(separator: "、"))。"
    }

    // MARK: - Score breakdown / rule checks

    static func scoreBreakdown(_ key: String) -> String {
        let normalized = key.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let map: [String: String] = [
            "attachment": "依恋",
            "attachment_style": "依恋风格",
            "values": "价值观",
            "value_alignment": "价值观",
            "communication": "沟通",
            "communication_style": "沟通方式",
            "lifestyle": "生活方式",
            "lifestyle_fit": "生活方式",
            "lifestyle_values": "生活方式",
            "family": "家庭观",
            "family_timeline": "家庭规划",
            "family_vision": "家庭愿景",
            "trait_similarity": "特质相似",
            "relationship_goal": "关系目标",
            "relationship_goals": "关系目标",
            "conflict": "冲突处理",
            "conflict_approach": "冲突处理",
            "conflict_style": "冲突处理",
            "love_language": "爱的语言",
            "extroversion": "外向度",
            "marriage_priority": "婚恋优先级",
            "financial": "金钱观",
            "financial_attitude": "金钱观",
            "openness": "开放程度",
            "emotional_availability": "情感投入",
            "attraction": "双向吸引",
            "completeness": "档案完整度",
            "location": "偏好城市",
        ]
        return map[normalized] ?? traitKey(normalized)
    }

    static func ruleCheck(_ key: String) -> String {
        switch key.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "score_threshold", "score_gt_0_80": return "匹配分达标（≥80%）"
        case "both_active", "both_users_active": return "双方档案已激活"
        case "mutual_interested": return "双方已互感兴趣"
        case "stage_ready", "status_allows_heartbeat": return "阶段允许心动"
        case "single_heartbeat_slot": return "当前无其他心动对象"
        default: return humanizeKey(key)
        }
    }

    static func onboardingStage(_ stage: String?) -> String {
        switch (stage ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "traits_extracted": return "特质已提炼"
        case "active": return "档案已建立"
        case "completed", "confirmed": return "档案已确认"
        case "init", "": return "尚未建立档案"
        default: return "档案进行中"
        }
    }

    /// Last-resort: snake_case → Chinese tokens; never leave raw Latin chips.
    private static func humanizeKey(_ key: String) -> String {
        let trimmed = key.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return "未知" }
        if trimmed.contains("_") {
            let parts = trimmed
                .split(separator: "_")
                .map { part -> String in
                    let s = String(part)
                    let mapped = traitKey(s)
                    return mapped == s ? "其他" : mapped
                }
            let joined = parts.joined(separator: "·")
            return joined.contains(where: { $0.isASCII && $0.isLetter }) ? "其他特质" : joined
        }
        // Unknown Latin-only key
        if trimmed.unicodeScalars.allSatisfy({ CharacterSet.alphanumerics.contains($0) || $0 == "-" || $0 == "_" }) {
            return "其他特质"
        }
        return trimmed
    }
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
        let value = trait.traitText.map { DisplayLabels.traitValue($0, forKey: trait.traitKey) }
            ?? translatedValue(for: trait)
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
        return DisplayLabels.traitValue(text, forKey: trait.traitKey)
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
    return DisplayLabels.traitKey(trait.traitKey)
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
