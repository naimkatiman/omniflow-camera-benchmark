// Plain three.js (no React, no bundler) view of the OmniFlow store.
//
//   ?mode=static            product static.glb + baked sky.png, lights rebuilt from static.json
//   ?mode=shot&shot=S01     the product's per-shot export (whole frozen frame: figures, lanterns, floor texture)
//   ?mode=deck&file=NAME    a Blender-assembled deck GLB from ../out/NAME (cameras + animation tracks)
//
//   &view=S01|S02           camera pose from the product's shot.json (default S01)
//   &cam=gltf               drive the view with the camera inside the GLB (deck mode)
//   &t=1.5                  freeze the animation at this many seconds (otherwise it plays and loops)
//   &ao=0                   leave the baked sky light off
//   &shadow=4096            key shadow map size (default 2048, as in the product)
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'

const q = new URLSearchParams(location.search)
const mode = q.get('mode') ?? 'static'
const view = (q.get('view') ?? q.get('shot') ?? 'S01').toUpperCase()
const shotId = (q.get('shot') ?? 'S01').toUpperCase()
const useGltfCamera = q.get('cam') === 'gltf'
const frozenAt = q.has('t') ? Number(q.get('t')) : null
const wantAo = q.get('ao') !== '0'
const shadowSize = Number(q.get('shadow') ?? 2048)
const tag = document.getElementById('tag')
const started = performance.now()

const PAPER = '#F4F5F7'
/** Shares of the baked sky occlusion, from the product's src/scene/lighting.ts. */
const CONTACT_SHADE = 0.4
const UPRIGHT_SHADE = 0.3

const rgb = (a) => new THREE.Color().setRGB(a[0], a[1], a[2])
const json = async (url) => (await fetch(url)).json()

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(1)
renderer.setSize(innerWidth, innerHeight)
renderer.toneMapping = THREE.NeutralToneMapping
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
document.body.prepend(renderer.domElement)

const scene = new THREE.Scene()
scene.background = new THREE.Color(PAPER)

const rig = await json('../../blender-probe/assets/product/static.json')

// --- light rig: the product's numbers (src/scene/lighting.ts, src/scene/Studio.tsx) ---
scene.add(new THREE.HemisphereLight(rgb(rig.skyColor), rgb(rig.groundColor), rig.skyIntensity))
const keyDir = new THREE.Vector3(...rig.keyDir)
const key = new THREE.DirectionalLight(rgb(rig.keyColor), rig.keyIntensity)
key.position.copy(keyDir).multiplyScalar(90)
key.castShadow = true
key.shadow.mapSize.set(shadowSize, shadowSize)
key.shadow.bias = -0.0002
key.shadow.normalBias = 0.02
key.shadow.radius = 1.2 * (shadowSize / 2048)
scene.add(key, key.target)
const fill = new THREE.DirectionalLight(rgb(rig.fillColor), rig.fillIntensity)
fill.position.set(rig.fillDir[0] * 50, rig.fillDir[1] * 50, rig.fillDir[2] * 50)
scene.add(fill)

// Fit the shadow frustum to the slab, as Studio.tsx does.
{
  const cam = key.shadow.camera
  cam.position.copy(key.position)
  cam.lookAt(0, 0, 0)
  cam.updateMatrixWorld()
  const inverse = cam.matrixWorld.clone().invert()
  const s = rig.slabRect
  const lo = new THREE.Vector3(s.x0 - 0.5, rig.tableY, s.z0 - 2.6)
  const hi = new THREE.Vector3(s.x1 + 2.6, 4.45, s.z1 + 0.5)
  const box = new THREE.Box3()
  for (let i = 0; i < 8; i++) {
    box.expandByPoint(new THREE.Vector3(i & 1 ? hi.x : lo.x, i & 2 ? hi.y : lo.y, i & 4 ? hi.z : lo.z).applyMatrix4(inverse))
  }
  cam.left = box.min.x
  cam.right = box.max.x
  cam.bottom = box.min.y
  cam.top = box.max.y
  cam.near = -box.max.z - 1
  cam.far = -box.min.z + 1
  cam.updateProjectionMatrix()
}

// --- studio table: matte disc that dissolves into the paper backdrop (no horizon) ---
{
  const material = new THREE.MeshStandardMaterial({ color: rgb(rig.tableColor), roughness: 0.95, metalness: 0 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPaper = { value: new THREE.Color(PAPER).convertLinearToSRGB() }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vTable;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTable = position.xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vTable;\nuniform vec3 uPaper;')
      // After the tone curve and the sRGB encode, so the mix target is the page colour itself.
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uPaper, smoothstep(70.0, 180.0, length(vTable)));')
  }
  const table = new THREE.Mesh(new THREE.CircleGeometry(260, 96).rotateX(-Math.PI / 2), material)
  table.position.y = rig.tableY
  table.receiveShadow = true
  scene.add(table)
}

/** The product's rule for the baked sky map: full strength on upward faces, a share on upright ones, and a share off the direct light. */
function addContactShade(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <aomap_fragment>',
    `#ifdef USE_AOMAP
  float faceUp = saturate( dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) );
  float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity * mix( ${UPRIGHT_SHADE.toFixed(3)}, 1.0, faceUp ) + 1.0;
  reflectedLight.indirectDiffuse *= ambientOcclusion;
  reflectedLight.directDiffuse *= mix( 1.0, ambientOcclusion, ${CONTACT_SHADE.toFixed(3)} );
#endif`,
  )
}

async function loadSky() {
  const texture = await new THREE.TextureLoader().loadAsync('../../blender-probe/assets/product/sky.png')
  texture.flipY = false
  texture.colorSpace = THREE.NoColorSpace
  texture.generateMipmaps = false
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter
  // static.glb carries the lightmap coordinates as its only uv set.
  texture.channel = 0
  return texture
}

function bakedSky(material, sky) {
  material.aoMap = sky
  material.aoMapIntensity = 1
  material.onBeforeCompile = addContactShade
  material.customProgramCacheKey = () => 'deck-model'
  material.needsUpdate = true
}

// --- calibrated paint: port of paint() in the product's src/scene/lighting.ts ---
// The rig is exposed bright, so a surface painted with a raw token comes out too light. This returns the albedo
// that displays as the token once it is lit by this rig and passed through the Khronos neutral tone curve.
function beforeToneMap(target) {
  const start = 0.8 - 0.04
  const desaturation = 0.15
  const d = 1 - start
  let { r, g, b } = target
  const newPeak = Math.max(r, g, b)
  if (newPeak >= start) {
    const peak = (d * d) / (1 - Math.min(newPeak, 0.985)) + start - d
    const mix = 1 - 1 / (desaturation * (peak - newPeak) + 1)
    const k = peak / newPeak
    r = ((r - newPeak * mix) / (1 - mix)) * k
    g = ((g - newPeak * mix) / (1 - mix)) * k
    b = ((b - newPeak * mix) / (1 - mix)) * k
  }
  const low = Math.min(r, g, b)
  const lowBefore = low < 0.04 ? Math.sqrt(Math.max(0, low) / 6.25) : low + 0.04
  const offset = lowBefore - low
  return new THREE.Color(r + offset, g + offset, b + offset)
}
function paint(hex, exposure = rig.exposureSide) {
  const c = beforeToneMap(new THREE.Color(hex)).multiplyScalar(1 / exposure)
  const peak = Math.max(c.r, c.g, c.b)
  if (peak > 0.94) c.multiplyScalar(0.94 / peak)
  return c
}

/**
 * Dresses the product's figure meshes without its figure shader: the fourth component of the `_fig` attribute says
 * which part of the outfit a vertex belongs to (0 skin, 1 hair or headwear, 2 top, 3 bottom, 4 shoes, 5 bag,
 * 6 staff accent), so an outfit is one vertex colour per region.
 */
function dressFigure(geometry, outfit) {
  const fig = geometry.getAttribute('_fig')
  const colors = new Float32Array(fig.count * 3)
  const tones = [outfit.skin, outfit.hair, outfit.top, outfit.bottom, outfit.shoes, outfit.bag, outfit.accent]
  for (let i = 0; i < fig.count; i++) {
    const tone = tones[Math.round(fig.getW(i))] ?? outfit.top
    colors[i * 3] = tone.r
    colors[i * 3 + 1] = tone.g
    colors[i * 3 + 2] = tone.b
  }
  const dressed = geometry.clone()
  dressed.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return dressed
}

async function addFigureRow() {
  const gltf = await loadGlb('../../blender-probe/assets/product/figures.glb')
  const manifest = await json('../../blender-probe/assets/product/figures.json')
  const ink = '#14171C', inkSoft = '#5B6472', stone = '#C9CED6', system = '#2F5BEA', model = '#FBFBFC', maroon = '#6B1329', gold = '#D9A441'
  const mixHex = (a, b, t) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`
  const skins = ['#EBCDB4', '#DDB796', '#C99C78', '#AC7C59', '#845A40']
  const tops = [mixHex(stone, inkSoft, 0.22), mixHex(ink, inkSoft, 0.5), mixHex(mixHex(maroon, ink, 0.4), inkSoft, 0.3), stone, mixHex(mixHex(gold, ink, 0.42), inkSoft, 0.34), inkSoft]
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, metalness: 0 })
  const meshes = []
  gltf.scene.traverse((o) => { if (o.isMesh) meshes.push(o) })
  meshes.forEach((source, i) => {
    const staff = manifest.staff.includes(i)
    const outfit = {
      skin: paint(skins[i % skins.length]),
      hair: paint(mixHex(ink, inkSoft, i % 3 === 0 ? 0.42 : 0.05)),
      top: paint(staff ? system : tops[i % tops.length]),
      bottom: paint(staff ? mixHex(system, ink, 0.55) : mixHex(ink, inkSoft, i % 2 ? 0.5 : 0.1)),
      shoes: paint(mixHex(ink, inkSoft, 0.06)),
      bag: paint(mixHex(mixHex(stone, gold, 0.18), model, 0.2)),
      accent: paint(model),
    }
    const mesh = new THREE.Mesh(dressFigure(source.geometry, outfit), material)
    mesh.name = `row_${source.name}`
    // Along the walkway, facing the shopfront (heading 0 faces +z).
    mesh.position.set(-9 + i * 1.5, 0, 7)
    mesh.castShadow = true
    mesh.receiveShadow = true
    scene.add(mesh)
  })
  info.figureRow = meshes.length
}

const loader = new GLTFLoader()
const draco = new DRACOLoader()
draco.setDecoderPath('../../blender-probe/web/vendor/three/examples/jsm/libs/draco/gltf/')
loader.setDRACOLoader(draco)

const info = { mode, view, clips: [], cameras: [], meshes: 0, triangles: 0, glbBytes: 0 }
let mixer = null
const GROUP_PREFIX = { queue: 'queue_', staff: 'staff_', arrivals: 'arr_', peel: 'peel_' }
const groupActions = []
const groupTimes = q.has('groups')
  ? Object.fromEntries(q.get('groups').split(',').map((pair) => pair.split(':')).map(([g, t]) => [g, Number(t)]))
  : null
if (q.get('tag') === '0') document.getElementById('tag').style.display = 'none'
let gltfCamera = null

function dressShadows(root) {
  root.traverse((object) => {
    if (!object.isMesh) return
    info.meshes++
    const material = object.material
    const unlit = material.isMeshBasicMaterial
    // The product's export marks parts that cast no shadow with this prefix (src/scene/bake/exportScene.ts).
    const noShadow = /^ns__/.test(object.name) || /^ns__/.test(object.userData.name ?? '') || object.userData.noShadow === 1
    object.castShadow = !unlit && !material.transparent && !noShadow
    object.receiveShadow = !unlit
    const index = object.geometry.index
    info.triangles += (index ? index.count : object.geometry.attributes.position.count) / 3
  })
}

async function loadGlb(url) {
  const response = await fetch(url)
  const buffer = await response.arrayBuffer()
  info.glbBytes += buffer.byteLength
  return loader.parseAsync(buffer, new URL(url, location.href).href.replace(/[^/]*$/, ''))
}

if (mode === 'static') {
  const [gltf, sky] = await Promise.all([loadGlb('../../blender-probe/assets/product/static.glb'), wantAo ? loadSky() : null])
  dressShadows(gltf.scene)
  gltf.scene.traverse((object) => {
    if (!object.isMesh) return
    if (object.name === 'floor') object.castShadow = false
    if (sky) bakedSky(object.material, sky)
  })
  scene.add(gltf.scene)
  if (q.get('figs') === '1') await addFigureRow()
} else if (mode === 'shot') {
  const gltf = await loadGlb(`../../blender-probe/assets/shots/${shotId}/scene.glb`)
  dressShadows(gltf.scene)
  scene.add(gltf.scene)
} else {
  const file = q.get('file') ?? 'deck.glb'
  const [gltf, sky] = await Promise.all([loadGlb(file), wantAo ? loadSky() : null])
  dressShadows(gltf.scene)
  gltf.scene.traverse((object) => {
    if (!object.isMesh) return
    // Only the shell from static.glb carries lightmap coordinates; the Blender script names those two meshes.
    if (sky && (object.name === 'shell_matte' || object.name === 'shell_satin')) bakedSky(object.material, sky)
    if (object.name === 'floor') object.castShadow = false
  })
  scene.add(gltf.scene)
  info.clips = gltf.animations.map((clip) => ({ name: clip.name, seconds: Number(clip.duration.toFixed(3)), tracks: clip.tracks.length }))
  info.cameras = gltf.cameras.map((c) => ({ name: c.name, fov: Number(c.fov.toFixed(2)) }))
  if (gltf.animations.length) {
    mixer = new THREE.AnimationMixer(gltf.scene)
    for (const clip of gltf.animations) {
      const action = mixer.clipAction(clip)
      action.play()
      // The group is the prefix of the node the clip drives (track names are "<node>.<property>").
      const node = clip.tracks[0]?.name.split('.')[0] ?? ''
      const group = Object.entries(GROUP_PREFIX).find(([, prefix]) => node.startsWith(prefix))?.[0] ?? null
      groupActions.push({ action, group, duration: clip.duration })
    }
  }
  gltfCamera = gltf.cameras[0] ?? null
}

// --- camera: a pose the product solved for 1920x1080 (shot.json), or the camera inside the GLB ---
// out/camera-poses.json is written by scripts/camera-poses.mjs from the product's shot.json files (S01 to S08).
const poses = (await json('../../blender-probe/out/camera-poses.json')).poses
const pose = poses[view] ?? poses.S01
const presetCamera = new THREE.PerspectiveCamera(pose.fov, innerWidth / innerHeight, 0.3, 800)
presetCamera.position.set(...pose.position)
presetCamera.up.set(0, 1, 0)
presetCamera.lookAt(new THREE.Vector3(...pose.target))

function activeCamera() {
  if (useGltfCamera && gltfCamera) {
    gltfCamera.aspect = innerWidth / innerHeight
    gltfCamera.near = 0.3
    gltfCamera.far = 800
    gltfCamera.updateProjectionMatrix()
    return gltfCamera
  }
  return presetCamera
}

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight)
  presetCamera.aspect = innerWidth / innerHeight
  presetCamera.updateProjectionMatrix()
})

const clock = new THREE.Clock()
let frames = 0
function draw() {
  if (mixer) {
    if (groupTimes) {
      // ?groups=queue:6,staff:0,arrivals:7,peel:0 puts each choreography group at its own time (clamped, no wrap).
      for (const { action, group, duration } of groupActions) {
        const t = group && group in groupTimes ? groupTimes[group] : 0
        action.time = Math.min(Math.max(0, t), duration - 1e-4)
      }
      mixer.update(0)
    } else if (frozenAt !== null) mixer.setTime(frozenAt)
    else mixer.update(clock.getDelta())
  }
  const camera = activeCamera()
  renderer.render(scene, camera)
  frames++
  if (frames === 3) {
    const p = new THREE.Vector3()
    camera.getWorldPosition(p)
    info.loadMs = Math.round(performance.now() - started)
    info.drawCalls = renderer.info.render.calls
    info.renderedTriangles = renderer.info.render.triangles
    info.cameraPosition = p.toArray().map((v) => Number(v.toFixed(3)))
    info.cameraFov = Number(camera.fov.toFixed(2))
    info.time = mixer ? Number(mixer.time.toFixed(3)) : null
    info.tracked = {}
    for (const name of q.getAll('track')) {
      const object = scene.getObjectByName(name)
      if (object) info.tracked[name] = object.getWorldPosition(new THREE.Vector3()).toArray().map((v) => Number(v.toFixed(3)))
    }
    tag.textContent = `${mode} · ${useGltfCamera && gltfCamera ? 'glTF camera' : `preset ${view}`}${frozenAt !== null ? ` · t=${frozenAt}s` : ''} · ${info.drawCalls} draws · ${Math.round(info.renderedTriangles / 1000)}k tris`
    window.__info = info
    window.__ready = true
  }
  requestAnimationFrame(draw)
}
draw()
