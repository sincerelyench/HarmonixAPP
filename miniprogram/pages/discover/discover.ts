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
import { API_BASE_URL } from '../../api/client'
import { normalizeAsrTranscript } from '../../utils/asrText'
import {
  isLiveSpeechAvailable,
  startLiveSpeech,
  stopLiveSpeech,
  type LiveSpeechFinal,
} from '../../utils/liveSpeech'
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

function idealGfSummaryMeta(tags: string[], hasPhoto: boolean): string {
  const base = tags.length ? tags.join(' · ') : '无标签'
  return hasPhoto ? `${base} · 已上传照片` : base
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
    llmStatus: 'AI检查中',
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
    planProgress: null as ImprovementProgress | null,
    showConfirmPlan: false,
    planConfirming: false,

    idealGfPageTitle: idealPartnerCopy(null).pageTitle,
    idealGfTags: IDEAL_GF_PERSONALITY_TAGS,
    idealGfEditing: true,
    idealGfReady: false,
    idealGfDescription: '',
    idealGfPersonalityText: '',
    idealGfSelectedTags: [] as string[],
    idealGfPhotoUrl: '',
    idealGfSummaryMeta: '无标签',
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
    headerTitle: '合拍 AI',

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
  _recorderManager: null as WechatMiniprogram.RecorderManager | null,
  _voiceTempFilePath: null as string | null,
  _expectingRecorderStop: false,
  _usingLiveSpeech: false,
  _liveSpeechFinalWaiter: null as null | {
    resolve: (res: LiveSpeechFinal) => void
    reject: (err: Error) => void
  },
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
    this._usingLiveSpeech = false
    this._liveSpeechFinalWaiter = null
    try { stopLiveSpeech() } catch { /* ignore */ }
    try { this._recorderManager?.stop() } catch { /* ignore */ }
    if (this._voiceSessionId) {
      void finalizeVoiceSession(this._voiceSessionId).catch(() => undefined)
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
    const seen = wx.getStorageSync(INTRO_STORAGE_KEY) as string
    if (!seen) {
      logger.info('discover', 'intro not seen, redirecting to /intro')
      wx.reLaunch({ url: '/pages/intro/intro' })
      return
    }
    const app = getApp<IAppOption>()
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
          label = 'AI可用'; color = '#16a34a'
        } else if (h.chat_completions.ok) {
          label = 'AI兼容模式'; color = '#f59e0b'
        } else {
          label = 'AI不可用'; color = '#ef4444'
        }
        this.setData({ llmStatus: label, llmStatusColor: color })
      })
      .catch(() => {
        this.setData({ llmStatus: 'AI不可用', llmStatusColor: '#ef4444' })
      })
  },

  async _loadModeSurface(mode: AITabMode) {
    this._streamAbortId++
    this._chatCancel?.()
    this._chatCancel = null
    this.setData({
      chatMessages: [],
      chatStreaming: false,
      chatDraft: '',
      planConfirming: false,
      headerTitle:
        mode === 'archive'
          ? '完善档案'
          : mode === 'plan'
            ? '提升计划'
            : mode === 'ideal_girlfriend'
              ? idealPartnerCopy(this.data.viewerGender).pageTitle
              : '合拍 AI',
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
        const tags = profile.personality_tags || []
        const photo = profile.photo_url || ''
        this.setData({
          idealGfReady: profile.ready,
          idealGfEditing: !profile.ready,
          idealGfDescription: profile.description || '',
          idealGfPersonalityText: profile.personality_text || '',
          idealGfSelectedTags: tags,
          idealGfPhotoUrl: photo,
          idealGfSummaryMeta: idealGfSummaryMeta(tags, !!photo),
        })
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
          this.setData({ idealGfSessionId: session.session_id, chatMessages: msgs })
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
        planProgress: session.progress ?? null,
        showConfirmPlan: session.phase === 'awaiting_confirm' || (session.proposed_focus?.length ?? 0) > 0,
        chatMessages: msgs,
      })
      this._scrollToBottom()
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
    this._sendMessage(text)
  },

  onTopicTap(e: WechatMiniprogram.TouchEvent) {
    const prompt = e.currentTarget.dataset['prompt'] as string
    if (!prompt) return
    this.setData({ aiMode: 'companion', chatDraft: '' }, () => {
      void this._loadModeSurface('companion').then(() => this._sendMessage(prompt))
    })
  },

  _sendMessage(text: string) {
    const userMsgId = Date.now()
    const aiMsgId = userMsgId + 1
    const myAbortId = ++this._streamAbortId
    const mode = this.data.aiMode as AITabMode

    this.setData({
      chatMessages: [
        ...this.data.chatMessages,
        { id: userMsgId, from: 'user', text, streaming: false },
        { id: aiMsgId, from: 'ai', text: '', streaming: true },
      ],
      chatDraft: '',
      chatStreaming: true,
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
            planProgress: meta.progress ?? this.data.planProgress,
            showConfirmPlan:
              meta.phase === 'awaiting_confirm' ||
              (meta.proposed_focus?.length ?? 0) > 0,
          })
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

  onConfirmPlan() {
    const sid = this.data.planSessionId
    if (!sid || this.data.planConfirming) return
    const keys = (this.data.proposedFocus || []).map((f) => f.key)
    this.setData({ planConfirming: true })
    confirmImprovementPlan(sid, keys.length ? keys : null)
      .then((result) => {
        showSuccess('提升计划已确认，任务已安排')
        this.setData({
          planPhase: String(result.phase ?? 'coaching'),
          planItems: Array.isArray(result.plan_items) ? (result.plan_items as string[]) : this.data.planItems,
          planTasks: Array.isArray(result.tasks) ? (result.tasks as ImprovementTask[]) : this.data.planTasks,
          planProgress: (result.progress as ImprovementProgress) || this.data.planProgress,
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

  onTogglePlanTask(e: WechatMiniprogram.TouchEvent) {
    const taskId = String(e.currentTarget.dataset['id'] || '')
    const sid = this.data.planSessionId
    if (!taskId || !sid) return
    const task = (this.data.planTasks || []).find((t) => t.id === taskId)
    if (!task) return
    const next = task.status === 'done' ? 'pending' : 'done'
    updateImprovementTask(taskId, sid, { status: next })
      .then((res) => {
        this.setData({ planTasks: res.tasks, planProgress: res.progress })
      })
      .catch((err) => showError(err instanceof Error ? err.message : '更新任务失败'))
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
    this.setData({
      idealGfSelectedTags: selected,
      idealGfSummaryMeta: idealGfSummaryMeta(selected, !!this.data.idealGfPhotoUrl),
    })
  },

  onIdealGfEdit() {
    this.setData({ idealGfEditing: true })
  },

  onIdealGfSave() {
    const description = (this.data.idealGfDescription || '').trim()
    const personality_text = (this.data.idealGfPersonalityText || '').trim()
    const personality_tags = this.data.idealGfSelectedTags || []
    if (!isIdealGirlfriendProfileReady({ description, personality_tags, personality_text })) {
      showError('请填写描述，并选择性格标签或补充性格文字')
      return
    }
    this.setData({ idealGfSaving: true })
    putIdealGirlfriendProfile({
      description,
      personality_tags,
      personality_text,
      photo_url: this.data.idealGfPhotoUrl || null,
    })
      .then(async (profile: IdealGirlfriendProfile) => {
        showSuccess('理想对象档案已保存')
        const tags = profile.personality_tags || []
        const photo = profile.photo_url || this.data.idealGfPhotoUrl || ''
        this.setData({
          idealGfReady: profile.ready,
          idealGfEditing: false,
          idealGfSaving: false,
          idealGfSummaryMeta: idealGfSummaryMeta(tags, !!photo),
        })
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
              idealGfSummaryMeta: idealGfSummaryMeta(tags, !!r.photo_url),
            })
            showSuccess('照片已上传')
          })
          .catch((err) => {
            this.setData({ idealGfUploading: false })
            showError(err instanceof Error ? err.message : '照片上传失败')
          })
      },
      fail: () => showError('未选择照片'),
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
      headerTitle: '合拍 AI',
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
        voiceHint: continuous ? '正在倾听…说完后点「我说完了」' : '点麦克风开始说',
      })
      if (continuous) this._startRecording()
    } catch (err) {
      showError(err instanceof Error ? err.message : '语音会话启动失败')
      this.setData({ voiceHint: '启动失败', voiceOpen: false })
    }
  },

  _ensureRecorder() {
    if (this._recorderManager) return this._recorderManager
    const rm = wx.getRecorderManager()
    this._recorderManager = rm
    rm.onStop((res) => {
      this._voiceTempFilePath = res.tempFilePath
      const wasExpecting = this._expectingRecorderStop
      this._expectingRecorderStop = false
      if (
        this.data.voiceOpen &&
        this.data.voiceContinuous &&
        !wasExpecting &&
        !this.data.voiceBusy &&
        !this._usingLiveSpeech &&
        res.tempFilePath
      ) {
        void this._finishSpeaking({ alreadyStopped: true })
      }
    })
    rm.onError((err) => {
      logger.warn('discover', `recorder error: ${String(err)}`)
      this._expectingRecorderStop = false
      this.setData({ voiceListening: false, voiceHint: '录音失败，请重试', voiceHasInterim: false })
    })
    return rm
  },

  _bindLiveSpeechHandlers() {
    return startLiveSpeech(
      {
        onStart: () => {
          this.setData({
            voiceListening: true,
            voiceLiveCaption: this.data.voiceLiveCaption || '正在聆听…',
            voiceHint: this.data.voiceContinuous ? '正在倾听…说完后点「我说完了」' : '正在录音…',
          })
        },
        onInterim: (text) => {
          if (!this.data.voiceOpen || this.data.voiceBusy) return
          this.setData({
            voiceLiveCaption: text,
            voiceHasInterim: true,
            voiceListening: true,
          })
        },
        onFinal: (res) => {
          const waiter = this._liveSpeechFinalWaiter
          this._liveSpeechFinalWaiter = null
          if (waiter) {
            waiter.resolve(res)
            return
          }
          if (this.data.voiceOpen && this.data.voiceContinuous && !this.data.voiceBusy) {
            void this._finishSpeaking({ alreadyStopped: true, liveFinal: res })
          }
        },
        onError: (msg) => {
          const waiter = this._liveSpeechFinalWaiter
          this._liveSpeechFinalWaiter = null
          if (waiter) {
            waiter.reject(new Error(msg))
            return
          }
          logger.warn('discover', `liveSpeech error: ${msg}`)
          this._usingLiveSpeech = false
          this.setData({ voiceListening: false, voiceHint: msg || '语音识别失败' })
          if (this.data.voiceOpen && this.data.voiceContinuous && !this.data.voiceBusy) {
            this._startRecordingWithRecorder()
          }
        },
      },
      { duration: 60000 },
    )
  },

  _startRecordingWithRecorder() {
    const rm = this._ensureRecorder()
    this._voiceTempFilePath = null
    this._expectingRecorderStop = false
    this._usingLiveSpeech = false
    rm.start({
      duration: 60000,
      sampleRate: 16000,
      numberOfChannels: 1,
      encodeBitRate: 48000,
      format: 'mp3',
    })
    this.setData({
      voiceListening: true,
      voiceLiveCaption: '正在聆听…',
      voiceHasInterim: false,
      voiceHint: this.data.voiceContinuous ? '正在倾听…说完后点「我说完了」' : '正在录音…',
    })
  },

  _startRecording() {
    const start = () => {
      this.setData({
        voiceListening: true,
        voiceLiveCaption: '正在聆听…',
        voiceHasInterim: false,
        voiceHint: this.data.voiceContinuous ? '正在倾听…说完后点「我说完了」' : '正在录音…',
      })
      if (isLiveSpeechAvailable() && this._bindLiveSpeechHandlers()) {
        this._usingLiveSpeech = true
        return
      }
      this._startRecordingWithRecorder()
    }

    wx.getSetting({
      success: (setting) => {
        if (setting.authSetting['scope.record']) {
          start()
          return
        }
        wx.authorize({
          scope: 'scope.record',
          success: () => start(),
          fail: () => {
            showError('请在设置中开启麦克风权限后使用语音')
            this.setData({ voiceHint: '需要麦克风权限' })
            wx.showModal({
              title: '需要麦克风权限',
              content: '用于 AI 倾听与陪聊。请在小程序设置中开启录音权限。',
              confirmText: '去设置',
              success: (r) => {
                if (r.confirm) wx.openSetting({})
              },
            })
          },
        })
      },
      fail: () => start(),
    })
  },

  onVoiceMicTap() {
    if (this.data.voiceContinuous) return
    if (this.data.voiceBusy) return
    if (this.data.voiceListening) {
      void this._finishSpeaking()
    } else {
      this._startRecording()
    }
  },

  onFinishedSpeaking() {
    void this._finishSpeaking()
  },

  _waitForLiveSpeechFinal(timeoutMs = 12000): Promise<LiveSpeechFinal> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this._liveSpeechFinalWaiter) {
          this._liveSpeechFinalWaiter = null
          reject(new Error('识别超时，请再说一次'))
        }
      }, timeoutMs)
      this._liveSpeechFinalWaiter = {
        resolve: (res) => {
          clearTimeout(timer)
          resolve(res)
        },
        reject: (err) => {
          clearTimeout(timer)
          reject(err)
        },
      }
      stopLiveSpeech()
    })
  },

  async _finishSpeaking(opts?: { alreadyStopped?: boolean; liveFinal?: LiveSpeechFinal }) {
    if (this.data.voiceBusy || !this._voiceSessionId) return
    const captionSnapshot = this.data.voiceLiveCaption
    this.setData({
      voiceBusy: true,
      voiceHint: '正在识别…',
      voiceListening: false,
      voiceLiveCaption:
        captionSnapshot && captionSnapshot !== '正在聆听…' ? captionSnapshot : '正在识别…',
    })
    try {
      let text = ''
      let filePath: string | null = null

      if (this._usingLiveSpeech) {
        const finalRes =
          opts?.liveFinal ||
          (opts?.alreadyStopped
            ? { text: normalizeAsrTranscript(captionSnapshot === '正在聆听…' ? '' : captionSnapshot) }
            : await this._waitForLiveSpeechFinal())
        text = normalizeAsrTranscript(finalRes.text || '')
        filePath = finalRes.tempFilePath || null
        if (!text && filePath) {
          text = await this._transcribeFile(filePath)
        }
        this._usingLiveSpeech = false
      } else {
        if (!opts?.alreadyStopped) {
          this._expectingRecorderStop = true
          this._ensureRecorder().stop()
          await new Promise((r) => setTimeout(r, 450))
        }
        filePath = this._voiceTempFilePath
        this._voiceTempFilePath = null
        if (!filePath) {
          showError('没有听清，请再说一次')
          this.setData({ voiceBusy: false, voiceLiveCaption: '', voiceHasInterim: false })
          if (this.data.voiceContinuous) this._startRecording()
          return
        }
        text = await this._transcribeFile(filePath)
      }

      if (!text) {
        showError('没有听清，请再说一次')
        this.setData({ voiceBusy: false, voiceLiveCaption: '', voiceHasInterim: false })
        if (this.data.voiceContinuous) this._startRecording()
        return
      }
      const userId = Date.now()
      const aiId = userId + 1
      this.setData({
        voiceMessages: [
          ...this.data.voiceMessages,
          { id: userId, from: 'user', text, streaming: false },
          { id: aiId, from: 'ai', text: '', streaming: true },
        ],
        voiceHint: 'AI 正在回应…',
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
          this.setData({ voiceMessages: msgs, voiceBusy: false })
          if (this.data.voiceContinuous) {
            this.setData({ voiceHint: '正在倾听…说完后点「我说完了」' })
            this._startRecording()
          } else {
            this.setData({ voiceHint: '点麦克风继续说' })
          }
        },
        (errMsg) => {
          const msgs = this.data.voiceMessages.map((m) =>
            m.id === aiId ? { ...m, text: errMsg, streaming: false } : m,
          )
          this.setData({ voiceMessages: msgs, voiceBusy: false, voiceHint: errMsg })
          if (this.data.voiceContinuous) this._startRecording()
        },
        (meta) => {
          if (meta.covered_topics) this._applyCoveredTopics(meta.covered_topics)
        },
      )
    } catch (err) {
      showError(err instanceof Error ? err.message : '语音处理失败')
      this.setData({ voiceBusy: false, voiceLiveCaption: '', voiceHasInterim: false })
      this._usingLiveSpeech = false
      if (this.data.voiceContinuous) this._startRecording()
    }
  },

  _transcribeFile(filePath: string): Promise<string> {
    const token = store.get('token') as string | undefined
    return new Promise((resolve, reject) => {
      wx.uploadFile({
        url: `${API_BASE_URL}/ai/speech-to-text`,
        filePath,
        name: 'file',
        formData: { format: 'mp3' },
        header: token ? { Authorization: `Bearer ${token}` } : {},
        success(res) {
          if (res.statusCode === 401) {
            reject(new Error('登录状态失效，请重新进入小程序'))
            return
          }
          if (res.statusCode === 503) {
            reject(new Error('语音识别暂时不可用，请改用文字或稍后重试'))
            return
          }
          if (res.statusCode < 200 || res.statusCode >= 300) {
            reject(new Error(`语音识别失败 (${res.statusCode})`))
            return
          }
          try {
            const data = JSON.parse(res.data) as {
              text?: string
              result?: { text?: string }
              detail?: { message?: string }
            }
            const text = normalizeAsrTranscript(data.result?.text || data.text || '')
            if (!text && data.detail?.message) {
              reject(new Error(data.detail.message))
              return
            }
            resolve(text)
          } catch {
            reject(new Error('识别结果解析失败'))
          }
        },
        fail(err) {
          reject(new Error(err.errMsg || '上传失败'))
        },
      })
    })
  },

  onVoiceClose() {
    this._voiceCancel?.()
    this._voiceCancel = null
    this._expectingRecorderStop = true
    this._liveSpeechFinalWaiter = null
    this._usingLiveSpeech = false
    try { stopLiveSpeech() } catch { /* ignore */ }
    try { this._recorderManager?.stop() } catch { /* ignore */ }
    const sid = this._voiceSessionId
    this._voiceSessionId = null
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
