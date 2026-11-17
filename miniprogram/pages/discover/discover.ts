// pages/discover/discover.ts — AI Tab parity with iOS UnifiedChatView
// Modes: 完善档案 | 陪伴 | 提升计划 | 理想对象(性别文案) + 倾听/陪聊 voice overlays

import { store } from '../../store/store'
import { getDiscoverTopics } from '../../api/ai'
import { listCompanionSessions, getCompanionSession, streamCompanionChat } from '../../api/companion'
import {
  getOnboardSession,
  streamOnboardChat,
  getUser,
  getRelationshipProfile,
} from '../../api/user'
import {
  getImprovementSession,
  streamImprovementChat,
  draftImprovementPlan,
  confirmImprovementPlan,
  updateImprovementTask,
  type ImprovementFocus,
  type ImprovementTask,
  type ImprovementProgress,
} from '../../api/improvement'
import {
  getIdealGirlfriendProfile,
  getIdealGirlfriendSession,
  putIdealGirlfriendProfile,
  uploadIdealGirlfriendPhoto,
  deleteIdealGirlfriendPhoto,
  streamIdealGirlfriendChat,
  type IdealGirlfriendProfile,
} from '../../api/idealGirlfriend'
import {
  openVoiceSession,
  finalizeVoiceSession,
  streamVoiceTextTurn,
  type VoiceMode,
} from '../../api/voice'
import { logger } from '../../utils/logger'
import { showError, showSuccess } from '../../utils/toast'
import { getLlmHealth } from '../../api/system'
import { INTRO_STORAGE_KEY } from '../../utils/constants'
import { isPrivacyAccepted } from '../../utils/legalContent'
import { normalizeAsrTranscript } from '../../utils/asrText'
import { createVoiceRecorder, type VoiceRecorder } from '../../utils/voice'
import {
  AI_TAB_MODES,
  ARCHIVE_ALL_TOPICS,
  ARCHIVE_TOPIC_LABELS,
  IDEAL_GF_PERSONALITY_TAGS,
  PLAN_PAGE_TITLE,
  aiTabLabel,
  archiveDimensionsFromCovered,
  defaultAITabMode,
  idealPartnerCopy,
  isArchiveComplete,
  isIdealGirlfriendProfileReady,
  type AITabMode,
} from '../../utils/aiTab'
import type { DiscoverTopic } from '../../api/ai'
import type { SessionSummary, SessionHistory } from '../../api/companion'

type ChatMessage = { id: number; from: 'ai' | 'user'; text: string; streaming: boolean }

function idealGfSummaryMeta(tags: string[], hasPhoto: boolean, fromPortrait = false): string {
  const base = tags.length ? tags.join(' · ') : '无标签'
  const bits = [base]
  if (fromPortrait) bits.push('性格来自画像')
  if (hasPhoto) bits.push('已上传照片')
  return bits.join(' · ')
}

function idealGfPortraitLine(profile: IdealGirlfriendProfile): string {
  const p = profile.portrait
  if (!p) return ''
  const bits: string[] = []
  if (p.ideal_partner_profile?.length) {
    bits.push(`理想对象：${p.ideal_partner_profile.slice(0, 4).join('、')}`)
  }
  if (p.relationship_priorities?.length) {
    bits.push(`优先级：${p.relationship_priorities.slice(0, 3).join('、')}`)
  }
  if (p.self_profile?.length) {
    bits.push(`沟通画像：${p.self_profile.slice(0, 3).join('、')}`)
  }
  return bits.join(' · ')
}

function mergeIdealGfTags(profile: IdealGirlfriendProfile): string[] {
  const suggested = profile.suggested_personality_tags || []
  if (!suggested.length) return [...IDEAL_GF_PERSONALITY_TAGS]
  const seen = new Set<string>()
  const out: string[] = []
  for (const t of [...suggested, ...IDEAL_GF_PERSONALITY_TAGS]) {
    if (!t || seen.has(t)) continue
    seen.add(t)
    out.push(t)
    if (out.length >= 16) break
  }
  return out
}

function mergeIdealGfTagPool(selected: string[], pool: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const t of [...selected, ...pool, ...IDEAL_GF_PERSONALITY_TAGS]) {
    if (!t || seen.has(t)) continue
    seen.add(t)
    out.push(t)
    if (out.length >= 16) break
  }
  return out
}

function idealGfTagPatch(
  selected: string[],
  pool: string[],
  hasPhoto: boolean,
  fromPortrait = false,
) {
  const sel = [...selected]
  const all = mergeIdealGfTagPool(sel, pool)
  const selectedSet = new Set(sel)
  return {
    idealGfSelectedTags: sel,
    idealGfTags: all,
    idealGfTagItems: all.map((name) => ({ name, on: selectedSet.has(name) })),
    idealGfSummaryMeta: idealGfSummaryMeta(sel, hasPhoto, fromPortrait),
  }
}

const FALLBACK_TOPICS: DiscoverTopic[] = [
  { id: 'f1', category: 'self', text: '我在感情里最害怕什么？', prompt: '帮我聊聊我在感情里最深的恐惧' },
  { id: 'f2', category: 'relation', text: '什么样的相处方式让我最舒服？', prompt: '帮我探索让我感到舒适的相处模式' },
  { id: 'f3', category: 'partner', text: '我理想中的另一半是什么样的？', prompt: '帮我梳理我对理想伴侣的真实期待' },
]

function timeGreeting(): string {
  const h = new Date().getHours()
  if (h < 6) return '夜深了，还没睡'
  if (h < 12) return '早上好'
  if (h < 14) return '中午好'
  if (h < 18) return '下午好'
  if (h < 22) return '晚上好'
  return '夜深了'
}

Page({
  data: {
    userId: 0,
    greeting: '',
    statusBarHeight: 44,
    navBarHeight: 88,
    llmStatus: '检查中',
    llmStatusColor: '#94a3b8',

    aiMode: 'companion' as AITabMode,
    viewerGender: null as string | null,
    modeChips: AI_TAB_MODES.map((m) => ({ mode: m, label: aiTabLabel(m, null) })),
    planPageTitle: PLAN_PAGE_TITLE,
    archiveComplete: false,
    coveredCount: 0,
    coveredPercent: 0,
    archiveTotal: ARCHIVE_ALL_TOPICS.length,
    archiveCanExtract: false,
    archiveDimensions: archiveDimensionsFromCovered([]),
    coverageTip: '',
    voiceLiveCaption: '',
    planPhase: 'discover',
    planItems: [] as string[],
    proposedFocus: [] as ImprovementFocus[],
    planTasks: [] as ImprovementTask[],
    planTodayTasks: [] as ImprovementTask[],
    planDayIndex: 0,
    planDailyBrief: '' as string,
    planProgress: null as ImprovementProgress | null,
    planRationale: '',
    planHowToExecute: '',
    planExpectedOutcomes: [] as string[],
    planIntroCollapsed: false,
    planDrafting: false,
    showConfirmPlan: false,
    planConfirming: false,

    idealGfPageTitle: idealPartnerCopy(null).pageTitle,
    idealGfTags: IDEAL_GF_PERSONALITY_TAGS,
    idealGfTagItems: IDEAL_GF_PERSONALITY_TAGS.map((name) => ({ name, on: false })) as Array<{
      name: string
      on: boolean
    }>,
    idealGfEditing: true,
    idealGfReady: false,
    idealGfDescription: '',
    idealGfPersonalityText: '',
    idealGfSelectedTags: [] as string[],
    idealGfPhotoUrl: '',
    idealGfSummaryMeta: '无标签',
    idealGfPortraitLine: '',
    idealGfHasPortrait: false,
    idealGfSaving: false,
    idealGfUploading: false,
    idealGfSessionId: null as string | null,

    topics: [] as DiscoverTopic[],
    topicsLoading: true,

    chatMessages: [] as ChatMessage[],
    chatDraft: '',
    chatStreaming: false,
    chatSessionId: null as string | null,
    archiveSessionId: null as string | null,
    planSessionId: null as string | null,
    chatScrollAnchor: '',
    composerPlaceholder: '把你现在最真实的想法发给我…',
    headerTitle: '合拍助手',
    voiceKind: 'companion' as 'companion' | 'listening',
    chatListening: false,
    pendingListenText: '',

    historyOpen: false,
    sessions: [] as SessionSummary[],
    sessionsLoaded: false,

    // Voice overlay
    voiceOpen: false,
    voiceTitle: '',
    voiceMode: 'companion' as VoiceMode,
    voiceContinuous: true,
    voiceHint: '正在连接…',
    voiceMessages: [] as ChatMessage[],
    voiceListening: false,
    voiceBusy: false,
    voiceHasInterim: false,
  },

  _streamAbortId: 0,
  _chatCancel: null as null | (() => void),
  _voiceCancel: null as null | (() => void),
  _voiceSessionId: null as string | null,
  _voiceRecorder: null as VoiceRecorder | null,
  _voiceBubbleId: null as number | null,
  _inlineRecorder: null as VoiceRecorder | null,
  _inlineBubbleId: null as number | null,
  _listenSessionId: null as string | null,
  _finishingUtterance: false,
  _didApplyDefault: false,
  _skipCoverageTip: true,
  _coveredTopics: [] as string[],
  _coverageTipTimer: null as ReturnType<typeof setTimeout> | null,

  onLoad() {
    const info = wx.getWindowInfo()
    const sbh = info.statusBarHeight ?? 44
    this.setData({
      userId: store.get('currentUserId'),
      greeting: timeGreeting(),
      statusBarHeight: sbh,
      navBarHeight: sbh + 44,
    })
    this._checkOnboardingGate()
  },

  onShow() {
    this.setData({ userId: store.get('currentUserId') })
    const tabBar = this.getTabBar() as unknown as {
      init: (i: number) => void
      setHeartbeat?: (v: boolean) => void
    }
    tabBar?.init?.(0)
    tabBar?.setHeartbeat?.(store.get('hasHeartbeat'))
    // Refresh archive completeness after extract / review return
    if (this._didApplyDefault && !this.data.voiceOpen) {
      void this._refreshArchiveGate()
    }
  },

  onUnload() {
    this._streamAbortId++
    this._chatCancel?.()
    this._chatCancel = null
    this._voiceCancel?.()
    try { this._voiceRecorder?.stop() } catch { /* ignore */ }
    try { this._inlineRecorder?.cancel() } catch { /* ignore */ }
    if (this._voiceSessionId) {
      void finalizeVoiceSession(this._voiceSessionId).catch(() => undefined)
    }
    if (this._listenSessionId) {
      void finalizeVoiceSession(this._listenSessionId).catch(() => undefined)
    }
  },

  _presentCoverageTip(topicKey: string) {
    const label = ARCHIVE_TOPIC_LABELS[topicKey] || topicKey
    this.setData({ coverageTip: `对你的「${label}」了解增加了` })
    if (this._coverageTipTimer) clearTimeout(this._coverageTipTimer)
    this._coverageTipTimer = setTimeout(() => {
      this.setData({ coverageTip: '' })
      this._coverageTipTimer = null
    }, 2600)
  },

  _applyCoveredTopics(next: string[]) {
    if (!this._skipCoverageTip) {
      const oldSet = new Set(this._coveredTopics)
      const newly = ARCHIVE_ALL_TOPICS.find((k) => next.includes(k) && !oldSet.has(k))
      if (newly) this._presentCoverageTip(newly)
    }
    this._skipCoverageTip = false
    this._coveredTopics = next
    this.setData({
      coveredCount: ARCHIVE_ALL_TOPICS.filter((t) => next.includes(t)).length,
      coveredPercent: Math.round(
        (ARCHIVE_ALL_TOPICS.filter((t) => next.includes(t)).length / ARCHIVE_ALL_TOPICS.length) * 100,
      ),
      archiveDimensions: archiveDimensionsFromCovered(next),
    })
  },

  _checkOnboardingGate() {
    // Privacy + terms must be accepted before wx.login / PII APIs (WeChat review).
    if (!isPrivacyAccepted()) {
      logger.info('discover', 'privacy not accepted, redirecting to /intro')
      wx.reLaunch({ url: '/pages/intro/intro' })
      return
    }
    const seen = wx.getStorageSync(INTRO_STORAGE_KEY) as string
    if (!seen) {
      logger.info('discover', 'intro not seen, redirecting to /intro')
      wx.reLaunch({ url: '/pages/intro/intro' })
      return
    }
    const app = getApp<IAppOption>()
    // Returning users who already consented: ensure login ran (app.onLaunch may have skipped).
    if (typeof app.startLoginAfterConsent === 'function' && !store.get('token')) {
      app.startLoginAfterConsent()
    }
    const wait = typeof app.waitForLogin === 'function'
      ? app.waitForLogin()
      : Promise.resolve()
    void wait.then(() => this._bootstrap())
  },

  async _refreshArchiveGate() {
    try {
      const user = await getUser()
      const complete = isArchiveComplete(user.onboarding_stage)
      this.setData({ archiveComplete: complete })
    } catch {
      /* soft-fail */
    }
  },

  async _bootstrap() {
    this._checkLlmHealth()
    try {
      const user = await getUser()
      const complete = isArchiveComplete(user.onboarding_stage)
      const gender = user.gender ?? null
      const copy = idealPartnerCopy(gender)
      const mode = this._didApplyDefault
        ? (this.data.aiMode as AITabMode)
        : defaultAITabMode(complete)
      this._didApplyDefault = true
      this.setData({
        archiveComplete: complete,
        aiMode: mode,
        viewerGender: gender,
        modeChips: AI_TAB_MODES.map((m) => ({ mode: m, label: aiTabLabel(m, gender) })),
        idealGfPageTitle: copy.pageTitle,
      })
      await this._loadModeSurface(mode)
    } catch (err) {
      logger.warn('discover', `bootstrap failed: ${String(err)}`)
      await this._loadModeSurface(this.data.aiMode as AITabMode)
    }
  },

  _checkLlmHealth() {
    getLlmHealth()
      .then((h) => {
        let label: string
        let color: string
        if (h.responses_api.ok) {
          label = '助手可用'; color = '#16a34a'
        } else if (h.chat_completions.ok) {
          label = '兼容模式'; color = '#f59e0b'
        } else {
          label = '助手不可用'; color = '#ef4444'
        }
        this.setData({ llmStatus: label, llmStatusColor: color })
      })
      .catch((err: unknown) => {
        // status 0 / 无响应 = 后端未接通；有 HTTP 但失败 = 助手侧异常
        const status =
          err && typeof err === 'object' && 'status' in err
            ? Number((err as { status?: number }).status)
            : NaN
        const label = !status || status === 0 ? '后端未接通' : '助手不可用'
        this.setData({ llmStatus: label, llmStatusColor: '#ef4444' })
      })
  },

  async _loadModeSurface(mode: AITabMode) {
    this._streamAbortId++
    this._chatCancel?.()
    this._chatCancel = null
    try { this._inlineRecorder?.cancel() } catch { /* ignore */ }
    this._inlineBubbleId = null
    this._finishingUtterance = false
    this.setData({
      chatMessages: [],
      chatStreaming: false,
      chatListening: false,
      pendingListenText: '',
      chatDraft: '',
      planConfirming: false,
      headerTitle:
        mode === 'archive'
          ? '完善档案'
          : mode === 'plan'
            ? '提升计划'
            : mode === 'ideal_girlfriend'
              ? idealPartnerCopy(this.data.viewerGender).pageTitle
              : '合拍助手',
      greeting:
        mode === 'archive'
          ? '围绕六个方面慢慢了解你'
          : timeGreeting(),
      composerPlaceholder:
        mode === 'archive'
          ? '说说和婚恋相关的真实想法…'
          : mode === 'plan'
            ? '说说你想提升的方向或任务进展…'
            : mode === 'ideal_girlfriend'
              ? '和你的理想对象聊聊…'
              : '把你现在最真实的想法发给我…',
    })

    if (mode === 'companion') {
      this._loadTopics()
      try {
        const list = await listCompanionSessions()
        this.setData({ sessions: list, sessionsLoaded: true })
      } catch {
        this.setData({ sessionsLoaded: true })
      }
      return
    }

    if (mode === 'archive') {
      try {
        const session = await getOnboardSession()
        const covered = session.covered_topics ?? []
        const coveredCount = ARCHIVE_ALL_TOPICS.filter((t) => covered.includes(t)).length
        const history = session.history ?? []
        const msgs: ChatMessage[] =
          history.length > 0
            ? history.map((h, i) => ({
                id: i,
                from: h.role === 'assistant' ? 'ai' : 'user',
                text: h.content,
                streaming: false,
              }))
            : session.opening_message
              ? [{ id: 0, from: 'ai', text: session.opening_message, streaming: false }]
              : []
        this._skipCoverageTip = true
        this._coveredTopics = covered
        this.setData({
          archiveSessionId: session.session_id,
          coveredCount,
          coveredPercent: Math.round((coveredCount / ARCHIVE_ALL_TOPICS.length) * 100),
          archiveCanExtract: session.can_extract,
          archiveDimensions: archiveDimensionsFromCovered(covered),
          chatMessages: msgs,
        })
        this._scrollToBottom()
      } catch (err) {
        showError(err instanceof Error ? err.message : '档案会话加载失败')
        this.setData({
          chatMessages: [{ id: Date.now(), from: 'ai', text: '档案会话暂时不可用，请稍后重试。', streaming: false }],
        })
      }
      return
    }

    if (mode === 'ideal_girlfriend') {
      try {
        const profile = await getIdealGirlfriendProfile()
        const tags =
          (profile.personality_tags?.length
            ? profile.personality_tags
            : profile.suggested_personality_tags) || []
        const photo = profile.photo_url || ''
        const desc =
          profile.description || profile.suggested_description || ''
        const ptext =
          profile.personality_text || profile.suggested_personality_text || ''
        this.setData({
          idealGfReady: profile.ready,
          idealGfEditing: !profile.ready,
          idealGfDescription: desc,
          idealGfPersonalityText: ptext,
          idealGfPhotoUrl: photo,
          idealGfPortraitLine: idealGfPortraitLine(profile),
          idealGfHasPortrait: Boolean(
            profile.portrait &&
              ((profile.portrait.ideal_partner_profile?.length ?? 0) > 0 ||
                (profile.portrait.relationship_priorities?.length ?? 0) > 0 ||
                ((profile.portrait.self_profile?.length ?? 0) > 0 &&
                  (profile.portrait.trait_highlights?.length ?? 0) > 0)),
          ),
          ...idealGfTagPatch(
            tags,
            mergeIdealGfTags(profile),
            !!photo,
            !!profile.personality_from_portrait,
          ),
        })
        // Keep summary meta aligned with effective tags when portrait-derived.
        if (profile.effective_personality_tags?.length) {
          this.setData({
            idealGfSummaryMeta: idealGfSummaryMeta(
              profile.effective_personality_tags,
              !!photo,
              !!profile.personality_from_portrait,
            ),
          })
        }
        if (profile.ready) {
          const session = await getIdealGirlfriendSession()
          const history = session.history ?? []
          const msgs: ChatMessage[] =
            history.length > 0
              ? history.map((h, i) => ({
                  id: i,
                  from: h.role === 'assistant' || h.role === 'ai' ? 'ai' : 'user',
                  text: h.content,
                  streaming: false,
                }))
              : session.opening_message
                ? [{ id: 0, from: 'ai', text: session.opening_message, streaming: false }]
                : []
          this.setData({
            idealGfSessionId: session.session_id,
            chatMessages: msgs,
            idealGfPhotoUrl: session.photo_url || photo || this.data.idealGfPhotoUrl || '',
          })
          this._scrollToBottom()
        }
      } catch (err) {
        showError(
          err instanceof Error
            ? err.message
            : idealPartnerCopy(this.data.viewerGender).loadError,
        )
      }
      return
    }

    // plan
    try {
      const [session, profile] = await Promise.all([
        getImprovementSession(),
        getRelationshipProfile().catch(() => null),
      ])
      const planItems =
        (session.plan_items && session.plan_items.length > 0)
          ? session.plan_items
          : (profile?.growth_plan ?? [])
      const history = session.history ?? []
      const msgs: ChatMessage[] =
        history.length > 0
          ? history.map((h, i) => ({
              id: i,
              from: h.role === 'assistant' || h.role === 'ai' ? 'ai' : 'user',
              text: h.content,
              streaming: false,
            }))
          : session.opening_message
            ? [{ id: 0, from: 'ai', text: session.opening_message, streaming: false }]
            : []
      this.setData({
        planSessionId: session.session_id,
        planPhase: session.phase,
        planItems,
        proposedFocus: session.proposed_focus ?? [],
        planTasks: session.tasks ?? [],
        planTodayTasks: session.today_tasks ?? [],
        planDayIndex: session.day_index ?? 0,
        planDailyBrief: session.daily_brief ?? '',
        planProgress: session.progress ?? null,
        planRationale: session.rationale ?? '',
        planHowToExecute: session.how_to_execute ?? '',
        planExpectedOutcomes: session.expected_outcomes ?? [],
        planIntroCollapsed: !!wx.getStorageSync(`plan_intro_collapsed_${session.session_id}`),
        showConfirmPlan: session.phase === 'awaiting_confirm' || (session.proposed_focus?.length ?? 0) > 0,
        chatMessages: msgs,
      })
      this._scrollToBottom()

      const needsDraft =
        session.phase !== 'coaching' &&
        (session.proposed_focus?.length ?? 0) > 0 &&
        (!(session.plan_items?.length) || !(session.rationale || '').trim())
      if (needsDraft) {
        await this._ensurePlanDraft(session.session_id, session.proposed_focus ?? [], false)
      }
    } catch (err) {
      showError(err instanceof Error ? err.message : '提升计划加载失败')
      this.setData({
        chatMessages: [{ id: Date.now(), from: 'ai', text: '提升教练暂时不可用，请稍后重试。', streaming: false }],
      })
    }
  },

  _loadTopics() {
    this.setData({ topicsLoading: true })
    getDiscoverTopics()
      .then((resp) => {
        const topics = (resp.topics && resp.topics.length > 0) ? resp.topics : FALLBACK_TOPICS
        this.setData({ topics, topicsLoading: false })
      })
      .catch(() => {
        this.setData({ topics: FALLBACK_TOPICS, topicsLoading: false })
      })
  },

  onModeTap(e: WechatMiniprogram.TouchEvent) {
    const mode = e.currentTarget.dataset['mode'] as AITabMode
    if (!mode || mode === this.data.aiMode) return
    this.setData({ aiMode: mode })
    void this._loadModeSurface(mode)
  },

  _scrollToBottom() {
    this.setData({ chatScrollAnchor: 'chat-bottom' })
    setTimeout(() => this.setData({ chatScrollAnchor: '' }), 50)
  },

  onChatDraftInput(e: WechatMiniprogram.Input) {
    this.setData({ chatDraft: e.detail.value })
  },

  onChatSend() {
    const text = this.data.chatDraft.trim()
    if (!text || this.data.chatStreaming) return
    if (this.data.voiceKind === 'listening') {
      const prev = (this.data.pendingListenText || '').trim()
      const merged = prev ? `${prev}\n${text}` : text
      this.setData({ chatDraft: '', pendingListenText: merged, chatListening: false })
      void this._sendListeningTurn(merged)
      return
    }
    this._sendMessage(text)
  },

  onSwitchChatVoiceKind(e: WechatMiniprogram.TouchEvent) {
    const kind = e.currentTarget.dataset['kind'] as string
    if (kind !== 'companion' && kind !== 'listening') return
    if (kind === this.data.voiceKind) return
    try { this._inlineRecorder?.cancel() } catch { /* ignore */ }
    this._inlineBubbleId = null
    this._finishingUtterance = false
    this.setData({
      voiceKind: kind as 'companion' | 'listening',
      chatListening: false,
      pendingListenText: '',
    })
  },

  onToggleChatMic() {
    if (this.data.chatStreaming) return
    const recorder = this._ensureInlineRecorder()
    if (this.data.chatListening || recorder.isRecording()) {
      recorder.stop()
      return
    }
    const seed =
      this.data.voiceKind === 'listening'
        ? (this.data.pendingListenText || '').trim() || '正在聆听…'
        : '正在聆听…'
    this.setData({ chatListening: true })
    this._upsertInlineBubble(seed, true)
    recorder.start()
  },

  onFinishChatUtterance() {
    if (this.data.voiceKind !== 'listening' || this.data.chatStreaming) return
    if (this.data.chatListening || this._inlineRecorder?.isRecording()) {
      this._finishingUtterance = true
      this._inlineRecorder?.stop()
      return
    }
    const pending = (this.data.pendingListenText || '').trim()
    if (!pending) {
      showError('请先说话或输入文字')
      return
    }
    void this._sendListeningTurn(pending)
  },

  _ensureInlineRecorder() {
    if (this._inlineRecorder) return this._inlineRecorder
    this._inlineRecorder = createVoiceRecorder({
      onStart: () => {
        const seed =
          this.data.voiceKind === 'listening'
            ? (this.data.pendingListenText || '').trim() || '正在聆听…'
            : '正在聆听…'
        this.setData({ chatListening: true })
        this._upsertInlineBubble(seed, true)
      },
      onInterim: (text) => {
        let show = (text || '').trim() || '正在聆听…'
        if (this.data.voiceKind === 'listening') {
          const prev = (this.data.pendingListenText || '').trim()
          if (show !== '正在聆听…' && prev && !show.startsWith(prev)) {
            show = `${prev}${show}`
          } else if (show === '正在聆听…' && prev) {
            show = prev
          }
        }
        this.setData({ chatListening: true })
        this._upsertInlineBubble(show, true)
      },
      onTranscript: (text) => {
        const spoken = (text || '').trim()
        this.setData({ chatListening: false })
        if (this.data.voiceKind === 'listening') {
          const prev = (this.data.pendingListenText || '').trim()
          const merged = prev ? `${prev}${spoken}` : spoken
          this.setData({ pendingListenText: merged })
          this._upsertInlineBubble(merged || '正在聆听…', true)
          if (this._finishingUtterance) {
            this._finishingUtterance = false
            void this._sendListeningTurn(merged)
          }
          return
        }
        this._upsertInlineBubble(spoken, false)
        const bubbleId = this._inlineBubbleId
        this._sendMessage(spoken, { reuseBubbleId: bubbleId })
      },
      onError: () => {
        this.setData({ chatListening: false })
        this._dropInlineBubble()
        if (this._finishingUtterance) {
          this._finishingUtterance = false
          const pending = (this.data.pendingListenText || '').trim()
          if (pending) void this._sendListeningTurn(pending)
        }
      },
    })
    return this._inlineRecorder
  },

  _upsertInlineBubble(text: string, streaming: boolean) {
    const show = (text || '').trim() || '正在聆听…'
    const list = [...this.data.chatMessages]
    const id = this._inlineBubbleId
    if (id != null) {
      const idx = list.findIndex((m) => m.id === id)
      if (idx >= 0) {
        list[idx] = { ...list[idx], text: show, streaming }
        this.setData({ chatMessages: list })
        this._scrollToBottom()
        return
      }
    }
    const newId = Date.now()
    this._inlineBubbleId = newId
    list.push({ id: newId, from: 'user', text: show, streaming })
    this.setData({ chatMessages: list })
    this._scrollToBottom()
  },

  _dropInlineBubble() {
    const id = this._inlineBubbleId
    if (id == null) return
    const list = [...this.data.chatMessages]
    const idx = list.findIndex((m) => m.id === id)
    if (idx < 0) return
    const cur = list[idx]
    if (cur.from === 'user' && cur.streaming && (!cur.text.trim() || cur.text === '正在聆听…')) {
      list.splice(idx, 1)
      this._inlineBubbleId = null
      this.setData({ chatMessages: list })
    }
  },

  async _sendListeningTurn(raw: string) {
    const text = (raw || '').trim()
    if (!text || text === '正在聆听…' || this.data.chatStreaming) {
      if (!text || text === '正在聆听…') showError('请先说话或输入文字')
      return
    }
    const myAbortId = ++this._streamAbortId
    const bubbleId = this._inlineBubbleId
    this._inlineBubbleId = null
    const userId = bubbleId ?? Date.now()
    const aiId = userId + 1
    const prior = this.data.chatMessages.filter((m) => m.id !== userId)
    this.setData({
      chatMessages: [
        ...prior,
        { id: userId, from: 'user', text, streaming: false },
        { id: aiId, from: 'ai', text: '', streaming: true },
      ],
      chatDraft: '',
      chatListening: false,
      pendingListenText: '',
      chatStreaming: true,
    })
    this._scrollToBottom()
    try {
      if (!this._listenSessionId) {
        const opened = await openVoiceSession('listening_record')
        this._listenSessionId = opened.session_id
      }
    } catch (err) {
      if (this._streamAbortId !== myAbortId) return
      const msg = err instanceof Error ? err.message : '倾听会话启动失败'
      const msgs = this.data.chatMessages.map((m) =>
        m.id === aiId ? { ...m, text: msg, streaming: false } : m,
      )
      this.setData({ chatMessages: msgs, chatStreaming: false })
      return
    }
    if (this._streamAbortId !== myAbortId) return
    const sessionId = this._listenSessionId
    if (!sessionId) {
      this.setData({ chatStreaming: false })
      return
    }
    this._chatCancel?.()
    this._chatCancel = streamVoiceTextTurn(
      sessionId,
      text,
      (chunk) => {
        if (this._streamAbortId !== myAbortId) return
        const msgs = this.data.chatMessages.map((m) =>
          m.id === aiId ? { ...m, text: m.text + chunk } : m,
        )
        this.setData({ chatMessages: msgs })
        this._scrollToBottom()
      },
      () => {
        if (this._streamAbortId !== myAbortId) return
        const msgs = this.data.chatMessages.map((m) =>
          m.id === aiId ? { ...m, streaming: false } : m,
        )
        this.setData({ chatMessages: msgs, chatStreaming: false })
      },
      (errMsg) => {
        if (this._streamAbortId !== myAbortId) return
        const msgs = this.data.chatMessages.map((m) =>
          m.id === aiId ? { ...m, text: errMsg, streaming: false } : m,
        )
        this.setData({ chatMessages: msgs, chatStreaming: false })
      },
      (meta) => {
        if (this._streamAbortId !== myAbortId) return
        if (meta.covered_topics) this._applyCoveredTopics(meta.covered_topics)
      },
    )
  },

  onTopicTap(e: WechatMiniprogram.TouchEvent) {
    const prompt = e.currentTarget.dataset['prompt'] as string
    if (!prompt) return
    this.setData({ aiMode: 'companion', chatDraft: '' }, () => {
      void this._loadModeSurface('companion').then(() => this._sendMessage(prompt))
    })
  },

  _sendMessage(text: string, opts?: { reuseBubbleId?: number | null }) {
    const userMsgId = Date.now()
    const aiMsgId = userMsgId + 1
    const myAbortId = ++this._streamAbortId
    const mode = this.data.aiMode as AITabMode
    const reuseId = opts?.reuseBubbleId
    const reused =
      reuseId != null && this.data.chatMessages.some((m) => m.id === reuseId)
    const chatMessages: ChatMessage[] = reused
      ? [
          ...this.data.chatMessages.map((m) =>
            m.id === reuseId ? { ...m, text, streaming: false } : m,
          ),
          { id: aiMsgId, from: 'ai', text: '', streaming: true },
        ]
      : [
          ...this.data.chatMessages,
          { id: userMsgId, from: 'user', text, streaming: false },
          { id: aiMsgId, from: 'ai', text: '', streaming: true },
        ]
    this._inlineBubbleId = null

    this.setData({
      chatMessages,
      chatDraft: '',
      chatStreaming: true,
      chatListening: false,
    })
    this._scrollToBottom()

    const onDelta = (chunk: string) => {
      if (this._streamAbortId !== myAbortId) return
      const msgs = this.data.chatMessages.map((m) =>
        m.id === aiMsgId ? { ...m, text: m.text + chunk } : m,
      )
      this.setData({ chatMessages: msgs })
      this._scrollToBottom()
    }
    const onDone = () => {
      if (this._streamAbortId !== myAbortId) return
      const msgs = this.data.chatMessages.map((m) =>
        m.id === aiMsgId ? { ...m, streaming: false } : m,
      )
      this.setData({ chatStreaming: false, chatMessages: msgs })
    }
    const onError = (errMsg: string) => {
      if (this._streamAbortId !== myAbortId) return
      const msgs = this.data.chatMessages.map((m) =>
        m.id === aiMsgId ? { ...m, text: errMsg, streaming: false } : m,
      )
      this.setData({ chatStreaming: false, chatMessages: msgs })
    }

    this._chatCancel?.()
    this._chatCancel = null

    if (mode === 'archive') {
      this._chatCancel = streamOnboardChat(
        text,
        this.data.archiveSessionId,
        onDelta,
        (meta) => {
          if (this._streamAbortId !== myAbortId) return
          const covered = meta.covered_topics ?? []
          this._applyCoveredTopics(covered)
          this.setData({
            archiveCanExtract: meta.can_extract,
          })
        },
        onDone,
        onError,
      )
    } else if (mode === 'companion') {
      this._chatCancel = streamCompanionChat(
        text,
        this.data.chatSessionId,
        onDelta,
        (meta) => {
          if (this._streamAbortId !== myAbortId) return
          this.setData({ chatSessionId: meta.session_id, sessionsLoaded: false })
          if (meta.covered_topics) this._applyCoveredTopics(meta.covered_topics)
        },
        onDone,
        onError,
      )
    } else if (mode === 'plan') {
      this._chatCancel = streamImprovementChat(
        text,
        this.data.planSessionId,
        onDelta,
        (meta) => {
          if (this._streamAbortId !== myAbortId) return
          this.setData({
            planSessionId: meta.session_id,
            planPhase: meta.phase,
            proposedFocus: meta.proposed_focus ?? this.data.proposedFocus,
            planItems: meta.plan_items ?? this.data.planItems,
            planTasks: meta.tasks ?? this.data.planTasks,
            planRationale: meta.rationale ?? this.data.planRationale,
            planHowToExecute: meta.how_to_execute ?? this.data.planHowToExecute,
            planExpectedOutcomes: meta.expected_outcomes ?? this.data.planExpectedOutcomes,
            planTodayTasks: meta.today_tasks ?? this.data.planTodayTasks,
            planDayIndex: meta.day_index ?? this.data.planDayIndex,
            planDailyBrief: meta.daily_brief ?? this.data.planDailyBrief,
            planProgress: meta.progress ?? this.data.planProgress,
            showConfirmPlan:
              meta.phase === 'awaiting_confirm' ||
              (meta.proposed_focus?.length ?? 0) > 0,
          })
          if (
            meta.phase === 'awaiting_confirm' &&
            (meta.proposed_focus?.length ?? 0) > 0 &&
            !(meta.plan_items?.length) &&
            meta.session_id
          ) {
            void this._ensurePlanDraft(meta.session_id, meta.proposed_focus ?? [], false)
          }
        },
        onDone,
        onError,
      )
    } else if (mode === 'ideal_girlfriend') {
      if (!this.data.idealGfReady) {
        onError('请先完善理想对象档案后再对话')
        return
      }
      this._chatCancel = streamIdealGirlfriendChat(
        text,
        this.data.idealGfSessionId,
        onDelta,
        (meta) => {
          if (this._streamAbortId !== myAbortId) return
          this.setData({ idealGfSessionId: meta.session_id })
        },
        onDone,
        onError,
      )
    }
  },

  async _ensurePlanDraft(
    sessionId: string,
    focus: ImprovementFocus[],
    force: boolean,
  ) {
    if (this.data.planDrafting || this.data.planConfirming) return
    this.setData({ planDrafting: true })
    try {
      const keys = (focus || []).map((f) => f.key)
      const drafted = await draftImprovementPlan(sessionId, keys.length ? keys : null, force)
      this.setData({
        planPhase: drafted.phase,
        planItems: drafted.plan_items ?? [],
        proposedFocus: drafted.proposed_focus ?? focus,
        planTasks: drafted.tasks ?? [],
        planRationale: drafted.rationale ?? '',
        planHowToExecute: drafted.how_to_execute ?? '',
        planExpectedOutcomes: drafted.expected_outcomes ?? [],
        planProgress: drafted.progress ?? this.data.planProgress,
        showConfirmPlan: drafted.phase === 'awaiting_confirm' || (drafted.proposed_focus?.length ?? 0) > 0,
        planDrafting: false,
      })
    } catch (err) {
      this.setData({ planDrafting: false })
      showError(err instanceof Error ? err.message : '计划预览生成失败')
    }
  },

  onRegeneratePlan() {
    const sid = this.data.planSessionId
    if (!sid) return
    void this._ensurePlanDraft(sid, this.data.proposedFocus || [], true)
  },

  onConfirmPlan() {
    const sid = this.data.planSessionId
    if (!sid || this.data.planConfirming || this.data.planDrafting) return
    const keys = (this.data.proposedFocus || []).map((f) => f.key)
    this.setData({ planConfirming: true })
    confirmImprovementPlan(sid, keys.length ? keys : null)
      .then((result) => {
        showSuccess('提升计划已确认，任务已安排')
        this.setData({
          planPhase: String(result.phase ?? 'coaching'),
          planItems: Array.isArray(result.plan_items) ? (result.plan_items as string[]) : this.data.planItems,
          planTasks: Array.isArray(result.tasks) ? (result.tasks as ImprovementTask[]) : this.data.planTasks,
          planTodayTasks: Array.isArray(result.today_tasks) ? (result.today_tasks as ImprovementTask[]) : this.data.planTodayTasks,
          planDayIndex: typeof result.day_index === 'number' ? result.day_index : this.data.planDayIndex,
          planDailyBrief: typeof result.daily_brief === 'string' ? result.daily_brief : (typeof result.opening_message === 'string' ? result.opening_message : this.data.planDailyBrief),
          planProgress: (result.progress as ImprovementProgress) || this.data.planProgress,
          planRationale: typeof result.rationale === 'string' ? result.rationale : this.data.planRationale,
          planHowToExecute: typeof result.how_to_execute === 'string' ? result.how_to_execute : this.data.planHowToExecute,
          planExpectedOutcomes: Array.isArray(result.expected_outcomes)
            ? (result.expected_outcomes as string[])
            : this.data.planExpectedOutcomes,
          showConfirmPlan: false,
          planConfirming: false,
        })
        return this._loadModeSurface('plan')
      })
      .catch((err) => {
        this.setData({ planConfirming: false })
        showError(err instanceof Error ? err.message : '确认失败')
      })
  },

  onTogglePlanIntro() {
    const next = !this.data.planIntroCollapsed
    this.setData({ planIntroCollapsed: next })
    const sid = this.data.planSessionId
    if (sid) wx.setStorageSync(`plan_intro_collapsed_${sid}`, next)
  },

  onDismissPlanIntro() {
    this.setData({ planIntroCollapsed: true })
    const sid = this.data.planSessionId
    if (sid) wx.setStorageSync(`plan_intro_collapsed_${sid}`, true)
  },

  onTogglePlanTask(e: WechatMiniprogram.TouchEvent) {
    const taskId = String(e.currentTarget.dataset['id'] || '')
    const sid = this.data.planSessionId
    if (!taskId || !sid) return
    const task = (this.data.planTasks || []).find((t) => t.id === taskId)
      || (this.data.planTodayTasks || []).find((t) => t.id === taskId)
    if (!task) return
    const next = task.status === 'done' ? 'pending' : 'done'
    updateImprovementTask(taskId, sid, { status: next })
      .then((res) => {
        this.setData({
          planTasks: res.tasks,
          planProgress: res.progress,
          planTodayTasks: res.today_tasks ?? this.data.planTodayTasks,
          planDayIndex: res.day_index ?? this.data.planDayIndex,
          planDailyBrief: res.daily_brief ?? this.data.planDailyBrief,
        })
      })
      .catch((err) => showError(err instanceof Error ? err.message : '更新任务失败'))
  },

  onPlanTaskFeedback(e: WechatMiniprogram.TouchEvent) {
    const taskId = String(e.currentTarget.dataset['id'] || '')
    const status = String(e.currentTarget.dataset['status'] || '') as 'done' | 'partial' | 'blocked' | 'pending'
    const sid = this.data.planSessionId
    if (!taskId || !sid || !status) return
    const task = (this.data.planTodayTasks || []).find((t) => t.id === taskId)
      || (this.data.planTasks || []).find((t) => t.id === taskId)
    if (!task) return
    wx.showModal({
      title: '反馈进展',
      editable: true,
      placeholderText: '写几句笔记（可选）',
      success: (modalRes) => {
        if (!modalRes.confirm) return
        const feedback = (modalRes.content || '').trim()
        updateImprovementTask(taskId, sid, {
          status,
          feedback: feedback || undefined,
        })
          .then((res) => {
            this.setData({
              planTasks: res.tasks,
              planProgress: res.progress,
              planTodayTasks: res.today_tasks ?? this.data.planTodayTasks,
              planDayIndex: res.day_index ?? this.data.planDayIndex,
              planDailyBrief: res.daily_brief ?? this.data.planDailyBrief,
            })
            showSuccess('进展已记录')
          })
          .catch((err) => showError(err instanceof Error ? err.message : '反馈失败'))
      },
    })
  },

  onIdealGfDescInput(e: WechatMiniprogram.Input) {
    this.setData({ idealGfDescription: e.detail.value })
  },

  onIdealGfPersonalityInput(e: WechatMiniprogram.Input) {
    this.setData({ idealGfPersonalityText: e.detail.value })
  },

  onIdealGfTagTap(e: WechatMiniprogram.TouchEvent) {
    const tag = String(e.currentTarget.dataset['tag'] || '')
    if (!tag) return
    const selected = [...(this.data.idealGfSelectedTags || [])]
    const idx = selected.indexOf(tag)
    if (idx >= 0) selected.splice(idx, 1)
    else if (selected.length < 12) selected.push(tag)
    this.setData(
      idealGfTagPatch(selected, this.data.idealGfTags || [], !!this.data.idealGfPhotoUrl),
    )
  },

  onIdealGfEdit() {
    this.setData({ idealGfEditing: true })
  },

  onIdealGfApplyPortrait() {
    if (this.data.idealGfSaving) return
    this.setData({ idealGfSaving: true })
    putIdealGirlfriendProfile({
      description: (this.data.idealGfDescription || '').trim(),
      personality_tags: this.data.idealGfSelectedTags || [],
      personality_text: (this.data.idealGfPersonalityText || '').trim(),
      photo_url: this.data.idealGfPhotoUrl || null,
      apply_portrait: true,
    })
      .then((profile: IdealGirlfriendProfile) => {
        const tags =
          (profile.personality_tags?.length
            ? profile.personality_tags
            : profile.suggested_personality_tags) || []
        const photo = profile.photo_url || this.data.idealGfPhotoUrl || ''
        this.setData({
          idealGfSaving: false,
          idealGfDescription: profile.description || profile.suggested_description || '',
          idealGfPersonalityText:
            profile.personality_text || profile.suggested_personality_text || '',
          idealGfReady: profile.ready,
          idealGfPortraitLine: idealGfPortraitLine(profile),
          idealGfHasPortrait: true,
          ...idealGfTagPatch(tags, mergeIdealGfTags(profile), !!photo, true),
        })
        showSuccess('已应用理想对象画像性格')
      })
      .catch((err) => {
        this.setData({ idealGfSaving: false })
        showError(err instanceof Error ? err.message : '应用画像失败')
      })
  },

  onIdealGfSave() {
    const description = (this.data.idealGfDescription || '').trim()
    const personality_text = (this.data.idealGfPersonalityText || '').trim()
    const personality_tags = this.data.idealGfSelectedTags || []
    const applyPortrait =
      !personality_tags.length && !personality_text && !!this.data.idealGfHasPortrait
    if (
      !applyPortrait &&
      !isIdealGirlfriendProfileReady({ description, personality_tags, personality_text }) &&
      !(description.length >= 4 && this.data.idealGfHasPortrait)
    ) {
      showError(
        this.data.idealGfHasPortrait
          ? '请填写描述，或点「应用画像性格」'
          : '画像不足：请先完善档案中的理想对象偏好/优先级',
      )
      return
    }
    this.setData({ idealGfSaving: true })
    putIdealGirlfriendProfile({
      description,
      personality_tags,
      personality_text,
      photo_url: this.data.idealGfPhotoUrl || null,
      apply_portrait: applyPortrait,
    })
      .then(async (profile: IdealGirlfriendProfile) => {
        const tags =
          profile.effective_personality_tags ||
          profile.personality_tags ||
          []
        const photo = profile.photo_url || this.data.idealGfPhotoUrl || ''
        if (!profile.ready) {
          this.setData({
            idealGfSaving: false,
            idealGfReady: false,
            idealGfEditing: true,
            idealGfPortraitLine: idealGfPortraitLine(profile),
            ...idealGfTagPatch(
              profile.personality_tags || this.data.idealGfSelectedTags || [],
              mergeIdealGfTags(profile),
              !!photo,
            ),
          })
          showError('档案未就绪：需要画像性格来源与有效描述')
          return
        }
        showSuccess('理想对象档案已保存')
        this.setData({
          idealGfReady: profile.ready,
          idealGfEditing: false,
          idealGfSaving: false,
          idealGfDescription: profile.description || profile.effective_description || description,
          idealGfPersonalityText: profile.personality_text || '',
          idealGfPortraitLine: idealGfPortraitLine(profile),
          ...idealGfTagPatch(
            profile.personality_tags || tags,
            mergeIdealGfTags(profile),
            !!photo,
            !!profile.personality_from_portrait,
          ),
        })
        // Prefer effective tags in summary when present.
        if (profile.effective_personality_tags?.length) {
          this.setData({
            idealGfSummaryMeta: idealGfSummaryMeta(
              profile.effective_personality_tags,
              !!photo,
              !!profile.personality_from_portrait,
            ),
          })
        }
        const session = await getIdealGirlfriendSession()
        this.setData({
          idealGfSessionId: session.session_id,
          chatMessages: session.opening_message
            ? [{ id: 0, from: 'ai', text: session.opening_message, streaming: false }]
            : [],
        })
      })
      .catch((err) => {
        this.setData({ idealGfSaving: false })
        showError(err instanceof Error ? err.message : '保存失败')
      })
  },

  onIdealGfPickPhoto() {
    if (this.data.idealGfUploading) return
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      success: (res) => {
        const path = res.tempFiles?.[0]?.tempFilePath
        if (!path) return
        this.setData({ idealGfUploading: true })
        uploadIdealGirlfriendPhoto(path)
          .then((r) => {
            const tags = r.profile.personality_tags || this.data.idealGfSelectedTags || []
            this.setData({
              idealGfPhotoUrl: r.photo_url,
              idealGfReady: r.profile.ready,
              idealGfUploading: false,
              ...idealGfTagPatch(tags, this.data.idealGfTags || [], !!r.photo_url),
            })
            showSuccess('照片已上传，将作为虚拟伴侣形象')
          })
          .catch((err) => {
            this.setData({ idealGfUploading: false })
            showError(err instanceof Error ? err.message : '照片上传失败')
          })
      },
      fail: () => showError('未选择照片'),
    })
  },

  onIdealGfRemovePhoto() {
    if (this.data.idealGfUploading || !this.data.idealGfPhotoUrl) return
    this.setData({ idealGfUploading: true })
    deleteIdealGirlfriendPhoto()
      .then((profile) => {
        const tags = profile.personality_tags || this.data.idealGfSelectedTags || []
        this.setData({
          idealGfPhotoUrl: '',
          idealGfReady: profile.ready,
          idealGfUploading: false,
          ...idealGfTagPatch(tags, this.data.idealGfTags || [], false),
        })
        showSuccess('已移除形象照片')
      })
      .catch((err) => {
        this.setData({ idealGfUploading: false })
        showError(err instanceof Error ? err.message : '移除失败')
      })
  },

  onGoExtract() {
    wx.navigateTo({ url: '/pages/onboarding/onboarding' })
  },

  onGoMatches() {
    wx.switchTab({ url: '/pages/matches/matches' }).catch(() => {
      wx.navigateTo({ url: '/pages/matches/matches' })
    })
  },

  // ── History ────────────────────────────────────────────────────────────────

  onHistoryOpen() {
    if (!this.data.sessionsLoaded) {
      listCompanionSessions()
        .then((list) => this.setData({ sessions: list, sessionsLoaded: true }))
        .catch(() => this.setData({ sessionsLoaded: true }))
    }
    this.setData({ historyOpen: true })
  },

  onHistoryClose() {
    this.setData({ historyOpen: false })
  },

  onSessionSelect(e: WechatMiniprogram.TouchEvent) {
    const sid = e.currentTarget.dataset['sid'] as string
    this._streamAbortId++
    this._chatCancel?.()
    this._chatCancel = null
    this.setData({
      historyOpen: false,
      aiMode: 'companion',
      chatSessionId: sid,
      chatMessages: [],
      chatStreaming: false,
      headerTitle: '合拍助手',
      greeting: timeGreeting(),
    })
    getCompanionSession(sid)
      .then((data: SessionHistory) => {
        const msgs: ChatMessage[] = data.history.map((h, i) => ({
          id: i,
          from: h.role === 'assistant' ? 'ai' : 'user',
          text: h.content,
          streaming: false,
        }))
        this.setData({ chatMessages: msgs })
        this._scrollToBottom()
      })
      .catch(() => {
        this.setData({
          chatMessages: [{ id: Date.now(), from: 'ai', text: '加载历史失败，可以重新开始聊。', streaming: false }],
        })
      })
  },

  onNewSession() {
    this._streamAbortId++
    this._chatCancel?.()
    this._chatCancel = null
    this.setData({
      historyOpen: false,
      chatMessages: [],
      chatDraft: '',
      chatStreaming: false,
      chatSessionId: null,
    })
  },

  // ── Voice overlay ──────────────────────────────────────────────────────────

  onOpenVoiceCall() {
    // Default「通话」= companion / 陪聊 (not onboarding listening).
    if (this.data.aiMode === 'plan') return
    void this._openVoice('companion', '陪聊模式')
  },

  onOpenListening() {
    void this._openVoice('listening_record', '倾听记录')
  },

  async _openVoice(mode: VoiceMode, title: string) {
    const continuous = mode === 'onboarding' || mode === 'listening_record'
    this.setData({
      voiceOpen: true,
      voiceMode: mode,
      voiceTitle: title,
      voiceContinuous: continuous,
      voiceHint: '正在连接…',
      voiceMessages: [],
      voiceListening: false,
      voiceBusy: false,
      voiceLiveCaption: '',
      voiceHasInterim: false,
    })
    try {
      const opened = await openVoiceSession(mode)
      this._voiceSessionId = opened.session_id
      const opening = opened.conversation_context?.opening_message?.trim()
      const seed =
        opening ||
        (mode === 'companion'
          ? '我在。想先听听你最近在感情或关系里，哪一件事最牵动情绪？'
          : mode === 'onboarding'
            ? '你好，我们开始建立你的档案吧'
            : '我在听。你可以慢慢说，说完点「我说完了」。')
      this.setData({
        voiceMessages: [{ id: Date.now(), from: 'ai', text: seed, streaming: false }],
        voiceHint: continuous
          ? '点麦克风开始倾听，说完后点「我说完了」'
          : '点麦克风开始说话',
      })
      // 不默认开麦：仅用户点麦克风才开始聆听。
    } catch (err) {
      showError(err instanceof Error ? err.message : '语音会话启动失败')
      this.setData({ voiceHint: '启动失败', voiceOpen: false })
    }
  },

  _ensureVoiceRecorder() {
    if (this._voiceRecorder) return this._voiceRecorder
    this._voiceRecorder = createVoiceRecorder({
      onStart: () => {
        this._upsertVoiceBubble('正在聆听…', { streaming: true })
        this.setData({
          voiceListening: true,
          voiceLiveCaption: '正在聆听…',
          voiceHasInterim: false,
          voiceHint: this.data.voiceContinuous ? '正在倾听…说完后点「我说完了」' : '正在录音…',
        })
      },
      onInterim: (text) => {
        if (!this.data.voiceOpen || this.data.voiceBusy) return
        const show = (text || '').trim() || '正在聆听…'
        this._upsertVoiceBubble(show, { streaming: true })
        this.setData({
          voiceLiveCaption: show,
          voiceHasInterim: show !== '正在聆听…',
          voiceListening: true,
        })
      },
      onTranscript: (text) => {
        void this._finishSpeakingWithText(text)
      },
      onError: (msg) => {
        logger.warn('discover', `voice error: ${msg}`)
        this._dropEmptyVoiceBubble()
        this.setData({
          voiceListening: false,
          voiceBusy: false,
          voiceLiveCaption: '',
          voiceHasInterim: false,
          voiceHint: msg || '语音识别失败',
        })
      },
    })
    return this._voiceRecorder
  },

  _upsertVoiceBubble(text: string, opts?: { streaming?: boolean }) {
    const show = (text || '').trim() || '正在聆听…'
    const streaming = opts?.streaming !== false
    const list = [...this.data.voiceMessages]
    const id = this._voiceBubbleId
    if (id != null) {
      const idx = list.findIndex((m) => m.id === id)
      if (idx >= 0) {
        list[idx] = { ...list[idx], text: show, streaming }
        this.setData({ voiceMessages: list })
        return
      }
    }
    const newId = Date.now()
    this._voiceBubbleId = newId
    list.push({ id: newId, from: 'user', text: show, streaming })
    this.setData({ voiceMessages: list })
  },

  _dropEmptyVoiceBubble() {
    const id = this._voiceBubbleId
    if (id == null) return
    const list = [...this.data.voiceMessages]
    const idx = list.findIndex((m) => m.id === id)
    if (idx < 0) return
    const cur = list[idx]
    if (
      cur.from === 'user' &&
      cur.streaming &&
      (!cur.text.trim() || cur.text === '正在聆听…')
    ) {
      list.splice(idx, 1)
      this._voiceBubbleId = null
      this.setData({ voiceMessages: list })
    }
  },

  _startRecording() {
    this.setData({
      voiceListening: true,
      voiceLiveCaption: '正在聆听…',
      voiceHasInterim: false,
      voiceHint: this.data.voiceContinuous ? '正在倾听…说完后点「我说完了」' : '正在录音…',
    })
    this._upsertVoiceBubble('正在聆听…', { streaming: true })
    this._ensureVoiceRecorder().start()
  },

  onVoiceMicTap() {
    if (this.data.voiceBusy) return
    if (this.data.voiceContinuous) {
      if (this.data.voiceListening) return
      this._startRecording()
      return
    }
    if (this.data.voiceListening) {
      this._ensureVoiceRecorder().stop()
    } else {
      this._startRecording()
    }
  },

  onFinishedSpeaking() {
    if (!this.data.voiceListening || this.data.voiceBusy) return
    this._ensureVoiceRecorder().stop()
  },

  async _finishSpeakingWithText(raw: string) {
    if (this.data.voiceBusy || !this._voiceSessionId) return
    const text = normalizeAsrTranscript(raw || '')
    this.setData({
      voiceBusy: true,
      voiceHint: '正在识别…',
      voiceListening: false,
      voiceLiveCaption: text || '正在识别…',
    })
    if (!text) {
      showError('没有听清，请再说一次')
      this._dropEmptyVoiceBubble()
      this.setData({
        voiceBusy: false,
        voiceLiveCaption: '',
        voiceHasInterim: false,
        voiceHint: this.data.voiceContinuous
          ? '点麦克风继续说，说完后点「我说完了」'
          : '点麦克风再说一次',
      })
      return
    }
    const bubbleId = this._voiceBubbleId
    this._voiceBubbleId = null
    const userId = bubbleId ?? Date.now()
    const aiId = userId + 1
    const prior = this.data.voiceMessages.filter((m) => m.id !== userId)
    this.setData({
      voiceMessages: [
        ...prior,
        { id: userId, from: 'user', text, streaming: false },
        { id: aiId, from: 'ai', text: '', streaming: true },
      ],
      voiceHint: '助手正在回应…',
      voiceLiveCaption: '',
      voiceHasInterim: false,
    })
    this._voiceCancel?.()
    this._voiceCancel = streamVoiceTextTurn(
      this._voiceSessionId,
      text,
      (chunk) => {
        const msgs = this.data.voiceMessages.map((m) =>
          m.id === aiId ? { ...m, text: m.text + chunk } : m,
        )
        this.setData({ voiceMessages: msgs })
      },
      () => {
        const msgs = this.data.voiceMessages.map((m) =>
          m.id === aiId ? { ...m, streaming: false } : m,
        )
        this.setData({
          voiceMessages: msgs,
          voiceBusy: false,
          voiceHint: this.data.voiceContinuous
            ? '点麦克风继续说，说完后点「我说完了」'
            : '点麦克风继续说话',
        })
      },
      (errMsg) => {
        const msgs = this.data.voiceMessages.map((m) =>
          m.id === aiId ? { ...m, text: errMsg, streaming: false } : m,
        )
        this.setData({
          voiceMessages: msgs,
          voiceBusy: false,
          voiceHint: errMsg || '点麦克风再说一次',
        })
      },
      (meta) => {
        if (meta.covered_topics) this._applyCoveredTopics(meta.covered_topics)
      },
    )
  },

  onVoiceClose() {
    this._voiceCancel?.()
    this._voiceCancel = null
    try { this._voiceRecorder?.cancel() } catch { /* ignore */ }
    const sid = this._voiceSessionId
    this._voiceSessionId = null
    this._voiceBubbleId = null
    this.setData({
      voiceOpen: false,
      voiceListening: false,
      voiceBusy: false,
      voiceLiveCaption: '',
      voiceHasInterim: false,
    })
    if (sid) {
      void finalizeVoiceSession(sid).catch(() => undefined)
    }
    void this._loadModeSurface(this.data.aiMode as AITabMode)
  },
})
