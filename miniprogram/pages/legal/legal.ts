import {
  LEGAL_DOC_META,
  sectionsForDoc,
  type LegalDocId,
} from '../../utils/legalContent'

Page({
  data: {
    title: '',
    updatedAt: '',
    sections: [] as { heading: string; paragraphs: string[] }[],
  },

  onLoad(query: Record<string, string | undefined>) {
    const raw = (query.doc || query.type || 'privacy').toLowerCase()
    const doc: LegalDocId = raw === 'terms' ? 'terms' : 'privacy'
    const meta = LEGAL_DOC_META[doc]
    this.setData({
      title: meta.title,
      updatedAt: meta.updatedAt,
      sections: sectionsForDoc(doc),
    })
    wx.setNavigationBarTitle({ title: meta.title })
  },
})
