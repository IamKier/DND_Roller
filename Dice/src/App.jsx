import { useCallback, useEffect, useRef, useState } from 'react'
import * as CANNON from 'cannon-es'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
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

function DiceIcon({ shape, sides, rolling }) {
  return <DiceThumbnail sides={sides} rolling={rolling} />
}

const diceAssetPromise = new GLTFLoader().loadAsync('/assets/dice/role_playing_dice_set.glb')

function frameDieModel(model, sides, targetSize) {
  model.scale.setScalar(1)
  model.position.set(0, 0, 0)
  model.traverse((node) => {
    if (node.isMesh) {
      node.visible = node.name === `D${sides}__0` || node.name === `D${sides}`
      node.castShadow = false
      node.receiveShadow = false
      const materials = Array.isArray(node.material) ? node.material : [node.material]
      materials.forEach((material) => {
        material.color.set('#79b9d8')
        material.metalness = 0.16
        material.roughness = 0.34
        if (material.emissive) {
          material.emissive.set('#2f7898')
          material.emissiveIntensity = 0.3
        }
      })
    }
  })
  model.updateMatrixWorld(true)
  const bounds = new THREE.Box3()
  model.traverse((node) => {
    if (node.isMesh && node.visible) bounds.expandByObject(node)
  })
  if (bounds.isEmpty()) return
  const center = bounds.getCenter(new THREE.Vector3())
  const size = bounds.getSize(new THREE.Vector3())
  const scale = targetSize / Math.max(size.x, size.y, size.z)
  model.scale.setScalar(scale)
  model.position.copy(center).multiplyScalar(-scale)
}

function DiceThumbnail({ sides, rolling = false }) {
  const mountRef = useRef(null)
  const rollingRef = useRef(rolling)

  useEffect(() => {
    rollingRef.current = rolling
  }, [rolling])

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return undefined
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 30)
    camera.position.set(0, 0.05, 4.1)
    camera.lookAt(0, 0, 0)
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.35
    mount.appendChild(renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xffe6bc, 0x18251f, 2.4))
    scene.add(new THREE.AmbientLight(0xffdcb0, 2.8))
    const light = new THREE.DirectionalLight(0xffc777, 3.2)
    light.position.set(2, 3, 4)
    light.intensity = 5
    scene.add(light)
    const group = new THREE.Group()
    group.rotation.set(0.05, -0.18, 0)
    scene.add(group)
    let animationFrame
    let model
    let disposed = false

    diceAssetPromise.then((gltf) => {
      if (disposed) return
      model = gltf.scene.clone(true)
      frameDieModel(model, sides, 1.65)
      group.add(model)
    })

    const resize = () => {
      const width = mount.clientWidth || 80
      const height = mount.clientHeight || 58
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(mount)
    resize()
    const animate = () => {
      animationFrame = requestAnimationFrame(animate)
      group.position.y = rollingRef.current ? Math.abs(Math.sin(Date.now() * 0.018)) * 0.12 : 0
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      disposed = true
      cancelAnimationFrame(animationFrame)
      observer.disconnect()
      renderer.dispose()
      mount.removeChild(renderer.domElement)
    }
  }, [sides])

  return <span className="die-thumbnail" ref={mountRef} aria-hidden="true" />
}

function DiceViewport({ rolling, selectedDie }) {
  const mountRef = useRef(null)
  const rollingRef = useRef(rolling)
  const selectedDieRef = useRef(selectedDie)
  const physicsRef = useRef(null)

  useEffect(() => {
    rollingRef.current = rolling
    if (rolling && physicsRef.current) {
      const { body } = physicsRef.current
      body.position.set(0, 2.2, 0)
      body.velocity.set((Math.random() - 0.5) * 0.8, 2.6, (Math.random() - 0.5) * 0.8)
      body.angularVelocity.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12)
      body.quaternion.setFromEuler(Math.random() * 2, Math.random() * 2, Math.random() * 2)
      body.wakeUp()
    }
  }, [rolling])

  useEffect(() => {
    selectedDieRef.current = selectedDie
  }, [selectedDie])

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return undefined

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100)
    camera.position.set(0, 6.2, 0)
    camera.lookAt(0, 0, 0)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.35
    renderer.shadowMap.enabled = false
    mount.appendChild(renderer.domElement)

    scene.add(new THREE.HemisphereLight(0xffe6bc, 0x18251f, 2.2))
    scene.add(new THREE.AmbientLight(0xffdcb0, 2.8))
    const keyLight = new THREE.DirectionalLight(0xffc777, 4)
    keyLight.position.set(2, 4, 4)
    keyLight.intensity = 5
    keyLight.castShadow = false
    scene.add(keyLight)
    const rimLight = new THREE.PointLight(0x63c2b9, 3, 8)
    rimLight.position.set(-3, 1, 2)
    scene.add(rimLight)

    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 10),
      new THREE.MeshStandardMaterial({ color: 0xe5e5ea, roughness: 0.82, metalness: 0.05 }),
    )
    plane.rotation.x = -Math.PI / 2
    plane.position.y = -1.4
    plane.receiveShadow = false
    scene.add(plane)

    const modelGroup = new THREE.Group()
    scene.add(modelGroup)
    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) })
    world.defaultContactMaterial.restitution = 0.35
    world.defaultContactMaterial.friction = 0.6
    const floor = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() })
    floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0)
    floor.position.set(0, -1.4, 0)
    world.addBody(floor)
    const body = new CANNON.Body({ mass: 1, shape: new CANNON.Box(new CANNON.Vec3(1.4, 1.4, 1.4)), position: new CANNON.Vec3(0, 0, 0) })
    body.linearDamping = 0.45
    body.angularDamping = 0.55
    world.addBody(body)
    physicsRef.current = { world, body }
    let sourceModel
    let model
    let animationFrame
    let disposed = false
    let lastSelectedDie = selectedDieRef.current

    const fitSelectedDie = () => {
      if (!sourceModel) return
      const nextModel = sourceModel.clone(true)
      frameDieModel(nextModel, selectedDieRef.current, 3.35)
      if (model) modelGroup.remove(model)
      model = nextModel
      modelGroup.add(model)
      lastSelectedDie = selectedDieRef.current
    }

    diceAssetPromise.then((gltf) => {
      if (disposed) return
      sourceModel = gltf.scene
      fitSelectedDie()
    })

    const resize = () => {
      const width = mount.clientWidth || 320
      const height = mount.clientHeight || 180
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(mount)
    resize()

    const animate = () => {
      animationFrame = requestAnimationFrame(animate)
      if (model && lastSelectedDie !== selectedDieRef.current) fitSelectedDie()
      if (rollingRef.current) {
        world.step(1 / 60)
        body.position.x = THREE.MathUtils.clamp(body.position.x, -0.65, 0.65)
        body.position.y = THREE.MathUtils.clamp(body.position.y, -0.05, 2.8)
        body.position.z = THREE.MathUtils.clamp(body.position.z, -0.65, 0.65)
        modelGroup.position.set(body.position.x, body.position.y, body.position.z)
        modelGroup.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w)
      } else {
        modelGroup.position.set(0, 0, 0)
      }
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      disposed = true
      cancelAnimationFrame(animationFrame)
      observer.disconnect()
      model?.traverse((node) => {
        if (node.isMesh) {
          node.geometry.dispose()
          if (Array.isArray(node.material)) node.material.forEach((material) => material.dispose())
          else node.material.dispose()
        }
      })
      plane.geometry.dispose()
      plane.material.dispose()
      physicsRef.current = null
      renderer.dispose()
      mount.removeChild(renderer.domElement)
    }
  }, [])

  return <div className={`dice-viewport ${rolling ? 'rolling' : ''}`}><span className="viewport-label">WIZARD CLANK / TOP FACE = RESULT / D{selectedDie}</span><div className="dice-canvas" ref={mountRef} aria-label={`Top view of 3D d${selectedDie} die`} role="img" /></div>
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
                <span className="die-card-top"><span className="die-count">{quantities[die.sides] || 0} in pool</span><DiceIcon shape={die.shape} sides={die.sides} rolling={rolling && quantities[die.sides] > 0} /></span>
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
  return (
    <section className={`result-panel ${rolling ? 'rolling' : ''}`} aria-live="polite" aria-busy={rolling}>
      <div className="result-topline"><span className="eyebrow">Current result</span><span className="result-badge"><Sparkles size={13} /> {rolling ? `Settling ${rollSeconds}s` : result ? 'Rolled' : 'Ready to roll'}</span></div>
      <DiceViewport rolling={rolling} selectedDie={selectedDie} />
      <div className="result-number">{result ? result.total : '—'}</div>
      <div className="result-label">TOTAL RESULT</div>
      <div className="result-rule" />
      <div className="breakdown-label">Breakdown</div>
      {result ? <div className="breakdown-list">{result.groups.map((group) => <div className="breakdown-row" key={group.id}><span>{group.rolls.length}d{group.sides}</span><span className="roll-chips">{group.rolls.map((roll, index) => <span className={`roll-chip ${group.sides === 20 && roll === 20 ? 'natural-twenty' : group.sides === 20 && roll === 1 ? 'natural-one' : ''}`} key={`${roll}-${index}`}>{roll}</span>)}{group.kept !== undefined && <span className="kept-label">kept {group.kept}</span>}</span></div>)}{result.modifier !== 0 && <div className="breakdown-row modifier-row"><span>Flat modifier</span><strong>{result.modifier > 0 ? '+' : ''}{result.modifier}</strong></div>}<div className="equation">{result.equation}</div></div> : <div className="empty-result">Pick a die, set the quantity, then roll.</div>}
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
      const count = die.sides === 20 && mode !== 'normal' ? 2 : quantities[die.sides]
      const rolls = Array.from({ length: count }, () => Math.floor(Math.random() * die.sides) + 1)
      const kept = die.sides === 20 && mode !== 'normal' ? (mode === 'advantage' ? Math.max(...rolls) : Math.min(...rolls)) : undefined
      return { id: die.sides, sides: die.sides, rolls, kept, value: kept === undefined ? rolls.reduce((sum, roll) => sum + roll, 0) : kept + (quantities[die.sides] - 1) * 0 }
    })
    const total = groups.reduce((sum, group) => sum + group.value, 0) + modifier
    const equation = `${groups.map((group) => `${group.rolls.length > 1 ? group.rolls.length : ''}d${group.sides}`).join(' + ')}${formatModifier(modifier)} = ${total}`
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
