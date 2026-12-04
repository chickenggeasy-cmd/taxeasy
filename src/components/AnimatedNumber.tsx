import { fmt } from '../lib/format'
import { useAnimatedNumber } from '../lib/useAnimatedNumber'

/** ตัวเลขที่ค่อย ๆ วิ่งไปหาค่าใหม่ ระหว่างวิ่งแสดงเป็นจำนวนเต็ม พอถึงค่าจริงแสดงตามรูปแบบปกติ */
export function AnimatedNumber({ value, format = fmt, duration }: { value: number; format?: (n: number) => string; duration?: number }) {
  const v = useAnimatedNumber(value, duration)
  return <>{format(Math.abs(v - value) < 0.01 ? value : Math.round(v))}</>
}
