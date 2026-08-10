import { store } from '../../store/store'
import { streamLlmChat } from '../../api/ai'
import { createVoiceRecorder, type VoiceRecorder } from '../../utils/voice'
import { refreshContactTab } from '../../utils/tabState'
import { toast } from '../../utils/toast'
import {
  AI_TAB_LABELS,
  AI_TAB_MODES,
  ARCHIVE_DIMENSIONS,
  MODE_SYSTEM_PROMPTS,
  IDEAL_GF_PERSONALITY_TAGS,
  aiTabLabel,
  buildCompanionSystemPrompt,
  buildIdealGirlfriendSystemPrompt,
  buildListeningReflectionPrompt,
  OPENING_MESSAGES,
  PLAN_PAGE_TITLE,
  archiveOpeningMessage,
  archiveProgressPercent,
  buildArchiveSystemPrompt,
  defaultAITabMode,
  dimensionsFromCovered,
  hasCompletedOnboarding,
  idealPartnerCopy,
  inferCoveredFromMessages,
  isArchiveCompleteFromProfile,
  isIdealGirlfriendProfileReady,
  type AITabMode,
  type DimensionView,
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
type LocalIdealProfile = {
  description: string
  personality_tags: string[]
  personality_text: string
  photo_path?: string
}

function idealGfSummaryMeta(tags: string[], hasPhoto: boolean, photoLabel = '已选照片'): string {
  const base = tags.length ? tags.join(' · ') : '无标签'
  return hasPhoto ? `${base} · ${photoLabel}` : base
}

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
    ? '倾听：文字或语音都行；说完点「我说完了」再总结反馈'
    : '陪聊：文字或语音都行；说完一轮会立刻回复'
}

Page({
  data: {
    aiMode: 'companion' as AITabMode,
    modes: AI_TAB_MODES,
    labels: labelsForGender(null),
    planTitle: PLAN_PAGE_TITLE,
    headerTitle: 'AI 陪伴',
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
    planDone: 0,
    idealGfTitle: idealPartnerCopy(null).pageTitle,
    idealGfTags: IDEAL_GF_PERSONALITY_TAGS,
    idealGfEditing: true,
    idealGfReady: false,
    idealGfDescription: '',
    idealGfPersonalityText: '',
    idealGfSelectedTags: [] as string[],
    idealGfPhotoPath: '',
    idealGfSummaryMeta: '无标签',
    voiceKind: 'companion' as VoiceKind,
    voiceHint: hintForKind('companion'),
    pendingListenText: '',
    liveCaption: '',
    coverageTip: '',
    dimensions: dimensionsFromCovered([]) as DimensionView[],
    coveredCount: 0,
    totalDims: ARCHIVE_DIMENSIONS.length,
    progress: 0,
  },

  _voice: null as VoiceRecorder | null,
  _didDefault: false,
  _coveredKeys: [] as string[],
  _coverageTipTimer: null as ReturnType<typeof setTimeout> | null,
  /** Listening: next transcript flush goes to reflection send. */
  _finishingUtterance: false,
  /** Index of the in-chat streaming user bubble for current voice take. */
  _voiceBubbleIndex: -1,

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
          this.setData({ liveCaption: show, recording: true })
          this._upsertVoiceBubble(show)
        },
        onTranscript: (text) => {
          this.setData({ recording: false })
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
              void this._sendListening(merged)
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
    this.setData({
      dimensions: dimensionsFromCovered(coveredKeys),
      coveredCount: coveredKeys.length,
      progress: archiveProgressPercent(coveredKeys, messages.length),
    })
  },

  _applyMode(mode: AITabMode) {
    const gender = store.get('user')?.gender
    const copy = idealPartnerCopy(gender)
    const headerTitle =
      mode === 'archive'
        ? '完善档案'
        : mode === 'plan'
          ? '提升计划'
          : mode === 'ideal_girlfriend'
            ? copy.pageTitle
            : 'AI 陪伴'
    const headerSub =
      mode === 'plan'
        ? PLAN_PAGE_TITLE
        : mode === 'ideal_girlfriend'
          ? copy.pageTitle
          : mode === 'archive'
            ? '围绕六个方面慢慢了解你'
            : '文字 + 语音随时聊'
    const placeholder =
      mode === 'archive'
        ? '说说真实想法…'
        : mode === 'ideal_girlfriend'
          ? '和你的理想对象聊聊…'
          : '输入消息...'
    const messages = this.data.messagesByMode[mode]
    this.setData({
      aiMode: mode,
      headerTitle,
      headerSub,
      placeholder,
      messages,
      labels: labelsForGender(gender),
      idealGfTitle: copy.pageTitle,
    })
    if (mode === 'archive') this._refreshArchiveProgress(messages)
    if (mode === 'ideal_girlfriend') this._loadLocalIdealGf()
  },

  _loadLocalIdealGf() {
    try {
      const raw = wx.getStorageSync('ha2_ideal_gf_profile') as LocalIdealProfile | ''
      if (!raw || typeof raw !== 'object') return
      const ready = isIdealGirlfriendProfileReady(raw)
      const tags = raw.personality_tags || []
      const photo = raw.photo_path || ''
      this.setData({
        idealGfDescription: raw.description || '',
        idealGfPersonalityText: raw.personality_text || '',
        idealGfSelectedTags: tags,
        idealGfPhotoPath: photo,
        idealGfSummaryMeta: idealGfSummaryMeta(tags, !!photo),
        idealGfReady: ready,
        idealGfEditing: !ready,
      })
    } catch {
      /* ignore */
    }
  },

  switchMode(e: WechatMiniprogram.TouchEvent) {
    const mode = String(e.currentTarget.dataset['mode']) as AITabMode
    if (!AI_TAB_MODES.includes(mode)) return
    this._applyMode(mode)
  },

  switchVoiceKind(e: WechatMiniprogram.TouchEvent) {
    const kind = String(e.currentTarget.dataset['kind'] || '') as VoiceKind
    if (kind !== 'companion' && kind !== 'listening') return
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
    const selected = [...(this.data.idealGfSelectedTags || [])]
    const idx = selected.indexOf(tag)
    if (idx >= 0) selected.splice(idx, 1)
    else if (selected.length < 12) selected.push(tag)
    this.setData({
      idealGfSelectedTags: selected,
      idealGfSummaryMeta: idealGfSummaryMeta(selected, !!this.data.idealGfPhotoPath),
    })
  },
  onIdealGfEdit() {
    this.setData({ idealGfEditing: true })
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
            idealGfSummaryMeta: idealGfSummaryMeta(this.data.idealGfSelectedTags || [], true),
          })
        }
      },
    })
  },
  onIdealGfSave() {
    const profile: LocalIdealProfile = {
      description: (this.data.idealGfDescription || '').trim(),
      personality_tags: this.data.idealGfSelectedTags || [],
      personality_text: (this.data.idealGfPersonalityText || '').trim(),
      photo_path: this.data.idealGfPhotoPath || '',
    }
    if (!isIdealGirlfriendProfileReady(profile)) {
      toast('请填写描述，并选择性格标签或补充性格')
      return
    }
    try {
      wx.setStorageSync('ha2_ideal_gf_profile', profile)
    } catch {
      toast('本地保存失败')
      return
    }
    const byMode = { ...this.data.messagesByMode }
    byMode.ideal_girlfriend = [
      {
        role: 'assistant',
        content: '我是按你描述塑造的理想伴侣。想先聊聊今天的心情，还是做一次沟通演练？',
      },
    ]
    this.setData({
      idealGfReady: true,
      idealGfEditing: false,
      idealGfSummaryMeta: idealGfSummaryMeta(profile.personality_tags, !!profile.photo_path),
      messagesByMode: byMode,
      messages: byMode.ideal_girlfriend,
    })
    toast('理想对象档案已保存')
  },

  confirmPlan() {
    const mode: AITabMode = 'plan'
    const tasks: LocalPlanTask[] = [
      { id: 't1', title: '今天完成一次 15 分钟形象或表达练习', status: 'pending' },
      { id: 't2', title: '写一段想改进的沟通场景并复盘', status: 'pending' },
      { id: 't3', title: '安排一次轻量社交/约会节奏练习', status: 'pending' },
    ]
    const byMode = { ...this.data.messagesByMode }
    byMode[mode] = [
      ...byMode[mode],
      {
        role: 'assistant',
        content: `好，计划已确认，我为你安排了 ${tasks.length} 项练习任务。先从第一项开始打卡吧。`,
      },
    ]
    this.setData({
      planConfirmed: true,
      planTasks: tasks,
      planDone: 0,
      messagesByMode: byMode,
      messages: byMode[mode],
    })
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

  toggleMic() {
    if (!this._voice) return
    if (this.data.recording) {
      this._voice.stop()
      this.setData({ recording: false })
      return
    }
    this.setData({ recording: true, liveCaption: '正在聆听…' })
    this._voice.start()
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
      systemOverride = buildArchiveSystemPrompt(user?.nickname || '', coveredKeys)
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
      systemOverride = buildIdealGirlfriendSystemPrompt({
        description: this.data.idealGfDescription,
        personalityTags: this.data.idealGfSelectedTags,
        personalityText: this.data.idealGfPersonalityText,
        hasPhoto: !!this.data.idealGfPhotoPath,
        gender: user?.gender,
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
