import XCTest

@testable import harmonix

final class TraitHelpersTests: XCTestCase {
    func testBuildStructuredReviewSectionsMapsTraitsIntoFourReviewPanels() {
        let traits = [
            UserTraitItem(traitKey: "extroversion", traitValue: 0.8, traitText: nil, confidence: 0.9),
            UserTraitItem(traitKey: "ideal_partner_style", traitValue: nil, traitText: "真诚可靠", confidence: 0.8),
            UserTraitItem(traitKey: "marriage_priority", traitValue: 0.9, traitText: nil, confidence: 0.95),
            UserTraitItem(traitKey: "conflict_pattern", traitValue: nil, traitText: "遇到冲突时容易先压抑自己", confidence: 0.7),
        ]

        let sections = buildStructuredReviewSections(from: traits)

        XCTAssertEqual(sections.map { $0.id }, [
            "self_profile",
            "ideal_partner_profile",
            "relationship_priorities",
            "growth_plan",
        ])
        XCTAssertEqual(sections[0].tags, ["外向开朗"])
        XCTAssertEqual(sections[1].tags, ["真诚可靠"])
        XCTAssertEqual(sections[2].tags, ["结婚意愿强烈"])
        XCTAssertEqual(sections[3].tags, ["遇到冲突时容易先压抑自己"])
    }
}
