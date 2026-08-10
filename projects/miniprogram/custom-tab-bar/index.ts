// custom-tab-bar — mutually exclusive 3 tabs (aligned with iOS / L1):
// 专属AI | 合拍 (default)  OR  专属AI | 心动 (mutual contact) | 我的
// Both match + crush pages stay in app.json tabBar.list for switchTab.

interface TabDef {
  text: string
  page: string
  icon: string
}

const TAB_AI: TabDef = { text: '专属AI', page: 'pages/ai/ai', icon: '✧' }
const TAB_MATCH: TabDef = { text: '合拍', page: 'pages/match/match', icon: '♡' }
const TAB_CRUSH: TabDef = { text: '心动', page: 'pages/crush/crush', icon: '💬' }
const TAB_PROFILE: TabDef = { text: '我的', page: 'pages/profile/profile', icon: '👤' }

function buildTabs(hasMutualContact: boolean): TabDef[] {
  return [TAB_AI, hasMutualContact ? TAB_CRUSH : TAB_MATCH, TAB_PROFILE]
}

Component({
  data: {
    selected: 0,
    hasMutualContact: false,
    tabs: buildTabs(false),
  },
  methods: {
    /** Logical index: 0=AI, 1=合拍/心动, 2=我的 */
    init(index: number) {
      this.setData({ selected: index })
    },

    setContactReady(hasMutualContact: boolean) {
      if (hasMutualContact === this.data.hasMutualContact) {
        // Still refresh mid-tab label/page in case of stale data after cold start
        this.setData({ tabs: buildTabs(hasMutualContact) })
        return
      }
      this.setData({
        hasMutualContact,
        tabs: buildTabs(hasMutualContact),
      })
    },

    onTabTap(e: WechatMiniprogram.TouchEvent) {
      const index = Number(e.currentTarget.dataset['index'])
      const tab = this.data.tabs[index]
      if (!tab || index === this.data.selected) return
      wx.switchTab({ url: `/${tab.page}` })
    },
  },
})
