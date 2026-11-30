import { Component, type ReactNode } from 'react'

interface Props { children: ReactNode; onFail?: (e: unknown) => void; fallback: ReactNode }

/** Catches import, renderer and context-loss failures of the lazy 3D garden and shows the 2D fallback instead. */
export class GardenBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(e: unknown) { this.props.onFail?.(e) }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}
