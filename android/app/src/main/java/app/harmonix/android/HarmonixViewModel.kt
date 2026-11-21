package app.harmonix.android

import android.app.Application
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import app.harmonix.core.ApiException
import app.harmonix.core.BillingSnapshot
import app.harmonix.core.ChatTurn
import app.harmonix.core.HarmonixApi
import app.harmonix.core.HeartbeatMsg
import app.harmonix.core.HeartbeatPeer
import app.harmonix.core.IdealProfile
import app.harmonix.core.InterestRow
import app.harmonix.core.MatchRow
import app.harmonix.core.PlanSession
import app.harmonix.core.Product
import app.harmonix.core.SaucWire
import app.harmonix.core.SseEvent
import app.harmonix.core.UserMe
import app.harmonix.core.metaBool
import app.harmonix.core.metaString
import app.harmonix.core.metaStringList
import app.harmonix.core.pcm16ToWav
import app.harmonix.core.visibleHistory
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlin.coroutines.coroutineContext

class HarmonixViewModel(app: Application) : AndroidViewModel(app) {
    private val prefs = SessionStore(app)
    private val mic = WavMic()
    private val main = Handler(Looper.getMainLooper())
    private var tts: TextToSpeech? = null
    private var ttsReady = false

    var introSeen by mutableStateOf(prefs.introSeen)
        private set
    var signedIn by mutableStateOf(!prefs.token.isNullOrBlank())
        private set
    var me by mutableStateOf<UserMe?>(null)
        private set
    var tab by mutableStateOf(Product.MainTab.Ai)
    var aiMode by mutableStateOf(Product.AiMode.Companion)
        private set
    var voiceKind by mutableStateOf(Product.VoiceKind.Companion)
        private set
    var busy by mutableStateOf(false)
        private set
    var listening by mutableStateOf(false)
        private set
    var voicePhase by mutableStateOf(VoicePhase.Idle)
        private set
    var voiceCaption by mutableStateOf("")
        private set
    var voiceLevel by mutableStateOf(0f)
        private set
    var errorMessage by mutableStateOf<String?>(null)
    var banner by mutableStateOf<String?>(null)
    var baseUrlDraft by mutableStateOf(prefs.baseUrl)

    var archiveMessages by mutableStateOf<List<ChatTurn>>(emptyList())
        private set
    var archiveCovered by mutableStateOf<List<String>>(emptyList())
        private set
    var canExtract by mutableStateOf(false)
        private set
    var companionMessages by mutableStateOf(listOf(ChatTurn("assistant", Product.COMPANION_OPENING)))
        private set
    var draft by mutableStateOf("")

    var ideal by mutableStateOf<IdealProfile?>(null)
        private set
    var idealMessages by mutableStateOf<List<ChatTurn>>(emptyList())
        private set
    var idealEditing by mutableStateOf(false)
    var idealDescription by mutableStateOf("")
    var idealPersonality by mutableStateOf("")

    var plan by mutableStateOf<PlanSession?>(null)
        private set
    var planMessages by mutableStateOf<List<ChatTurn>>(emptyList())
        private set
    var planDraft by mutableStateOf("")

    var matchTab by mutableStateOf(0)
    var candidates by mutableStateOf<List<MatchRow>>(emptyList())
        private set
    var expressed by mutableStateOf<List<InterestRow>>(emptyList())
        private set
    var received by mutableStateOf<List<InterestRow>>(emptyList())
        private set
    var billing by mutableStateOf<BillingSnapshot?>(null)
        private set

    var peer by mutableStateOf<HeartbeatPeer?>(null)
        private set
    var heartbeatMessages by mutableStateOf<List<HeartbeatMsg>>(emptyList())
        private set
    var heartbeatDraft by mutableStateOf("")

    private var micField = MicField.Chat
    private var onboardSessionId: String? = null
    private var companionSessionId: String? = null
    private var idealSessionId: String? = null
    private var listeningSessionId: String? = null
    private var listeningBuffer = ""
    private var asrJob: Job? = null
    private var pumpJob: Job? = null
    private var readJob: Job? = null
    private var sauc: SaucClient? = null
    private var streamMode = false
    private var micGeneration = 0
    private var sentBytes = 0
    private var latestTranscript = ""
    private var saucFinished = CompletableDeferred<Unit>()
    private var heardText = ""
    private var heardBytes = 0
    private var voiceReply = false
    private var voiceReplyDone = false
    private var spokenChars = 0
    private var speakSerial = 0
    private var lastSpeakId = 0
    private var vadTalking = false
    private var vadSpeechMs = 0L
    private var vadSilenceMs = 0L
    private var vadLastAt = 0L
    private var vadMark = 0
    private var phraseBusy = false

    private fun api() = HarmonixApi({ prefs.baseUrl }, { prefs.token })

    init {
        tts = TextToSpeech(app) { status ->
            ttsReady = status == TextToSpeech.SUCCESS
            if (ttsReady) {
                tts?.language = Locale.CHINESE
                tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) {
                        main.post {
                            if (voicePhase != VoicePhase.Idle) voicePhase = VoicePhase.Speaking
                        }
                    }

                    override fun onDone(utteranceId: String?) {
                        main.post {
                            val id = utteranceId ?: return@post
                            val finishedVoice = voiceReplyDone && id == "harmonix-$lastSpeakId"
                            if (id == "harmonix-reply" || finishedVoice) finishSpeaking()
                        }
                    }

                    @Deprecated("Deprecated in Java")
                    override fun onError(utteranceId: String?) {
                        main.post { finishSpeaking() }
                    }
                })
            }
        }
        if (signedIn && introSeen) bootstrap()
    }

    fun consumeError() {
        errorMessage = null
    }

    fun completeIntro(nickname: String, gender: String, age: Int) {
        launch {
            val login = withContext(Dispatchers.IO) { api().login(prefs.demoCode) }
            prefs.token = login.accessToken
            prefs.userId = login.userId
            val current = withContext(Dispatchers.IO) { api().me() }
            val user = withContext(Dispatchers.IO) {
                api().patchMe(
                    nickname.trim(),
                    gender,
                    age,
                    Product.shouldAdvanceIntroStage(current.onboardingStage),
                )
            }
            prefs.introSeen = true
            introSeen = true
            signedIn = true
            applyUser(user)
        }
    }

    fun loginDemo(code: String) {
        prefs.demoCode = code
        launch {
            val login = withContext(Dispatchers.IO) { api().login(code) }
            prefs.token = login.accessToken
            prefs.userId = login.userId
            signedIn = true
            resetChats()
            val user = withContext(Dispatchers.IO) { api().me() }
            applyUser(user)
            banner = "已切换到 $code"
        }
    }

    fun logout() {
        listening = false
        micGeneration += 1
        asrJob?.cancel()
        pumpJob?.cancel()
        readJob?.cancel()
        sauc?.close()
        sauc = null
        mic.stopPcm()
        tts?.stop()
        voicePhase = VoicePhase.Idle
        voiceCaption = ""
        prefs.clearAuth()
        signedIn = false
        me = null
        resetChats()
    }

    fun saveBaseUrl() {
        val next = baseUrlDraft.trim().trimEnd('/')
        if (next.isBlank()) return
        prefs.baseUrl = next
        baseUrlDraft = prefs.baseUrl
        banner = "接口地址已保存"
    }

    fun selectTab(next: Product.MainTab) {
        tab = next
        when (next) {
            Product.MainTab.Matches -> loadMatches()
            Product.MainTab.Heartbeat -> loadHeartbeat()
            Product.MainTab.Ai -> ensureAiLoaded()
            Product.MainTab.Profile -> Unit
        }
    }

    fun selectAiMode(mode: Product.AiMode) {
        if (listening) endMic()
        aiMode = mode
        draft = ""
        ensureAiLoaded()
    }

    fun selectVoiceKind(kind: Product.VoiceKind) {
        if (listening) endMic()
        voiceKind = kind
    }

    fun sendComposer() {
        val text = draft.trim()
        if (text.isEmpty() || busy) return
        if (voiceKind == Product.VoiceKind.Listening) {
            finishListening(text)
        } else {
            draft = ""
            sendChat(text)
        }
    }

    fun applyNudge(text: String) {
        draft = text
    }

    /** Opens the voice dialog. A pause sends the phrase; tap again to leave. */
    fun startMic(field: MicField = MicField.Chat) {
        if (listening) return
        micField = field
        heardText = ""
        heardBytes = 0
        sentBytes = 0
        latestTranscript = ""
        streamMode = false
        voiceReply = false
        voiceReplyDone = false
        vadTalking = false
        vadSpeechMs = 0
        vadSilenceMs = 0
        vadLastAt = 0
        phraseBusy = false
        saucFinished = CompletableDeferred()
        val problem = mic.start { level ->
            main.post { onMicLevel(level) }
        }
        if (problem != null) {
            errorMessage = problem
            voicePhase = VoicePhase.Idle
            return
        }
        listening = true
        voicePhase = VoicePhase.Listening
        voiceCaption = "正在听你说"
        voiceLevel = 0.2f
        val generation = ++micGeneration
        viewModelScope.launch {
            val session = openSauc()
            if (generation != micGeneration || !listening) {
                session?.close()
                return@launch
            }
            if (session == null) {
                asrJob = launch { transcribeWhileListening() }
                return@launch
            }
            sauc = session
            streamMode = true
            readJob = launch { readSauc(session) }
            pumpJob = launch { pumpSauc(session) }
        }
    }

    fun applyDictation(field: MicField, text: String) {
        if (text.isBlank()) return
        micField = field
        listening = false
        placeDictation(text, partial = false)
    }

    /** Leaves the open mic without sending another phrase. */
    fun endMic() {
        listening = false
        micGeneration += 1
        vadTalking = false
        phraseBusy = false
        mic.stopPcm()
        tts?.stop()
        voiceLevel = 0f
        finishSpeaking()
    }

    private fun onMicLevel(level: Float) {
        voiceLevel = level
        if (!listening || phraseBusy) return
        val now = android.os.SystemClock.elapsedRealtime()
        val dt = if (vadLastAt == 0L) 40L else (now - vadLastAt).coerceIn(0L, 200L)
        vadLastAt = now
        val assistant = voicePhase == VoicePhase.Speaking || voicePhase == VoicePhase.Responding
        val gate = if (assistant && !vadTalking) 0.22f else 0.08f
        if (!vadTalking) {
            if (level >= gate) vadSpeechMs += dt else vadSpeechMs = 0
            val need = if (assistant) 420L else 260L
            if (vadSpeechMs >= need) {
                vadTalking = true
                vadSilenceMs = 0
                vadMark = mic.copyPcm().size
                if (assistant) {
                    tts?.stop()
                    voiceReply = false
                    voicePhase = VoicePhase.Listening
                }
            }
            return
        }
        if (level >= 0.08f) vadSilenceMs = 0 else vadSilenceMs += dt
        if (vadSilenceMs < 680L) return
        vadTalking = false
        vadSpeechMs = 0
        vadSilenceMs = 0
        val pcm = mic.copyPcm()
        val from = vadMark.coerceIn(0, pcm.size)
        if (pcm.size - from < 1600) return
        val slice = pcm.copyOfRange(from, pcm.size)
        phraseBusy = true
        viewModelScope.launch {
            try {
                deliverPhrase(slice)
            } finally {
                phraseBusy = false
                if (listening) {
                    voicePhase = VoicePhase.Listening
                    voiceCaption = "正在听"
                }
            }
        }
    }

    private suspend fun deliverPhrase(pcm: ByteArray) {
        val text = try {
            withContext(Dispatchers.IO) { api().transcribe(pcm16ToWav(pcm)) }.trim()
        } catch (e: Exception) {
            fail(e)
            ""
        }
        if (text.isBlank() || !listening) return
        busy = false
        placeDictation(text, partial = false)
        voiceCaption = text
        val keepForLater = voiceKind == Product.VoiceKind.Listening &&
            micField == MicField.Chat &&
            (aiMode == Product.AiMode.Archive || aiMode == Product.AiMode.Companion)
        if (keepForLater) {
            finishListening()
        } else if (micField == MicField.Heartbeat) {
            sendHeartbeat()
        } else {
            beginVoiceReply()
            when (micField) {
                MicField.Chat -> sendComposer()
                MicField.Plan -> sendPlan()
                MicField.Heartbeat -> Unit
            }
        }
    }

    fun stopMic() {
        if (!listening && voicePhase != VoicePhase.Speaking) {
            finishSpeaking()
            return
        }
        if (voicePhase == VoicePhase.Speaking) {
            tts?.stop()
            finishSpeaking()
            return
        }
        listening = false
        micGeneration += 1
        val pcm = mic.stopPcm()
        voiceLevel = 0f
        voicePhase = VoicePhase.Recognizing
        voiceCaption = latestTranscript.ifBlank { heardText }.ifBlank { "正在把你的话写下来" }
        viewModelScope.launch {
            val text = try {
                if (streamMode) finishStream(pcm) else {
                    val pending = asrJob
                    asrJob = null
                    pending?.join()
                    finishHeard(pcm)
                }
            } catch (e: Exception) {
                voicePhase = VoicePhase.Idle
                voiceCaption = ""
                fail(e)
                return@launch
            }
            try {
                if (text.isBlank()) {
                    voicePhase = VoicePhase.Idle
                    voiceCaption = ""
                    errorMessage = "没有听清，请再试一次"
                    return@launch
                }
                placeDictation(text, partial = false)
                voiceCaption = text
                val keepForLater = voiceKind == Product.VoiceKind.Listening &&
                    micField == MicField.Chat &&
                    (aiMode == Product.AiMode.Archive || aiMode == Product.AiMode.Companion)
                if (keepForLater || micField == MicField.Heartbeat) {
                    voicePhase = VoicePhase.Idle
                    voiceCaption = ""
                    if (!keepForLater) sendHeartbeat()
                } else {
                    beginVoiceReply()
                    when (micField) {
                        MicField.Chat -> sendComposer()
                        MicField.Plan -> sendPlan()
                        MicField.Heartbeat -> Unit
                    }
                }
            } catch (e: Exception) {
                voicePhase = VoicePhase.Idle
                voiceCaption = ""
                fail(e)
            }
        }
    }

    fun finishListening(extra: String? = null) {
        val text = listOf(listeningBuffer.trim(), extra?.trim().orEmpty())
            .filter { it.isNotBlank() }
            .joinToString("\n")
        if (text.isBlank() || busy) {
            if (text.isBlank()) errorMessage = "先说一点，或输入文字"
            return
        }
        listeningBuffer = ""
        draft = ""
        val target = if (aiMode == Product.AiMode.Archive) StreamSink.Archive else StreamSink.Companion
        viewModelScope.launch {
            try {
                val sid = withContext(Dispatchers.IO) {
                    listeningSessionId?.takeIf { it.isNotBlank() }
                        ?: api().openVoice("listening_record").also { listeningSessionId = it }
                }
                stream(
                    path = "voice/text-turn",
                    body = buildJsonObject {
                        put("session_id", sid)
                        put("text", text)
                    },
                    sink = target,
                    userText = text,
                )
            } catch (e: Exception) {
                fail(e)
            }
        }
    }

    fun extractProfile() {
        if (!canExtract || busy) return
        launch {
            val history = archiveMessages.joinToString("\n") { "${it.role}: ${it.content}" }
            withContext(Dispatchers.IO) { api().extract(onboardSessionId, history) }
            val user = withContext(Dispatchers.IO) { api().me() }
            me = user
            banner = "画像已生成"
            loadArchiveSuspend()
        }
    }

    fun startIdeal() {
        val profile = ideal ?: return
        if (!profile.hasPortrait) {
            errorMessage = Product.PORTRAIT_MISSING
            return
        }
        val description = idealDescription.ifBlank { profile.suggestedDescription }
        if (description.isBlank()) {
            errorMessage = Product.PORTRAIT_MISSING
            return
        }
        launch {
            val saved = withContext(Dispatchers.IO) {
                api().saveIdeal(
                    description = description,
                    tags = emptyList(),
                    personality = "",
                    photoUrl = profile.photoUrl,
                    applyPortrait = true,
                )
            }
            applyIdeal(saved)
            if (saved.ready) loadIdealSessionSuspend() else errorMessage = Product.PORTRAIT_MISSING
        }
    }

    fun saveIdealEdits() {
        val profile = ideal ?: return
        launch {
            val saved = withContext(Dispatchers.IO) {
                api().saveIdeal(
                    description = idealDescription,
                    tags = profile.tags,
                    personality = idealPersonality,
                    photoUrl = profile.photoUrl,
                    applyPortrait = false,
                )
            }
            applyIdeal(saved)
            idealEditing = false
            if (saved.ready) loadIdealSessionSuspend()
        }
    }

    fun uploadIdealPhoto(filename: String, mime: String, bytes: ByteArray) {
        launch {
            val saved = withContext(Dispatchers.IO) { api().uploadIdealPhoto(filename, mime, bytes) }
            applyIdeal(saved)
            banner = "形象照片已更新"
        }
    }

    fun clearIdealPhoto() {
        launch {
            val saved = withContext(Dispatchers.IO) { api().deleteIdealPhoto() }
            applyIdeal(saved)
        }
    }

    fun sendIdeal() {
        val text = draft.trim()
        if (text.isEmpty() || busy || ideal?.ready != true) return
        draft = ""
        stream(
            path = "ideal-girlfriend/chat",
            body = chatBody(text, idealSessionId),
            sink = StreamSink.Ideal,
            userText = text,
        )
    }

    fun draftPlan() {
        val id = plan?.sessionId ?: return
        launch {
            plan = withContext(Dispatchers.IO) { api().draftPlan(id) }
            syncPlanMessages()
        }
    }

    fun confirmPlan() {
        val id = plan?.sessionId ?: return
        launch {
            withContext(Dispatchers.IO) { api().confirmPlan(id) }
            plan = withContext(Dispatchers.IO) { api().planSession() }
            syncPlanMessages()
            banner = "计划已确认"
        }
    }

    /** Keeps the task just updated on screen, so progress is visible. Cleared after 全部做完. */
    var focusTaskId by mutableStateOf<String?>(null)

    fun updateTask(taskId: String, status: String) {
        val id = plan?.sessionId ?: return
        launch {
            withContext(Dispatchers.IO) { api().updateTask(id, taskId, status) }
            plan = withContext(Dispatchers.IO) { api().planSession() }
            focusTaskId = if (status == "done") null else taskId
            banner = when (status) {
                "done" -> "已记下：全部做完"
                "partial" -> "已记下：做了一部分"
                "blocked" -> "已记下：今天做不动"
                else -> "已记下"
            }
        }
    }

    fun sendPlan() {
        val text = planDraft.trim()
        val id = plan?.sessionId
        if (text.isEmpty() || busy || id.isNullOrBlank()) return
        planDraft = ""
        stream(
            path = "improvement/chat",
            body = chatBody(text, id),
            sink = StreamSink.Plan,
            userText = text,
        )
    }

    fun loadMatches() {
        launch { loadMatchesSuspend() }
    }

    fun confirmInterest(matchId: Int) {
        launch {
            withContext(Dispatchers.IO) { api().confirmMatch(matchId) }
            banner = "已表达感兴趣"
            loadMatchesSuspend()
        }
    }

    fun declineInterest(matchId: Int) {
        launch {
            withContext(Dispatchers.IO) { api().declineMatch(matchId) }
            loadMatchesSuspend()
        }
    }

    fun submitFeedback(matchId: Int, text: String) {
        launch {
            withContext(Dispatchers.IO) { api().feedback(matchId, text) }
            banner = "反馈已提交"
        }
    }

    fun unlock(candidateUserId: Int) {
        launch {
            withContext(Dispatchers.IO) { api().unlockPhoto(candidateUserId) }
            banner = "演示支付：照片解锁已提交"
            loadMatchesSuspend()
            billing = withContext(Dispatchers.IO) { api().billing() }
        }
    }

    fun buyPlan(planCode: String) {
        launch {
            withContext(Dispatchers.IO) { api().purchasePlan(planCode) }
            billing = withContext(Dispatchers.IO) { api().billing() }
            banner = if (planCode == "lifetime") {
                "演示支付成功：永久会员已生效（无退款承诺）。"
            } else {
                "演示支付成功：三年保障包已生效（退款待人工，不是自动退款）。"
            }
            loadMatchesSuspend()
        }
    }

    fun enterHeartbeat(matchId: Int) {
        launch {
            val decision = withContext(Dispatchers.IO) { api().decision(matchId) }
            if (decision.status != "heartbeat") {
                if (!decision.eligible) {
                    errorMessage = decision.why.ifBlank { "现在还不能进入心动" }
                    return@launch
                }
                withContext(Dispatchers.IO) { api().heartbeat(matchId) }
            }
            tab = Product.MainTab.Heartbeat
            loadHeartbeatSuspend()
        }
    }

    fun sendHeartbeat() {
        val text = heartbeatDraft.trim()
        val matchId = peer?.matchId ?: return
        if (text.isEmpty() || busy) return
        heartbeatDraft = ""
        launch {
            withContext(Dispatchers.IO) { api().sendHeartbeat(matchId, text) }
            heartbeatMessages = withContext(Dispatchers.IO) { api().heartbeatMessages(matchId) }
        }
    }

    /** Fills the draft only. Never sends as the matched person. */
    fun suggest(intent: String) {
        val matchId = peer?.matchId ?: return
        launch {
            val text = withContext(Dispatchers.IO) { api().suggestHeartbeat(matchId, intent) }
            if (text.isNotBlank()) heartbeatDraft = text
        }
    }

    private fun finishSpeaking() {
        if (voicePhase == VoicePhase.Speaking || voicePhase == VoicePhase.Responding) {
            voicePhase = VoicePhase.Idle
            voiceCaption = ""
            voiceLevel = 0f
        }
        voiceReply = false
        voiceReplyDone = false
    }

    /** No device voice: leave the overlay so the reply can stream on screen. */
    private fun beginVoiceReply() {
        spokenChars = 0
        speakSerial = 0
        lastSpeakId = 0
        voiceReplyDone = false
        if (!ttsReady || tts == null) {
            voiceReply = false
            voicePhase = VoicePhase.Idle
            voiceCaption = ""
            return
        }
        voiceReply = true
        voicePhase = VoicePhase.Responding
        voiceCaption = "正在回应"
    }

    private fun revealReply(full: String, flush: Boolean) {
        if (!voiceReply) return
        if (full.isNotBlank()) voiceCaption = full
        val slice = Product.takeSpoken(full, spokenChars, flush)
        spokenChars = slice.spoken
        slice.phrases.forEach { enqueueSpeak(it) }
        if (flush && speakSerial == 0) finishSpeaking()
    }

    private fun enqueueSpeak(phrase: String) {
        val engine = tts ?: return
        val words = phrase.trim()
        if (words.isEmpty()) return
        speakSerial += 1
        val id = speakSerial
        lastSpeakId = id
        val mode = if (id == 1) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD
        engine.speak(words.take(80), mode, Bundle(), "harmonix-$id")
        voicePhase = VoicePhase.Speaking
    }

    private suspend fun openSauc(): SaucClient? {
        return try {
            val boot = withContext(Dispatchers.IO) { api().bootstrapSauc(listeningSessionId) }
            if (boot.sessionId.isNotBlank()) listeningSessionId = boot.sessionId
            if (boot.wsUrl.isBlank() || boot.apiKey.isBlank() || boot.resourceId.isBlank()) return null
            SaucClient().also { client ->
                withContext(Dispatchers.IO) {
                    client.connect(boot.wsUrl, boot.apiKey, boot.resourceId, prefs.userId.toString())
                }
            }
        } catch (_: Exception) {
            null
        }
    }

    private suspend fun pumpSauc(session: SaucClient) {
        while (coroutineContext.isActive && listening) {
            val pcm = mic.copyPcm()
            val from = sentBytes
            val ready = pcm.size - from
            if (ready < STREAM_CHUNK) {
                delay(40)
                continue
            }
            val end = from + (ready / STREAM_CHUNK) * STREAM_CHUNK
            session.sendAudio(pcm.copyOfRange(from, end), isLast = false)
            sentBytes = end
        }
    }

    private suspend fun readSauc(session: SaucClient) {
        while (coroutineContext.isActive) {
            val packet = session.nextPacket() ?: break
            if (packet.code != 0) continue
            val text = SaucWire.spokenText(packet.payload)
            if (text.isNotBlank()) {
                latestTranscript = text
                if (voicePhase == VoicePhase.Listening || voicePhase == VoicePhase.Recognizing) {
                    voiceCaption = text
                }
            }
            if (packet.isLast && !saucFinished.isCompleted) saucFinished.complete(Unit)
        }
    }

    private suspend fun finishStream(pcm: ByteArray): String {
        pumpJob?.join()
        pumpJob = null
        val session = sauc
        if (session != null) {
            val from = sentBytes.coerceIn(0, pcm.size)
            val tail = if (from < pcm.size) pcm.copyOfRange(from, pcm.size) else ByteArray(0)
            session.sendAudio(tail, isLast = true)
            withTimeoutOrNull(500) { saucFinished.await() }
            session.close()
        }
        sauc = null
        readJob?.cancel()
        readJob = null
        streamMode = false
        val heard = latestTranscript.trim()
        if (heard.isNotBlank()) return heard
        return finishHeard(pcm)
    }

    private suspend fun transcribeWhileListening() {
        while (coroutineContext.isActive && listening) {
            val pcm = mic.copyPcm()
            val from = heardBytes
            if (pcm.size - from < CHUNK_BYTES) {
                delay(250)
                continue
            }
            val slice = pcm.copyOfRange(from, pcm.size)
            try {
                val text = withContext(Dispatchers.IO) { api().transcribe(pcm16ToWav(slice)) }
                heardBytes = pcm.size
                if (text.isNotBlank()) {
                    heardText = Product.joinHeard(heardText, text)
                    if (listening && voicePhase == VoicePhase.Listening) voiceCaption = heardText
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                delay(400)
            }
        }
    }

    private suspend fun finishHeard(pcm: ByteArray): String {
        val from = heardBytes.coerceIn(0, pcm.size)
        if (pcm.size - from < 1600) return heardText.trim()
        val extra = try {
            withContext(Dispatchers.IO) { api().transcribe(pcm16ToWav(pcm.copyOfRange(from, pcm.size))) }
        } catch (_: Exception) {
            ""
        }
        heardBytes = pcm.size
        heardText = Product.joinHeard(heardText, extra)
        return heardText.trim()
    }

    private fun speak(text: String) {
        val engine = tts
        if (!ttsReady || engine == null) {
            finishSpeaking()
            return
        }
        voicePhase = VoicePhase.Speaking
        voiceCaption = text
        engine.speak(text.take(300), TextToSpeech.QUEUE_FLUSH, Bundle(), "harmonix-reply")
    }

    private fun placeDictation(text: String, partial: Boolean) {
        when (micField) {
            MicField.Plan -> planDraft = text
            MicField.Heartbeat -> heartbeatDraft = text
            MicField.Chat -> {
                val listeningTurn = voiceKind == Product.VoiceKind.Listening &&
                    (aiMode == Product.AiMode.Archive || aiMode == Product.AiMode.Companion)
                if (listeningTurn) {
                    if (!partial) {
                        listeningBuffer = listOf(listeningBuffer, text).filter { it.isNotBlank() }.joinToString(" ")
                    }
                    draft = listOf(listeningBuffer, if (partial) text else "").filter { it.isNotBlank() }.joinToString(" ")
                } else {
                    draft = text
                }
            }
        }
    }

    private fun bootstrap() {
        launch {
            val user = withContext(Dispatchers.IO) { api().me() }
            applyUser(user)
        }
    }

    private suspend fun applyUser(user: UserMe) {
        me = user
        aiMode = Product.defaultAiMode(Product.isArchiveComplete(user.onboardingStage))
        when (aiMode) {
            Product.AiMode.Archive -> loadArchiveSuspend()
            Product.AiMode.Ideal -> loadIdealSuspend()
            Product.AiMode.Plan -> loadPlanSuspend()
            Product.AiMode.Companion -> Unit
        }
    }

    private fun ensureAiLoaded() {
        when (aiMode) {
            Product.AiMode.Archive -> launch { loadArchiveSuspend() }
            Product.AiMode.Ideal -> launch { loadIdealSuspend() }
            Product.AiMode.Plan -> launch { loadPlanSuspend() }
            Product.AiMode.Companion -> Unit
        }
    }

    private suspend fun loadArchiveSuspend() {
        val state = withContext(Dispatchers.IO) { api().onboardSession() }
        onboardSessionId = state.sessionId
        archiveCovered = state.covered
        canExtract = state.canExtract
        archiveMessages = visibleHistory(state.history, state.opening)
    }

    private suspend fun loadIdealSuspend() {
        val profile = withContext(Dispatchers.IO) { api().idealProfile() }
        applyIdeal(profile)
        if (profile.ready) loadIdealSessionSuspend()
    }

    private fun applyIdeal(profile: IdealProfile) {
        ideal = profile
        if (idealDescription.isBlank() || !idealEditing) {
            idealDescription = profile.description.ifBlank { profile.suggestedDescription }
        }
        if (idealPersonality.isBlank() || !idealEditing) {
            idealPersonality = profile.personalityText.ifBlank { profile.suggestedPersonality }
        }
    }

    private suspend fun loadIdealSessionSuspend() {
        val session = withContext(Dispatchers.IO) { api().idealSession() }
        idealSessionId = session.sessionId
        idealMessages = visibleHistory(session.history, session.opening)
    }

    private suspend fun loadPlanSuspend() {
        plan = withContext(Dispatchers.IO) { api().planSession() }
        syncPlanMessages()
    }

    private fun syncPlanMessages() {
        val current = plan ?: return
        planMessages = visibleHistory(current.history, current.opening)
    }

    private suspend fun loadMatchesSuspend() {
        val fresh = withContext(Dispatchers.IO) { api().matches() }
        candidates = fresh.filter {
            Product.isFreshCandidate(it.status, it.confirmedByMe, it.declinedByMe)
        }
        expressed = withContext(Dispatchers.IO) { api().expressed() }
        received = withContext(Dispatchers.IO) { api().received() }
        billing = withContext(Dispatchers.IO) { api().billing() }
    }

    private fun loadHeartbeat() {
        launch { loadHeartbeatSuspend() }
    }

    private suspend fun loadHeartbeatSuspend() {
        val one = Product.onlyHeartbeat(withContext(Dispatchers.IO) { api().heartbeatPeers() })
        peer = one
        heartbeatMessages = if (one == null) {
            emptyList()
        } else {
            withContext(Dispatchers.IO) { api().heartbeatMessages(one.matchId) }
        }
    }

    private fun sendChat(text: String) {
        when (aiMode) {
            Product.AiMode.Archive -> stream(
                path = "user/onboard-chat",
                body = chatBody(text, onboardSessionId),
                sink = StreamSink.Archive,
                userText = text,
            )
            Product.AiMode.Companion -> stream(
                path = "companion/chat",
                body = chatBody(text, companionSessionId),
                sink = StreamSink.Companion,
                userText = text,
            )
            else -> Unit
        }
    }

    private fun chatBody(text: String, sessionId: String?) = buildJsonObject {
        put("message", text)
        if (!sessionId.isNullOrBlank()) put("session_id", sessionId)
    }

    private fun stream(path: String, body: JsonObject, sink: StreamSink, userText: String) {
        viewModelScope.launch {
            busy = true
            var speakReply = true
            var lines = sink.read() + ChatTurn("user", userText) + ChatTurn("assistant", "")
            sink.write(lines)
            try {
                withContext(Dispatchers.IO) {
                    api().stream(path, body) { event ->
                        main.post {
                            when (event) {
                                is SseEvent.Delta -> {
                                    val last = lines.last()
                                    lines = lines.dropLast(1) + last.copy(content = last.content + event.text)
                                    sink.write(lines)
                                    if (voiceReply) revealReply(lines.last().content, flush = false)
                                }
                                is SseEvent.Meta -> applyMeta(sink, event.raw)
                                is SseEvent.Failure -> {
                                    speakReply = false
                                    errorMessage = event.message
                                    if (lines.last().content.isBlank()) {
                                        lines = lines.dropLast(1) + ChatTurn("assistant", event.message)
                                        sink.write(lines)
                                    }
                                }
                                SseEvent.Done -> Unit
                            }
                        }
                    }
                }
            } catch (e: Exception) {
                speakReply = false
                fail(e)
            } finally {
                busy = false
                val reply = lines.lastOrNull()?.takeIf { it.role == "assistant" }?.content.orEmpty()
                if (voiceReply) {
                    voiceReplyDone = true
                    if (speakReply && reply.isNotBlank()) revealReply(reply, flush = true)
                    else finishSpeaking()
                } else if (speakReply && reply.isNotBlank()) {
                    speak(reply)
                } else if (voicePhase == VoicePhase.Responding) {
                    finishSpeaking()
                }
            }
        }
    }

    private fun applyMeta(sink: StreamSink, raw: JsonObject) {
        val sid = metaString(raw, "session_id")
        when (sink) {
            StreamSink.Archive -> {
                if (!sid.isNullOrBlank()) onboardSessionId = sid
                metaStringList(raw, "covered_topics")?.let { archiveCovered = it }
                metaBool(raw, "can_extract")?.let { canExtract = it }
            }
            StreamSink.Companion -> if (!sid.isNullOrBlank()) companionSessionId = sid
            StreamSink.Ideal -> if (!sid.isNullOrBlank()) idealSessionId = sid
            StreamSink.Plan -> Unit
        }
    }

    private fun resetChats() {
        archiveMessages = emptyList()
        archiveCovered = emptyList()
        canExtract = false
        companionMessages = listOf(ChatTurn("assistant", Product.COMPANION_OPENING))
        ideal = null
        idealMessages = emptyList()
        idealDescription = ""
        idealPersonality = ""
        plan = null
        planMessages = emptyList()
        focusTaskId = null
        candidates = emptyList()
        expressed = emptyList()
        received = emptyList()
        peer = null
        heartbeatMessages = emptyList()
        onboardSessionId = null
        companionSessionId = null
        idealSessionId = null
        listeningSessionId = null
        listeningBuffer = ""
        draft = ""
    }

    private fun launch(block: suspend () -> Unit) {
        viewModelScope.launch {
            busy = true
            try {
                block()
            } catch (e: Exception) {
                fail(e)
            } finally {
                busy = false
            }
        }
    }

    private fun fail(e: Exception) {
        if (e is ApiException && e.status == 401) {
            prefs.clearAuth()
            signedIn = false
        }
        errorMessage = e.message ?: "网络异常"
    }

    private enum class StreamSink { Archive, Companion, Ideal, Plan }

    private fun StreamSink.read(): List<ChatTurn> = when (this) {
        StreamSink.Archive -> archiveMessages
        StreamSink.Companion -> companionMessages
        StreamSink.Ideal -> idealMessages
        StreamSink.Plan -> planMessages
    }

    private fun StreamSink.write(lines: List<ChatTurn>) {
        when (this) {
            StreamSink.Archive -> archiveMessages = lines
            StreamSink.Companion -> companionMessages = lines
            StreamSink.Ideal -> idealMessages = lines
            StreamSink.Plan -> planMessages = lines
        }
    }

    override fun onCleared() {
        listening = false
        micGeneration += 1
        asrJob?.cancel()
        pumpJob?.cancel()
        readJob?.cancel()
        sauc?.close()
        sauc = null
        mic.stopPcm()
        tts?.shutdown()
        super.onCleared()
    }
}

enum class MicField { Chat, Plan, Heartbeat }

enum class VoicePhase { Idle, Listening, Recognizing, Responding, Speaking }

private const val CHUNK_BYTES = 16_000 * 2 * 3 / 2
private const val STREAM_CHUNK = 16_000 * 2 * 200 / 1000
