import { logout } from '../../api/auth'
import { fetchProfile, updateProfile } from '../../api/match'
import { apiRequest, uploadAuthenticityFile, API_BASE_URL } from '../../api/client'
import { store } from '../../store/store'
import { refreshContactTab } from '../../utils/tabState'
import { toast } from '../../utils/toast'
import {
  PROVINCE_NAMES,
  cascadeColumns,
  citiesForProvince,
  cityIndexInProvince,
  normalizeCityName,
  provinceIndexForCity,
  provinceForCity,
} from '../../utils/city'

interface AuthSlot {
  key: string
  label: string
  accept: 'image' | 'video' | 'camera' | 'text' | 'file'
  present: boolean
  fileName: string
  files?: { id: string; name: string; mime: string }[]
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
  exampleTitle: string
  exampleLines: string[]
  exampleNote: string
  photoCount: number | null
  photoMax: number | null
  slots: AuthSlot[]
}

const PHOTO_MAX = 15

Page({
  data: {
    nickname: '用户',
    email: '',
    ageText: '',
    initial: '合',
    portrait: '',
    provinceIndex: 0,
    cityIndex: 0,
    cascadeRange: cascadeColumns(0) as string[][],
    city: '',
    cityLabel: '请选择省 / 市',
    cityMessage: '',
    sections: [] as AuthSection[],
    codeDrafts: {} as Record<string, string>,
    apiBase: API_BASE_URL,
  },

  onShow() {
    this.getTabBar?.()?.init?.(3)
    void refreshContactTab(this as never, 3)
    const user = store.get('user')
    if (!store.get('token') || !user) {
      wx.redirectTo({ url: '/pages/login/login' })
      return
    }
    const nickname = user.nickname || user.email || '用户'
    this.setData({
      nickname,
      email: user.email,
      ageText: user.age ? `${user.age}岁` : '',
      initial: nickname.charAt(0),
      apiBase: API_BASE_URL,
    })
    void this.loadProfile()
    void this.loadAuthenticity()
  },

  async loadProfile() {
    try {
      const res = await fetchProfile()
      const profile = (res.user?.profile ?? {}) as Record<string, unknown>
      const cityRaw = typeof profile.city === 'string' ? profile.city : ''
      const city = normalizeCityName(cityRaw)
      const portrait = typeof profile.personalityPortrait === 'string' ? profile.personalityPortrait : ''
      const provinceIndex = city ? provinceIndexForCity(city) : 0
      const province = PROVINCE_NAMES[provinceIndex] || ''
      const cityIndex = city ? cityIndexInProvince(province, city) : 0
      this.setData({
        portrait,
        provinceIndex,
        cityIndex,
        city,
        cascadeRange: cascadeColumns(provinceIndex),
        cityLabel: city ? `${provinceForCity(city) || province} · ${city}` : '请选择省 / 市',
      })
    } catch {
      // keep the session card
    }
  },

  async loadAuthenticity() {
    try {
      const res = await apiRequest<{ sections: AuthSection[] }>('/profile/authenticity')
      this.setData({ sections: res.sections ?? [] })
    } catch {
      toast('真实性资料暂时没有读到')
    }
  },

  onCityColumnChange(e: { detail: { column: number; value: number } }) {
    const { column, value } = e.detail
    if (column === 0) {
      this.setData({
        provinceIndex: value,
        cityIndex: 0,
        cascadeRange: cascadeColumns(value),
      })
    } else {
      this.setData({ cityIndex: value })
    }
  },

  onCityPick(e: { detail: { value: number[] } }) {
    const [pIdx, cIdx] = e.detail.value
    const province = PROVINCE_NAMES[pIdx] || ''
    const cities = citiesForProvince(province)
    const city = normalizeCityName(cities[cIdx] || '')
    this.setData({
      provinceIndex: pIdx,
      cityIndex: cIdx,
      city,
      cascadeRange: cascadeColumns(pIdx),
      cityLabel: city ? `${province} · ${city}` : '请选择省 / 市',
    })
  },

  async saveCity() {
    const city = normalizeCityName(this.data.city)
    if (!city) {
      this.setData({ cityMessage: '请选择常住城市' })
      return
    }
    try {
      await updateProfile({ profile: { city } })
      this.setData({ cityMessage: '常住城市已保存' })
    } catch {
      this.setData({ cityMessage: '城市没有保存' })
    }
  },

  onCodeInput(e: { detail: { value: string }; currentTarget: { dataset: { key?: string } } }) {
    const key = e.currentTarget.dataset.key || 'educationCode'
    this.setData({ [`codeDrafts.${key}`]: e.detail.value })
  },

  async submitCode(e: { currentTarget: { dataset: { key?: string } } }) {
    const key = e.currentTarget.dataset.key || 'educationCode'
    const code = this.data.codeDrafts[key] || ''
    try {
      const res = await apiRequest<{ sections: AuthSection[] }>('/profile/authenticity', {
        method: 'POST',
        data: { op: 'set-education-code', code },
      })
      this.setData({ sections: res.sections ?? [] })
      toast('验证码已提交，待审')
    } catch (err) {
      toast(err instanceof Error ? err.message : '没有提交')
    }
  },

  onPickSlot(e: { currentTarget: { dataset: { key?: string; accept?: string; count?: string } } }) {
    const key = e.currentTarget.dataset.key || ''
    const accept = e.currentTarget.dataset.accept || 'image'
    const count = Number(e.currentTarget.dataset.count || 0)
    if (key === 'photos') {
      const room = PHOTO_MAX - count
      if (room <= 0) {
        toast(`照片最多 ${PHOTO_MAX} 张`)
        return
      }
      wx.chooseMedia({
        count: Math.min(room, 9),
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        success: (res) => {
          const files = res.tempFiles || []
          if (files.length < 1) {
            toast('至少上传 1 张照片')
            return
          }
          if (files.length > room) {
            toast(`照片最多 ${PHOTO_MAX} 张`)
            return
          }
          void this.submitFiles('add-photo', key, files.map((file) => file.tempFilePath))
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
          const file = res.tempFiles?.[0]?.tempFilePath
          if (!file) return
          void this.submitFiles('set-file', key, [file])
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
          const file = res.tempFiles?.[0]?.tempFilePath
          if (!file) return
          void this.submitFiles('set-file', key, [file])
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
          const file = res.tempFiles?.[0]?.path
          if (!file) return
          void this.submitFiles('set-file', key, [file])
        },
      })
      return
    }
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const file = res.tempFiles?.[0]?.tempFilePath
        if (!file) return
        void this.submitFiles('set-file', key, [file])
      },
    })
  },

  fileSize(path: string) {
    return new Promise<number>((resolve) => {
      wx.getFileInfo({
        filePath: path,
        success: (res) => resolve(res.size),
        fail: () => resolve(0),
      })
    })
  },

  async submitFiles(op: 'add-photo' | 'set-file', slot: string, paths: string[]) {
    try {
      let sections = this.data.sections
      for (const path of paths) {
        const size = await this.fileSize(path)
        if (size <= 0) {
          toast(op === 'add-photo' ? '至少上传 1 张照片' : '文件是空的')
          return
        }
        const res = await uploadAuthenticityFile<{ sections: AuthSection[] }>(path, op === 'add-photo' ? { op } : { op, slot })
        sections = res.sections ?? sections
      }
      this.setData({ sections })
      toast('已保存。没有比对通过之前，照片还不能使用')
    } catch (err) {
      toast(err instanceof Error ? err.message : '没有提交')
    }
  },

  openSaved(e: WechatMiniprogram.TouchEvent) {
    const id = String(e.currentTarget.dataset.id || '')
    if (!id) return
    const token = store.get('token')
    wx.downloadFile({
      url: `${API_BASE_URL}/profile/authenticity/file/${id}`,
      header: token ? { Authorization: `Bearer ${token}`, 'X-Ha2-Session': token } : {},
      success: (res) => {
        if (res.statusCode >= 400) {
          toast('没有打开已保存的文件')
          return
        }
        wx.previewImage({
          urls: [res.tempFilePath],
          fail: () => {
            wx.openDocument({
              filePath: res.tempFilePath,
              showMenu: true,
              fail: () => toast('没有打开已保存的文件'),
            })
          },
        })
      },
      fail: () => toast('没有打开已保存的文件'),
    })
  },

  goSettings() {
    wx.navigateTo({ url: '/pages/settings/settings' })
  },

  goOnboarding() {
    wx.navigateTo({ url: '/pages/onboarding/onboarding' })
  },

  goLegal(e: { currentTarget: { dataset: { doc?: string } } }) {
    const doc = e.currentTarget.dataset.doc || 'privacy'
    wx.navigateTo({ url: `/pages/legal/legal?doc=${doc}` })
  },

  async onLogout() {
    try {
      await logout()
    } catch {
      // ignore
    }
    store.clear()
    toast('已退出')
    wx.reLaunch({ url: '/pages/login/login' })
  },
})
