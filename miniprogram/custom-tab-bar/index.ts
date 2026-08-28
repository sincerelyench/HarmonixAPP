// custom-tab-bar/index.ts
//
// Temporary dual middle tabs (all clients):
//   专属AI | 合拍 | 心动 | 我的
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

/** Always 4 tabs — temporary product direction (not rename-flip). */
const ALL_TABS: TabDef[] = [TAB_AI, TAB_MATCH, TAB_HEART, TAB_PROFILE]

Component({
  data: {
    selected: 0,
    tabs: ALL_TABS as TabDef[],
    hasHeartbeat: false,
    matchCount: 0,
  },

  lifetimes: {
    attached() {
      this.setData({ hasHeartbeat: store.get('hasHeartbeat') })
    },
  },

  methods: {
    /** Index: 0=AI, 1=合拍, 2=心动, 3=我的 */
    init(index: number) {
      this.setData({
        selected: index,
        hasHeartbeat: store.get('hasHeartbeat'),
        tabs: ALL_TABS,
      })
    },

    setHeartbeat(hasHeartbeat: boolean) {
      store.set('hasHeartbeat', hasHeartbeat)
      this.setData({ hasHeartbeat })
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
