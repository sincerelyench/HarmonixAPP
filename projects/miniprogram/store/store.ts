// store/store.ts — ha2 session persistence

export interface Ha2User {
  id: string
  email: string
  nickname: string | null
  age: number | null
  gender: string | null
  profile: Record<string, unknown> | null
}

export interface StoreData {
  token: string | null
  user: Ha2User | null
  /** True when user has at least one mutual crush — badges / empty-state (tab bar always shows 合拍+心动) */
  hasMutualContact: boolean
}

const STORAGE_KEY = 'ha2:store'

const DEFAULTS: StoreData = {
  token: null,
  user: null,
  hasMutualContact: false,
}

function load(): StoreData {
  try {
    const raw = wx.getStorageSync(STORAGE_KEY)
    if (raw && typeof raw === 'object') {
      return { ...DEFAULTS, ...(raw as Partial<StoreData>) }
    }
  } catch {
    // ignore
  }
  return { ...DEFAULTS }
}

function save(data: StoreData) {
  try {
    wx.setStorageSync(STORAGE_KEY, data)
  } catch {
    // ignore
  }
}

class Store {
  data: StoreData

  constructor() {
    this.data = load()
  }

  get<K extends keyof StoreData>(key: K): StoreData[K] {
    return this.data[key]
  }

  set<K extends keyof StoreData>(key: K, value: StoreData[K]) {
    this.data[key] = value
    const app = getApp<IAppOption>()
    if (app?.globalData) {
      if (key === 'token') app.globalData.token = value as string | null
      if (key === 'user') app.globalData.user = value as Ha2User | null
    }
    save(this.data)
  }

  setSession(token: string, user: Ha2User) {
    this.data.token = token
    this.data.user = user
    const app = getApp<IAppOption>()
    if (app?.globalData) {
      app.globalData.token = token
      app.globalData.user = user
    }
    save(this.data)
  }

  clear() {
    this.data = { ...DEFAULTS }
    const app = getApp<IAppOption>()
    if (app?.globalData) {
      app.globalData.token = null
      app.globalData.user = null
    }
    try {
      wx.removeStorageSync(STORAGE_KEY)
    } catch {
      // ignore
    }
  }
}

export const store = new Store()
