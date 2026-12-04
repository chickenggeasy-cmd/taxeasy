import { fmt } from '../lib/format'
import { useAnimatedNumber } from '../lib/useAnimatedNumber'

/**
 * ตัวเลขที่ค่อย ๆ วิ่งไปหาค่าใหม่ ระหว่างวิ่งแสดงเป็นจำนวนเต็ม พอถึงค่าจริงแสดงตามรูปแบบปกติ
 * flash: ระหว่างวิ่งเป็นสีหลัก แล้วค่อย ๆ จางกลับ ให้เห็นว่าบรรทัดไหนเพิ่งเปลี่ยน
 */
export function AnimatedNumber({ value, format = fmt, duration, flash = false }: { value: number; format?: (n: number) => string; duration?: number; flash?: boolean }) {
  const v = useAnimatedNumber(value, duration)
  const settled = Math.abs(v - value) < 0.01
  const text = format(settled ? value : Math.round(v))
  if (!flash) return <>{text}</>
  return <span className={`transition-colors ${settled ? 'duration-700' : 'text-accent duration-0'}`}>{text}</span>
}
