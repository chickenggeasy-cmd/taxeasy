import { readJSON, writeJSON } from './storage'

export type ThemeSetting = 'system' | 'light' | 'dark'
/** none = สีปกติ, rg = ตาบอดสีแดง-เขียว, by = ตาบอดสีน้ำเงิน-เหลือง */
export type ColorVisionSetting = 'none' | 'rg' | 'by'
/** system = ตามที่ตั้งในเครื่อง (เช่น Windows “Animation effects”), on = ขยับเสมอ, off = นิ่งเสมอ */
export type MotionSetting = 'system' | 'on' | 'off'

export interface DisplaySettings {
  theme: ThemeSetting
  colorVision: ColorVisionSetting
  motion: MotionSetting
}

const KEY = 'taxeasy:display'
const DEFAULTS: DisplaySettings = { theme: 'system', colorVision: 'none', motion: 'system' }

export function loadSettings(): DisplaySettings {
  return { ...DEFAULTS, ...readJSON<Partial<DisplaySettings>>(KEY) }
}

export function saveSettings(s: DisplaySettings): void {
  writeJSON(KEY, s)
  applySettings(s)
}

/** ตั้งค่า data-theme / data-cvd / data-motion บน <html> ให้ CSS เปลี่ยนตาม */
export function applySettings(s: DisplaySettings): void {
  const root = document.documentElement
  if (s.theme === 'system') {
    // ลบเฉพาะค่าที่แอปตั้งเอง (หน้าเว็บที่ฝังแอปไว้อาจตั้ง data-theme มาให้แล้ว)
    if (root.dataset.themeByApp) {
      delete root.dataset.theme
      delete root.dataset.themeByApp
    }
  } else {
    root.dataset.theme = s.theme
    root.dataset.themeByApp = '1'
  }
  if (s.colorVision === 'none') delete root.dataset.cvd
  else root.dataset.cvd = s.colorVision
  if (s.motion === 'system') delete root.dataset.motion
  else root.dataset.motion = s.motion
}

/** เครื่องนี้ตั้งให้ลดภาพเคลื่อนไหวไว้หรือไม่ (Windows ปิด Animation effects, iPhone เปิด Reduce Motion ฯลฯ) */
export function systemReducesMotion(): boolean {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  } catch {
    return false
  }
}

/** ตอนนี้ควรงดภาพเคลื่อนไหวไหม: ดูค่าที่เลือกในแอปก่อน ถ้าเลือก “ตามเครื่อง” ค่อยดูที่เครื่อง */
export function motionReduced(): boolean {
  if (typeof document === 'undefined') return false
  const m = document.documentElement.dataset.motion
  if (m === 'on') return false
  if (m === 'off') return true
  return systemReducesMotion()
}
