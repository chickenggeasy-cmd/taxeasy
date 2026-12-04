import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { calculateTax } from './engine/calculate'
import { emptyInput, mergeInput } from './engine/defaults'
import { EXAMPLE_IDS, EXAMPLES, type ExampleId } from './engine/examples'
import type { TaxInput } from './engine/types'
import { defaultTaxYear } from './lib/format'
import { fetchRules, initialRules, type RulesState } from './lib/rules'
import { readJSON, removeKey, writeJSON } from './lib/storage'
import type { FeedbackCategory } from './lib/feedback'
import { filingRequirement } from './lib/filing'
import { Deductions } from './screens/Deductions'
import { Feedback } from './screens/Feedback'
import { Filing } from './screens/Filing'
import { HalfYear } from './screens/HalfYear'
import { Market } from './screens/Market'
import { Income } from './screens/Income'
import { More } from './screens/More'
import { Plan } from './screens/Plan'
import { Privacy } from './screens/Privacy'
import { Summary, Verdict } from './screens/Summary'
import { Art } from './components/Art'
import { Assistant } from './components/Assistant'
import { DisplaySettings } from './components/DisplaySettings'
import { hasOnboarded, Onboarding } from './components/Onboarding'
import { taxYearText } from './lib/format'
import { useLang, useT } from './lib/lang'
import { haptic } from './lib/haptic'
import { useIndicator } from './lib/useIndicator'
import { AnimatedNumber } from './components/AnimatedNumber'

type Tab = 'summary' | 'income' | 'deductions' | 'plan' | 'more' | 'filing' | 'market' | 'halfyear' | 'privacy' | 'feedback'

const TABS: { id: Tab; label: [string, string]; icon: string }[] = [
  { id: 'summary', label: ['สรุป', 'Summary'], icon: 'M4 19V9m6 10V5m6 14v-7m4 7H2' },
  { id: 'income', label: ['รายได้', 'Income'], icon: 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5M6 10v4m12-4v4' },
  { id: 'deductions', label: ['ลดหย่อน', 'Deductions'], icon: 'M6 18L18 6M8 8.5a1.5 1.5 0 100-.01M16 16.5a1.5 1.5 0 100-.01' },
  { id: 'plan', label: ['วางแผน', 'Plan'], icon: 'M4 18l5-5 4 3 7-8m0 0h-5m5 0v5' },
  { id: 'more', label: ['เพิ่มเติม', 'More'], icon: 'M5 12h.01M12 12h.01M19 12h.01' },
]

const inputKey = (year: number) => `taxeasy:input:${year}`

function pickYear(years: number[]): number {
  const saved = readJSON<number>('taxeasy:year')
  if (saved && years.includes(saved)) return saved
  const want = defaultTaxYear()
  return years.includes(want) ? want : years[years.length - 1]
}

function Icon({ d, size = 24 }: { d: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  )
}

export default function App() {
  const [rulesState, setRulesState] = useState<RulesState>(initialRules)
  const [refreshing, setRefreshing] = useState(false)
  const years = useMemo(() => Object.keys(rulesState.byYear).map(Number).sort(), [rulesState])
  const [year, setYear] = useState(() => pickYear(years))
  const rules = rulesState.byYear[year] ?? rulesState.byYear[years[years.length - 1]]

  const loadInput = (y: number): { input: TaxInput; example: ExampleId | false } => {
    const saved = readJSON<TaxInput>(inputKey(y))
    return saved ? { input: mergeInput(saved), example: false } : { input: EXAMPLES.salary.build(y, rulesState.byYear[y] ?? rules), example: 'salary' as ExampleId | false }
  }
  const [state, setState] = useState(() => loadInput(year))
  const [tab, setTab] = useState<Tab>(() => readJSON<Tab>('taxeasy:tab') ?? 'summary')
  const [onboarding, setOnboarding] = useState(() => !hasOnboarded())
  const t = useT()
  const lang = useLang()

  const result = useMemo(() => calculateTax(state.input, rules), [state.input, rules])
  const filing = useMemo(() => filingRequirement(state.input, result, rules), [state.input, result, rules])

  const refresh = async () => {
    setRefreshing(true)
    setRulesState(await fetchRules(rulesState))
    setRefreshing(false)
  }
  useEffect(() => {
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => writeJSON('taxeasy:tab', tab), [tab])

  // ---- การเคลื่อนไหว ----
  // ทิศของการเลื่อนหน้า: แท็บทางขวาเลื่อนมาจากขวา ทางซ้ายเลื่อนมาจากซ้าย (หน้าย่อยถือว่าอยู่ขวาสุด)
  const tabOrder = (x: Tab) => {
    const i = TABS.findIndex((tb) => tb.id === x)
    return i < 0 ? TABS.length : i
  }
  const lastTab = useRef(tab)
  const slideDir = useRef<'next' | 'prev'>('next')
  if (lastTab.current !== tab) {
    slideDir.current = tabOrder(tab) >= tabOrder(lastTab.current) ? 'next' : 'prev'
    lastTab.current = tab
  }
  // จำตำแหน่งที่เลื่อนไว้ของแต่ละแท็บหลัก กลับมาแล้วอยู่ที่เดิม
  const scrollPos = useRef<Partial<Record<Tab, number>>>({})
  const pendingScroll = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (pendingScroll.current === null) return
    window.scrollTo({ top: pendingScroll.current })
    pendingScroll.current = null
  }, [tab])
  // การ์ดเด้งขึ้นทีละใบเฉพาะตอนเปิดแอป หลังจากนั้นสลับแท็บได้ทันที
  useEffect(() => {
    const id = window.setTimeout(() => document.documentElement.classList.add('motion-settled'), 1200)
    return () => window.clearTimeout(id)
  }, [])
  // แถบหัวมีเงาเมื่อเลื่อนลง
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  // แถบผลลัพธ์ด้านล่างกะพริบเบา ๆ เมื่อยอดเปลี่ยน (ไม่กะพริบตอนเปิดแอป)
  const [pulse, setPulse] = useState(0)
  const firstBalance = useRef(true)
  useEffect(() => {
    if (firstBalance.current) {
      firstBalance.current = false
      return
    }
    setPulse((p) => p + 1)
  }, [result.balance])
  // ไฮไลต์เมนูที่เลื่อนตามแท็บ
  const deskNav = useIndicator<HTMLElement>(tab)
  const mobNav = useIndicator<HTMLElement>(tab, '[data-active="true"] [data-pill]')

  const update = (fn: (draft: TaxInput) => void) => {
    setState((s) => {
      const draft = structuredClone(s.input)
      fn(draft)
      writeJSON(inputKey(year), draft)
      return { input: draft, example: false }
    })
  }

  const changeYear = (y: number) => {
    setYear(y)
    writeJSON('taxeasy:year', y)
    setState(loadInput(y))
  }

  const startFresh = () => {
    const blank = emptyInput()
    writeJSON(inputKey(year), blank)
    setState({ input: blank, example: false })
    pendingScroll.current = 0
    setTab('income')
  }

  const go = (next: Tab) => {
    // กดแท็บที่อยู่แล้ว: เลื่อนกลับขึ้นบนสุด
    if (next === tab) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    scrollPos.current[tab] = window.scrollY
    pendingScroll.current = TABS.some((tb) => tb.id === next) ? (scrollPos.current[next] ?? 0) : 0
    haptic(6)
    setTab(next)
  }

  // หน้าความเป็นส่วนตัวและแจ้งปัญหาเปิดได้จากหลายที่ กด "กลับ" แล้วกลับไปหน้าที่มา
  const [privacyBack, setPrivacyBack] = useState<Tab>('more')
  const [feedbackBack, setFeedbackBack] = useState<Tab>('more')
  const [feedbackCategory, setFeedbackCategory] = useState<FeedbackCategory>('bug')
  const openPrivacy = () => {
    if (!(tab === 'feedback' && feedbackBack === 'privacy')) setPrivacyBack(tab === 'privacy' ? privacyBack : tab)
    go('privacy')
  }
  const openFeedback = (category: FeedbackCategory = 'bug') => {
    setFeedbackCategory(category)
    if (!(tab === 'privacy' && privacyBack === 'feedback')) setFeedbackBack(tab === 'feedback' ? feedbackBack : tab)
    go('feedback')
  }

  const screen = {
    summary: <Summary result={result} rules={rules} filing={filing} onStart={() => go('income')} onFiling={() => go('filing')} onFeedback={() => openFeedback('wrong_number')} />,
    filing: <Filing input={state.input} result={result} rules={rules} onBack={() => go('summary')} onFeedback={() => openFeedback('wrong_number')} />,
    income: <Income input={state.input} update={update} rules={rules} result={result} onHalfYear={() => go('halfyear')} onPrivacy={openPrivacy} />,
    halfyear: <HalfYear input={state.input} update={update} rules={rules} onBack={() => go('income')} />,
    deductions: <Deductions input={state.input} update={update} rules={rules} result={result} />,
    plan: <Plan input={state.input} rules={rules} result={result} update={update} onAdd={() => go('deductions')} onMarket={() => go('market')} />,
    market: <Market onBack={() => go('plan')} />,
    privacy: <Privacy onBack={() => go(privacyBack)} onFeedback={() => openFeedback('other')} />,
    feedback: (
      <Feedback
        key={feedbackCategory}
        input={state.input}
        result={result}
        rules={rules}
        initialCategory={feedbackCategory}
        fromPage={feedbackBack}
        onBack={() => go(feedbackBack)}
        onPrivacy={openPrivacy}
      />
    ),
    more: (
      <More
        rules={rules}
        rulesState={rulesState}
        years={years}
        year={year}
        onYear={changeYear}
        onRefresh={refresh}
        refreshing={refreshing}
        onReset={() => {
          removeKey(inputKey(year))
          startFresh()
        }}
        onFiling={() => go('filing')}
        onPrivacy={openPrivacy}
        onFeedback={() => openFeedback()}
        onReplayOnboarding={() => setOnboarding(true)}
        onExample={() => {
          removeKey(inputKey(year))
          setState({ input: EXAMPLES.salary.build(year, rules), example: 'salary' })
          go('summary')
        }}
      />
    ),
  }[tab]

  const balanceAmount = (
    <>
      ฿<AnimatedNumber value={Math.abs(result.balance)} />
    </>
  )
  const balanceText =
    result.balance < 0 ? (
      <>
        {t('ได้คืน', 'Refund')} {balanceAmount}
      </>
    ) : result.balance > 0 ? (
      lang === 'en' ? (
        <>Pay {balanceAmount} more</>
      ) : (
        <>จ่ายเพิ่ม {balanceAmount}</>
      )
    ) : (
      t('ไม่ต้องจ่ายเพิ่ม', 'Nothing more to pay')
    )
  const titles: Partial<Record<Tab, [string, string]>> = {
    market: ['ตลาดหุ้น', 'Global markets'],
    halfyear: ['ภ.ง.ด.94', 'P.N.D. 94 (half-year)'],
    privacy: ['ความเป็นส่วนตัว', 'Privacy'],
    feedback: ['แจ้งปัญหา', 'Report a problem'],
  }
  const tabLabel = (id: Tab): [string, string] | undefined => TABS.find((x) => x.id === id)?.label ?? titles[id]
  const title = t(...(tabLabel(tab) ?? ['ยื่นภาษี', 'File'] as [string, string]))

  return (
    <div className="min-h-full">
      <header
        className={`sticky top-[env(safe-area-inset-top,0px)] z-20 border-b bg-paper/85 backdrop-blur-xl backdrop-saturate-150 md:bg-paper/95 transition-[border-color,box-shadow] duration-300 before:fixed before:inset-x-0 before:top-0 before:h-[env(safe-area-inset-top,0px)] before:bg-paper ${
          scrolled ? 'border-line shadow-[0_10px_24px_-20px_rgb(20_26_46/0.45)]' : 'border-transparent'
        }`}
      >
        <div className="gutter mx-auto flex max-w-6xl items-center justify-between gap-3 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <img src="./icons/icon.svg" alt="" width="36" height="36" className="h-9 w-9 shrink-0 rounded-xl shadow-sm" />
            <div className="min-w-0 leading-tight">
              <p className="font-display text-lg font-semibold">{t('ภาษีง่ายๆ', 'TaxEasy')}</p>
              <p className="text-xs text-muted md:hidden">{title}</p>
            </div>
          </div>
          <nav ref={deskNav.ref} aria-label={t('เมนูหลัก', 'Main menu')} className="relative isolate hidden gap-1 md:flex">
            <span aria-hidden className="indicator absolute top-0 left-0 -z-10 rounded-xl bg-accent-soft" style={deskNav.style} />
            {TABS.map((tb) => (
              <button
                key={tb.id}
                type="button"
                onClick={() => go(tb.id)}
                aria-current={tab === tb.id ? 'page' : undefined}
                data-active={tab === tb.id}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-2 font-semibold ${tab === tb.id ? 'text-accent' : 'text-muted hover:bg-accent-soft/50 hover:text-ink'}`}
              >
                {/* ไอคอนแบบเดียวกับเมนูล่างบนมือถือ (จอแคบกว่า 1024 แสดงแค่ชื่อ จะได้ไม่ล้น) */}
                <span className="hidden lg:block">
                  <Icon d={tb.icon} size={18} />
                </span>
                {t(...tb.label)}
              </button>
            ))}
          </nav>
          <button type="button" onClick={() => go('more')} className="num shrink-0 rounded-full border border-line px-3 py-1.5 text-sm font-semibold">
            {taxYearText(year, lang)}
          </button>
        </div>
      </header>

      <div className={`gutter mx-auto grid gap-6 pt-4 pb-40 md:pb-12 ${tab === 'summary' ? 'max-w-2xl' : 'max-w-6xl md:grid-cols-[minmax(0,1fr)_360px]'}`}>
        <main className="flex min-w-0 flex-col gap-4">
          {state.example && tab === 'summary' && (
            <div className="card anim-screen overflow-hidden rounded-3xl">
              <div className="bg-gradient-to-b from-accent-soft to-surface px-4 pt-4">
                <Art name="hero" alt="" className="mx-auto block h-auto max-h-60 w-full max-w-xl object-contain" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <p className="min-w-0 text-[15px]">
                  <span className="mb-1 inline-block rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">{t('ข้อมูลตัวอย่าง', 'Sample data')}</span>
                  <b className="block font-display text-lg">{t('ลองดูว่าภาษีง่ายๆ คำนวณให้คุณยังไง', 'See how TaxEasy works out your tax')}</b>
                  <span className="block text-sm text-muted">{t(EXAMPLES[state.example].desc, EXAMPLES[state.example].descEn)}</span>
                </p>
                <button type="button" onClick={startFresh} className="shrink-0 rounded-2xl bg-accent px-5 py-2.5 font-semibold text-accent-ink shadow-md">
                  {t('เริ่มกรอกของฉัน', 'Start with my own numbers')}
                </button>
              </div>
              <div className="flex flex-col gap-2 border-t border-line px-4 py-3">
                <span className="text-xs font-semibold text-muted">{t('ลองตัวอย่างอื่น', 'Try another example')}</span>
                <div role="radiogroup" aria-label={t('เลือกข้อมูลตัวอย่าง', 'Choose a sample')} className="flex flex-wrap gap-2">
                  {EXAMPLE_IDS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={state.example === id}
                      onClick={() => setState({ input: EXAMPLES[id].build(year, rules), example: id })}
                      className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${state.example === id ? 'border-accent bg-accent text-accent-ink' : 'border-line text-muted hover:text-ink'}`}
                    >
                      {t(EXAMPLES[id].label, EXAMPLES[id].labelEn)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          {state.example && tab !== 'summary' && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-accent/60 bg-accent-soft/50 px-4 py-2.5">
              <p className="min-w-0 text-sm">
                <b className="text-accent">
                  {t('ข้อมูลตัวอย่าง', 'Sample data')} · {t(EXAMPLES[state.example].label, EXAMPLES[state.example].labelEn)}
                </b>{' '}
                <span className="text-muted">{t('ลองแก้ตัวเลขดูได้เลย', 'Feel free to change the numbers')}</span>
              </p>
              <button type="button" onClick={startFresh} className="shrink-0 rounded-xl bg-accent px-3 py-1.5 text-sm font-semibold text-accent-ink">
                {t('เริ่มกรอกของฉัน', 'Start with my own numbers')}
              </button>
            </div>
          )}
          <div key={`${tab}-${year}`} className={`${slideDir.current === 'prev' ? 'anim-slide-prev' : 'anim-slide-next'} flex flex-col gap-4`}>
            {screen}
          </div>
        </main>
        {tab !== 'summary' && (
          <aside className="anim-slide-next hidden md:block">
            <div className="sticky top-24 flex flex-col gap-4">
              <Verdict result={result} />
              <div className="card rounded-3xl p-4">
                {(
                  [
                    [t('เงินได้ทั้งปี', 'Total income'), <AnimatedNumber value={result.totalIncome} flash />],
                    [t('หักค่าใช้จ่าย + ลดหย่อน', 'Expenses + deductions'), <AnimatedNumber value={result.totalExpense + result.elderlyExemption + result.totalDeductions} flash />],
                    [t('เงินได้สุทธิ', 'Net taxable income'), <AnimatedNumber value={result.netIncome} flash />],
                    [t('ฐานภาษีสูงสุด', 'Top tax rate'), `${Math.round(result.marginalRate * 100)}%`],
                  ] as [string, ReactNode][]
                ).map(([k, v]) => (
                  <div key={k} className="flex items-baseline justify-between gap-3 py-1.5 text-[15px]">
                    <span className="text-muted">{k}</span>
                    <span className="num font-semibold">{v}</span>
                  </div>
                ))}
                <button type="button" onClick={() => go('summary')} className="mt-2 w-full rounded-2xl bg-accent-soft px-4 py-2.5 text-sm font-semibold text-accent">
                  {t('ดูรายละเอียดการคำนวณ', 'See the full calculation')}
                </button>
              </div>
            </div>
          </aside>
        )}
      </div>

      <DisplaySettings raised={tab !== 'summary'} />
      <Onboarding open={onboarding} onClose={() => setOnboarding(false)} />
      <Assistant input={state.input} result={result} rules={rules} raised={tab !== 'summary'} onPrivacy={openPrivacy} />

      {/* แถบล่างบนมือถือ: ผลภาษีแบบสด + เมนู */}
      <div className="fixed inset-x-0 bottom-0 z-20 md:hidden">
        {tab !== 'summary' && (
          <button
            type="button"
            onClick={() => go('summary')}
            className={`gutter num relative isolate flex w-full items-center justify-between overflow-hidden py-2.5 text-[15px] font-semibold backdrop-blur-xl ${
              result.balance < 0 ? 'bg-refund-soft/95 text-refund' : result.balance > 0 ? 'bg-due-soft/95 text-due' : 'bg-accent-soft/95 text-accent'
            }`}
          >
            {pulse > 0 && <span key={pulse} aria-hidden className="anim-pulse pointer-events-none absolute inset-0 -z-10" />}
            <span>{balanceText}</span>
            <span className="text-sm font-normal text-ink">
              {t('ภาษีทั้งปี', 'Tax for the year')} <AnimatedNumber value={result.tax} />
            </span>
          </button>
        )}
        <nav
          ref={mobNav.ref}
          aria-label={t('เมนูหลัก', 'Main menu')}
          className="relative isolate grid grid-cols-5 border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-xl backdrop-saturate-150"
          style={{ paddingLeft: 'env(safe-area-inset-left, 0px)', paddingRight: 'env(safe-area-inset-right, 0px)' }}
        >
          <span aria-hidden className="indicator absolute top-0 left-0 -z-10 rounded-full bg-accent-soft" style={mobNav.style} />
          {TABS.map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => go(tb.id)}
              aria-current={tab === tb.id ? 'page' : undefined}
              data-active={tab === tb.id}
              className={`flex flex-col items-center gap-1 pt-2 pb-2 text-xs font-semibold ${tab === tb.id ? 'text-accent' : 'text-muted'}`}
            >
              <span data-pill className="grid h-8 w-14 place-items-center rounded-full">
                <Icon d={tb.icon} />
              </span>
              {t(...tb.label)}
            </button>
          ))}
        </nav>
      </div>
    </div>
  )
}
