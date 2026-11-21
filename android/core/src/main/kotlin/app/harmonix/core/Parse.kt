package app.harmonix.core

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

val apiJson = Json { ignoreUnknownKeys = true; isLenient = true }

fun parseJson(raw: String): JsonElement = apiJson.parseToJsonElement(raw)

fun JsonElement?.asObject(): JsonObject? = this as? JsonObject

fun JsonElement?.asText(): String? {
    val p = this as? JsonPrimitive ?: return null
    if (p is JsonNull) return null
    return p.content
}

fun JsonObject.text(key: String): String? = this[key].asText()?.takeIf { it.isNotBlank() }

fun JsonObject.int(key: String): Int? = this[key].asText()?.toDoubleOrNull()?.toInt()

fun JsonObject.dbl(key: String): Double? = this[key].asText()?.toDoubleOrNull()

fun JsonObject.bool(key: String, default: Boolean = false): Boolean =
    this[key].asText()?.toBooleanStrictOrNull() ?: default

fun JsonObject.obj(key: String): JsonObject? = this[key] as? JsonObject

fun JsonObject.arr(key: String): List<JsonElement> = (this[key] as? JsonArray)?.toList().orEmpty()

fun JsonObject.strings(key: String): List<String> =
    arr(key).mapNotNull { it.asText() }.filter { it.isNotBlank() }

fun apiErrorMessage(status: Int, body: String): Pair<String?, String> {
    val fallback = if (status in 500..599) "服务暂时不可用，请稍后重试" else "请求失败（$status）"
    val root = try {
        parseJson(body).asObject()
    } catch (_: Exception) {
        null
    } ?: return null to fallback
    val detail = root["detail"]
    val obj = detail.asObject() ?: root
    if (detail is JsonArray) {
        val first = detail.firstOrNull().asObject()
        val msg = first?.text("msg") ?: first?.text("message") ?: fallback
        return null to msg
    }
    if (detail is JsonPrimitive && detail !is JsonNull) {
        return null to detail.content
    }
    val code = obj.text("code")
    val message = obj.text("message") ?: fallback
    return code to message
}

private fun profileOf(obj: JsonObject?): Triple<String?, Int?, String?> {
    if (obj == null) return Triple(null, null, null)
    return Triple(obj.text("nickname"), obj.int("age"), obj.text("location"))
}

private fun turns(arr: List<JsonElement>): List<ChatTurn> =
    arr.mapNotNull { el ->
        val o = el.asObject() ?: return@mapNotNull null
        val role = o.text("role") ?: return@mapNotNull null
        val content = o.text("content") ?: return@mapNotNull null
        ChatTurn(role, content)
    }

fun parseLogin(raw: String): LoginResult {
    val o = parseJson(raw).asObject() ?: error("登录返回异常")
    return LoginResult(
        accessToken = o.text("access_token") ?: error("登录返回异常"),
        userId = o.int("user_id") ?: error("登录返回异常"),
        isNewUser = o.bool("is_new_user"),
    )
}

fun parseMe(raw: String): UserMe {
    val o = parseJson(raw).asObject() ?: error("用户资料返回异常")
    return UserMe(
        id = o.int("id") ?: 0,
        nickname = o.text("nickname"),
        gender = o.text("gender"),
        age = o.int("age"),
        location = o.text("location"),
        onboardingStage = o.text("onboarding_stage").orEmpty(),
    )
}

fun parseOnboard(raw: String): OnboardState {
    val o = parseJson(raw).asObject() ?: error("档案会话返回异常")
    return OnboardState(
        sessionId = o.text("session_id").orEmpty(),
        opening = o.text("opening_message").orEmpty(),
        covered = o.strings("covered_topics"),
        canExtract = o.bool("can_extract"),
        history = turns(o.arr("history")),
    )
}

private fun matchRow(o: JsonObject): MatchRow {
    val profile = profileOf(o.obj("profile"))
    val unlocked = o.bool("photo_unlocked")
    return MatchRow(
        id = o.int("id") ?: 0,
        candidateUserId = o.int("candidate_user_id") ?: 0,
        score = o.dbl("score"),
        status = o.text("status").orEmpty(),
        reason = o.text("ai_reason_text"),
        nickname = profile.first,
        age = profile.second,
        location = profile.third,
        photoUrl = if (unlocked) o.obj("profile")?.text("photo_url") else null,
        photoUnlocked = unlocked,
        confirmedByMe = o.bool("confirmed_by_me"),
        declinedByMe = o.bool("declined_by_me"),
    )
}

fun parseMatches(raw: String): List<MatchRow> {
    val o = parseJson(raw).asObject() ?: return emptyList()
    return o.arr("matches").mapNotNull { it.asObject()?.let(::matchRow) }
}

fun parseExpressed(raw: String): List<InterestRow> {
    val o = parseJson(raw).asObject() ?: return emptyList()
    return o.arr("expressed").mapNotNull { el ->
        val row = el.asObject() ?: return@mapNotNull null
        val profile = profileOf(row.obj("profile"))
        InterestRow(
            matchId = row.int("match_id") ?: return@mapNotNull null,
            peerUserId = row.int("target_user_id") ?: 0,
            status = row.text("status").orEmpty(),
            reason = row.text("ai_reason_text"),
            nickname = profile.first,
            location = profile.third,
            otherConfirmed = row.bool("other_confirmed"),
        )
    }
}

fun parseReceived(raw: String): List<InterestRow> {
    val o = parseJson(raw).asObject() ?: return emptyList()
    return o.arr("received").mapNotNull { el ->
        val row = el.asObject() ?: return@mapNotNull null
        val profile = profileOf(row.obj("profile"))
        InterestRow(
            matchId = row.int("match_id") ?: return@mapNotNull null,
            peerUserId = row.int("requester_user_id") ?: 0,
            status = row.text("status").orEmpty(),
            reason = row.text("ai_reason_text"),
            nickname = profile.first,
            location = profile.third,
        )
    }
}

fun parseHeartbeatPeers(raw: String): List<HeartbeatPeer> {
    val o = parseJson(raw).asObject() ?: return emptyList()
    return o.arr("matches").mapNotNull { el ->
        val row = el.asObject() ?: return@mapNotNull null
        HeartbeatPeer(
            matchId = row.int("match_id") ?: return@mapNotNull null,
            peerUserId = row.int("peer_user_id") ?: 0,
            nickname = row.text("peer_nickname"),
            lastMessage = row.text("last_message"),
        )
    }
}

fun parseHeartbeatMessages(raw: String): List<HeartbeatMsg> {
    val o = parseJson(raw).asObject() ?: return emptyList()
    return o.arr("messages").mapNotNull { el ->
        val row = el.asObject() ?: return@mapNotNull null
        HeartbeatMsg(
            id = row.int("id") ?: return@mapNotNull null,
            senderUserId = row.int("sender_user_id") ?: 0,
            content = row.text("content").orEmpty(),
        )
    }
}

fun parseIdealProfile(raw: String): IdealProfile {
    val o = parseJson(raw).asObject() ?: error("理想对象档案返回异常")
    val portrait = o.obj("portrait")
    return IdealProfile(
        description = o.text("description").orEmpty(),
        tags = o.strings("personality_tags"),
        personalityText = o.text("personality_text").orEmpty(),
        photoUrl = o.text("photo_url"),
        ready = o.bool("ready"),
        idealPartner = portrait?.strings("ideal_partner_profile").orEmpty(),
        priorities = portrait?.strings("relationship_priorities").orEmpty(),
        suggestedDescription = o.text("suggested_description").orEmpty(),
        suggestedTags = o.strings("suggested_personality_tags"),
        suggestedPersonality = o.text("suggested_personality_text").orEmpty(),
    )
}

fun parseIdealSession(raw: String): IdealSession {
    val o = parseJson(raw).asObject() ?: error("理想对象会话返回异常")
    return IdealSession(
        sessionId = o.text("session_id").orEmpty(),
        history = turns(o.arr("history")),
        opening = o.text("opening_message"),
        ready = o.bool("profile_ready"),
        photoUrl = o.text("photo_url"),
    )
}

private fun tasks(arr: List<JsonElement>): List<PlanTask> =
    arr.mapNotNull { el ->
        val o = el.asObject() ?: return@mapNotNull null
        PlanTask(
            id = o.text("id") ?: return@mapNotNull null,
            title = o.text("title").orEmpty(),
            detail = o.text("detail"),
            status = o.text("status") ?: "pending",
        )
    }

fun parsePlan(raw: String): PlanSession {
    val o = parseJson(raw).asObject() ?: error("提升计划返回异常")
    val progress = o.obj("progress")
    return PlanSession(
        sessionId = o.text("session_id").orEmpty(),
        phase = o.text("phase") ?: "discover",
        rationale = o.text("rationale"),
        howTo = o.text("how_to_execute"),
        outcomes = o.strings("expected_outcomes"),
        planItems = o.strings("plan_items"),
        tasks = tasks(o.arr("tasks")),
        todayTasks = tasks(o.arr("today_tasks")),
        dailyBrief = o.text("daily_brief"),
        history = turns(o.arr("history")),
        opening = o.text("opening_message"),
        progressDone = progress?.int("done") ?: 0,
        progressTotal = progress?.int("total") ?: 0,
    )
}

fun parseBilling(raw: String): BillingSnapshot {
    val o = parseJson(raw).asObject() ?: error("套餐状态返回异常")
    return BillingSnapshot(
        paymentLabel = o.text("payment_label") ?: "演示支付",
        hasCoverage = o.bool("has_active_coverage"),
        planTitle = o.text("active_plan_title"),
        refundPromise = o.bool("refund_promise"),
        perActionYuan = o.dbl("per_action_price_yuan") ?: 10.0,
    )
}

fun parseDecision(raw: String): DecisionView {
    val o = parseJson(raw).asObject() ?: error("决策返回异常")
    val why = o.obj("explanation")?.text("why_compatible").orEmpty()
    return DecisionView(
        matchId = o.int("match_id") ?: 0,
        status = o.text("status").orEmpty(),
        eligible = o.bool("eligible_for_heartbeat"),
        why = why,
    )
}

fun visibleHistory(history: List<ChatTurn>, opening: String?): List<ChatTurn> {
    if (history.isNotEmpty()) return history.filter { it.content.isNotBlank() }
    val open = opening?.takeIf { it.isNotBlank() } ?: return emptyList()
    return listOf(ChatTurn("assistant", open))
}
