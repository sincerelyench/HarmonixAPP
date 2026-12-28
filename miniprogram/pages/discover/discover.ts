// pages/discover/discover.ts — AI Tab aligned with ha2 web
// Top chips: 完善档案 | 陪伴 | 提升计划(gated). Virtual partner lives inside 陪伴.
// Voice is companion only: pause, then reply and ask. Speech can interrupt.

import { store } from '../../store/store'
import { getDiscoverTopics } from '../../api/ai'
import { listCompanionSessions, getCompanionSession, streamCompanionChat } from '../../api/companion'
import {
  getOnboardSession,
  streamOnboardChat,
  getUser,
  getRelationshipProfile,
  patchUser,
} from '../../api/user'
import { CITY_OPTIONS, CITY_OTHER, normalizeCityName, isCityConfirmedThisLaunch, confirmCityThisLaunch } from '../../utils/city'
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
import { logger } from '../../utils/logger'
import { showError, showSuccess } from '../../utils/toast'
import { getLlmHealth } from '../../api/system'
import { INTRO_STORAGE_KEY } from '../../utils/constants'
import { isPrivacyAccepted } from '../../utils/legalContent'
import { createVoiceRecorder, type VoiceRecorder } from '../../utils/voice'
import { createBargeInMonitor, type BargeInMonitor } from '../../utils/bargeIn'
import { createReplySpeaker, stopAllTtsPlayback } from '../../utils/tts'
import { speakerForUserGender } from '../../utils/ttsSpeaker'
import {
  ARCHIVE_ALL_TOPICS,
  ARCHIVE_TOPIC_LABELS,
  IDEAL_GF_PERSONALITY_TAGS,
  PLAN_PAGE_TITLE,
  aiTabLabel,
  archiveCanExtract,
  archiveDepthFromMessages,
  archiveExtractButtonLabel,
  countUserArchiveMessages,
  defaultAITabMode,
  idealPartnerCopy,
  inferCoveredFromMessages,
  isArchiveComplete,
  isIdealGirlfriendProfileReady,
  visibleAiTopTabs,
  COMPANION_OPENING,
  LAND_COMPANION_KEY,
  type AITabMode,
} from '../../utils/aiTab'
import { offerFromGrowthText, type PlanOffer } from '../../utils/planOffer'
import type { DiscoverTopic } from '../../api/ai'

const PLAN_OFFER_KEY = 'hx_plan_offer_v1'

function readStoredPlanOffer(): PlanOffer | null {
  try {
    const raw = wx.getStorageSync(PLAN_OFFER_KEY) as PlanOffer | ''
    if (raw && typeof raw === 'object' && raw.visible === true && raw.focus) return raw
  } catch {
    /* ignore */
  }
  return null
}

function rememberPlanOffer(offer: PlanOffer) {
  const prev = readStoredPlanOffer()
  if (prev && prev.focus === offer.focus && prev.source === offer.source) return
  try {
    wx.setStorageSync(PLAN_OFFER_KEY, offer)
  } catch {
    /* ignore */
  }
}

function modeChipsFor(gender: string | null) {
  return visibleAiTopTabs(Boolean(readStoredPlanOffer())).map((mode) => ({
    mode,
    label: aiTabLabel(mode, gender),
  }))
}

function archiveBarFromMessages(messages: Array<{ from?: string; text?: string; streaming?: boolean }>) {
  const depth = archiveDepthFromMessages(messages)
  const covered = inferCoveredFromMessages(messages)
  const users = countUserArchiveMessages(messages)
  const canExtract = archiveCanExtract(covered, users)
  return {
    coveredCount: depth.done,
    coveredPercent: depth.percent,
    archiveTotal: depth.total,
    archiveCanExtract: canExtract,
    extractLabel: archiveExtractButtonLabel(canExtract, depth),
  }
}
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
    showCityGate: false,
    cities: CITY_OPTIONS,
    cityIndex: 0,
    cityPicked: false,
    cityOther: false,
    customCity: '',
    greeting: '',
    statusBarHeight: 44,
    navBarHeight: 88,
    llmStatus: '检查中',
    llmStatusColor: '#94a3b8',

    aiMode: 'companion' as AITabMode,
    viewerGender: null as string | null,
    modeChips: modeChipsFor(null),
    planPageTitle: PLAN_PAGE_TITLE,
    archiveComplete: false,
    coveredCount: 0,
    coveredPercent: 0,
    archiveTotal: 24,
    archiveCanExtract: false,
    extractLabel: archiveExtractButtonLabel(false, { done: 0, total: 24 }),
    partnerLabel: '虚拟对象陪伴',
    assistantLine: '',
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

    historyOpen: false,
    sessions: [] as SessionSummary[],
    sessionsLoaded: false,

    // Immersive companion voice. Not a listen/companion switch.
    voiceOpen: false,
    voicePhase: 'idle' as 'idle' | 'listening' | 'replying',
    /** True while energy barge-in monitor is armed (开口可打断). */
    voiceBargeArmed: false,
  },

  _streamAbortId: 0,
  _chatCancel: null as null | (() => void),
  _voiceRecorder: null as VoiceRecorder | null,
  _voiceImmersive: false,
  _pauseTimer: null as ReturnType<typeof setTimeout> | null,
  _replySpeaker: null as null | ReturnType<typeof createReplySpeaker>,
  _bargeMonitor: null as BargeInMonitor | null,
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
    void this.ensureCityThisLaunch()
    const tabBar = this.getTabBar() as unknown as {
      init: (i: number) => void
      setHeartbeat?: (v: boolean) => void
    }
    tabBar?.init?.(0)
    tabBar?.setHeartbeat?.(store.get('hasHeartbeat'))
    const chips = modeChipsFor(this.data.viewerGender)
    if (chips.length !== (this.data.modeChips || []).length) {
      this.setData({ modeChips: chips })
    }
    if (this._pullLandFlag()) {
      this._didApplyDefault = true
      this.setData({ aiMode: 'companion' })
      void this._loadModeSurface('companion')
      return
    }
    // Refresh archive completeness after extract / review return
    if (this._didApplyDefault && !this.data.voiceOpen) {
      void this._refreshArchiveGate()
    }
  },

  _openedCompanion: false,

  /** One-shot. Later reads stay true so bootstrap does not send the user back to 完善档案. */
  _pullLandFlag(): boolean {
    try {
      if (wx.getStorageSync(LAND_COMPANION_KEY) !== '1') return false
      wx.removeStorageSync(LAND_COMPANION_KEY)
      this._openedCompanion = true
      return true
    } catch {
      return false
    }
  },

  async ensureCityThisLaunch() {
    if (isCityConfirmedThisLaunch() || this.data.showCityGate) return
    if (!isPrivacyAccepted() || !wx.getStorageSync(INTRO_STORAGE_KEY)) return
    const app = getApp<IAppOption>()
    if (typeof app.waitForLogin === 'function') {
      try { await app.waitForLogin() } catch { /* still try below */ }
    }
    const userId = store.get('currentUserId')
    if (!userId) return
    try {
      const profile = await getUser(userId)
      const saved = (profile.location || '').trim()
      // Align with ha2: only gate when city is missing (not every launch).
      if (saved) {
        confirmCityThisLaunch()
        return
      }
      this.setData({
        showCityGate: true,
        cityIndex: 0,
        cityPicked: false,
        cityOther: false,
        customCity: '',
      })
    } catch {
      this.setData({ showCityGate: true })
    }
  },

  onCityGatePick(e: { detail: { value: string | number } }) {
    const index = Number(e.detail.value)
    const name = CITY_OPTIONS[index] || ''
    this.setData({ cityIndex: index, cityPicked: true, cityOther: name === CITY_OTHER })
  },

  onCityGateInput(e: { detail: { value: string } }) {
    this.setData({ customCity: e.detail.value })
  },

  onCityGateSave() {
    const picked = CITY_OPTIONS[this.data.cityIndex] || ''
    const city = normalizeCityName(picked === CITY_OTHER ? this.data.customCity : picked)
    if (!city) {
      wx.showToast({ title: '请选择常住城市', icon: 'none' })
      return
    }
    patchUser({ location: city })
      .then(() => {
        confirmCityThisLaunch()
        this.setData({ showCityGate: false })
      })
      .catch(() => wx.showToast({ title: '城市没有保存', icon: 'none' }))
  },

  onUnload() {
    this._voiceImmersive = false
    this._clearPauseTimer()
    this._stopReplyAudio()
    this._stopBargeMonitor()
    this._streamAbortId++
    this._chatCancel?.()
    this._chatCancel = null
    try { this._voiceRecorder?.cancel() } catch { /* ignore */ }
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
      let mode = this._openedCompanion || this._pullLandFlag()
        ? 'companion'
        : this._didApplyDefault
          ? (this.data.aiMode as AITabMode)
          : defaultAITabMode(complete)
      if (mode === 'plan' && !readStoredPlanOffer()) mode = defaultAITabMode(complete)
      this._didApplyDefault = true
      this.setData({
        archiveComplete: complete,
        aiMode: mode,
        viewerGender: gender,
        modeChips: modeChipsFor(gender),
        idealGfPageTitle: copy.pageTitle,
        partnerLabel: `${copy.companionLabel}陪伴`,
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

  async _loadCompanionThread() {
    const opening: ChatMessage = { id: 0, from: 'ai', text: COMPANION_OPENING, streaming: false }
    try {
      const list = await listCompanionSessions()
      const latest = list[0]
      if (!latest) {
        this.setData({
          sessions: [],
          sessionsLoaded: true,
          chatSessionId: null,
          chatMessages: [opening],
        })
        return
      }
      const data = await getCompanionSession(latest.session_id)
      const msgs: ChatMessage[] = (data.history || []).map((h, i) => ({
        id: i,
        from: h.role === 'assistant' ? 'ai' : 'user',
        text: h.content,
        streaming: false,
      }))
      this.setData({
        sessions: list,
        sessionsLoaded: true,
        chatSessionId: latest.session_id,
        chatMessages: msgs.length > 0 ? msgs : [opening],
      })
      this._scrollToBottom()
    } catch {
      this.setData({
        sessionsLoaded: true,
        chatMessages: [opening],
      })
    }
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
        mode === 'archive' ? '完善档案' : mode === 'plan' ? '提升计划' : '助手陪伴',
      greeting:
        mode === 'plan'
          ? PLAN_PAGE_TITLE
          : mode === 'ideal_girlfriend'
            ? `${idealPartnerCopy(this.data.viewerGender).companionLabel}陪伴`
            : mode === 'archive'
              ? '围绕六个方面慢慢了解你'
              : 'AI 陪伴',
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
      await this._loadCompanionThread()
      return
    }

    if (mode === 'archive') {
      try {
        const session = await getOnboardSession()
        const covered = session.covered_topics ?? []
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
          chatMessages: msgs,
          ...archiveBarFromMessages(msgs),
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
    if (!mode) return
    const inCompanion = this.data.aiMode === 'companion' || this.data.aiMode === 'ideal_girlfriend'
    if (mode === 'companion' && inCompanion && e.currentTarget.dataset['sub'] !== '1') return
    if (mode === this.data.aiMode) return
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
    if (mode === 'archive' || mode === 'companion' || mode === 'ideal_girlfriend') {
      const offer = offerFromGrowthText(text)
      if (offer) {
        rememberPlanOffer(offer)
        this.setData({ modeChips: modeChipsFor(this.data.viewerGender) })
      }
    }

    this._stopReplyAudio()
    const speakVoice =
      this._voiceImmersive &&
      (mode === 'archive' || mode === 'companion' || mode === 'ideal_girlfriend')
    const speaker = speakVoice
      ? createReplySpeaker({ voice: speakerForUserGender(this.data.viewerGender) })
      : null
    this._replySpeaker = speaker
    if (speakVoice) this._startBargeMonitor()

    this.setData({
      chatMessages: [
        ...this.data.chatMessages,
        { id: userMsgId, from: 'user', text, streaming: false },
        { id: aiMsgId, from: 'ai', text: '', streaming: true },
      ],
      chatDraft: '',
      chatStreaming: true,
      ...(this._voiceImmersive
        ? { voicePhase: 'replying' as const, voiceBargeArmed: true }
        : {}),
    })
    this._scrollToBottom()

    const onDelta = (chunk: string) => {
      if (this._streamAbortId !== myAbortId) return
      const msgs = this.data.chatMessages.map((m) =>
        m.id === aiMsgId ? { ...m, text: m.text + chunk } : m,
      )
      const ai = msgs.find((m) => m.id === aiMsgId)
      this.setData({
        chatMessages: msgs,
        ...(this.data.voiceOpen ? { assistantLine: ai?.text || '', voicePhase: 'replying' as const } : {}),
      })
      if (speaker && this._streamAbortId === myAbortId) speaker.push(chunk)
      this._scrollToBottom()
    }
    const onDone = () => {
      if (this._streamAbortId !== myAbortId) return
      const msgs = this.data.chatMessages.map((m) =>
        m.id === aiMsgId ? { ...m, streaming: false } : m,
      )
      const patch: Record<string, unknown> = { chatStreaming: false, chatMessages: msgs }
      if (mode === 'archive') Object.assign(patch, archiveBarFromMessages(msgs))
      this.setData(patch)
      const finishAndListen = async () => {
        if (speaker && this._replySpeaker === speaker) {
          try {
            await speaker.finish()
          } catch {
            /* ignore */
          }
          if (this._replySpeaker === speaker) this._replySpeaker = null
        }
        this._stopBargeMonitor()
        if (this._streamAbortId !== myAbortId) return
        if (this._voiceImmersive) this._resumeImmersiveListen()
      }
      void finishAndListen()
    }
    const onError = (errMsg: string) => {
      if (this._streamAbortId !== myAbortId) return
      if (speaker && this._replySpeaker === speaker) {
        speaker.cancel()
        this._replySpeaker = null
      }
      this._stopBargeMonitor()
      const msgs = this.data.chatMessages.map((m) =>
        m.id === aiMsgId ? { ...m, text: errMsg, streaming: false } : m,
      )
      this.setData({ chatStreaming: false, chatMessages: msgs })
      if (this._voiceImmersive) this._resumeImmersiveListen()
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
      const drafted = await draftImprovementPlan(
        sessionId,
        keys.length ? keys : null,
        force,
        readStoredPlanOffer()?.focus || null,
      )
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

  // ── Immersive companion voice ─────────────────────────────────────────────

  _clearPauseTimer() {
    if (this._pauseTimer) {
      clearTimeout(this._pauseTimer)
      this._pauseTimer = null
    }
  },

  _stopReplyAudio() {
    try {
      this._replySpeaker?.cancel()
    } catch {
      /* ignore */
    }
    this._replySpeaker = null
    stopAllTtsPlayback()
  },

  _stopBargeMonitor() {
    try {
      this._bargeMonitor?.stop()
    } catch {
      /* ignore */
    }
    if (this.data.voiceBargeArmed) this.setData({ voiceBargeArmed: false })
  },

  _startBargeMonitor() {
    this._stopBargeMonitor()
    if (!this._voiceImmersive) return
    if (!this._bargeMonitor) {
      this._bargeMonitor = createBargeInMonitor(() => {
        if (!this._voiceImmersive) return
        if (!this.data.chatStreaming && !this._replySpeaker) return
        this._interruptReply()
        this._resumeImmersiveListen()
      })
    }
    this._bargeMonitor.start()
    this.setData({ voiceBargeArmed: true })
  },

  _armPauseSend(text: string) {
    this._clearPauseTimer()
    if (!this._voiceImmersive) return
    const spoken = (text || '').trim()
    if (!spoken || spoken === '正在聆听…') return
    this._pauseTimer = setTimeout(() => {
      this._pauseTimer = null
      if (!this._voiceImmersive || !this._voiceRecorder?.isRecording()) return
      this.setData({ voicePhase: 'replying' })
      this._voiceRecorder?.stop()
    }, 450)
  },

  _ensureVoiceRecorder() {
    if (this._voiceRecorder) return this._voiceRecorder
    this._voiceRecorder = createVoiceRecorder({
      onStart: () => {
        this.setData({ voicePhase: 'listening', voiceLiveCaption: '正在聆听…', voiceBargeArmed: false })
      },
      onInterim: (text) => {
        if (!this._voiceImmersive) return
        const show = (text || '').trim() || '正在聆听…'
        this.setData({ voicePhase: 'listening', voiceLiveCaption: show })
        this._armPauseSend(show)
      },
      onTranscript: (text) => {
        if (!this._voiceImmersive) return
        this._clearPauseTimer()
        const spoken = (text || '').trim()
        this.setData({ voiceLiveCaption: spoken, voicePhase: 'replying' })
        if (!spoken || spoken === '正在聆听…') {
          this._resumeImmersiveListen()
          return
        }
        this._sendMessage(spoken)
      },
      onError: (msg) => {
        this._clearPauseTimer()
        this.setData({ voiceLiveCaption: '', voicePhase: 'listening' })
        if (msg) showError(msg)
        if (this._voiceImmersive) this._resumeImmersiveListen()
      },
    })
    return this._voiceRecorder
  },

  _resumeImmersiveListen() {
    if (!this._voiceImmersive || this.data.chatStreaming) return
    this._stopBargeMonitor()
    const recorder = this._ensureVoiceRecorder()
    if (recorder.isRecording()) return
    this.setData({
      voicePhase: 'listening',
      voiceLiveCaption: '正在聆听…',
      voiceBargeArmed: false,
    })
    recorder.start()
  },

  _interruptReply() {
    this._streamAbortId++
    this._chatCancel?.()
    this._chatCancel = null
    this._stopReplyAudio()
    this._stopBargeMonitor()
    this.data.chatStreaming = false
    this.setData({ chatStreaming: false, voicePhase: 'listening', voiceBargeArmed: false })
  },

  enterImmersive() {
    if (this.data.aiMode === 'plan') return
    if (this.data.chatStreaming && !this._voiceImmersive) return
    if (this._voiceImmersive && (this.data.chatStreaming || this._replySpeaker)) {
      this._interruptReply()
      this._resumeImmersiveListen()
      return
    }
    if (this._voiceImmersive) {
      const recorder = this._ensureVoiceRecorder()
      if (recorder.isRecording()) {
        this._clearPauseTimer()
        this.setData({ voicePhase: 'replying' })
        recorder.stop()
        return
      }
      this._resumeImmersiveListen()
      return
    }
    this._voiceImmersive = true
    this.setData({
      voiceOpen: true,
      voicePhase: 'listening',
      voiceLiveCaption: '正在聆听…',
      assistantLine: '',
      voiceBargeArmed: false,
    })
    this._ensureVoiceRecorder().start()
  },

  onOpenVoiceCall() {
    this.enterImmersive()
  },

  onComposerMic() {
    this.enterImmersive()
  },

  closeImmersive() {
    this._voiceImmersive = false
    this._clearPauseTimer()
    this._interruptReply()
    try { this._voiceRecorder?.cancel() } catch { /* ignore */ }
    this.setData({
      voiceOpen: false,
      voicePhase: 'idle',
      voiceLiveCaption: '',
      assistantLine: '',
      voiceBargeArmed: false,
    })
  },
})
