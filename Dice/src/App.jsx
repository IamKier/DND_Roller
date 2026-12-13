import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import {
  CircleHelp,
  Clock3,
  Dices,
  History,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react'

const DiceViewport = lazy(() => import('./DiceViewport.jsx'))

const dice = [
  { sides: 4, label: 'D4', shape: 'triangle', note: 'Fate in four faces' },
  { sides: 6, label: 'D6', shape: 'square', note: 'The classic handful' },
  { sides: 8, label: 'D8', shape: 'diamond', note: 'For versatile heroes' },
  { sides: 10, label: 'D10', shape: 'pentagon', note: 'Percentile companion' },
  { sides: 12, label: 'D12', shape: 'hexagon', note: 'Heavy-hitter energy' },
  { sides: 20, label: 'D20', shape: 'icosa', note: 'The one that decides it all' },
  { sides: 100, label: 'D100', shape: 'percent', note: 'Roll for chaos' },
]

const initialQuantities = dice.reduce((result, die) => ({ ...result, [die.sides]: 0 }), {})

function formatModifier(modifier) {
  if (modifier === 0) return ''
  return modifier > 0 ? ` + ${modifier}` : ` - ${Math.abs(modifier)}`
}

function DiceIcon({ shape, sides }) {
  return <span className={`die-glyph die-${shape}`} aria-hidden="true"><span className="die-face-label">{sides === 100 ? '%' : sides}</span></span>
}

function Header() {
  return (
    <header className="topbar">
      <a className="brand" href="#top" aria-label="Wizard Clank home">
        <span className="brand-mark"><Dices size={20} strokeWidth={2.2} /></span>
        <span><strong>WIZARD</strong><em>CLANK</em></span>
      </a>
      <div className="header-actions">
        <span className="setting-badge"><span>DAGGERHEART</span><i>×</i><span>AGE OF UMBRA</span></span>
        <span className="status"><span className="status-dot" /> Ready for a roll</span>
        <button className="icon-button" type="button" title="Help" aria-label="Help"><CircleHelp size={18} /></button>
      </div>
    </header>
  )
}

function DiceSelector({ selectedDie, quantities, onSelect, onRemove, rolling }) {
  return (
    <section className="panel dice-panel" aria-labelledby="dice-title">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Choose dice</span>
          <h2 id="dice-title">Pick a die</h2>
        </div>
        <span className="pool-summary">{Object.values(quantities).reduce((sum, quantity) => sum + quantity, 0)} die{Object.values(quantities).reduce((sum, quantity) => sum + quantity, 0) === 1 ? '' : 's'} ready</span>
      </div>
      <div className="dice-grid">
        {dice.map((die) => {
          const isSelected = selectedDie === die.sides
          return (
            <div className={`die-card ${isSelected ? 'selected' : ''} ${rolling && quantities[die.sides] > 0 ? 'rolling' : ''}`} key={die.sides}>
              <button
                className="die-card-main"
                type="button"
                onClick={() => onSelect(die.sides)}
                aria-pressed={isSelected}
                aria-label={`Add one ${die.label} to the roll pool`}
              >
                <span className="die-card-top"><span className="die-count">{quantities[die.sides] || 0} in pool</span><DiceIcon shape={die.shape} sides={die.sides} /></span>
                <span className="die-label">{die.label}</span>
                <span className="die-note">{die.note}</span>
              </button>
              <button className="die-remove" type="button" onClick={() => onRemove(die.sides)} disabled={!quantities[die.sides]} aria-label={`Remove one ${die.label} from the roll pool`} title={`Remove one ${die.label}`}><Minus size={14} /></button>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function QuantityControl({ selectedDie, quantity, onChange }) {
  return (
    <section className="panel quantity-panel" aria-labelledby="quantity-title">
      <div className="section-heading compact-heading">
        <div><span className="eyebrow">Build your pool</span><h2 id="quantity-title">Quantity</h2></div>
        <span className="selected-die">D{selectedDie}</span>
      </div>
      <div className="quantity-control">
        <button type="button" className="round-control" onClick={() => onChange(Math.max(0, quantity - 1))} aria-label="Decrease quantity"><Minus size={19} /></button>
        <input aria-label={`Quantity of d${selectedDie}`} type="number" min="0" max="99" value={quantity} onChange={(event) => onChange(Math.min(99, Math.max(0, Number(event.target.value) || 0)))} />
        <button type="button" className="round-control plus" onClick={() => onChange(Math.min(99, quantity + 1))} aria-label="Increase quantity"><Plus size={19} /></button>
      </div>
      <p className="helper-text">Tap a die to switch selection.</p>
    </section>
  )
}

function ModifierControl({ modifier, onChange }) {
  return (
    <section className="panel modifier-panel" aria-labelledby="modifier-title">
      <div className="section-heading compact-heading">
        <div><span className="eyebrow">Bend the numbers</span><h2 id="modifier-title">Modifier</h2></div>
        <span className="modifier-symbol">+ / −</span>
      </div>
      <label className="modifier-field">
        <span>Flat bonus</span>
        <input type="number" value={modifier} onChange={(event) => onChange(Number(event.target.value) || 0)} aria-label="Flat modifier" />
      </label>
      <p className="helper-text">Added to the final result.</p>
    </section>
  )
}

function AdvantageToggle({ selectedDie, mode, onChange }) {
  const disabled = selectedDie !== 20
  return (
    <section className={`panel advantage-panel ${disabled ? 'is-disabled' : ''}`} aria-labelledby="advantage-title">
      <div className="advantage-copy">
        <span className="eyebrow">D20 only</span>
        <h2 id="advantage-title">Roll style</h2>
        <p>{disabled ? 'Select d20 for advantage.' : 'Roll twice, keep one.'}</p>
      </div>
      <div className="mode-toggle" role="group" aria-label="D20 roll mode">
        {['normal', 'advantage', 'disadvantage'].map((option) => (
          <button key={option} type="button" className={mode === option ? 'active' : ''} disabled={disabled} onClick={() => onChange(option)}>
            {option === 'normal' ? 'Normal' : option === 'advantage' ? 'Adv' : 'Dis'}
          </button>
        ))}
      </div>
    </section>
  )
}

function RollResult({ result, rolling, rollSeconds, selectedDie, canRoll, onRoll }) {
  const viewportLabel = `WIZARD CLANK / TOP FACE = RESULT / D${selectedDie}`
  return (
    <section className={`result-panel ${rolling ? 'rolling' : ''}`} aria-live="polite" aria-busy={rolling}>
      <div className="result-topline"><span className="eyebrow">Current result</span><span className="result-badge"><Sparkles size={13} /> {rolling ? `Settling ${rollSeconds}s` : result ? 'Rolled' : 'Ready to roll'}</span></div>
      {result || rolling
        ? <Suspense fallback={<div className={`dice-viewport ${rolling ? 'rolling' : ''}`}><span className="viewport-label">{viewportLabel}</span><div className="dice-canvas" /></div>}><DiceViewport rolling={rolling} selectedDie={selectedDie} /></Suspense>
        : <div className="dice-viewport"><span className="viewport-label">{viewportLabel}</span><div className="dice-canvas" /> </div>}
      <div className="result-number">{result ? result.total : '—'}</div>
      <div className="result-label">TOTAL RESULT</div>
      <div className="result-rule" />
      <div className="breakdown-label">Breakdown</div>
      {result ? <div className="breakdown-list">{result.groups.map((group) => <div className="breakdown-row" key={group.id}><span>{group.kept ? `${group.quantity}d${group.sides} ${group.mode}` : `${group.quantity}d${group.sides}`}</span><span className="roll-chips">{group.rolls.map((roll, index) => <span className={`roll-chip ${group.kept?.some((kept) => kept.index === index) ? 'kept-die' : ''} ${group.sides === 20 && roll === 20 ? 'natural-twenty' : group.sides === 20 && roll === 1 ? 'natural-one' : ''}`} key={`${roll}-${index}`}>{roll}</span>)}{group.kept && <span className="kept-label">kept {group.kept.map((roll) => roll.value).join(', ')}</span>}</span></div>)}{result.modifier !== 0 && <div className="breakdown-row modifier-row"><span>Flat modifier</span><strong>{result.modifier > 0 ? '+' : ''}{result.modifier}</strong></div>}<div className="equation">{result.equation}</div></div> : <div className="empty-result">Pick a die, set the quantity, then roll.</div>}
      <button className={`roll-button ${rolling ? 'is-rolling' : ''}`} type="button" onClick={onRoll} disabled={rolling || !canRoll}><Dices size={21} /> {rolling ? `Settling ${rollSeconds}s` : canRoll ? 'Roll my dice' : 'Add dice to roll'} <span className="roll-key">Space</span></button>
    </section>
  )
}

function HistoryPanel({ history, onClear }) {
  return (
    <section className="panel history-panel" aria-labelledby="history-title">
      <div className="history-heading"><div className="section-heading compact-heading"><div><span className="eyebrow">The paper trail</span><h2 id="history-title">Roll history</h2></div><span className="history-count">{history.length} / 10</span></div><button className="clear-button" type="button" onClick={onClear} disabled={!history.length}><Trash2 size={14} /> Clear</button></div>
      {history.length ? <div className="history-list">{history.map((entry) => <article className="history-item" key={entry.id}><div className="history-item-top"><span className="history-time"><Clock3 size={12} /> {entry.time}</span><strong>{entry.total}</strong></div><p>{entry.equation}</p></article>)}</div> : <div className="history-empty"><History size={22} /><p>Your last 10 rolls appear here.</p></div>}
    </section>
  )
}

function App() {
  const [selectedDie, setSelectedDie] = useState(20)
  const [quantities, setQuantities] = useState(initialQuantities)
  const [modifier, setModifier] = useState(0)
  const [mode, setMode] = useState('normal')
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [rolling, setRolling] = useState(false)
  const [rollSeconds, setRollSeconds] = useState(0)

  const selectDie = useCallback((sides) => {
    setSelectedDie(sides)
    setQuantities((current) => ({ ...current, [sides]: Math.min(99, selectedDie === sides ? current[sides] + 1 : Math.max(1, current[sides])) }))
    if (sides !== 20) setMode('normal')
  }, [selectedDie])

  const updateQuantity = useCallback((quantity) => setQuantities((current) => ({ ...current, [selectedDie]: quantity })), [selectedDie])

  const removeDie = useCallback((sides) => setQuantities((current) => ({ ...current, [sides]: Math.max(0, current[sides] - 1) })), [])

  const rollDice = useCallback(() => {
    const activeDice = dice.filter((die) => quantities[die.sides] > 0)
    if (!activeDice.length) return
    const groups = activeDice.map((die) => {
      const quantity = quantities[die.sides]
      const hasAdvantage = die.sides === 20 && mode !== 'normal'
      const rolls = Array.from({ length: quantity * (hasAdvantage ? 2 : 1) }, () => Math.floor(Math.random() * die.sides) + 1)
      const kept = hasAdvantage
        ? Array.from({ length: quantity }, (_, index) => {
          const firstIndex = index * 2
          const secondIndex = firstIndex + 1
          return {
            index: mode === 'advantage'
              ? (rolls[firstIndex] >= rolls[secondIndex] ? firstIndex : secondIndex)
              : (rolls[firstIndex] <= rolls[secondIndex] ? firstIndex : secondIndex),
            value: mode === 'advantage'
              ? Math.max(rolls[firstIndex], rolls[secondIndex])
              : Math.min(rolls[firstIndex], rolls[secondIndex]),
          }
        })
        : undefined
      const value = kept
        ? kept.reduce((sum, roll) => sum + roll.value, 0)
        : rolls.reduce((sum, roll) => sum + roll, 0)
      return { id: die.sides, sides: die.sides, quantity, rolls, kept, mode, value }
    })
    const total = groups.reduce((sum, group) => sum + group.value, 0) + modifier
    const equation = `${groups.map((group) => group.kept ? `${group.quantity}d${group.sides} ${group.mode}` : `${group.quantity}d${group.sides}`).join(' + ')}${formatModifier(modifier)} = ${total}`
    const nextResult = { groups, modifier, total, equation }
    setRolling(true)
    setRollSeconds(5)
    setResult(null)
    const countdown = window.setInterval(() => setRollSeconds((current) => Math.max(0, current - 1)), 1000)
    window.setTimeout(() => {
      window.clearInterval(countdown)
      setRollSeconds(0)
      setRolling(false)
      setResult(nextResult)
      setHistory((current) => [{ ...nextResult, id: Date.now(), time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }, ...current].slice(0, 10))
    }, 5000)
  }, [mode, modifier, quantities])

  const totalDice = Object.values(quantities).reduce((sum, quantity) => sum + quantity, 0)

  useEffect(() => {
    const handleShortcut = (event) => {
      const target = event.target
      if (event.code !== 'Space' || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
      if (target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select, button, a'))) return
      if (rolling || totalDice === 0) return
      event.preventDefault()
      rollDice()
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [rollDice, rolling, totalDice])

  return (
    <div id="top" className="app-shell">
      <Header />
      <main className="main-content">
        <div className="workspace">
          <div className="control-column"><DiceSelector selectedDie={selectedDie} quantities={quantities} onSelect={selectDie} onRemove={removeDie} rolling={rolling} /><div className="split-panels"><QuantityControl selectedDie={selectedDie} quantity={quantities[selectedDie]} onChange={updateQuantity} /><ModifierControl modifier={modifier} onChange={setModifier} /></div><AdvantageToggle selectedDie={selectedDie} mode={mode} onChange={setMode} /></div>
          <div className="result-column"><RollResult result={result} rolling={rolling} rollSeconds={rollSeconds} selectedDie={selectedDie} canRoll={totalDice > 0} onRoll={rollDice} /><HistoryPanel history={history} onClear={() => setHistory([])} /></div>
        </div>
      </main>
      <footer className="footer"><span>Forged for Daggerheart × Age of Umbra.</span><span>© Wizard Clank <RotateCcw size={12} /> v1.0</span></footer>
    </div>
  )
}

export default App
