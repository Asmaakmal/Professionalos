import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Html, OrbitControls, OrthographicCamera } from '@react-three/drei'
import * as THREE from 'three'
import type { District, Risk } from '../engine'
import type { CashWeek } from '../engine'

export interface DistrictDatum {
  id: District
  amount: number
  flow: number
  dir: 'in' | 'out' | 'none'
  risk: Risk | undefined
  label: string
  value: string
}

export const DISTRICT_POS: Record<Exclude<District, 'treasury'>, [number, number]> = {
  receivables: [-6.5, -2.5],
  pipeline: [-4, -7],
  reserves: [3, -7],
  fx: [7, -3],
  payables: [6.5, 3.5],
  tax: [1.5, 7.5],
  payroll: [-5, 5.5],
}

/** Resolve CSS custom properties (oklch) to THREE colors via a 2D canvas. */
export function useThemeColors(dep: unknown) {
  return useMemo(() => {
    const cv = document.createElement('canvas')
    cv.width = cv.height = 1
    const ctx = cv.getContext('2d', { willReadFrequently: true })!
    const read = (name: string) => {
      const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#888'
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = '#000'
      ctx.fillStyle = v
      ctx.fillRect(0, 0, 1, 1)
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
      return new THREE.Color(r / 255, g / 255, b / 255)
    }
    return {
      ground: read('--t-scene-ground'),
      tile: read('--t-scene-tile'),
      block: read('--t-scene-block'),
      accent: read('--t-accent'),
      safe: read('--t-safe'),
      watch: read('--t-watch'),
      breach: read('--t-breach'),
      info: read('--t-info'),
      ink: read('--t-ink-3'),
      canvas: read('--t-canvas'),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dep])
}
type Colors = ReturnType<typeof useThemeColors>

const heightFor = (amount: number, max: number) => 0.25 + 4.2 * Math.sqrt(Math.max(0, amount) / Math.max(1, max))

function Treasury({ closing, minCash, scale, colors, ghost }: { closing: number; minCash: number; scale: number; colors: Colors; ghost?: number }) {
  const ref = useRef<THREE.Mesh>(null)
  const target = heightFor(closing, scale) * 1.6
  const ghostH = ghost !== undefined ? heightFor(ghost, scale) * 1.6 : 0
  const minH = heightFor(minCash, scale) * 1.6
  const status = closing < minCash ? colors.breach : closing < minCash * 1.25 ? colors.watch : colors.safe
  useFrame((_, dt) => {
    const m = ref.current
    if (!m) return
    const h = THREE.MathUtils.damp(m.scale.y, target, 6, dt)
    m.scale.y = h
    m.position.y = h / 2
  })
  return (
    <group>
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <cylinderGeometry args={[2.3, 2.5, 0.1, 6]} />
        <meshStandardMaterial color={colors.tile} />
      </mesh>
      <mesh ref={ref} castShadow position={[0, 0.5, 0]} scale={[1, 1, 1]}>
        <boxGeometry args={[2, 1, 2]} />
        <meshStandardMaterial color={colors.accent} roughness={0.45} metalness={0.1} />
      </mesh>
      {/* status band */}
      <mesh position={[0, 0.16, 0]}>
        <boxGeometry args={[2.24, 0.14, 2.24]} />
        <meshStandardMaterial color={status} emissive={status} emissiveIntensity={0.35} />
      </mesh>
      {/* min-cash plane */}
      <mesh position={[0, minH, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.2, 3.2]} />
        <meshBasicMaterial color={colors.breach} transparent opacity={0.16} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <lineSegments position={[0, minH, 0]}>
        <edgesGeometry args={[new THREE.PlaneGeometry(3.2, 3.2).rotateX(-Math.PI / 2)]} />
        <lineBasicMaterial color={colors.breach} />
      </lineSegments>
      {ghost !== undefined && (
        <mesh position={[0, ghostH / 2, 0]}>
          <boxGeometry args={[2.5, ghostH, 2.5]} />
          <meshBasicMaterial color={colors.info} transparent opacity={0.18} depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}

function Blocks({ amount, max, colors, selected, riskTone }: { amount: number; max: number; colors: Colors; selected: boolean; riskTone?: THREE.Color }) {
  const h = heightFor(amount, max)
  const cells = useMemo(() => {
    const out: { x: number; z: number; f: number }[] = []
    let i = 0
    for (let x = -1; x <= 1; x++)
      for (let z = -1; z <= 1; z++) {
        const f = 0.35 + (((i * 7919) % 13) / 13) * 0.65
        out.push({ x: x * 0.95, z: z * 0.95, f })
        i++
      }
    return out
  }, [])
  const color = selected ? colors.accent : colors.block
  return (
    <group>
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <boxGeometry args={[3.3, 0.08, 3.3]} />
        <meshStandardMaterial color={riskTone ?? colors.tile} transparent={!!riskTone} opacity={riskTone ? 0.55 : 1} />
      </mesh>
      {cells.map((c, i) => {
        const bh = Math.max(0.12, h * c.f)
        return (
          <mesh key={i} position={[c.x, 0.08 + bh / 2, c.z]} castShadow>
            <boxGeometry args={[0.78, bh, 0.78]} />
            <meshStandardMaterial color={color} roughness={0.7} />
          </mesh>
        )
      })}
    </group>
  )
}

function Beacon({ color, height }: { color: THREE.Color; height: number }) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    const s = 1 + Math.sin(clock.elapsedTime * 3) * 0.18
    m.scale.setScalar(s)
    ;(m.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.6 + Math.sin(clock.elapsedTime * 3) * 0.4
  })
  return (
    <group position={[0, height + 1.2, 0]}>
      <mesh ref={ref}>
        <octahedronGeometry args={[0.38, 0]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[0, -0.7, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 1.2, 6]} />
        <meshBasicMaterial color={color} transparent opacity={0.5} />
      </mesh>
    </group>
  )
}

function FlowLane({ from, to, intensity, color, reduced }: { from: [number, number]; to: [number, number]; intensity: number; color: THREE.Color; reduced: boolean }) {
  const count = Math.max(2, Math.min(14, Math.round(2 + intensity * 12)))
  const refs = useRef<(THREE.Mesh | null)[]>([])
  const curve = useMemo(() => {
    const a = new THREE.Vector3(from[0], 0.3, from[1])
    const b = new THREE.Vector3(to[0], 0.3, to[1])
    const mid = a.clone().lerp(b, 0.5)
    mid.y = 1.4
    return new THREE.QuadraticBezierCurve3(a, mid, b)
  }, [from, to])
  const lineGeom = useMemo(() => new THREE.BufferGeometry().setFromPoints(curve.getPoints(24)), [curve])
  useFrame(({ clock }) => {
    const tt = reduced ? 0.5 : clock.elapsedTime * 0.35
    refs.current.forEach((m, i) => {
      if (!m) return
      const p = (tt + i / count) % 1
      m.position.copy(curve.getPoint(p))
    })
  })
  return (
    <group>
      <line>
        <primitive object={lineGeom} attach="geometry" />
        <lineBasicMaterial color={color} transparent opacity={0.25 + intensity * 0.3} />
      </line>
      {Array.from({ length: count }, (_, i) => (
        <mesh key={i} ref={(m) => (refs.current[i] = m)}>
          <sphereGeometry args={[0.09 + intensity * 0.08, 10, 10]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.6} />
        </mesh>
      ))}
    </group>
  )
}

function Drift({ children, reduced }: { children: React.ReactNode; reduced: boolean }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current || reduced) return
    ref.current.rotation.y = Math.sin(clock.elapsedTime * 0.08) * 0.06
  })
  return <group ref={ref}>{children}</group>
}

export interface SceneProps {
  week: CashWeek
  minCash: number
  scale: number
  districts: DistrictDatum[]
  selected: District | null
  onSelect: (d: District) => void
  ghost?: number
  dark: boolean
  reduced: boolean
  treasuryLabel: string
  treasuryValue: string
}

export default function CashWorldScene(p: SceneProps) {
  const colors = useThemeColors(p.dark)
  const maxAmount = Math.max(...p.districts.map((d) => d.amount), 1)
  const maxFlow = Math.max(...p.districts.map((d) => d.flow), 1)
  return (
    <Canvas shadows dpr={[1, 2]} gl={{ antialias: true, alpha: true }}>
      <OrthographicCamera makeDefault position={[22, 20, 22]} zoom={30} near={-100} far={200} />
      <OrbitControls enableRotate={false} enablePan enableZoom minZoom={18} maxZoom={70} screenSpacePanning target={[0, 0, 0]} />
      <ambientLight intensity={p.dark ? 0.55 : 0.85} />
      <directionalLight position={[12, 22, 8]} intensity={p.dark ? 1.1 : 1.5} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={16} shadow-camera-bottom={-16} />
      <Drift reduced={p.reduced}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.01, 0]}>
          <planeGeometry args={[30, 30]} />
          <meshStandardMaterial color={colors.ground} />
        </mesh>
        <gridHelper args={[30, 30, colors.block, colors.block]} position={[0, 0.001, 0]} />
        <group onClick={(e) => e.stopPropagation()}>
          <Treasury closing={p.week.closing} minCash={p.minCash} scale={p.scale} colors={colors} ghost={p.ghost} />
          <Html position={[0, heightFor(p.week.closing, p.scale) * 1.6 + 0.9, 0]} center zIndexRange={[20, 0]}>
            <div className="pointer-events-none whitespace-nowrap rounded-lg border border-line bg-surface/95 px-2.5 py-1.5 text-center shadow-card">
              <div className="text-2xs text-ink-3">{p.treasuryLabel}</div>
              <div className="text-sm font-semibold text-ink tnum">{p.treasuryValue}</div>
            </div>
          </Html>
        </group>
        {p.districts.map((d) => {
          const pos = DISTRICT_POS[d.id as Exclude<District, 'treasury'>]
          if (!pos) return null
          const tone = d.risk ? (d.risk.severity === 'breach' ? colors.breach : colors.watch) : undefined
          const h = heightFor(d.amount, maxAmount)
          return (
            <group key={d.id}>
              <group
                position={[pos[0], 0, pos[1]]}
                onClick={(e) => {
                  e.stopPropagation()
                  p.onSelect(d.id)
                }}
                onPointerOver={() => (document.body.style.cursor = 'pointer')}
                onPointerOut={() => (document.body.style.cursor = '')}
              >
                <Blocks amount={d.amount} max={maxAmount} colors={colors} selected={p.selected === d.id} riskTone={tone} />
                {tone && <Beacon color={tone} height={h} />}
                <Html position={[0, -0.2, 2.2]} center zIndexRange={[10, 0]}>
                  <button
                    type="button"
                    onClick={() => p.onSelect(d.id)}
                    className={`whitespace-nowrap rounded-md border px-2 py-1 text-center shadow-card transition-colors ${
                      p.selected === d.id ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface/95 text-ink hover:border-line-strong'
                    }`}
                  >
                    <span className="block text-2xs font-semibold">{d.label}</span>
                    <span className={`block text-2xs tnum ${p.selected === d.id ? '' : 'text-ink-3'}`}>{d.value}</span>
                  </button>
                </Html>
              </group>
              {d.dir !== 'none' && d.flow > 0 && <FlowLane from={d.dir === 'in' ? pos : [0, 0]} to={d.dir === 'in' ? [0, 0] : pos} intensity={d.flow / maxFlow} color={d.dir === 'in' ? colors.safe : colors.ink} reduced={p.reduced} />}
            </group>
          )
        })}
      </Drift>
    </Canvas>
  )
}

export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch {
    return false
  }
}

export function useReducedMotionPref() {
  const [r, setR] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const h = () => setR(mq.matches)
    mq.addEventListener('change', h)
    return () => mq.removeEventListener('change', h)
  }, [])
  return r
}
