package app.harmonix.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

class ProductTest {
    @Test
    fun partnerCopyFollowsGender() {
        assertEquals("虚拟理想女友", Product.partnerCopy("male").pageTitle)
        assertEquals("理想男友", Product.partnerCopy("女").chip)
        assertEquals("虚拟理想对象", Product.partnerCopy(null).pageTitle)
        assertEquals("虚拟理想对象", Product.partnerCopy("other").pageTitle)
    }

    @Test
    fun archiveDefaultModeAndExtractGate() {
        assertEquals(Product.AiMode.Archive, Product.defaultAiMode(false))
        assertEquals(Product.AiMode.Companion, Product.defaultAiMode(true))
        assertTrue(Product.isArchiveComplete("traits_extracted"))
        assertFalse(Product.isArchiveComplete("init"))

        val locked = Product.extractAffordance(false, 2)
        assertFalse(locked.tappable)
        assertEquals("再聊几轮后可生成画像（已覆盖 2/6）", locked.label)
        assertTrue(Product.extractAffordance(true, 4).tappable)
    }

    @Test
    fun nudgesAreSuggestionsOnlyAndCapped() {
        val prompts = Product.nudgePrompts(listOf("work_identity"))
        assertEquals(2, prompts.size)
        assertEquals("我期待怎样的亲密关系", prompts[0])
    }

    @Test
    fun matchListsStaySeparatedAndHeartbeatIsSingle() {
        assertTrue(Product.isFreshCandidate("pending", confirmedByMe = false, declinedByMe = false))
        assertFalse(Product.isFreshCandidate("pending", confirmedByMe = true, declinedByMe = false))
        assertFalse(Product.isFreshCandidate("mutual", confirmedByMe = false, declinedByMe = false))
        assertEquals("m1", Product.onlyHeartbeat(listOf("m1", "m2")))
        assertNull(Product.onlyHeartbeat(emptyList<String>()))
    }

    @Test
    fun microphoneNeverStartsByItself() {
        assertFalse(
            Product.shouldStartMicrophoneAutomatically(
                enteredScreen = true,
                switchedVoiceKind = true,
                turnFinished = true,
                overlayOpened = true,
            ),
        )
    }

    @Test
    fun legalUrlStripsApiPrefix() {
        assertEquals(
            "https://yqchen.blog/ha/legal/privacy.html",
            Product.legalPage("https://yqchen.blog/ha/api/v1", "privacy"),
        )
    }

    @Test
    fun introStageAdvancesOnlyFromInit() {
        assertTrue(Product.shouldAdvanceIntroStage(null))
        assertTrue(Product.shouldAdvanceIntroStage("init"))
        assertFalse(Product.shouldAdvanceIntroStage("active"))
        assertFalse(Product.shouldAdvanceIntroStage("traits_extracted"))
    }

    @Test
    fun introButtonStartsTheJourneyOnlyOnTheLastPage() {
        assertEquals("下一页", Product.introButtonLabel(lastStep = false, busy = false))
        assertEquals("开始进入我的旅程", Product.introButtonLabel(lastStep = true, busy = false))
        assertEquals("正在进入…", Product.introButtonLabel(lastStep = true, busy = true))
    }

    @Test
    fun planLinesStayShortChinese() {
        assertEquals("吸引力提升", Product.aiModeLabel(Product.AiMode.Plan, null))
        assertEquals("每天练一次清晰表达", Product.plainSentence("Task 1: 每天练一次清晰表达"))
        assertEquals("", Product.plainSentence("pending"))
        assertEquals(
            "我们用可打卡练习把方向落成行动",
            Product.planReason("来自自我画像短板 成长点：；对齐优先级：1.、；我们用可打卡练习把方向落成行动。"),
        )
        val lines = Product.planTalkingPoints(
            tasks = listOf(PlanTask("a", "step_2 先把期待说清楚", null, "pending")),
            items = listOf("1. 不要用这一条"),
        )
        assertEquals(listOf("先把期待说清楚"), lines)
        val today = Product.todayPractice(PlanTask("id", "提升：expressive", "secure detail", "pending"))
        assertEquals("把感受说清楚", today?.title)
        assertEquals("还没开始", today?.status)
        assertEquals("写三句话：发生了什么、你的感受、你希望怎样。", today?.action)
        assertEquals("搜索「怎样把感受说清楚」。看一篇，抄一句能用的话。", today?.read)
        assertEquals("不用上传。三句话写在下面就够了。", today?.upload)
        assertFalse(today?.read.orEmpty().any { it in 'A'..'Z' || it in 'a'..'z' })
        val secure = Product.todayPractice(PlanTask("id", "提升：secure", null, "done"))
        assertEquals("更有安全感", secure?.title)
        assertEquals("已经做完", secure?.status)
        assertTrue(secure?.read.orEmpty().startsWith("搜索「"))
    }

    @Test
    fun voicePiecesJoinAndSpeakBeforeTheReplyEnds() {
        assertEquals("今天天气不错", Product.joinHeard("今天", "天气不错"))
        assertEquals("今天天气不错", Product.joinHeard("今天天气", "今天天气不错"))
        assertEquals("今天天气", Product.joinHeard("今天天气", ""))
        val early = Product.takeSpoken("我在，想先听你说。后面再说。", already = 0, flush = false)
        assertEquals(listOf("我在，想先听你说。", "后面再说。"), early.phrases)
        val rest = Product.takeSpoken("我在，想先听你说。后面再说。", already = early.spoken, flush = false)
        assertTrue(rest.phrases.isEmpty())
        val clause = Product.takeSpoken("我想先把这件事说清楚，再听你的想法", already = 0, flush = false)
        assertEquals(listOf("我想先把这件事说清楚，"), clause.phrases)
        val waiting = Product.takeSpoken("还没说完", already = 0, flush = false)
        assertTrue(waiting.phrases.isEmpty())
    }

    @Test
    fun portraitLineUsesIdealPartnerFirst() {
        val line = Product.portraitLine(listOf("温柔", "上海"), listOf("稳定"))
        assertTrue(line.startsWith("理想对象："))
        assertFalse(Product.hasIdealPortrait(emptyList()))
    }
}

class WavTest {
    @Test
    fun wrapsPcmAsWav() {
        val wav = pcm16ToWav(ByteArray(8) { it.toByte() }, sampleRate = 16_000)
        assertEquals("RIFF", wav.decodeToString(0, 4))
        assertEquals("WAVE", wav.decodeToString(8, 12))
        assertEquals(52, wav.size)
        assertEquals(8, wav[40].toInt() and 0xff)
    }
}

class SseParseTest {
    @Test
    fun readsDeltaMetaAndDone() {
        val raw = """
            data: {"type":"delta","text":"你好"}

            data: {"type":"meta","session_id":"abc","can_extract":true}

            data: {"type":"done"}

        """.trimIndent()
        val events = parseSseStream(raw)
        assertEquals(3, events.size)
        assertEquals("你好", (events[0] as SseEvent.Delta).text)
        assertEquals("abc", metaString((events[1] as SseEvent.Meta).raw, "session_id"))
        assertEquals(true, metaBool((events[1] as SseEvent.Meta).raw, "can_extract"))
        assertEquals(SseEvent.Done, events[2])
    }

    @Test
    fun surfacesStreamError() {
        val event = parseSseBlock("""data: {"type":"error","message":"AI 暂时不可用，请稍后再试"}""")
        assertEquals("AI 暂时不可用，请稍后再试", (event as SseEvent.Failure).message)
    }
}

class JsonParseTest {
    @Test
    fun idealProfileDoesNotInventTags() {
        val raw = """
            {
              "user_id": 1,
              "description": "",
              "personality_tags": [],
              "ready": false,
              "portrait": {"ideal_partner_profile": ["细腻", "北京"], "relationship_priorities": ["婚姻"]},
              "suggested_personality_tags": ["细腻"],
              "suggested_description": "细腻，在北京",
              "suggested_personality_text": "细腻"
            }
        """.trimIndent()
        val profile = parseIdealProfile(raw)
        assertEquals(emptyList(), profile.tags)
        assertEquals(listOf("细腻"), profile.suggestedTags)
        assertTrue(profile.hasPortrait)
        assertFalse(profile.ready)
        assertTrue(profile.portraitLine.contains("细腻"))
    }

    @Test
    fun matchesKeepScoreAndHideLockedPhoto() {
        val raw = """
            {"user_id":1,"matches":[{
              "id":9,"candidate_user_id":102,"score":0.86,"status":"pending",
              "score_breakdown":{"values":0.4},
              "ai_reason_text":"规则估算：价值观接近",
              "confirmed_by_me":false,"declined_by_me":false,"photo_unlocked":false,
              "profile":{"nickname":"小林","age":28,"location":"上海","photo_url":"https://x/a.jpg"}
            }]}
        """.trimIndent()
        val row = parseMatches(raw).single()
        assertEquals(0.86, row.score)
        assertEquals("小林", row.nickname)
        assertNull(row.photoUrl)
        assertTrue(Product.isFreshCandidate(row.status, row.confirmedByMe, row.declinedByMe))
    }

    @Test
    fun expressedAndReceivedStayOnTheirOwnKeys() {
        val expressed = parseExpressed(
            """{"expressed":[{"match_id":3,"target_user_id":4,"status":"mutual","other_confirmed":true}]}""",
        )
        val received = parseReceived(
            """{"received":[{"match_id":8,"requester_user_id":5,"status":"pending"}]}""",
        )
        assertEquals(3, expressed.single().matchId)
        assertTrue(expressed.single().otherConfirmed)
        assertEquals(5, received.single().peerUserId)
    }

    @Test
    fun heartbeatListAndErrorBody() {
        val peers = parseHeartbeatPeers(
            """{"matches":[{"match_id":1,"peer_user_id":2,"peer_nickname":"阿禾"},{"match_id":9,"peer_user_id":3}]}""",
        )
        assertEquals(1, Product.onlyHeartbeat(peers)?.matchId)
        val (code, message) = apiErrorMessage(
            400,
            """{"detail":{"code":"IDEAL_GF_PORTRAIT_INSUFFICIENT","message":"画像不足","request_id":"r"}}""",
        )
        assertEquals("IDEAL_GF_PORTRAIT_INSUFFICIENT", code)
        assertEquals("画像不足", message)
        assertEquals("服务暂时不可用，请稍后重试", apiErrorMessage(503, "nope").second)
    }

    @Test
    fun openingIsAssistantOnly() {
        val lines = visibleHistory(emptyList(), Product.COMPANION_OPENING)
        assertEquals(1, lines.size)
        assertEquals("assistant", lines.single().role)
        assertTrue(lines.none { it.role == "user" && it.content == "你好" })
    }
}
