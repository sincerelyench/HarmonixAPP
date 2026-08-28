// api/ai.ts — AI auxiliary endpoints (daily-question, speech-to-text, discover-topics)
import { apiRequest, API_BASE_URL } from './client'
import { store } from '../store/store'
import { normalizeAsrTranscript } from '../utils/asrText'

export interface DailyQuestion {
  question: string
  question_id: string
  answered: boolean
  user_answer: string | null
}

export interface DailyQuestionAnswerResponse {
  question_id: string
  reflection: string
}

export function getDailyQuestion(): Promise<DailyQuestion> {
  return apiRequest<DailyQuestion>('/ai/daily-question')
}

export function answerDailyQuestion(answer: string): Promise<DailyQuestionAnswerResponse> {
  return apiRequest<DailyQuestionAnswerResponse>('/ai/daily-question/answer', {
    method: 'POST',
    data: { answer },
  })
}

// ── Discover topics (P3) ──────────────────────────────────────────────────────

export interface DiscoverTopic {
  id: string
  category: string
  text: string
  prompt: string
}

export interface DiscoverTopicsResponse {
  topics: DiscoverTopic[]
}

export function getDiscoverTopics(): Promise<DiscoverTopicsResponse> {
  return apiRequest<DiscoverTopicsResponse>('/ai/discover-topics')
}

/** Upload a temp audio file to Doubao ASR via `/ai/speech-to-text`. */
export function speechToTextFromFile(filePath: string, format = 'mp3'): Promise<string> {
  const token = store.get('token') as string | undefined
  return new Promise((resolve, reject) => {
    wx.uploadFile({
      url: `${API_BASE_URL}/ai/speech-to-text`,
      filePath,
      name: 'file',
      formData: { format },
      header: token ? { Authorization: `Bearer ${token}` } : {},
      success(res: WechatMiniprogram.UploadFileSuccessCallbackResult) {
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
            error?: string
            detail?: { message?: string }
          }
          const text = normalizeAsrTranscript(data.result?.text || data.text || '')
          if (!text) {
            reject(new Error(data.detail?.message || data.error || '未识别到语音'))
            return
          }
          resolve(text)
        } catch {
          reject(new Error('识别结果解析失败'))
        }
      },
      fail(err: WechatMiniprogram.GeneralCallbackResult) {
        reject(new Error(err.errMsg || '上传失败'))
      },
    })
  })
}
