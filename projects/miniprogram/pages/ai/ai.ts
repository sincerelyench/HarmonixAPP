import { store } from '../../store/store'
import { streamLlmChat } from '../../api/ai'
import { createVoiceRecorder, type VoiceRecorder } from '../../utils/voice'
import { refreshContactTab } from '../../utils/tabState'
import { toast } from '../../utils/toast'
import { bindKeyboardHeightChange, composerBottomInset, readWindowMetrics } from '../../utils/windowMetrics'
import {
  AI_TAB_LABELS,
  AI_TAB_MODES,
  AI_TOP_TABS,
  ARCHIVE_DIMENSIONS,
  ARCHIVE_PROBES,
  MODE_SYSTEM_PROMPTS,
  IDEAL_GF_PERSONALITY_TAGS,
  HA2_IDEAL_GF_STORAGE_KEY,
  aiTabLabel,
  buildCompanionSystemPrompt,
  buildIdealGirlfriendSystemPrompt,
  buildListeningReflectionPrompt,
  deriveSuggestionsFromLocalProfile,
  derivePlanTasksFromLocalProfile,
  derivePlanIntroFromLocalProfile,
  OPENING_MESSAGES,
  PLAN_PAGE_TITLE,
  archiveDepthFromMessages,
  archiveOpeningMessage,
  buildArchiveSystemPrompt,
  defaultAITabMode,
  dimensionsFromCovered,
  hasCompletedOnboarding,
  idealGfSummaryMeta,
  idealPartnerCopy,
  inferCoveredFromMessages,
  isArchiveCompleteFromProfile,
  isIdealGirlfriendProfileReady,
  mergeIdealGfTagPool,
  type AITabMode,
  type DimensionView,
  type IdealPortraitSuggestion,
  type LocalIdealGfProfile,
} from '../../utils/aiTab'

function labelsForGender(gender: string | null | undefined): Record<AITabMode, string> {
  return {
    archive: AI_TAB_LABELS.archive,
    companion: AI_TAB_LABELS.companion,
    plan: AI_TAB_LABELS.plan,
    ideal_girlfriend: aiTabLabel('ideal_girlfriend', gender),
  }
}

type LocalPlanTask = { id: string; title: string; status: 'pending' | 'done' }

interface Msg {
  role: 'user' | 'assistant'
  content: string
  /** In-progress voice recognition bubble in the chat list. */
  streaming?: boolean
}

/** Global interaction style under the composer — not a separate overlay. */
type VoiceKind = 'companion' | 'listening'

function emptyMessages(nickname = ''): Record<AITabMode, Msg[]> {
  return {
    archive: [{ role: 'assistant', content: archiveOpeningMessage(nickname) }],
    companion: [{ role: 'assistant', content: OPENING_MESSAGES.companion }],
    plan: [{ role: 'assistant', content: OPENING_MESSAGES.plan }],
    ideal_girlfriend: [{ role: 'assistant', content: OPENING_MESSAGES.ideal_girlfriend }],
  }
}

function hintForKind(kind: VoiceKind): string {
  return kind === 'listening'
    ? '倾听：点话筒后我一直听，不在中间插话。说完再点「我说完了」。'
    : '陪聊：点话筒进入连续对话。停一下我会接话，也会主动问你。'
}

Page({
  data: {
    aiMode: 'companion' as AITabMode,
    modes: AI_TOP_TABS,
    labels: labelsForGender(null),
    planTitle: PLAN_PAGE_TITLE,
    headerTitle: '助手陪伴',
    headerSub: '文字 + 语音随时聊',
    placeholder: '输入消息...',
    messages: [] as Msg[],
    messagesByMode: emptyMessages(),
    draft: '',
    loading: false,
    recording: false,
    scrollInto: '',
    planConfirmed: false,
    planTasks: [] as LocalPlanTask[],
    planIntroCollapsed: false,
    planWhy: '',
    planHow: '',
    planBenefits: [] as string[],
    planDone: 0,
    idealGfTitle: idealPartnerCopy(null).pageTitle,
    partnerLabel: `${idealPartnerCopy(null).companionLabel}陪伴`,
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
    idealGfPhotoPath: '',
    idealGfSummaryMeta: '无标签',
    idealGfPortraitLine: '',
    idealGfHasPortrait: false,
    voiceKind: 'companion' as VoiceKind,
    voiceHint: hintForKind('companion'),
    immersive: false,
    voicePhase: 'idle' as 'idle' | 'listening' | 'replying',
    assistantLine: '',
    pendingListenText: '',
    liveCaption: '',
    coverageTip: '',
    dimensions: dimensionsFromCovered([]) as DimensionView[],
    coveredCount: 0,
    totalDims: ARCHIVE_PROBES.length,
    progress: 0,
    keyboardHeight: 0,
    composerInset: 0,
    composerPadStyle: 'padding-bottom: 80px',
  },

  _voice: null as VoiceRecorder | null,
  _didDefault: false,
  _coveredKeys: [] as string[],
  _probeIds: [] as string[],
  _coverageTipTimer: null as ReturnType<typeof setTimeout> | null,
  /** Listening: next transcript flush goes to reflection send. */
  _finishingUtterance: false,
  /** Index of the in-chat streaming user bubble for current voice take. */
  _voiceBubbleIndex: -1,
  _immersive: false,
  _pauseTimer: null as ReturnType<typeof setTimeout> | null,
  _offKeyboard: null as (() => void) | null,

  _syncKeyboard(height?: number) {
    const kb = height ?? this.data.keyboardHeight
    const metrics = readWindowMetrics()
    const tabBarPx = 65
    const pad = kb > 0 ? kb + 12 : metrics.safeBottom + tabBarPx
    this.setData({
      keyboardHeight: kb,
      composerInset: composerBottomInset(kb, metrics.safeBottom),
      composerPadStyle: `padding-bottom: ${pad}px`,
    })
  },

  onLoad() {
    this._syncKeyboard(0)
    this._offKeyboard = bindKeyboardHeightChange((height) => {
      this._syncKeyboard(height)
    })
  },

  onShow() {
    this.getTabBar?.()?.init?.(0)
    void refreshContactTab(this as never, 0)

    const app = getApp<IAppOption>()
    void app.waitForLogin().then(() => {
      const token = store.get('token')
      const user = store.get('user')
      if (!token || !user) {
        wx.redirectTo({ url: '/pages/login/login' })
        return
      }
      if (!hasCompletedOnboarding(user)) {
        wx.redirectTo({ url: '/pages/onboarding/onboarding' })
        return
      }
      const nick = (user.nickname || '').trim()
      if (!this._didDefault && nick) {
        const byMode = { ...this.data.messagesByMode }
        if (byMode.archive.length === 1 && byMode.archive[0].role === 'assistant') {
          byMode.archive = [{ role: 'assistant', content: archiveOpeningMessage(nick) }]
          this.setData({ messagesByMode: byMode })
        }
      }
      const copy = idealPartnerCopy(user.gender)
      this.setData({
        labels: labelsForGender(user.gender),
        idealGfTitle: copy.pageTitle,
      })
      if (!this._didDefault) {
        const mode = defaultAITabMode(isArchiveCompleteFromProfile(user.profile))
        this._didDefault = true
        this._applyMode(mode)
      } else {
        this._applyMode(this.data.aiMode)
      }
    })

    if (!this._voice) {
      this._voice = createVoiceRecorder({
        onStart: () => {
          const seed =
            this.data.voiceKind === 'listening'
              ? (this.data.pendingListenText || '').trim() || '正在聆听…'
              : '正在聆听…'
          this.setData({ recording: true, liveCaption: seed })
          this._upsertVoiceBubble(seed)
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
          this.setData({ liveCaption: show, recording: true, voicePhase: 'listening' })
          if (!this._immersive) this._upsertVoiceBubble(show)
          if (this._immersive && this.data.voiceKind === 'companion') this._armPauseSend(show)
        },
        onTranscript: (text) => {
          this._clearPauseTimer()
          this.setData({ recording: false })
          if (this._immersive && this.data.voiceKind === 'companion') {
            this.setData({ liveCaption: text, voicePhase: 'replying' })
            void this._send(text, { reuseVoiceBubble: false }).then(() => {
              const last = [...(this.data.messages || [])].reverse().find((m) => m.role === 'assistant')
              if (last?.content) this.setData({ assistantLine: last.content })
              if (this._immersive) this._resumeImmersiveListen()
            })
            return
          }
          if (this.data.voiceKind === 'listening') {
            const prev = (this.data.pendingListenText || '').trim()
            const merged = prev ? `${prev}${text}` : text
            this.setData({
              pendingListenText: merged,
              liveCaption: merged,
            })
            this._upsertVoiceBubble(merged, { streaming: true })
            if (this._finishingUtterance) {
              this._finishingUtterance = false
              this.setData({ voicePhase: 'replying' })
              void this._sendListening(merged).then(() => {
                if (this._immersive) this._resumeImmersiveListen()
              })
            }
            return
          }
          this.setData({ pendingListenText: '', liveCaption: text })
          this._upsertVoiceBubble(text, { streaming: false })
          void this._send(text, { reuseVoiceBubble: true })
        },
        onError: () => {
          this.setData({ recording: false })
          this._dropEmptyVoiceBubble()
          if (this._finishingUtterance) {
            this._finishingUtterance = false
            this._flushListeningUtterance()
          }
        },
      })
    }
  },

  _upsertVoiceBubble(text: string, opts?: { streaming?: boolean }) {
    const mode = this.data.aiMode
    const streaming = opts?.streaming !== false
    const byMode = { ...this.data.messagesByMode }
    const list = [...byMode[mode]]
    const idx = this._voiceBubbleIndex
    if (idx >= 0 && idx < list.length && list[idx].role === 'user') {
      list[idx] = { role: 'user', content: text, streaming }
    } else {
      list.push({ role: 'user', content: text, streaming })
      this._voiceBubbleIndex = list.length - 1
    }
    byMode[mode] = list
    this.setData({
      messagesByMode: byMode,
      messages: list,
      scrollInto: `m${list.length - 1}`,
    })
  },

  _dropEmptyVoiceBubble() {
    const mode = this.data.aiMode
    const idx = this._voiceBubbleIndex
    if (idx < 0) return
    const byMode = { ...this.data.messagesByMode }
    const list = [...byMode[mode]]
    const cur = list[idx]
    if (
      cur?.role === 'user' &&
      cur.streaming &&
      (!cur.content || cur.content === '正在聆听…')
    ) {
      list.splice(idx, 1)
      byMode[mode] = list
      this._voiceBubbleIndex = -1
      this.setData({ messagesByMode: byMode, messages: list, liveCaption: '' })
    }
  },

  onHide() {
    this._stopVoiceQuiet()
  },

  onUnload() {
    this._stopVoiceQuiet()
    if (this._coverageTipTimer) clearTimeout(this._coverageTipTimer)
    this._offKeyboard?.()
    this._offKeyboard = null
  },

  _stopVoiceQuiet() {
    try {
      this._voice?.stop()
    } catch {
      /* ignore */
    }
    this.setData({ recording: false })
  },

  _presentCoverageTip(key: string) {
    const dim = ARCHIVE_DIMENSIONS.find((d) => d.key === key)
    const label = dim?.label || key
    this.setData({ coverageTip: `对你的「${label}」了解增加了` })
    if (this._coverageTipTimer) clearTimeout(this._coverageTipTimer)
    this._coverageTipTimer = setTimeout(() => {
      this.setData({ coverageTip: '' })
      this._coverageTipTimer = null
    }, 2600)
  },

  _noteCoverageFromMessages(messages: Msg[]) {
    const next = inferCoveredFromMessages(messages)
    const old = new Set(this._coveredKeys)
    const newly = next.find((k) => !old.has(k))
    this._coveredKeys = next
    if (newly) this._presentCoverageTip(newly)
    this._refreshArchiveProgress(messages)
  },

  _refreshArchiveProgress(messages: Msg[]) {
    const coveredKeys = inferCoveredFromMessages(messages)
    const depth = archiveDepthFromMessages(messages)
    this._probeIds = depth.probeIds
    this.setData({
      dimensions: dimensionsFromCovered(coveredKeys),
      coveredCount: depth.done,
      totalDims: depth.total,
      progress: depth.percent,
    })
  },

  _applyMode(mode: AITabMode) {
    const gender = store.get('user')?.gender
    const copy = idealPartnerCopy(gender)
    const headerTitle =
      mode === 'archive' ? '完善档案' : mode === 'plan' ? '提升计划' : '助手陪伴'
    const headerSub =
      mode === 'plan'
        ? PLAN_PAGE_TITLE
        : mode === 'ideal_girlfriend'
          ? `${copy.companionLabel}陪伴`
          : mode === 'archive'
            ? '围绕六个方面慢慢了解你'
            : 'AI 陪伴'
    const placeholder =
      mode === 'archive'
        ? '说说真实想法…'
        : mode === 'ideal_girlfriend'
          ? '和你的理想对象聊聊…'
          : '输入消息...'
    const messages = this.data.messagesByMode[mode]
    const patch: Record<string, unknown> = {
      aiMode: mode,
      headerTitle,
      headerSub,
      placeholder,
      messages,
      labels: labelsForGender(gender),
      idealGfTitle: copy.pageTitle,
      partnerLabel: `${copy.companionLabel}陪伴`,
    }
    if (mode === 'plan' && !this.data.planWhy) {
      const profile = (store.get('user')?.profile as Record<string, unknown> | undefined) || null
      const intro = derivePlanIntroFromLocalProfile(
        profile,
        this.data.planTasks.length || 3,
      )
      patch.planWhy = intro.why
      patch.planHow = intro.how
      patch.planBenefits = intro.benefits
    }
    this.setData(patch)
    if (mode === 'archive') this._refreshArchiveProgress(messages)
    if (mode === 'ideal_girlfriend') this._loadLocalIdealGf()
    // 小程序：进入任何模式都不自动开麦，仅用户点麦克风后开始听
  },

  _loadLocalIdealGf() {
    const user = store.get('user')
    const suggestion = deriveSuggestionsFromLocalProfile(
      (user?.profile as Record<string, unknown> | undefined) || null,
    )
    const portraitLine = this._portraitLine(suggestion)
    try {
      const raw = wx.getStorageSync(HA2_IDEAL_GF_STORAGE_KEY) as LocalIdealGfProfile | ''
      if (!raw || typeof raw !== 'object') {
        const tags = suggestion.suggested_personality_tags
        this.setData({
          idealGfDescription: suggestion.suggested_description || '',
          idealGfPersonalityText: suggestion.suggested_personality_text || '',
          idealGfPortraitLine: portraitLine,
          idealGfHasPortrait: suggestion.has_portrait,
          idealGfReady: false,
          idealGfEditing: true,
          ...this._idealGfTagPatch(tags, tags, false),
        })
        return
      }
      const tags =
        raw.personality_tags?.length
          ? raw.personality_tags
          : suggestion.suggested_personality_tags
      const ready = isIdealGirlfriendProfileReady({
        description: raw.description || suggestion.suggested_description,
        personality_tags: tags,
        personality_text: raw.personality_text || suggestion.suggested_personality_text,
      }) && suggestion.has_portrait
      const photo = raw.photo_path || ''
      this.setData({
        idealGfDescription: raw.description || suggestion.suggested_description || '',
        idealGfPersonalityText:
          raw.personality_text || suggestion.suggested_personality_text || '',
        idealGfPhotoPath: photo,
        idealGfPortraitLine: portraitLine,
        idealGfHasPortrait: suggestion.has_portrait,
        idealGfReady: ready,
        idealGfEditing: !ready,
        ...this._idealGfTagPatch(tags || [], tags || [], !!photo, suggestion.has_portrait),
      })
    } catch {
      const tags = suggestion.suggested_personality_tags
      this.setData({
        idealGfPortraitLine: portraitLine,
        idealGfHasPortrait: suggestion.has_portrait,
        ...this._idealGfTagPatch([], tags),
      })
    }
  },

  _portraitLine(s: IdealPortraitSuggestion): string {
    const bits: string[] = []
    if (s.ideal_partner_profile.length) {
      bits.push(`理想对象：${s.ideal_partner_profile.slice(0, 4).join('、')}`)
    }
    if (s.relationship_priorities.length) {
      bits.push(`优先级：${s.relationship_priorities.slice(0, 3).join('、')}`)
    }
    if (s.self_profile.length) {
      bits.push(`沟通画像：${s.self_profile.slice(0, 3).join('、')}`)
    }
    return bits.join(' · ')
  },

  /** Patch for selectable/removable tag chips. Avoids WXML indexOf (unreliable). */
  _idealGfTagPatch(
    selected: string[],
    pool?: string[],
    hasPhoto?: boolean,
    fromPortrait = false,
  ) {
    const sel = [...selected]
    const all = mergeIdealGfTagPool([...(pool || this.data.idealGfTags || []), ...sel])
    const selectedSet = new Set(sel)
    return {
      idealGfSelectedTags: sel,
      idealGfTags: all,
      idealGfTagItems: all.map((name) => ({ name, on: selectedSet.has(name) })),
      idealGfSummaryMeta: idealGfSummaryMeta(
        sel,
        hasPhoto ?? !!this.data.idealGfPhotoPath,
        fromPortrait,
      ),
    }
  },

  _setIdealGfTags(selected: string[], pool?: string[]) {
    this.setData(this._idealGfTagPatch(selected, pool))
  },

  switchMode(e: WechatMiniprogram.TouchEvent) {
    const mode = String(e.currentTarget.dataset['mode']) as AITabMode
    if (!AI_TAB_MODES.includes(mode)) return
    this._applyMode(mode)
  },

  switchVoiceKind(e: WechatMiniprogram.TouchEvent) {
    const kind = String(e.currentTarget.dataset['kind'] || '') as VoiceKind
    if (kind !== 'companion' && kind !== 'listening') return
    // 切换/再点 陪聊|倾听 只改模式，不自动开麦；开麦仅由麦克风按钮
    if (this.data.voiceKind === kind) return
    this._finishingUtterance = false
    this._stopVoiceQuiet()
    this._dropEmptyVoiceBubble()
    this._voiceBubbleIndex = -1
    this.setData({
      voiceKind: kind,
      voiceHint: hintForKind(kind),
      pendingListenText: '',
      liveCaption: '',
      recording: false,
    })
  },

  onDraft(e: { detail: { value: string } }) {
    this.setData({ draft: e.detail.value })
  },

  sendText() {
    const text = this.data.draft.trim()
    if (!text) return
    this.setData({ draft: '' })
    if (this.data.voiceKind === 'listening') {
      // 倾听：文字也可先写入待总结，或直接当一轮总结输入
      const prev = (this.data.pendingListenText || '').trim()
      const merged = prev ? `${prev}\n${text}` : text
      this.setData({ pendingListenText: merged, liveCaption: merged })
      void this._sendListening(merged)
      return
    }
    void this._send(text)
  },

  togglePlanTask(e: WechatMiniprogram.TouchEvent) {
    const id = String(e.currentTarget.dataset['id'] || '')
    const tasks = (this.data.planTasks || []).map((t) =>
      t.id === id
        ? { ...t, status: (t.status === 'done' ? 'pending' : 'done') as 'pending' | 'done' }
        : t,
    )
    this.setData({
      planTasks: tasks,
      planDone: tasks.filter((t) => t.status === 'done').length,
    })
  },

  onIdealGfDesc(e: { detail: { value: string } }) {
    this.setData({ idealGfDescription: e.detail.value })
  },
  onIdealGfPersonality(e: { detail: { value: string } }) {
    this.setData({ idealGfPersonalityText: e.detail.value })
  },
  onIdealGfTag(e: WechatMiniprogram.TouchEvent) {
    const tag = String(e.currentTarget.dataset['tag'] || '')
    if (!tag) return
    const selected = [...(this.data.idealGfSelectedTags || [])]
    const idx = selected.indexOf(tag)
    if (idx >= 0) selected.splice(idx, 1)
    else if (selected.length < 12) selected.push(tag)
    this._setIdealGfTags(selected)
  },
  onIdealGfEdit() {
    this.setData({ idealGfEditing: true })
  },
  onIdealGfApplyPortrait() {
    const user = store.get('user')
    const suggestion = deriveSuggestionsFromLocalProfile(
      (user?.profile as Record<string, unknown> | undefined) || null,
    )
    if (!suggestion.has_portrait) {
      toast('画像不足：请先完成引导 总结中的理想对象/计划')
      return
    }
    const tags = suggestion.suggested_personality_tags
    this.setData({
      idealGfDescription:
        this.data.idealGfDescription?.trim() || suggestion.suggested_description || '',
      idealGfPersonalityText: suggestion.suggested_personality_text,
      idealGfPortraitLine: this._portraitLine(suggestion),
      idealGfHasPortrait: true,
      ...this._idealGfTagPatch(tags, tags, !!this.data.idealGfPhotoPath, true),
    })
    toast('已应用理想对象画像性格')
  },
  onIdealGfPickPhoto() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      success: (res) => {
        const path = res.tempFiles?.[0]?.tempFilePath || ''
        if (path) {
          this.setData({
            idealGfPhotoPath: path,
            idealGfSummaryMeta: idealGfSummaryMeta(
              this.data.idealGfSelectedTags || [],
              true,
              this.data.idealGfHasPortrait,
            ),
          })
        }
      },
    })
  },
  onIdealGfSave() {
    const user = store.get('user')
    const suggestion = deriveSuggestionsFromLocalProfile(
      (user?.profile as Record<string, unknown> | undefined) || null,
    )
    let description = (this.data.idealGfDescription || '').trim()
    let personality_text = (this.data.idealGfPersonalityText || '').trim()
    let personality_tags = this.data.idealGfSelectedTags || []
    if ((!personality_tags.length && !personality_text) && suggestion.has_portrait) {
      personality_tags = suggestion.suggested_personality_tags
      personality_text = suggestion.suggested_personality_text
      if (!description) description = suggestion.suggested_description
    }
    const profile: LocalIdealGfProfile = {
      description,
      personality_tags,
      personality_text,
      photo_path: this.data.idealGfPhotoPath || '',
    }
    if (!suggestion.has_portrait) {
      toast('画像不足：请先完成引导 中的理想对象偏好/提升计划')
      return
    }
    if (!isIdealGirlfriendProfileReady(profile)) {
      toast('请填写描述，并应用或选择性格')
      return
    }
    try {
      wx.setStorageSync(HA2_IDEAL_GF_STORAGE_KEY, profile)
    } catch {
      toast('本地保存失败')
      return
    }
    const byMode = { ...this.data.messagesByMode }
    byMode.ideal_girlfriend = [
      {
        role: 'assistant',
        content:
          '我是按你的沟通画像、理想对象偏好与关系优先级塑造的理想伴侣。想先聊聊今天的心情，还是做一次沟通演练？',
      },
    ]
    this.setData({
      idealGfReady: true,
      idealGfEditing: false,
      idealGfDescription: description,
      idealGfPersonalityText: personality_text,
      idealGfPortraitLine: this._portraitLine(suggestion),
      messagesByMode: byMode,
      messages: byMode.ideal_girlfriend,
      ...this._idealGfTagPatch(
        personality_tags,
        personality_tags,
        !!profile.photo_path,
        true,
      ),
    })
    toast('理想对象档案已保存')
  },

  confirmPlan() {
    const mode: AITabMode = 'plan'
    const user = store.get('user')
    const profile = (user?.profile as Record<string, unknown> | undefined) || null
    const tasks = derivePlanTasksFromLocalProfile(profile)
    const intro = derivePlanIntroFromLocalProfile(profile, tasks.length)
    const byMode = { ...this.data.messagesByMode }
    byMode[mode] = [
      ...byMode[mode],
      {
        role: 'assistant',
        content: `好，计划已确认。我按你的自我短板与理想对象画像安排了 ${tasks.length} 项练习任务。先从第一项开始打卡吧。`,
      },
    ]
    this.setData({
      planConfirmed: true,
      planTasks: tasks,
      planDone: 0,
      planWhy: intro.why,
      planHow: intro.how,
      planBenefits: intro.benefits,
      messagesByMode: byMode,
      messages: byMode[mode],
    })
  },

  onTogglePlanIntro() {
    this.setData({ planIntroCollapsed: !this.data.planIntroCollapsed })
  },

  onDismissPlanIntro() {
    this.setData({ planIntroCollapsed: true })
  },

  finishUtterance() {
    if (this.data.voiceKind !== 'listening') return
    if (this.data.recording && this._voice) {
      this._finishingUtterance = true
      this._voice.stop()
      return
    }
    this._flushListeningUtterance()
  },

  _flushListeningUtterance() {
    const pending = (this.data.pendingListenText || '').trim()
    if (pending) {
      void this._sendListening(pending)
      return
    }
    const caption = (this.data.liveCaption || '').trim()
    if (caption && caption !== '正在聆听…') {
      void this._sendListening(caption)
      return
    }
    toast('请先说话或输入文字')
  },

  _clearPauseTimer() {
    if (this._pauseTimer) {
      clearTimeout(this._pauseTimer)
      this._pauseTimer = null
    }
  },

  _armPauseSend(text: string) {
    this._clearPauseTimer()
    if (!this._immersive || this.data.voiceKind !== 'companion') return
    const spoken = (text || '').trim()
    if (!spoken || spoken === '正在聆听…') return
    this._pauseTimer = setTimeout(() => {
      this._pauseTimer = null
      if (!this._immersive || this.data.voiceKind !== 'companion' || !this._voice?.isRecording()) return
      this.setData({ voicePhase: 'replying' })
      this._voice.stop()
    }, 1200)
  },

  _resumeImmersiveListen() {
    if (!this._immersive || this.data.loading || !this._voice) return
    if (this._voice.isRecording()) return
    this.setData({ voicePhase: 'listening', recording: true, liveCaption: '正在聆听…' })
    this._voice.start()
  },

  enterImmersive() {
    if (!this._voice || this.data.loading) return
    this._immersive = true
    this.setData({
      immersive: true,
      voicePhase: 'listening',
      liveCaption: '正在聆听…',
      assistantLine: '',
    })
    if (!this._voice.isRecording()) this._voice.start()
  },

  closeImmersive() {
    this._immersive = false
    this._clearPauseTimer()
    try {
      this._voice?.cancel()
    } catch {
      /* ignore */
    }
    this._dropEmptyVoiceBubble()
    this.setData({
      immersive: false,
      recording: false,
      liveCaption: '',
      voicePhase: 'idle',
    })
  },

  finishImmersiveListen() {
    if (!this._immersive || this.data.voiceKind !== 'listening') return
    this._finishingUtterance = true
    this.setData({ voicePhase: 'replying' })
    if (this._voice?.isRecording()) {
      this._voice.stop()
      return
    }
    this._flushListeningUtterance()
    this._resumeImmersiveListen()
  },

  toggleMic() {
    if (!this._voice) return
    if (!this._immersive) {
      this.enterImmersive()
      return
    }
    if (this.data.voiceKind === 'listening') return
    if (this.data.recording || this._voice.isRecording()) {
      this.setData({ voicePhase: 'replying' })
      this._voice.stop()
      return
    }
    this._resumeImmersiveListen()
  },

  async _send(text: string, opts?: { reuseVoiceBubble?: boolean }) {
    if (this.data.loading || !text.trim()) return
    const mode = this.data.aiMode
    const byMode = { ...this.data.messagesByMode }
    let list = [...byMode[mode]]
    let history: Msg[]
    if (
      opts?.reuseVoiceBubble &&
      this._voiceBubbleIndex >= 0 &&
      this._voiceBubbleIndex < list.length &&
      list[this._voiceBubbleIndex].role === 'user'
    ) {
      list[this._voiceBubbleIndex] = { role: 'user', content: text }
      history = list.slice(0, this._voiceBubbleIndex + 1)
      list = [...history, { role: 'assistant', content: '' }]
      this._voiceBubbleIndex = -1
    } else {
      history = [...list, { role: 'user', content: text }]
      list = [...history, { role: 'assistant', content: '' }]
      this._voiceBubbleIndex = -1
    }
    byMode[mode] = list
    this.setData({
      messagesByMode: byMode,
      messages: list,
      loading: true,
      liveCaption: '',
      scrollInto: `m${list.length - 1}`,
    })
    if (mode === 'archive' || mode === 'companion') this._noteCoverageFromMessages(history)

    const user = store.get('user')
    const coveredKeys = mode === 'archive' ? inferCoveredFromMessages(history) : []
    let systemOverride: string | undefined
    if (mode === 'archive') {
      systemOverride = buildArchiveSystemPrompt(
        user?.nickname || '',
        coveredKeys,
        this._probeIds || [],
      )
    } else if (mode === 'companion') {
      systemOverride = buildCompanionSystemPrompt({
        archiveComplete: isArchiveCompleteFromProfile(user?.profile),
        coveredKeys: this._coveredKeys,
      })
    } else if (mode === 'ideal_girlfriend') {
      if (!this.data.idealGfReady) {
        toast('请先完善理想对象档案')
        this.setData({ loading: false })
        return
      }
      const suggestion = deriveSuggestionsFromLocalProfile(
        (user?.profile as Record<string, unknown> | undefined) || null,
      )
      systemOverride = buildIdealGirlfriendSystemPrompt({
        description: this.data.idealGfDescription,
        personalityTags: this.data.idealGfSelectedTags,
        personalityText: this.data.idealGfPersonalityText,
        hasPhoto: !!this.data.idealGfPhotoPath,
        gender: user?.gender,
        portrait: {
          self_profile: suggestion.self_profile,
          ideal_partner_profile: suggestion.ideal_partner_profile,
          relationship_priorities: suggestion.relationship_priorities,
        },
      })
    } else if (mode === 'plan' && this.data.planTasks.length) {
      const prog = `${this.data.planDone}/${this.data.planTasks.length}`
      const lines = this.data.planTasks
        .map((t) => `${t.status === 'done' ? '✓' : '○'} ${t.title}`)
        .join('\n')
      systemOverride = `${MODE_SYSTEM_PROMPTS.plan}\n\n【任务进度 ${prog}】\n${lines}`
    }

    let assistant = ''
    try {
      const { promise } = streamLlmChat(
        mode,
        history.map((m) => ({ role: m.role, content: m.content })),
        (chunk) => {
          assistant += chunk
          const copy = { ...this.data.messagesByMode }
          const list = [...copy[mode]]
          list[list.length - 1] = { role: 'assistant', content: assistant }
          copy[mode] = list
          this.setData({ messagesByMode: copy, messages: list, scrollInto: `m${list.length - 1}` })
        },
        systemOverride,
      )
      await promise
      if (!assistant) {
        const copy = { ...this.data.messagesByMode }
        const list = [...copy[mode]]
        list[list.length - 1] = { role: 'assistant', content: '抱歉，我暂时无法回复，请稍后再试。' }
        copy[mode] = list
        this.setData({ messagesByMode: copy, messages: list })
      }
      if (mode === 'archive') this._refreshArchiveProgress(this.data.messagesByMode.archive)
    } catch (err) {
      const detail =
        err instanceof Error && err.message ? err.message.slice(0, 80) : ''
      const copy = { ...this.data.messagesByMode }
      const list = [...copy[mode]]
      list[list.length - 1] = {
        role: 'assistant',
        content: detail
          ? `抱歉，暂时无法回复：${detail}`
          : '抱歉，我暂时无法回复，请稍后再试。',
      }
      copy[mode] = list
      this.setData({ messagesByMode: copy, messages: list })
    } finally {
      this.setData({ loading: false })
    }
  },

  /** 倾听模式：总结反馈，写入当前 AI Tab 主对话。 */
  async _sendListening(text: string) {
    if (this.data.voiceKind !== 'listening' || !text.trim()) return
    if (this.data.loading) return
    this._stopVoiceQuiet()

    const mode = this.data.aiMode
    const byMode = { ...this.data.messagesByMode }
    let list = [...byMode[mode]]
    let history: Msg[]
    if (
      this._voiceBubbleIndex >= 0 &&
      this._voiceBubbleIndex < list.length &&
      list[this._voiceBubbleIndex].role === 'user'
    ) {
      list[this._voiceBubbleIndex] = { role: 'user', content: text }
      history = list.slice(0, this._voiceBubbleIndex + 1)
      list = [...history, { role: 'assistant', content: '' }]
      this._voiceBubbleIndex = -1
    } else {
      history = [...list, { role: 'user', content: text }]
      list = [...history, { role: 'assistant', content: '' }]
    }
    byMode[mode] = list
    this.setData({
      messagesByMode: byMode,
      messages: list,
      loading: true,
      pendingListenText: '',
      liveCaption: '',
      scrollInto: `m${list.length - 1}`,
    })
    this._noteCoverageFromMessages(history)

    const user = store.get('user')
    const archiveComplete = isArchiveCompleteFromProfile(user?.profile)
    const coveredKeys = mode === 'archive' ? inferCoveredFromMessages(history) : []
    const system =
      mode === 'archive'
        ? buildListeningReflectionPrompt({
            archiveComplete,
            coveredKeys,
          })
        : buildListeningReflectionPrompt({
            archiveComplete,
            coveredKeys: this._coveredKeys,
          })

    let assistant = ''
    try {
      const { promise } = streamLlmChat(
        mode === 'plan' ? 'companion' : mode,
        history.map((m) => ({ role: m.role, content: m.content })),
        (chunk) => {
          assistant += chunk
          const copy = { ...this.data.messagesByMode }
          const list = [...copy[mode]]
          list[list.length - 1] = { role: 'assistant', content: assistant }
          copy[mode] = list
          this.setData({ messagesByMode: copy, messages: list, scrollInto: `m${list.length - 1}` })
        },
        system || MODE_SYSTEM_PROMPTS.companion,
      )
      await promise
      if (!assistant) {
        const copy = { ...this.data.messagesByMode }
        const list = [...copy[mode]]
        list[list.length - 1] = { role: 'assistant', content: '我在。可以继续说。' }
        copy[mode] = list
        this.setData({ messagesByMode: copy, messages: list })
      }
      if (mode === 'archive') this._refreshArchiveProgress(this.data.messagesByMode.archive)
    } catch {
      const copy = { ...this.data.messagesByMode }
      const list = [...copy[mode]]
      list[list.length - 1] = { role: 'assistant', content: '这一轮没听清，可以再说一次。' }
      copy[mode] = list
      this.setData({ messagesByMode: copy, messages: list })
    } finally {
      this.setData({ loading: false, pendingListenText: '' })
    }
  },
})
