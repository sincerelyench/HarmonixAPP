// pages/verify/verify.ts
import { store } from '../../store/store'
import { apiRequest, API_BASE_URL } from '../../api/client'
import { showError, showSuccess } from '../../utils/toast'
import { logger } from '../../utils/logger'

interface VerifyDoc { doc_type: string; status: string; reviewer_note?: string | null }

interface DocRow {
  doc_type: string
  label: string
  icon: string
  hint: string
  status: string   // 'approved' | 'pending' | 'none'
  uploading: boolean
}

const DOC_META: Record<string, { label: string; icon: string; hint: string }> = {
  photo:   { label: '真实照片', icon: '📸', hint: '提升匹配率 +35%' },
  degree:  { label: '学历证书', icon: '🎓', hint: '学历认证' },
  salary:  { label: '收入证明', icon: '💼', hint: '财务透明' },
  video:   { label: '视频验证', icon: '🎥', hint: '真实身份' },
  id_card: { label: '身份证',   icon: '🪪', hint: '实名认证' },
}

const DOC_ORDER = ['photo', 'degree', 'salary', 'video', 'id_card']

function buildRows(docs: VerifyDoc[]): DocRow[] {
  const byType: Record<string, VerifyDoc> = {}
  for (const d of docs) byType[d.doc_type] = d
  return DOC_ORDER.map((t) => {
    const meta = DOC_META[t]!
    const found = byType[t]
    return {
      doc_type: t,
      label: meta.label,
      icon: meta.icon,
      hint: meta.hint,
      status: found ? found.status : 'none',
      uploading: false,
    }
  })
}

Page({
  data: {
    loading: true,
    error: '',
    selectedDocType: 'photo',
    selectedLabel: '真实照片',
    uploading: false,
    rows: [] as DocRow[],
  },

  onLoad(options: { docType?: string }) {
    if (options.docType && DOC_META[options.docType]) {
      this.setData({
        selectedDocType: options.docType,
        selectedLabel: DOC_META[options.docType]!.label,
      })
    }
    this._loadStatus()
  },

  _loadStatus() {
    this.setData({ loading: true, error: '' })
    apiRequest<{ user_id: number; documents: VerifyDoc[] }>('/verify/status')
      .then((data) => {
        const rows = buildRows(data.documents ?? [])
        this.setData({ loading: false, rows })
      })
      .catch((err) => {
        logger.error('verify', `load failed: ${String(err)}`)
        this.setData({ loading: false, error: (err as Error).message || '加载失败' })
      })
  },

  onSelectType(e: WechatMiniprogram.TouchEvent) {
    const docType = e.currentTarget.dataset.doctype as string
    const label = DOC_META[docType]?.label ?? docType
    this.setData({ selectedDocType: docType, selectedLabel: label })
  },

  onUploadTap(e: WechatMiniprogram.TouchEvent) {
    const docType = (e.currentTarget.dataset.doctype as string | undefined) ?? this.data.selectedDocType
    this._pickAndUpload(docType)
  },

  _pickAndUpload(docType: string) {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image', 'video'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempPath = res.tempFiles[0]?.tempFilePath
        if (!tempPath) {
          showError('未选择文件')
          return
        }
        this._uploadFile(docType, tempPath)
      },
      fail: () => {
        // user cancelled — no toast needed
      },
    })
  },

  _uploadFile(docType: string, tempFilePath: string) {
    const token = store.get('token') as string | undefined
    if (!token) {
      showError('请先登录')
      return
    }

    // Mark the row as uploading
    const rows = this.data.rows.map((r) =>
      r.doc_type === docType ? { ...r, uploading: true } : r
    )
    this.setData({ uploading: true, rows })

    wx.uploadFile({
      url: `${API_BASE_URL}/verify/upload?doc_type=${encodeURIComponent(docType)}`,
      filePath: tempFilePath,
      name: 'file',
      header: { Authorization: `Bearer ${token}` },
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          showSuccess('上传成功')
          this._loadStatus()
        } else {
          let msg = '上传失败'
          try {
            const parsed = JSON.parse(res.data) as { detail?: string | { message?: string } }
            if (typeof parsed.detail === 'string') msg = parsed.detail
            else if (typeof parsed.detail === 'object') msg = parsed.detail?.message ?? msg
          } catch { /* ignore */ }
          showError(msg)
        }
      },
      fail: (err) => {
        logger.error('verify', `upload failed: ${JSON.stringify(err)}`)
        showError('上传失败，请检查网络')
      },
      complete: () => {
        const updatedRows = this.data.rows.map((r) =>
          r.doc_type === docType ? { ...r, uploading: false } : r
        )
        this.setData({ uploading: false, rows: updatedRows })
      },
    })
  },
})
