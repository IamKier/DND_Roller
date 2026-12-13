import { useEffect, useRef } from 'react'
import * as CANNON from 'cannon-es'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const diceAssetPromise = new GLTFLoader().loadAsync('/assets/dice/role_playing_dice_set.glb')

function frameDieModel(model, sides, targetSize) {
  model.scale.setScalar(1)
  model.position.set(0, 0, 0)
  model.traverse((node) => {
    if (node.isMesh) {
      node.visible = node.name === `D${sides}__0` || node.name === `D${sides}`
      node.castShadow = false
      node.receiveShadow = false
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

function disposeDieMaterials(model) {
  model?.traverse((node) => {
    if (!node.isMesh) return
    const materials = Array.isArray(node.material) ? node.material : [node.material]
    materials.forEach((material) => material.dispose())
  })
}

function launchDie(body) {
  body.position.set(0, 2.2, 0)
  body.velocity.set((Math.random() - 0.5) * 0.8, 2.6, (Math.random() - 0.5) * 0.8)
  body.angularVelocity.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12)
  body.quaternion.setFromEuler(Math.random() * 2, Math.random() * 2, Math.random() * 2)
  body.wakeUp()
}

export default function DiceViewport({ rolling, selectedDie }) {
  const mountRef = useRef(null)
  const rollingRef = useRef(rolling)
  const selectedDieRef = useRef(selectedDie)
  const physicsRef = useRef(null)
  const startAnimationRef = useRef(null)
  const renderRef = useRef(null)

  useEffect(() => {
    rollingRef.current = rolling
    if (rolling && physicsRef.current) {
      launchDie(physicsRef.current.body)
    }
    if (rolling) startAnimationRef.current?.()
    else renderRef.current?.()
  }, [rolling])

  useEffect(() => {
    selectedDieRef.current = selectedDie
    renderRef.current?.()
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
    let animationFrame = null
    let disposed = false
    let lastSelectedDie = selectedDieRef.current

    const fitSelectedDie = () => {
      if (!sourceModel) return
      const nextModel = sourceModel.clone(true)
      frameDieModel(nextModel, selectedDieRef.current, 3.35)
      if (model) {
        modelGroup.remove(model)
        disposeDieMaterials(model)
      }
      model = nextModel
      modelGroup.add(model)
      lastSelectedDie = selectedDieRef.current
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

    const renderFrame = () => {
      if (model && lastSelectedDie !== selectedDieRef.current) fitSelectedDie()
      if (!rollingRef.current) modelGroup.position.set(0, 0, 0)
      renderer.render(scene, camera)
    }
    const animate = () => {
      animationFrame = null
      if (model && lastSelectedDie !== selectedDieRef.current) fitSelectedDie()
      if (rollingRef.current) {
        world.step(1 / 60)
        body.position.x = THREE.MathUtils.clamp(body.position.x, -0.65, 0.65)
        body.position.y = THREE.MathUtils.clamp(body.position.y, -0.05, 2.8)
        body.position.z = THREE.MathUtils.clamp(body.position.z, -0.65, 0.65)
        modelGroup.position.set(body.position.x, body.position.y, body.position.z)
        modelGroup.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w)
      }
      renderer.render(scene, camera)
      if (rollingRef.current) animationFrame = requestAnimationFrame(animate)
    }
    const startAnimation = () => {
      if (animationFrame === null) animationFrame = requestAnimationFrame(animate)
    }
    renderRef.current = renderFrame
    startAnimationRef.current = startAnimation
    renderFrame()
    if (rollingRef.current) {
      launchDie(body)
      startAnimation()
    }

    diceAssetPromise.then((gltf) => {
      if (disposed) return
      sourceModel = gltf.scene
      fitSelectedDie()
      renderFrame()
    })

    return () => {
      disposed = true
      cancelAnimationFrame(animationFrame)
      observer.disconnect()
      disposeDieMaterials(model)
      plane.geometry.dispose()
      plane.material.dispose()
      physicsRef.current = null
      renderRef.current = null
      startAnimationRef.current = null
      renderer.dispose()
      mount.removeChild(renderer.domElement)
    }
  }, [])

  return <div className={`dice-viewport ${rolling ? 'rolling' : ''}`}><span className="viewport-label">WIZARD CLANK / TOP FACE = RESULT / D{selectedDie}</span><div className="dice-canvas" ref={mountRef} aria-label={`Top view of 3D d${selectedDie} die`} role="img" /></div>
}
