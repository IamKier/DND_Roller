import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const diceAssetPromise = new GLTFLoader().loadAsync('/assets/dice/role_playing_dice_set.glb')

function frameDieModel(model, sides, targetSize) {
  model.scale.setScalar(1)
  model.position.set(0, 0, 0)
  model.traverse((node) => {
    if (!node.isMesh) return
    node.visible = node.name === `D${sides}__0` || node.name === `D${sides}`
    node.castShadow = false
    node.receiveShadow = false
    if (!node.visible) return
    const materials = (Array.isArray(node.material) ? node.material : [node.material]).map((material) => material.clone())
    node.material = Array.isArray(node.material) ? materials : materials[0]
    materials.forEach((material) => {
      material.color.set('#79b9d8')
      material.metalness = 0.16
      material.roughness = 0.34
      if (material.emissive) {
        material.emissive.set('#2f7898')
        material.emissiveIntensity = 0.3
      }
    })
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

function disposeDieMaterials(model) {
  model?.traverse((node) => {
    if (!node.isMesh || !node.visible) return
    const materials = Array.isArray(node.material) ? node.material : [node.material]
    materials.forEach((material) => material.dispose())
  })
}

function createTargetRotation() {
  return new THREE.Euler(Math.random() * Math.PI * 2, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2)
}

export default function DiceViewport({ rolling, quantities, poolLabel }) {
  const mountRef = useRef(null)
  const rollingRef = useRef(rolling)
  const quantitiesRef = useRef(quantities)
  const startAnimationRef = useRef(null)
  const renderRef = useRef(null)
  const syncPoolRef = useRef(null)

  useEffect(() => {
    rollingRef.current = rolling
    if (rolling) startAnimationRef.current?.()
    else renderRef.current?.()
  }, [rolling])

  useEffect(() => {
    quantitiesRef.current = quantities
    syncPoolRef.current?.()
  }, [quantities])

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return undefined

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 1000)
    camera.up.set(0, 0, -1)
    camera.position.set(0, 6.2, 0)
    camera.lookAt(0, 0, 0)
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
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
    scene.add(keyLight)
    const rimLight = new THREE.PointLight(0x63c2b9, 3, 8)
    rimLight.position.set(-3, 1, 2)
    scene.add(rimLight)

    const modelGroup = new THREE.Group()
    scene.add(modelGroup)
    let diceModels = []
    let sourceModel
    let animationFrame = null
    let animationStart = 0
    let disposed = false

    const fitCamera = (total) => {
      const entries = Object.entries(quantitiesRef.current).filter(([, count]) => count > 0)
      const columns = Math.max(1, Math.ceil(Math.sqrt(total * camera.aspect)))
      const rows = Math.max(1, Math.ceil(total / columns))
      const spacing = total > 100 ? 0.9 : 1.2
      const width = columns * spacing
      const height = rows * spacing
      const verticalFov = THREE.MathUtils.degToRad(camera.fov)
      const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * camera.aspect)
      const distance = Math.max(height / (2 * Math.tan(verticalFov / 2)), width / (2 * Math.tan(horizontalFov / 2))) * 1.2
      camera.position.set(0, Math.max(6.2, distance), 0)
      camera.lookAt(0, 0, 0)
      return { entries, columns, rows, spacing, width, height }
    }

    const buildDicePool = () => {
      if (!sourceModel) return
      for (const item of diceModels) {
        modelGroup.remove(item.group)
        disposeDieMaterials(item.group)
      }
      diceModels = []
      const total = Object.values(quantitiesRef.current).reduce((sum, count) => sum + count, 0)
      if (!total) return
      const layout = fitCamera(total)
      let index = 0
      for (const [sidesText, count] of layout.entries) {
        const sides = Number(sidesText)
        for (let dieIndex = 0; dieIndex < count; dieIndex += 1) {
          const row = Math.floor(index / layout.columns)
          const column = index % layout.columns
          const rowCount = Math.min(layout.columns, total - row * layout.columns)
          const model = sourceModel.clone(true)
          frameDieModel(model, sides, layout.spacing * 0.7)
          const group = new THREE.Group()
          group.add(model)
          group.position.set((column - (rowCount - 1) / 2) * layout.spacing, 0, (row - (layout.rows - 1) / 2) * layout.spacing)
          const targetRotation = createTargetRotation()
          group.rotation.copy(targetRotation)
          modelGroup.add(group)
          diceModels.push({ group, targetRotation, phase: Math.random() * Math.PI * 2, speed: 8 + Math.random() * 7 })
          index += 1
        }
      }
      renderer.render(scene, camera)
    }

    const renderFrame = () => {
      const total = diceModels.length
      if (total) fitCamera(total)
      if (!rollingRef.current) {
        for (const die of diceModels) {
          die.group.position.y = 0
          die.group.rotation.copy(die.targetRotation)
        }
      }
      renderer.render(scene, camera)
    }

    const animate = (time) => {
      animationFrame = null
      const elapsed = Math.max(0, (time - animationStart) / 1000)
      for (const die of diceModels) {
        const decay = Math.max(0, 1 - elapsed / 4.5)
        die.group.position.y = Math.abs(Math.sin(elapsed * die.speed + die.phase)) * 0.55 * decay
        die.group.rotation.set(
          die.targetRotation.x + Math.sin(elapsed * die.speed + die.phase) * 1.4 * decay,
          die.targetRotation.y + Math.cos(elapsed * die.speed + die.phase) * 1.4 * decay,
          die.targetRotation.z + Math.sin(elapsed * die.speed * 0.7 + die.phase) * 1.4 * decay,
        )
      }
      renderer.render(scene, camera)
      if (rollingRef.current) animationFrame = requestAnimationFrame(animate)
    }

    const startAnimation = () => {
      animationStart = performance.now()
      for (const die of diceModels) die.targetRotation = createTargetRotation()
      if (animationFrame === null) animationFrame = requestAnimationFrame(animate)
    }
    renderRef.current = renderFrame
    startAnimationRef.current = startAnimation
    syncPoolRef.current = () => {
      buildDicePool()
      if (rollingRef.current) startAnimation()
      else renderFrame()
    }

    const resize = () => {
      const width = mount.clientWidth || 320
      const height = mount.clientHeight || 180
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
      renderRef.current?.()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(mount)
    resize()

    diceAssetPromise.then((gltf) => {
      if (disposed) return
      sourceModel = gltf.scene
      buildDicePool()
      if (rollingRef.current) startAnimation()
      else renderFrame()
    })

    return () => {
      disposed = true
      if (animationFrame !== null) cancelAnimationFrame(animationFrame)
      observer.disconnect()
      for (const item of diceModels) disposeDieMaterials(item.group)
      renderRef.current = null
      startAnimationRef.current = null
      syncPoolRef.current = null
      renderer.dispose()
      mount.removeChild(renderer.domElement)
    }
  }, [])

  return <div className={`dice-viewport ${rolling ? 'rolling' : ''}`}><span className="viewport-label">DICE ROLLER / {poolLabel}</span><div className="dice-canvas" ref={mountRef} aria-label={`Dice in roll pool: ${poolLabel}`} role="img" /></div>
}
