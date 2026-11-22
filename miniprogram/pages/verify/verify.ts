import { store } from '../../store/store'
import { apiRequest, API_BASE_URL } from '../../api/client'
import { showError, showSuccess } from '../../utils/toast'

interface AuthSlot {
  key: string
  label: string
  accept: 'image' | 'video' | 'camera' | 'text' | 'file'
  doc_type: string
  present: boolean
  file_name: string
  files?: { id: string; name: string; kind?: string }[]
  action: string
  guide: string
}

interface AuthSection {
  id: string
  title: string
  summary: string
  status: string
  steps: string[]
  submit: string[]
  example_title: string
  example_lines: string[]
  example_note: string
  photo_count: number | null
  photo_max: number | null
  slots: AuthSlot[]
}

const PHOTO_MAX = 15

Page({
  data: {
    loading: true,
    error: '',
    sections: [] as AuthSection[],
    code: '',
    uploading: false,
  },

  onLoad() {
    this.loadCatalog()
  },

  loadCatalog() {
    this.setData({ loading: true, error: '' })
    apiRequest<{ sections: AuthSection[] }>('/verify/catalog')
      .then((data) => this.setData({ loading: false, sections: data.sections ?? [] }))
      .catch((err) => this.setData({ loading: false, error: (err as Error).message || '加载失败' }))
  },

  onCode(e: WechatMiniprogram.Input) {
    this.setData({ code: e.detail.value })
  },

  onSubmitCode() {
    const code = this.data.code.trim()
    if (code.length < 4) {
      showError('请填写备案表上的在线验证码')
      return
    }
    const fs = wx.getFileSystemManager()
    const path = `${wx.env.USER_DATA_PATH}/chsi-code.txt`
    try {
      fs.writeFileSync(path, code, 'utf8')
    } catch {
      showError('验证码没有写下来')
      return
    }
    this.uploadFile('education_chsi_code', path)
  },

  onPick(e: WechatMiniprogram.TouchEvent) {
    const docType = String(e.currentTarget.dataset.doctype || '')
    const accept = String(e.currentTarget.dataset.accept || 'image')
    const count = Number(e.currentTarget.dataset.count || 0)
    if (!docType || this.data.uploading) return
    if (docType === 'photo') {
      const room = PHOTO_MAX - count
      if (room <= 0) {
        showError(`照片最多 ${PHOTO_MAX} 张`)
        return
      }
      wx.chooseMedia({
        count: Math.min(room, 9),
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        success: (res) => {
          const files = res.tempFiles || []
          if (files.length < 1) {
            showError('至少上传 1 张照片')
            return
          }
          if (files.length > room) {
            showError(`照片最多 ${PHOTO_MAX} 张`)
            return
          }
          void this.uploadMany(docType, files.map((file) => file.tempFilePath))
        },
      })
      return
    }
    if (accept === 'camera') {
      wx.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['camera'],
        camera: 'front',
        success: (res) => {
          const path = res.tempFiles?.[0]?.tempFilePath
          if (!path) return
          this.uploadFile(docType, path)
        },
      })
      return
    }
    if (accept === 'video') {
      wx.chooseMedia({
        count: 1,
        mediaType: ['video'],
        sourceType: ['camera'],
        maxDuration: 15,
        camera: 'front',
        success: (res) => {
          const path = res.tempFiles?.[0]?.tempFilePath
          if (!path) return
          this.uploadFile(docType, path)
        },
      })
      return
    }
    if (accept === 'file') {
      wx.chooseMessageFile({
        count: 1,
        type: 'file',
        extension: ['pdf', 'jpg', 'jpeg', 'png'],
        success: (res) => {
          const path = res.tempFiles?.[0]?.path
          if (!path) return
          this.uploadFile(docType, path)
        },
      })
      return
    }
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const path = res.tempFiles?.[0]?.tempFilePath
        if (!path) return
        this.uploadFile(docType, path)
      },
    })
  },

  async uploadMany(docType: string, paths: string[]) {
    for (const path of paths) {
      const ok = await this.uploadFile(docType, path, true)
      if (!ok) return
    }
    showSuccess('已提交，待审')
    this.loadCatalog()
  },

  uploadFile(docType: string, tempFilePath: string, quiet = false): Promise<boolean> {
    const token = store.get('token') as string | undefined
    if (!token) {
      showError('请先登录')
      return Promise.resolve(false)
    }
    this.setData({ uploading: true })
    return new Promise((resolve) => {
      wx.uploadFile({
        url: `${API_BASE_URL}/verify/upload?doc_type=${encodeURIComponent(docType)}`,
        filePath: tempFilePath,
        name: 'file',
        header: { Authorization: `Bearer ${token}` },
        success: (res) => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            if (!quiet) {
              showSuccess('已提交，待审')
              this.loadCatalog()
            }
            resolve(true)
            return
          }
          let msg = '上传失败'
          try {
            const parsed = JSON.parse(res.data) as { detail?: string | { message?: string } }
            if (typeof parsed.detail === 'string') msg = parsed.detail
            else if (parsed.detail && typeof parsed.detail === 'object') msg = parsed.detail.message || msg
          } catch { /* ignore */ }
          showError(msg)
          resolve(false)
        },
        fail: () => {
          showError('上传失败，请检查网络')
          resolve(false)
        },
        complete: () => this.setData({ uploading: false }),
      })
    })
  },

  openSaved(e: WechatMiniprogram.TouchEvent) {
    const id = String(e.currentTarget.dataset.id || '')
    const kind = String(e.currentTarget.dataset.kind || '')
    if (!id) return
    apiRequest<{ url: string }>(`/verify/doc/${id}/url`)
      .then((data) => {
        wx.downloadFile({
          url: data.url,
          success: (res) => {
            if (kind === 'image') {
              wx.previewImage({ urls: [res.tempFilePath], current: res.tempFilePath })
              return
            }
            wx.openDocument({
              filePath: res.tempFilePath,
              showMenu: true,
              fail: () => wx.previewImage({ urls: [res.tempFilePath] }),
            })
          },
          fail: () => showError('没有打开已保存的文件'),
        })
      })
      .catch(() => showError('没有打开已保存的文件'))
  },
})
