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

    data class TodayPractice(
        val title: String,
        val action: String,
        val read: String,
        val watch: String,
        val upload: String,
        val status: String,
    )

    private val planWords = listOf(
        "secure" to "更有安全感",
        "expressive" to "把感受说清楚",
        "balanced" to "两边都照顾到",
    )

    /** Turn stored plan wording into one short Chinese line. */
    fun speakPlan(raw: String?): String {
        if (raw.isNullOrBlank()) return ""
        val mapped = planWords.fold(raw) { acc, (english, chinese) ->
            acc.replace(english, chinese, ignoreCase = true)
        }
        return plainSentence(mapped)
            .removePrefix("提升")
            .trim('：', ':', '、', ' ')
    }

    fun taskProgressLabel(status: String): String = when (status) {
        "done" -> "已经做完"
        "partial" -> "做了一部分"
        "blocked" -> "今天做不动"
        else -> "还没开始"
    }

    /** One day, one thing. Short Chinese lines: do, search, watch, upload. */
    fun todayPractice(task: PlanTask): TodayPractice? {
        val title = speakPlan(task.title).ifBlank { speakPlan(task.detail) }
        if (title.length < 2) return null
        val steps = practiceSteps(title)
        return TodayPractice(
            title = title,
            action = steps.action,
            read = steps.read,
            watch = steps.watch,
            upload = steps.upload,
            status = taskProgressLabel(task.status),
        )
    }

    private data class PracticeSteps(
        val action: String,
        val read: String,
        val watch: String,
        val upload: String,
    )

    private fun practiceSteps(title: String): PracticeSteps {
        val word = searchWord(title)
        return when {
            title.contains("安全感") -> PracticeSteps(
                action = "找一个信任的人，说一件你担心的小事。听完写一句感受。",
                read = "搜索「怎样让关系更有安全感」。看一篇，只记一句。",
                watch = "搜索「安全感」。看一条十分钟以内的。",
                upload = "不用上传。把那句感受写在下面。",
            )
            title.contains("感受") || title.contains("表达") || title.contains("说清楚") -> PracticeSteps(
                action = "写三句话：发生了什么、你的感受、你希望怎样。",
                read = "搜索「怎样把感受说清楚」。看一篇，抄一句能用的话。",
                watch = "搜索「表达感受」。看一条短的，跟着说一遍。",
                upload = "不用上传。三句话写在下面就够了。",
            )
            title.contains("两边") || title.contains("照顾") -> PracticeSteps(
                action = "先顾自己一件小事，再回对方一句。两件都写下来。",
                read = "搜索「照顾自己也照顾对方」。看一篇，记一句。",
                watch = "搜索「平衡关系」。看一条短的。",
                upload = "不用上传。两件事写在下面。",
            )
            else -> PracticeSteps(
                action = "今天只做一件和「$word」有关的小事，做完写一句。",
                read = "搜索「$word」。看一篇短文，只记一句。",
                watch = "搜索「$word」。看一条短视频。",
                upload = "不用上传。那一句写在下面就够了。",
            )
        }
    }

    private fun searchWord(title: String): String {
        val core = title
            .removePrefix("靠近理想对象")
            .trim('：', ':', '、', ' ')
            .ifBlank { title }
        return core.take(12).trim('、', '，', ' ')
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
        val fromTasks = tasks.map { speakPlan(it.title) }.filter { it.length >= 4 }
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

    /** Glue two ASR pieces. A later piece that already contains the earlier one replaces it. */
    fun joinHeard(previous: String, next: String): String {
        val earlier = previous.trim()
        val later = next.trim()
        if (later.isEmpty()) return earlier
        if (earlier.isEmpty()) return later
        if (later.startsWith(earlier)) return later
        if (earlier.endsWith(later)) return earlier
        return earlier + later
    }

    data class SpokenSlice(val phrases: List<String>, val spoken: Int)

    /**
     * Phrases that can be spoken now. Cuts at a clause so playback can start
     * before the whole reply is finished. [already] is the number of characters consumed.
     */
    fun takeSpoken(full: String, already: Int, flush: Boolean): SpokenSlice {
        val phrases = mutableListOf<String>()
        var cursor = already.coerceIn(0, full.length)
        while (cursor < full.length) {
            val end = nextSpeakEnd(full, cursor)
            if (end == null) {
                if (flush) {
                    val tail = full.substring(cursor).trim()
                    if (tail.isNotEmpty()) phrases.add(tail)
                    cursor = full.length
                }
                break
            }
            val phrase = full.substring(cursor, end).trim()
            cursor = end
            if (phrase.isNotEmpty()) phrases.add(phrase)
        }
        return SpokenSlice(phrases, cursor)
    }

    private fun nextSpeakEnd(full: String, from: Int): Int? {
        var i = from
        while (i < full.length) {
            val mark = full[i]
            val length = i - from + 1
            val sentence = mark == '。' || mark == '！' || mark == '？' || mark == '!' || mark == '?' || mark == '\n' || mark == '；'
            val clause = (mark == '，' || mark == '、' || mark == ',') && length >= 8
            if (sentence || clause || length >= 36) return i + 1
            i++
        }
        return null
    }

    /** Clients may only move init → intro_seen. Later stages stay as they are. */
    fun shouldAdvanceIntroStage(stage: String?): Boolean {
        val current = stage?.trim().orEmpty()
        return current.isEmpty() || current == "init"
    }
}
