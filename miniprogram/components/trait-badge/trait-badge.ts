// components/trait-badge/trait-badge.ts
Component({
  properties: {
    label: { type: String, value: '' },
    variant: { type: String, value: 'default' }, // 'default' | 'success' | 'warning' | 'purple'
  },
  data: {
    color: '#8B3A3A',
    bg: '#fff5f5',
  },
  observers: {
    variant(v: string) {
      const map: Record<string, { color: string; bg: string }> = {
        default: { color: '#8B3A3A', bg: '#fff5f5' },
        success: { color: '#16a34a', bg: '#f0fdf4' },
        warning: { color: '#d97706', bg: '#fffbeb' },
        purple:  { color: '#6d28d9', bg: '#f5f3ff' },
      }
      const s = map[v] ?? map['default']
      this.setData({ color: s.color, bg: s.bg })
    },
  },
})
