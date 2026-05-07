import Foundation

struct VoiceToneOption: Identifiable, Hashable, Codable {
    let id: String
    let displayName: String
    let description: String

    static let available: [VoiceToneOption] = [
        VoiceToneOption(
            id: "zh_female_vv_jupiter_bigtts",
            displayName: "vv",
            description: "活泼灵动的女声"
        ),
        VoiceToneOption(
            id: "zh_female_xiaohe_jupiter_bigtts",
            displayName: "小荷",
            description: "甜美活泼的女声"
        ),
        VoiceToneOption(
            id: "zh_male_yunzhou_jupiter_bigtts",
            displayName: "云舟",
            description: "清爽沉稳的男声"
        ),
        VoiceToneOption(
            id: "zh_male_xiaotian_jupiter_bigtts",
            displayName: "小天",
            description: "清爽磁性的男声"
        ),
    ]

    static let `default`: VoiceToneOption = available[0]
}
