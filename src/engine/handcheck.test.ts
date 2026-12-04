// กรณีคำนวณด้วยมือ: แต่ละกรณีเขียนวิธีคิดตามประมวลรัษฎากรไว้ในคอมเมนต์ แล้วเทียบกับตัวคำนวณของแอป
// ใช้เป็นหลักฐานการทดสอบในรายงาน และกันไม่ให้แก้โค้ดแล้วตัวเลขเพี้ยนโดยไม่รู้ตัว
// ขั้นบันได: 0–150,000 = 0% · –300,000 = 5% · –500,000 = 10% · –750,000 = 15% · –1,000,000 = 20% · –2,000,000 = 25% · –5,000,000 = 30% · เกินนั้น 35%
import { describe, expect, it } from 'vitest'
import rules2568 from '../../rules/2568.json'
import rules2569 from '../../rules/2569.json'
import { calculateTax } from './calculate'
import { emptyInput } from './defaults'
import type { TaxInput, TaxRules } from './types'

const R68 = rules2568 as TaxRules
const R69 = rules2569 as TaxRules

function run(rules: TaxRules, fn: (i: TaxInput) => void) {
  const i = emptyInput()
  fn(i)
  return calculateTax(i, rules)
}

describe('คำนวณมือเทียบกับแอป', () => {
  it('1) เงินเดือน 600,000 + ประกันสังคม 9,000 (ปี 2568)', () => {
    // ค่าใช้จ่าย 50% ไม่เกิน 100,000 → 100,000 · เหลือ 500,000
    // ลดหย่อน ส่วนตัว 60,000 + ประกันสังคม 9,000 = 69,000 → เงินได้สุทธิ 431,000
    // ภาษี 150,000×0% + 150,000×5% (7,500) + 131,000×10% (13,100) = 20,600
    const r = run(R68, (i) => {
      i.income.salary = 600_000
      i.deductions.socialSecurity = 9_000
    })
    expect(r.totalExpense).toBe(100_000)
    expect(r.totalDeductions).toBe(69_000)
    expect(r.netIncome).toBe(431_000)
    expect(r.tax).toBe(20_600)
  })

  it('2) ครอบครัว: คู่สมรสไม่มีเงินได้ บุตร 2 คน อุปการะพ่อแม่ ผ่อนบ้าน (ปี 2569)', () => {
    // เงินเดือน 1,500,000 − ค่าใช้จ่าย 100,000 = 1,400,000
    // ลดหย่อน: ส่วนตัว 60,000 + คู่สมรส 60,000 + บุตรคนแรก (เกิด 2560) 30,000 + บุตรคนที่ 2 (เกิด 2563) 60,000
    //          + พ่อแม่ 2 คน 60,000 + ประกันสังคม 10,500 + ประกันชีวิต 60,000 + ประกันสุขภาพ 20,000 + ดอกเบี้ยบ้าน 100,000 = 460,500
    // เงินได้สุทธิ 939,500 → ภาษี 0 + 7,500 + 20,000 + 37,500 + 189,500×20% (37,900) = 102,900
    const r = run(R69, (i) => {
      i.profile.married = true
      i.income.salary = 1_500_000
      i.deductions.children = [2560, 2563]
      i.deductions.parents = 2
      i.deductions.socialSecurity = 10_500
      i.deductions.lifeInsurance = 60_000
      i.deductions.healthInsurance = 20_000
      i.deductions.homeLoanInterest = 100_000
    })
    expect(r.totalDeductions).toBe(460_500)
    expect(r.netIncome).toBe(939_500)
    expect(r.tax).toBe(102_900)
  })

  it('3) ฟรีแลนซ์ 3,000,000: ขั้นบันไดสูงกว่าวิธี 0.5% (ปี 2568)', () => {
    // 40(2) หักค่าใช้จ่ายร่วมเพดานเดียวกับเงินเดือน 100,000 → 2,900,000 − ส่วนตัว 60,000 = 2,840,000
    // ขั้นบันได 0 + 7,500 + 20,000 + 37,500 + 50,000 + 250,000 + 840,000×30% (252,000) = 617,000
    // วิธี 0.5%: 3,000,000 × 0.5% = 15,000 · ใช้ยอดที่สูงกว่า = 617,000
    const r = run(R68, (i) => {
      i.income.freelance = 3_000_000
    })
    expect(r.netIncome).toBe(2_840_000)
    expect(r.progressiveTax).toBe(617_000)
    expect(r.minimumTax).toBe(15_000)
    expect(r.tax).toBe(617_000)
  })

  it('4) ค้าขาย 4,000,000 หักค่าใช้จ่ายจริง 3,900,000: ต้องใช้วิธี 0.5% (ปี 2569)', () => {
    // เงินได้หลังหักค่าใช้จ่าย 100,000 − ส่วนตัว 60,000 = 40,000 → ขั้นบันได 0
    // วิธี 0.5%: 4,000,000 × 0.5% = 20,000 (เกิน 5,000 จึงไม่ได้รับยกเว้น) → เสีย 20,000
    const r = run(R69, (i) => {
      i.income.business = { amount: 4_000_000, useActual: true, actualExpense: 3_900_000 }
    })
    expect(r.progressiveTax).toBe(0)
    expect(r.minimumTax).toBe(20_000)
    expect(r.usedMinimumTax).toBe(true)
    expect(r.tax).toBe(20_000)
  })

  it('5) ประกันบำนาญใช้สิทธิประกันชีวิตทั่วไปก่อน เมื่อกลุ่มเกษียณชนเพดาน (ปี 2568)', () => {
    // เงินเดือน 3,000,000 − 100,000 = 2,900,000 · ไม่มีประกันชีวิตทั่วไป จึงเหลือสิทธิ 100,000
    // เบี้ยบำนาญ 200,000: 100,000 ใช้สิทธิประกันชีวิตทั่วไป (ไม่นับกลุ่มเกษียณ) อีก 100,000 ใช้สิทธิบำนาญ
    // กลุ่มเกษียณ: บำนาญ 100,000 + PVD 300,000 + RMF 500,000 = 900,000 → ไม่เกิน 500,000
    // ลดหย่อน 60,000 + 100,000 + 500,000 = 660,000 → เงินได้สุทธิ 2,240,000
    // ภาษี 0 + 7,500 + 20,000 + 37,500 + 50,000 + 250,000 + 240,000×30% (72,000) = 437,000
    const r = run(R68, (i) => {
      i.income.salary = 3_000_000
      i.deductions.pensionInsurance = 200_000
      i.deductions.pvd = 300_000
      i.deductions.rmf = 500_000
    })
    expect(r.deductions.find((l) => l.id === 'pensionInsurance')?.allowed).toBe(200_000)
    expect(r.totalDeductions).toBe(660_000)
    expect(r.netIncome).toBe(2_240_000)
    expect(r.tax).toBe(437_000)
  })

  it('6) เงินบริจาค: การศึกษา 2 เท่า และทั่วไป ไม่เกิน 10% (ปี 2568)', () => {
    // เงินเดือน 1,200,000 − 100,000 = 1,100,000 − ส่วนตัว 60,000 = 1,040,000 (ฐานคิดเงินบริจาค)
    // การศึกษา 100,000 × 2 = 200,000 แต่ไม่เกิน 10% ของ 1,040,000 = 104,000
    // ทั่วไป 100,000 แต่ไม่เกิน 10% ของ (1,040,000 − 104,000) = 93,600
    // ลดหย่อนรวม 60,000 + 104,000 + 93,600 = 257,600 → เงินได้สุทธิ 842,400
    // ภาษี 0 + 7,500 + 20,000 + 37,500 + 92,400×20% (18,480) = 83,480
    const r = run(R68, (i) => {
      i.income.salary = 1_200_000
      i.deductions.donationEducation = 100_000
      i.deductions.donationGeneral = 100_000
    })
    expect(r.totalDeductions).toBe(257_600)
    expect(r.netIncome).toBe(842_400)
    expect(r.tax).toBe(83_480)
  })

  it('7) ThaiESG + ThaiESGX เงินใหม่: ปี 2568 แยกวงเงิน ปี 2569 รวมวงเงิน', () => {
    // ปี 2568: เงินเดือน 1,000,000 − 100,000 = 900,000 · ThaiESG 300,000 และ ThaiESGX เงินใหม่ 300,000 (คนละวงเงิน ไม่เกิน 30% ของ 1,000,000 ทั้งคู่)
    // ลดหย่อน 60,000 + 300,000 + 300,000 = 660,000 → เงินได้สุทธิ 240,000 → ภาษี 90,000×5% = 4,500
    const r68 = run(R68, (i) => {
      i.income.salary = 1_000_000
      i.deductions.thaiEsg = 300_000
      i.deductions.thaiEsgxNew = 300_000
    })
    expect(r68.totalDeductions).toBe(660_000)
    expect(r68.tax).toBe(4_500)
    // ปี 2569: วงเงินเดียว 300,000 (กรอกรวมในช่อง ThaiESG / ThaiESGX เงินใหม่) → ลดหย่อน 360,000 → สุทธิ 540,000
    // ภาษี 0 + 7,500 + 20,000 + 40,000×15% (6,000) = 33,500
    const r69 = run(R69, (i) => {
      i.income.salary = 1_000_000
      i.deductions.thaiEsg = 600_000
    })
    expect(r69.totalDeductions).toBe(360_000)
    expect(r69.tax).toBe(33_500)
  })

  it('8) เงินปันผลนำมารวมคำนวณ: เครดิตภาษีเงินปันผล (ปี 2568)', () => {
    // เงินปันผล 200,000 จากบริษัทเสียภาษี 20% → เครดิต 200,000 × 20/80 = 50,000 · เงินได้ 40(4) = 250,000
    // เงินได้รวม 600,000 + 250,000 = 850,000 − ค่าใช้จ่าย 100,000 (เฉพาะเงินเดือน) − ส่วนตัว 60,000 = 690,000
    // ภาษี 0 + 7,500 + 20,000 + 190,000×15% (28,500) = 56,000
    // เครดิต: ถูกหักจากเงินเดือน 20,000 + หักจากปันผล 10% (20,000) + เครดิตภาษีเงินปันผล 50,000 = 90,000 → ได้คืน 34,000
    const r = run(R68, (i) => {
      i.income.salary = 600_000
      i.income.investment = { ...i.income.investment, dividends: 200_000, dividendCorpRate: 0.2, includeDividends: true }
      i.credits.withheld = 20_000
    })
    expect(r.dividendCredit).toBe(50_000)
    expect(r.netIncome).toBe(690_000)
    expect(r.tax).toBe(56_000)
    expect(r.balance).toBe(-34_000)
  })
})
