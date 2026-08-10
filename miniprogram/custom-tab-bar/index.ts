// custom-tab-bar/index.ts
//
// Mutually exclusive 3-tab navigation (iOS / L1):
//   no heartbeat → 专属AI | 合拍 | 我的
//   heartbeat active → 专属AI | 心动 | 我的
// Both matches + chat stay in app.json tabBar.list so switchTab works.

import { store } from '../store/store'

interface TabDef {
  text: string
  page: string
  icon: string
  iconActive: string
}

const TAB_AI: TabDef = {
  text: '专属AI',
  page: 'pages/discover/discover',
  icon: '✧',
  iconActive: '✧',
}
const TAB_MATCH: TabDef = {
  text: '合拍',
  page: 'pages/matches/matches',
  icon: '🔍',
  iconActive: '🔍',
}
const TAB_HEART: TabDef = {
  text: '心动',
  page: 'pages/chat/chat',
  icon: '💬',
  iconActive: '💬',
}
const TAB_PROFILE: TabDef = {
  text: '我的',
  page: 'pages/profile/profile',
  icon: '👤',
  iconActive: '👤',
}

function buildTabs(hasHeartbeat: boolean): TabDef[] {
  return [TAB_AI, hasHeartbeat ? TAB_HEART : TAB_MATCH, TAB_PROFILE]
}

Component({
  data: {
    selected: 0,
    tabs: buildTabs(false) as TabDef[],
    hasHeartbeat: false,
    matchCount: 0,
  },

  lifetimes: {
    attached() {
      this.setHeartbeat(store.get('hasHeartbeat'))
    },
  },

  methods: {
    /** Logical index: 0=AI, 1=合拍/心动, 2=我的 */
    init(index: number) {
      const hasHeartbeat = store.get('hasHeartbeat')
      this.setData({
        selected: index,
        hasHeartbeat,
        tabs: buildTabs(hasHeartbeat),
      })
    },

    setHeartbeat(hasHeartbeat: boolean) {
      store.set('hasHeartbeat', hasHeartbeat)
      this.setData({
        hasHeartbeat,
        tabs: buildTabs(hasHeartbeat),
      })
    },

    onTabTap(e: WechatMiniprogram.TouchEvent) {
      const index = e.currentTarget.dataset['index'] as number
      const tab = this.data.tabs[index]
      if (!tab) return
      if (index === this.data.selected) return
      wx.switchTab({ url: `/${tab.page}` })
    },
  },
})
