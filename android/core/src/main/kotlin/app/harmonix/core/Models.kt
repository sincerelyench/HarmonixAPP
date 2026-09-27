package app.harmonix.core

data class LoginResult(
    val accessToken: String,
    val userId: Int,
    val isNewUser: Boolean,
)

data class UserMe(
    val id: Int,
    val nickname: String?,
    val gender: String?,
    val age: Int?,
    val location: String?,
    val onboardingStage: String,
)

data class ChatTurn(val role: String, val content: String)

data class OnboardState(
    val sessionId: String,
    val opening: String,
    val covered: List<String>,
    val canExtract: Boolean,
    val history: List<ChatTurn>,
)

data class MatchRow(
    val id: Int,
    val candidateUserId: Int,
    val score: Double?,
    val status: String,
    val reason: String?,
    val nickname: String?,
    val age: Int?,
    val location: String?,
    val photoUrl: String?,
    val photoUnlocked: Boolean,
    val confirmedByMe: Boolean,
    val declinedByMe: Boolean,
)

data class InterestRow(
    val matchId: Int,
    val peerUserId: Int,
    val status: String,
    val reason: String?,
    val nickname: String?,
    val location: String?,
    val otherConfirmed: Boolean = false,
)

data class HeartbeatPeer(
    val matchId: Int,
    val peerUserId: Int,
    val nickname: String?,
    val lastMessage: String?,
)

data class HeartbeatMsg(
    val id: Int,
    val senderUserId: Int,
    val content: String,
)

data class IdealProfile(
    val description: String,
    val tags: List<String>,
    val personalityText: String,
    val photoUrl: String?,
    val ready: Boolean,
    val idealPartner: List<String>,
    val priorities: List<String>,
    val suggestedDescription: String,
    val suggestedTags: List<String>,
    val suggestedPersonality: String,
) {
    val portraitLine: String get() = Product.portraitLine(idealPartner, priorities)
    val hasPortrait: Boolean get() = Product.hasIdealPortrait(idealPartner)
}

data class IdealSession(
    val sessionId: String,
    val history: List<ChatTurn>,
    val opening: String?,
    val ready: Boolean,
    val photoUrl: String?,
)

data class PlanTask(
    val id: String,
    val title: String,
    val detail: String?,
    val status: String,
)

data class PlanSession(
    val sessionId: String,
    val phase: String,
    val rationale: String?,
    val howTo: String?,
    val outcomes: List<String>,
    val planItems: List<String>,
    val tasks: List<PlanTask>,
    val todayTasks: List<PlanTask>,
    val dailyBrief: String?,
    val history: List<ChatTurn>,
    val opening: String?,
    val progressDone: Int,
    val progressTotal: Int,
)

data class BillingSnapshot(
    val paymentLabel: String,
    val hasCoverage: Boolean,
    val planTitle: String?,
    val refundPromise: Boolean,
    val perActionYuan: Double,
)

data class DecisionView(
    val matchId: Int,
    val status: String,
    val eligible: Boolean,
    val why: String,
)

class ApiException(
    val status: Int,
    val code: String?,
    message: String,
) : Exception(message)
