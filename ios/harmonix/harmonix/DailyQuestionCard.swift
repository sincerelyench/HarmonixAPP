import SwiftUI

/// A compact "daily reflection" card shown in the AI tab. It surfaces today's
/// question, lets the user write an answer, and shows a short LLM reflection
/// once answered. Fully self-contained: it manages its own load/answer state and
/// degrades quietly (renders nothing) when the question can't be loaded.
struct DailyQuestionCard: View {
    @Bindable var store: AppStore

    @State private var question: DailyQuestionResponse?
    @State private var isLoading = false
    @State private var isExpanded = false
    @State private var answerDraft = ""
    @State private var isSubmitting = false
    @State private var reflection: String?
    @FocusState private var answerFocused: Bool

    var body: some View {
        Group {
            if let question {
                content(question)
            } else if isLoading {
                ProgressView()
                    .tint(HXColor.accent)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, HXSpacing.md)
            }
        }
        .task { await load() }
    }

    private func content(_ question: DailyQuestionResponse) -> some View {
        VStack(alignment: .leading, spacing: HXSpacing.md) {
            HStack(spacing: HXSpacing.sm) {
                Image(systemName: "sun.max.fill")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(HXColor.accentSecondary)
                Text("每日一题")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(HXColor.textSecondary)
                Spacer()
                if question.answered || reflection != nil {
                    Text("已回答")
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(HXColor.success)
                }
            }

            Text(question.question)
                .font(.headline)
                .foregroundStyle(HXColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)

            if let reflection {
                reflectionView(reflection)
            } else if let existing = question.userAnswer, question.answered {
                answeredView(existing)
            } else if isExpanded {
                answerEditor(question)
            } else {
                Button {
                    isExpanded = true
                    answerFocused = true
                } label: {
                    Text("写下我的回答")
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(HXSecondaryButtonStyle())
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(HXSpacing.lg)
        .background(HXColor.cardBackground, in: RoundedRectangle(cornerRadius: HXRadius.cardLarge, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: HXRadius.cardLarge, style: .continuous)
                .stroke(HXColor.cardStroke, lineWidth: 1)
        )
    }

    private func answerEditor(_ question: DailyQuestionResponse) -> some View {
        VStack(alignment: .leading, spacing: HXSpacing.sm) {
            TextField("说说你的想法…", text: $answerDraft, axis: .vertical)
                .lineLimit(2 ... 5)
                .font(.subheadline)
                .focused($answerFocused)
                .padding(HXSpacing.md)
                .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 12, style: .continuous))

            Button {
                Task { await submit() }
            } label: {
                if isSubmitting {
                    ProgressView().tint(.white).frame(maxWidth: .infinity)
                } else {
                    Text("提交").frame(maxWidth: .infinity)
                }
            }
            .buttonStyle(HXPrimaryButtonStyle())
            .disabled(isSubmitting || answerDraft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
        }
    }

    private func answeredView(_ answer: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("你的回答")
                .font(.caption2.weight(.semibold))
                .foregroundStyle(HXColor.textTertiary)
            Text(answer)
                .font(.subheadline)
                .foregroundStyle(HXColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(HXSpacing.md)
        .background(HXColor.cardBackgroundMuted, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
    }

    private func reflectionView(_ reflection: String) -> some View {
        VStack(alignment: .leading, spacing: HXSpacing.sm) {
            if !answerDraft.isEmpty {
                answeredView(answerDraft)
            }
            HStack(alignment: .top, spacing: HXSpacing.sm) {
                Image(systemName: "sparkles")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(HXColor.accent)
                Text(reflection)
                    .font(.subheadline)
                    .foregroundStyle(HXColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(HXSpacing.md)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(HXColor.accentSoftFill, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
        }
    }

    // MARK: - Actions

    private func load() async {
        guard question == nil, !isLoading else { return }
        isLoading = true
        defer { isLoading = false }
        // Non-critical surface: stay silent if it fails.
        question = try? await store.aiService.dailyQuestion()
    }

    private func submit() async {
        let trimmed = answerDraft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, !isSubmitting else { return }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            let response = try await store.aiService.answerDailyQuestion(trimmed)
            answerDraft = trimmed
            reflection = response.reflection
            answerFocused = false
            isExpanded = false
        } catch {
            store.errorMessage = error.localizedDescription
        }
    }
}
