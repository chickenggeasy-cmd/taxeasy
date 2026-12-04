import { motionReduced } from './settings'

/** สั่นสั้น ๆ เมื่อแตะ (มีผลบนมือถือ Android ที่รองรับ เครื่องอื่นจะไม่เกิดอะไร) */
export function haptic(ms = 8): void {
  try {
    if (motionReduced()) return
    navigator.vibrate?.(ms)
  } catch {
    // เบราว์เซอร์ไม่อนุญาต ข้ามไป
  }
}
