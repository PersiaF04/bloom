import { forwardRef, useImperativeHandle, useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import type { Bounds, CameraApi, CameraTarget } from '../contracts'
import { AZIMUTH, ELEVATION, clampTarget, fitZoom, isTap, keyVector, keyboardScoped, panDelta, pinchZoom, step, wheelZoom } from './math'

export interface CameraRigProps { bounds: Bounds; home: CameraTarget; reducedMotion: boolean }
const DIST = 60, LAMBDA = 9, KEY_SPEED = 14

/** Angled orthographic rig: damped, bounded pan + zoom; imperative home/focus. */
export const CameraRig = forwardRef<CameraApi, CameraRigProps>(function CameraRig({ bounds, home, reducedMotion }, ref) {
  const { camera, gl, size } = useThree()
  const goal = useRef<CameraTarget>(home)
  const cur = useRef<CameraTarget>(home)
  const held = useRef(new Set<string>())
  const props = useRef({ bounds, home, reducedMotion, size })
  props.current = { bounds, home, reducedMotion, size }

  const set = (t: CameraTarget, snap = false) => {
    goal.current = clampTarget(t, props.current.bounds)
    if (snap || props.current.reducedMotion) cur.current = { ...goal.current }
  }
  useImperativeHandle(ref, () => ({
    home: () => set({ ...props.current.home, zoom: fitZoom(props.current.bounds, props.current.size.width, props.current.size.height, props.current.home) }),
    focus: (x, z, zoom) => set({ x, z, zoom: zoom ?? goal.current.zoom }),
    target: () => ({ ...goal.current }),
  }))

  useEffect(() => { set({ ...home, zoom: fitZoom(bounds, size.width, size.height, home) }, true) }, [])

  useEffect(() => {
    const el = gl.domElement
    const ptrs = new Map<number, { x: number; y: number }>()
    let moved = 0, pinch = 0, justDragged = false
    const down = (e: PointerEvent) => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; justDragged = false; pinch = ptrs.size === 2 ? dist() : 0; el.setPointerCapture?.(e.pointerId) }
    const dist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
    const move = (e: PointerEvent) => {
      const p = ptrs.get(e.pointerId); if (!p) return
      const dx = e.clientX - p.x, dy = e.clientY - p.y
      p.x = e.clientX; p.y = e.clientY
      if (ptrs.size === 2) { const d = dist(); set({ ...goal.current, zoom: pinchZoom(goal.current.zoom, pinch, d) }); pinch = d; justDragged = true; return }
      moved += Math.hypot(dx, dy)
      if (isTap(moved)) return
      justDragged = true
      const w = panDelta(dx, dy, goal.current.zoom)
      set({ ...goal.current, x: goal.current.x + w.x, z: goal.current.z + w.z })
    }
    const up = (e: PointerEvent) => { ptrs.delete(e.pointerId); pinch = 0 }
    const click = (e: MouseEvent) => { if (justDragged) { e.stopPropagation(); justDragged = false } } // a drag is not a tap
    const wheel = (e: WheelEvent) => { e.preventDefault(); set({ ...goal.current, zoom: wheelZoom(goal.current.zoom, e.deltaY) }) }
    const kd = (e: KeyboardEvent) => { if (keyboardScoped(e)) held.current.add(e.key) }
    const ku = (e: KeyboardEvent) => { held.current.delete(e.key) }
    const blur = () => held.current.clear()
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
    el.addEventListener('click', click, true); el.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur)
    return () => {
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up)
      el.removeEventListener('click', click, true); el.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur)
    }
  }, [gl])

  useFrame((_, dt) => {
    const v = keyVector(held.current)
    if (v) set({ ...goal.current, x: goal.current.x + (v.x * KEY_SPEED * dt * 20) / goal.current.zoom, z: goal.current.z + (v.z * KEY_SPEED * dt * 20) / goal.current.zoom })
    const c = (cur.current = step(cur.current, goal.current, dt, props.current.reducedMotion, LAMBDA))
    const r = DIST * Math.cos(ELEVATION)
    camera.position.set(c.x + r * Math.sin(AZIMUTH), DIST * Math.sin(ELEVATION), c.z + r * Math.cos(AZIMUTH))
    camera.zoom = c.zoom
    camera.lookAt(c.x, 0, c.z)
    camera.updateProjectionMatrix()
  })
  return null
})
