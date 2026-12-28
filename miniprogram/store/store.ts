// store/store.ts — typed global state with wx.Storage persistence
//
// Mirrors the shape of the React Zustand store (frontend/src/store/app.ts).
// All state lives in app.globalData + is persisted to wx.Storage for
// session survival across background/foreground cycles.

export interface StoreData {
  currentUserId: number
  token: string | null
  selectedMatchId: number | null
  hasHeartbeat: boolean
}

const STORAGE_KEY = 'harmonix:store'

const DEFAULTS: StoreData = {
  currentUserId: 0,
  token: null,
  selectedMatchId: null,
  hasHeartbeat: false,
}

function load(): StoreData {
  try {
    const raw = wx.getStorageSync(STORAGE_KEY)
    if (raw && typeof raw === 'object') {
      return { ...DEFAULTS, ...(raw as Partial<StoreData>) }
    }
  } catch {
    // Storage read failed — use defaults
  }
  return { ...DEFAULTS }
}

function save(data: StoreData) {
  try {
    wx.setStorageSync(STORAGE_KEY, data)
  } catch {
    // Non-fatal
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
    // Sync to app globalData
    const app = getApp<IAppOption>()
    if (app?.globalData) {
      (app.globalData as StoreData)[key] = value
    }
    save(this.data)
  }

  /** Switch user: resets heartbeat + selectedMatchId, removes old token */
  switchUser(userId: number, token: string | null) {
    this.data.currentUserId = userId
    this.data.token = token
    this.data.hasHeartbeat = false
    this.data.selectedMatchId = null
    const app = getApp<IAppOption>()
    if (app?.globalData) {
      Object.assign(app.globalData as StoreData, {
        currentUserId: userId,
        token,
        hasHeartbeat: false,
        selectedMatchId: null,
      })
    }
    save(this.data)
  }

  /** Clear token on logout */
  clearToken() {
    this.set('token', null)
  }

  /** Reset the in-memory session. Does not wipe login identity or consent. */
  reset() {
    this.data = { ...DEFAULTS }
    const app = getApp<IAppOption>()
    if (app?.globalData) {
      Object.assign(app.globalData as StoreData, this.data)
    }
    try {
      wx.removeStorageSync(STORAGE_KEY)
    } catch {
      // Non-fatal
    }
  }
}

export const store = new Store()
