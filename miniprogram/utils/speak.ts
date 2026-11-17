import { synthesizeSpeech } from '../api/ai'

type Player = {
  src: string
  stop: () => void
  play: () => void
  onEnded: (cb: () => void) => void
  onError: (cb: () => void) => void
}

let player: Player | null = null
let bound = false
let generation = 0
let onEnded: (() => void) | null = null
let onFailed: (() => void) | null = null
let finish: ((stopped: boolean) => void) | null = null

function getPlayer(): Player {
  if (!player) player = wx.createInnerAudioContext() as unknown as Player
  if (!bound) {
    player.onEnded(() => onEnded?.())
    player.onError(() => onFailed?.())
    bound = true
  }
  return player
}

export function stopSpeaking() {
  generation += 1
  onEnded = null
  onFailed = null
  const done = finish
  finish = null
  try { player?.stop() } catch { /* ignore */ }
  done?.(true)
}

/** Play one Doubao reply. Resolves when playback ends or fails. */
export function playReply(text: string, voice: string): Promise<void> {
  stopSpeaking()
  const mine = ++generation
  return synthesizeSpeech(text, voice).then((path) => {
    if (mine !== generation) return
    const audio = getPlayer()
    return new Promise<void>((resolve, reject) => {
      finish = (stopped) => {
        if (stopped) resolve()
      }
      onEnded = () => {
        finish = null
        if (mine === generation) resolve()
      }
      onFailed = () => {
        finish = null
        if (mine === generation) reject(new Error('播放失败'))
      }
      audio.src = path
      audio.play()
    })
  })
}
