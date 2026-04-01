// components/avatar-placeholder/avatar-placeholder.ts
import { avatarMeta } from '../../utils/format'

Component({
  properties: {
    name: { type: String, value: 'User' },
    size: { type: Number, value: 48 },
  },
  data: {
    initials: 'U',
    bgColor: '#C4786B',
    textSize: 16,
  },
  lifetimes: {
    attached() {
      this._update()
    },
  },
  observers: {
    'name, size'() {
      this._update()
    },
  },
  methods: {
    _update() {
      const { initials, hue } = avatarMeta(this.properties.name)
      // Convert hue to a warm-ish color
      const bgColor = `hsl(${hue}, 45%, 55%)`
      const textSize = Math.round(this.properties.size * 0.36)
      this.setData({ initials, bgColor, textSize })
    },
  },
})
