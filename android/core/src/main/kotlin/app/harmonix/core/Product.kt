package app.harmonix.core

/** Product rules shared with iOS / miniprogram. LLM never scores or transitions matches. */
object Product {
    const val API_PREFIX = "/api/v1"
    const val DEFAULT_BASE_URL = "https://yqchen.blog/ha/api/v1"
    val DEMO_CODES = listOf("101", "102", "103", "104", "105")

    val ARCHIVE_COMPLETE_STAGES = setOf(
        "traits_extracted",
        "active",
        "completed",
        "confirmed",
    )

    val ARCHIVE_TOPICS = listOf(
        "work_identity" to "工作与日常",
        "relationship_vision" to "理想关系",
        "conflict_approach" to "处理矛盾",
        "lifestyle_values" to "生活方式与价值观",
        "family_timeline" to "家庭与婚姻期待",
        "self_awareness" to "自我认识",
    )

    private val NUDGES = mapOf(
        "work_identity" to "我最近的工作和生活节奏",
        "relationship_vision" to "我期待怎样的亲密关系",
        "conflict_approach" to "我遇到分歧时怎么处理",
        "lifestyle_values" to "我的生活方式和核心价值观",
        "family_timeline" to "我对婚姻和家庭的时间期待",
        "self_awareness" to "我对自己性格的认识",
    )

    const val COMPANION_OPENING = "我在。想先听听你最近在感情或关系里，哪一件事最牵动情绪？"
    const val PRIVACY_LINE = "对话仅你与 AI 可见"
    const val PORTRAIT_MISSING = "暂无足够画像来源，请先在「完善档案」中补充理想对象画像。"

    enum class AiMode { Archive, Companion, Plan, Ideal }

    enum class VoiceKind { Companion, Listening }

    enum class MainTab { Ai, Matches, Heartbeat, Profile }

    data class PartnerCopy(
        val chip: String,
        val pageTitle: String,
        val noun: String,
    )

    data class ExtractAffordance(val tappable: Boolean, val label: String)

    fun isArchiveComplete(stage: String?): Boolean =
        stage != null && stage in ARCHIVE_COMPLETE_STAGES

    fun defaultAiMode(archiveComplete: Boolean): AiMode =
        if (archiveComplete) AiMode.Companion else AiMode.Archive

    fun partnerCopy(gender: String?): PartnerCopy {
        val g = gender?.trim()?.lowercase().orEmpty()
        return when (g) {
            "male", "m", "man", "男" -> PartnerCopy("理想女友", "虚拟理想女友", "女友")
            "female", "f", "woman", "女" -> PartnerCopy("理想男友", "虚拟理想男友", "男友")
            else -> PartnerCopy("理想对象", "虚拟理想对象", "对象")
        }
    }

    fun aiModeLabel(mode: AiMode, gender: String?): String = when (mode) {
        AiMode.Archive -> "完善档案"
        AiMode.Companion -> "陪伴"
        AiMode.Plan -> "吸引力提升"
        AiMode.Ideal -> partnerCopy(gender).chip
    }

    fun planPageTitle(): String = "吸引力提升"

    /** Intro film: earlier pages only turn the page. The journey starts on the last step. */
    fun introButtonLabel(lastStep: Boolean, busy: Boolean): String = when {
        busy -> "正在进入…"
        lastStep -> "开始进入我的旅程"
        else -> "下一页"
    }

    /**
     * User-facing plan copy: drop Latin words, digits, and bullet marks
     * so a line can be read as a sentence.
     */
    fun plainSentence(raw: String?): String {
        if (raw.isNullOrBlank()) return ""
        val stripped = raw
            .replace(Regex("[A-Za-z]+"), " ")
            .replace(Regex("[0-9]+"), " ")
            .replace(Regex("[·•|/\\\\_#*\\[\\]{}]+"), " ")
        return stripped
            .replace(',', '、')
            .replace(Regex("、\\s+"), "、")
            .replace(Regex("\\s+"), " ")
            .trim(' ', '，', ',', '。', '.', '、', '：', ':', '-', '—', '–', '（', '）', '(', ')')
            .toString()
    }

    /** One readable reason. Drops empty template slots such as 对齐优先级. */
    fun planReason(raw: String?): String {
        val pieces = plainSentence(raw).split(Regex("[；;。]"))
        val useful = pieces.mapNotNull { clause ->
            val text = if (clause.contains("成长点")) {
                clause.substringAfter("成长点").trim(' ', '：', ':', '、', '，')
            } else {
                clause.trim()
            }
            val kept = text.trim(' ', '：', ':', '、', '，', '.')
            if (kept.length < 12 || kept.contains("对齐优先级") || kept.contains("画像短板")) null else kept
        }
        return useful.distinct().firstOrNull().orEmpty()
    }

    /** At most three readable lines. Prefer today's tasks over the raw plan list. */
    fun planTalkingPoints(tasks: List<PlanTask>, items: List<String>): List<String> {
        val fromTasks = tasks.map { plainSentence(it.title) }.filter { it.length >= 4 }
        val source = if (fromTasks.isNotEmpty()) {
            fromTasks
        } else {
            items.map { plainSentence(it) }.filter { it.length >= 4 }
        }
        return source.distinct().take(3)
    }

    fun extractAffordance(canExtract: Boolean, coveredCount: Int): ExtractAffordance {
        val covered = coveredCount.coerceIn(0, ARCHIVE_TOPICS.size)
        return if (canExtract) {
            ExtractAffordance(true, "我说完了 · 生成画像")
        } else {
            ExtractAffordance(false, "再聊几轮后可生成画像（已覆盖 $covered/${ARCHIVE_TOPICS.size}）")
        }
    }

    /** Suggestions only. Never auto-sent. At most two. */
    fun nudgePrompts(covered: Collection<String>): List<String> {
        val done = covered.toSet()
        return ARCHIVE_TOPICS.map { it.first }
            .filter { it !in done }
            .take(2)
            .map { NUDGES.getValue(it) }
    }

    fun topicLine(covered: Collection<String>): String {
        val done = covered.toSet()
        val parts = ARCHIVE_TOPICS.joinToString("  ") { (key, label) ->
            if (key in done) "✓$label" else label
        }
        return parts
    }

    fun isFreshCandidate(status: String, confirmedByMe: Boolean, declinedByMe: Boolean): Boolean =
        status == "pending" && !confirmedByMe && !declinedByMe

    fun <T> onlyHeartbeat(items: List<T>): T? = items.firstOrNull()

    /**
     * Mic starts only from an explicit tap.
     * Entering a screen, switching 陪聊/倾听, finishing a turn, or opening an overlay
     * must not start capture.
     */
    fun shouldStartMicrophoneAutomatically(
        enteredScreen: Boolean = false,
        switchedVoiceKind: Boolean = false,
        turnFinished: Boolean = false,
        overlayOpened: Boolean = false,
    ): Boolean {
        val _ignored = enteredScreen || switchedVoiceKind || turnFinished || overlayOpened
        return false
    }

    fun statusLabel(status: String): String = when (status) {
        "pending" -> "待回应"
        "mutual" -> "互相心动"
        "heartbeat" -> "心动中"
        "closed" -> "已结束"
        else -> status
    }

    fun legalPage(apiBase: String, doc: String): String {
        val root = apiBase.trim().trimEnd('/').removeSuffix("/api/v1")
        return "$root/legal/$doc.html"
    }

    fun portraitLine(ideal: List<String>, priorities: List<String>): String {
        val bits = mutableListOf<String>()
        if (ideal.isNotEmpty()) bits += "理想对象：${ideal.take(4).joinToString("、")}"
        if (priorities.isNotEmpty()) bits += "优先级：${priorities.take(3).joinToString("、")}"
        return bits.joinToString(" · ")
    }

    fun hasIdealPortrait(ideal: List<String>): Boolean = ideal.any { it.isNotBlank() }

    /** Clients may only move init → intro_seen. Later stages stay as they are. */
    fun shouldAdvanceIntroStage(stage: String?): Boolean {
        val current = stage?.trim().orEmpty()
        return current.isEmpty() || current == "init"
    }
}
