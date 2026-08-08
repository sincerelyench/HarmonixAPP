import SwiftUI
import UIKit

/// Chat composer `UITextField` that only treats Return as send when IME composition
/// is finished (`markedTextRange == nil`).
///
/// SwiftUI `TextField` + `.onSubmit` / `.submitLabel(.send)` steals Return during
/// Chinese Pinyin candidate confirmation, which breaks composition or sends
/// incomplete latin text. Prefer this for chat composers; the send button remains
/// the primary path and always works.
struct IMESafeChatTextField: UIViewRepresentable {
    @Binding var text: String
    var placeholder: String
    var isFocused: FocusState<Bool>.Binding
    var fontSize: CGFloat = 17
    var fontWeight: UIFont.Weight = .medium
    var isSubmitEnabled: Bool = true
    var onSubmit: () -> Void

    func makeUIView(context: Context) -> UITextField {
        let field = UITextField()
        field.delegate = context.coordinator
        field.borderStyle = .none
        field.backgroundColor = .clear
        field.returnKeyType = .send
        field.autocorrectionType = .default
        field.autocapitalizationType = .sentences
        field.setContentHuggingPriority(.defaultLow, for: .horizontal)
        field.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        field.addTarget(
            context.coordinator,
            action: #selector(Coordinator.textChanged(_:)),
            for: .editingChanged
        )
        return field
    }

    func updateUIView(_ field: UITextField, context: Context) {
        context.coordinator.parent = self
        field.font = .systemFont(ofSize: fontSize, weight: fontWeight)
        field.textColor = UIColor(HXColor.textPrimary)
        field.tintColor = UIColor(HXColor.accent)
        field.attributedPlaceholder = NSAttributedString(
            string: placeholder,
            attributes: [
                .foregroundColor: UIColor(HXColor.textTertiary),
                .font: UIFont.systemFont(ofSize: fontSize, weight: fontWeight),
            ]
        )

        // Do not overwrite while IME has marked (composing) text.
        if field.markedTextRange == nil, field.text != text {
            field.text = text
        }

        if isFocused.wrappedValue {
            if !field.isFirstResponder {
                field.becomeFirstResponder()
            }
        } else if field.isFirstResponder {
            field.resignFirstResponder()
        }
    }

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    final class Coordinator: NSObject, UITextFieldDelegate {
        var parent: IMESafeChatTextField

        init(_ parent: IMESafeChatTextField) {
            self.parent = parent
        }

        @objc func textChanged(_ field: UITextField) {
            let value = field.text ?? ""
            if parent.text != value {
                parent.text = value
            }
        }

        func textFieldDidBeginEditing(_ textField: UITextField) {
            if !parent.isFocused.wrappedValue {
                parent.isFocused.wrappedValue = true
            }
        }

        func textFieldDidEndEditing(_ textField: UITextField) {
            if parent.isFocused.wrappedValue {
                parent.isFocused.wrappedValue = false
            }
        }

        func textFieldShouldReturn(_ textField: UITextField) -> Bool {
            // During Chinese/Japanese composition, Return confirms the candidate —
            // never treat that as send.
            guard textField.markedTextRange == nil else { return false }
            guard parent.isSubmitEnabled else { return false }
            let trimmed = (textField.text ?? "")
                .trimmingCharacters(in: .whitespacesAndNewlines)
            guard !trimmed.isEmpty else { return false }
            parent.onSubmit()
            return false
        }
    }
}
