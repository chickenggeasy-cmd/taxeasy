import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

/**
 * ไฮไลต์ที่เลื่อนไปหาตัวเลือกที่ถูกเลือก (เมนูล่าง เมนูบน ปุ่มเลือก)
 * วัดตำแหน่งของ element ที่ตรงกับ selector ภายในกล่องที่ผูก ref ไว้
 * กล่องต้องเป็น position: relative และ element ที่วัดต้องมี offsetParent เป็นกล่องนั้น
 */
export function useIndicator<T extends HTMLElement>(active: unknown, selector = '[data-active="true"]') {
  const ref = useRef<T>(null)
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number; hidden?: boolean } | null>(null)
  const [animate, setAnimate] = useState(false)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const target = el.querySelector<HTMLElement>(selector)
      // ไม่มีตัวที่ถูกเลือก (เช่น อยู่หน้าย่อย): ซ่อนไว้ที่ตำแหน่งเดิม กลับมาแล้วจะไม่เลื่อนมาจากขอบ
      if (!target || target.offsetWidth === 0) return setBox((prev) => (prev ? { ...prev, hidden: true } : null))
      setBox((prev) => {
        const next = { x: target.offsetLeft, y: target.offsetTop, w: target.offsetWidth, h: target.offsetHeight }
        return prev && !prev.hidden && prev.x === next.x && prev.y === next.y && prev.w === next.w && prev.h === next.h ? prev : next
      })
    }
    measure()
    // วัดใหม่เมื่อขนาดเปลี่ยน เช่น ฟอนต์โหลดเสร็จ หมุนจอ หรือเปลี่ยนภาษา
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    for (const child of Array.from(el.children)) ro.observe(child)
    return () => ro.disconnect()
  }, [active, selector])

  // ครั้งแรกวางที่ตำแหน่งเลย ไม่เลื่อนมาจากมุมซ้าย
  useLayoutEffect(() => {
    if (!box || animate) return
    const id = requestAnimationFrame(() => setAnimate(true))
    return () => cancelAnimationFrame(id)
  }, [box, animate])

  const style: CSSProperties = box
    ? { width: box.w, height: box.h, transform: `translate3d(${box.x}px, ${box.y}px, 0)`, opacity: box.hidden ? 0 : 1, ...(animate ? {} : { transition: 'none' }) }
    : { opacity: 0 }
  return { ref, style }
}
