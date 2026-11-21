package app.harmonix.core

import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.nio.charset.StandardCharsets

class HarmonixApi(
    private val baseUrl: () -> String,
    private val token: () -> String?,
) {
    fun login(code: String): LoginResult =
        parseLogin(json("POST", "auth/wx_login", buildJsonObject { put("code", code) }, auth = false))

    fun me(): UserMe = parseMe(json("GET", "user/me"))

    fun patchMe(nickname: String, gender: String, age: Int, advanceIntro: Boolean): UserMe =
        parseMe(
            json(
                "PATCH",
                "user/me",
                buildJsonObject {
                    put("nickname", nickname)
                    put("gender", gender)
                    put("age", age)
                    if (advanceIntro) put("onboarding_stage", "intro_seen")
                },
            ),
        )

    fun onboardSession(): OnboardState = parseOnboard(json("GET", "user/onboard-session"))

    fun extract(sessionId: String?, historyText: String): String =
        json(
            "POST",
            "user/onboard",
            buildJsonObject {
                put("chat_history", historyText)
                if (!sessionId.isNullOrBlank()) put("session_id", sessionId)
            },
        )

    fun matches(): List<MatchRow> = parseMatches(json("GET", "match/"))

    fun expressed(): List<InterestRow> = parseExpressed(json("GET", "match/expressed-interests"))

    fun received(): List<InterestRow> = parseReceived(json("GET", "match/received-interests"))

    fun confirmMatch(matchId: Int): String = json("POST", "match/$matchId/confirm")

    fun declineMatch(matchId: Int): String = json("POST", "match/$matchId/decline")

    fun feedback(matchId: Int, text: String): String =
        json(
            "POST",
            "match/$matchId/feedback",
            buildJsonObject { put("feedback_text", text) },
        )

    fun billing(): BillingSnapshot = parseBilling(json("GET", "match/billing/status"))

    fun purchasePlan(planCode: String): String =
        json(
            "POST",
            "match/billing/purchase-plan",
            buildJsonObject {
                put("plan_code", planCode)
                put("confirm", true)
            },
        )

    fun unlockPhoto(candidateUserId: Int): String =
        json(
            "POST",
            "match/billing/purchase-action",
            buildJsonObject {
                put("action", "unlock_photo")
                put("confirm", true)
                put("candidate_user_id", candidateUserId)
            },
        )

    fun decision(matchId: Int): DecisionView = parseDecision(json("GET", "decision/$matchId"))

    fun heartbeat(matchId: Int): String = json("POST", "decision/$matchId/heartbeat")

    fun heartbeatPeers(): List<HeartbeatPeer> = parseHeartbeatPeers(json("GET", "heartbeat/matches"))

    fun heartbeatMessages(matchId: Int): List<HeartbeatMsg> =
        parseHeartbeatMessages(json("GET", "heartbeat/$matchId/messages"))

    fun sendHeartbeat(matchId: Int, content: String): String =
        json(
            "POST",
            "heartbeat/$matchId/messages",
            buildJsonObject { put("content", content) },
        )

    fun suggestHeartbeat(matchId: Int, intent: String): String {
        val raw = json(
            "POST",
            "heartbeat/$matchId/ai-suggestions",
            buildJsonObject { put("intent", intent) },
        )
        return parseJson(raw).asObject()?.text("suggestion").orEmpty()
    }

    fun idealProfile(): IdealProfile = parseIdealProfile(json("GET", "ideal-girlfriend/profile"))

    fun saveIdeal(
        description: String,
        tags: List<String>,
        personality: String,
        photoUrl: String?,
        applyPortrait: Boolean,
    ): IdealProfile {
        val body = buildJsonObject {
            put("description", description)
            put("personality_text", personality)
            put("apply_portrait", applyPortrait)
            if (photoUrl != null) put("photo_url", photoUrl)
            put(
                "personality_tags",
                kotlinx.serialization.json.JsonArray(tags.map { kotlinx.serialization.json.JsonPrimitive(it) }),
            )
        }
        return parseIdealProfile(json("PUT", "ideal-girlfriend/profile", body))
    }

    fun idealSession(): IdealSession = parseIdealSession(json("GET", "ideal-girlfriend/session"))

    fun uploadIdealPhoto(filename: String, mime: String, bytes: ByteArray): IdealProfile {
        val raw = upload("ideal-girlfriend/photo", filename, mime, bytes)
        val profile = parseJson(raw).asObject()?.obj("profile")
            ?: return parseIdealProfile(raw)
        return parseIdealProfile(profile.toString())
    }

    fun deleteIdealPhoto(): IdealProfile = parseIdealProfile(json("DELETE", "ideal-girlfriend/photo"))

    fun planSession(): PlanSession = parsePlan(json("GET", "improvement/session"))

    fun draftPlan(sessionId: String): PlanSession =
        parsePlan(
            json(
                "POST",
                "improvement/draft",
                buildJsonObject {
                    put("session_id", sessionId)
                    put("force", false)
                },
            ),
        )

    fun confirmPlan(sessionId: String): String =
        json(
            "POST",
            "improvement/confirm",
            buildJsonObject { put("session_id", sessionId) },
        )

    fun updateTask(sessionId: String, taskId: String, status: String): String =
        json(
            "PATCH",
            "improvement/tasks/$taskId",
            buildJsonObject {
                put("session_id", sessionId)
                put("status", status)
            },
        )

    fun transcribe(wav: ByteArray): String {
        val raw = upload("ai/speech-to-text", "speech.wav", "audio/wav", wav)
        return parseJson(raw).asObject()?.text("text").orEmpty()
    }

    data class SaucEndpoint(
        val sessionId: String,
        val wsUrl: String,
        val apiKey: String,
        val resourceId: String,
    )

    /** Streaming ASR credentials. `listening_record` selects SAUC, not realtime dialog. */
    fun bootstrapSauc(sessionId: String?): SaucEndpoint {
        val raw = json(
            "POST",
            "voice/session/bootstrap",
            buildJsonObject {
                if (!sessionId.isNullOrBlank()) put("session_id", sessionId)
                put("mode", "listening_record")
                put("provider", "doubao-realtime")
            },
        )
        val root = parseJson(raw).asObject() ?: error("流式语音暂时不可用")
        val provider = root.obj("provider_session") ?: error("流式语音暂时不可用")
        return SaucEndpoint(
            sessionId = root.text("session_id").orEmpty(),
            wsUrl = provider.text("ws_url").orEmpty(),
            apiKey = provider.text("api_key").orEmpty(),
            resourceId = provider.text("resource_id").orEmpty(),
        )
    }

    fun openVoice(mode: String): String {
        val raw = json(
            "POST",
            "voice/session/open",
            buildJsonObject {
                put("mode", mode)
                put("provider", "android-speech")
            },
        )
        return parseJson(raw).asObject()?.text("session_id").orEmpty()
    }

    fun stream(path: String, body: JsonObject, onEvent: (SseEvent) -> Unit) {
        val conn = open("POST", path, body.toString(), stream = true)
        try {
            val status = conn.responseCode
            if (status !in 200..299) {
                val err = conn.errorStream?.readText().orEmpty()
                val (code, message) = apiErrorMessage(status, err)
                throw ApiException(status, code, message)
            }
            BufferedReader(InputStreamReader(conn.inputStream, StandardCharsets.UTF_8)).use { reader ->
                val block = StringBuilder()
                while (true) {
                    val line = reader.readLine() ?: break
                    if (line.isEmpty()) {
                        parseSseBlock(block.toString())?.let(onEvent)
                        block.clear()
                    } else {
                        if (block.isNotEmpty()) block.append('\n')
                        block.append(line)
                    }
                }
                if (block.isNotBlank()) parseSseBlock(block.toString())?.let(onEvent)
            }
        } finally {
            conn.disconnect()
        }
    }

    private fun json(method: String, path: String, body: JsonObject? = null, auth: Boolean = true): String {
        val conn = open(method, path, body?.toString(), auth = auth, stream = false)
        try {
            val status = conn.responseCode
            val text = (if (status in 200..299) conn.inputStream else conn.errorStream)?.readText().orEmpty()
            if (status !in 200..299) {
                val (code, message) = apiErrorMessage(status, text)
                throw ApiException(status, code, message)
            }
            return text
        } finally {
            conn.disconnect()
        }
    }

    private fun upload(path: String, filename: String, mime: String, bytes: ByteArray): String {
        val boundary = "----HarmonixBoundary${System.nanoTime()}"
        val conn = connect(path, "POST")
        conn.doOutput = true
        conn.setRequestProperty("Content-Type", "multipart/form-data; boundary=$boundary")
        val header = buildString {
            append("--").append(boundary).append("\r\n")
            append("Content-Disposition: form-data; name=\"file\"; filename=\"")
            append(filename.replace("\"", "")).append("\"\r\n")
            append("Content-Type: ").append(mime).append("\r\n\r\n")
        }.toByteArray(StandardCharsets.UTF_8)
        val footer = "\r\n--$boundary--\r\n".toByteArray(StandardCharsets.UTF_8)
        conn.setFixedLengthStreamingMode(header.size + bytes.size + footer.size)
        conn.outputStream.use { out ->
            out.write(header)
            out.write(bytes)
            out.write(footer)
        }
        val status = conn.responseCode
        val text = (if (status in 200..299) conn.inputStream else conn.errorStream)?.readText().orEmpty()
        conn.disconnect()
        if (status !in 200..299) {
            val (code, message) = apiErrorMessage(status, text)
            throw ApiException(status, code, message)
        }
        return text
    }

    private fun open(method: String, path: String, body: String?, auth: Boolean = true, stream: Boolean): HttpURLConnection {
        val conn = connect(path, method, auth)
        if (stream) {
            conn.setRequestProperty("Accept", "text/event-stream")
            conn.readTimeout = 120_000
        }
        if (body != null) {
            conn.doOutput = true
            conn.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            conn.outputStream.use { it.write(body.toByteArray(StandardCharsets.UTF_8)) }
        }
        return conn
    }

    private fun connect(path: String, method: String, auth: Boolean = true): HttpURLConnection {
        val root = baseUrl().trim().trimEnd('/')
        val conn = (URL("$root/$path").openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 20_000
            readTimeout = 30_000
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "HarmonixAndroid/0.1")
        }
        if (auth) {
            val bearer = token()?.takeIf { it.isNotBlank() }
                ?: throw ApiException(401, "UNAUTHORIZED", "请先登录")
            conn.setRequestProperty("Authorization", "Bearer $bearer")
        }
        return conn
    }
}

private fun java.io.InputStream.readText(): String =
    bufferedReader(StandardCharsets.UTF_8).use { it.readText() }
