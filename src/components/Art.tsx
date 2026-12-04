import type { ReactNode } from 'react'
import { useState } from 'react'

export type ArtName = 'hero' | 'refund' | 'empty' | 'assistant' | 'income' | 'deductions' | 'plan' | 'more' | 'onb-welcome' | 'onb-income' | 'onb-deductions' | 'onb-result'

/** ลองนามสกุลตามลำดับ: .webp ก่อน ถ้าไม่มีจะลอง .png (วางไฟล์ PNG จาก GPT ได้เลยไม่ต้องแปลง) */
const EXTENSIONS = ['webp', 'png'] as const

/**
 * ภาพตกแต่งจากโฟลเดอร์ images/ (เช่น images/hero.webp หรือ images/hero.png)
 * ถ้าไม่มีไฟล์ทั้งสองนามสกุล จะแสดง fallback แทน (ถ้าไม่ได้ส่ง fallback จะไม่แสดงอะไร)
 */
export function Art({ name, alt = '', className = '', fallback = null }: { name: ArtName; alt?: string; className?: string; fallback?: ReactNode }) {
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState(false)
  if (attempt >= EXTENSIONS.length) return <>{fallback}</>
  return (
    <img
      src={`./images/${name}.${EXTENSIONS[attempt]}`}
      alt={alt}
      // ค่อย ๆ จางเข้ามาเมื่อโหลดเสร็จ (รูปที่อยู่ในแคชแล้วแสดงทันที)
      className={`${className} transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      ref={(el) => {
        if (el && !loaded && el.complete && el.naturalWidth > 0) setLoaded(true)
      }}
      onLoad={() => setLoaded(true)}
      onError={() => setAttempt((n) => n + 1)}
      loading="lazy"
      decoding="async"
    />
  )
}
