import { Component, type ReactNode, useEffect, useState } from 'react'

export const shell = 'mx-auto w-full max-w-[1440px] px-5 sm:px-9 lg:px-[5.55%]'
export const mono = 'font-mono text-xs font-medium uppercase tracking-[.10em]'
export const lightButton = 'inline-flex min-h-11 items-center justify-center gap-2.5 rounded-full border border-violet/28 px-4 text-sm font-semibold text-violet hover:bg-violet/8'
export const darkButton = 'inline-flex min-h-11 items-center justify-center gap-2.5 rounded-full border border-lilac/33 px-4 text-sm font-semibold text-frost hover:bg-white/8'

export function Icon({ name, size = 18 }: { name: 'right' | 'left' | 'down' | 'external' | 'core' | 'motion' | 'close' | 'play' | 'pause' | 'step' | 'reset' | 'copy' | 'minus' | 'square' | 'restore' | 'sound' | 'mute'; size?: number }) {
  const paths = {
    right: 'M4 12h15m-6-6 6 6-6 6',
    left: 'M20 12H5m6-6-6 6 6 6',
    down: 'M12 4v15m-6-6 6 6 6-6',
    external: 'M6 18 18 6M7 6h11v11',
    core: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5',
    motion: 'M2 12h4l3-6 5 12 3-6h5',
    close: 'm6 6 12 12M18 6 6 18',
    play: 'm8 5 12 7-12 7V5Z',
    pause: 'M9 5v14m6-14v14',
    step: 'm6 5 10 7-10 7V5Zm13 0v14',
    reset: 'M4 11a8 8 0 1 1 2 6M4 5v6h6',
    copy: 'M8 8h12v12H8zM4 16V4h12',
    minus: 'M6 12h12',
    square: 'M6 6h12v12H6z',
    restore: 'M6 9h9v9H6zM9 9V6h9v9h-3',
    sound: 'M3 9h4l5-4v14l-5-4H3Zm13 0q3 3 0 6m3-9q6 6 0 12',
    mute: 'M3 9h4l5-4v14l-5-4H3Zm13 1 5 5m0-5-5 5',
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}

export function useMedia(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const change = () => setMatches(media.matches)
    change()
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [query])
  return matches
}

export function use3D(reduced: boolean) {
  const [canRender, setCanRender] = useState(false)
  useEffect(() => {
    if (reduced) return
    const hw = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
    if ((hw.deviceMemory && hw.deviceMemory < 4) || (hw.hardwareConcurrency && hw.hardwareConcurrency < 4) || hw.connection?.saveData) return
    const timer = window.setTimeout(() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
        if (gl) {
          setCanRender(true)
          gl.getExtension('WEBGL_lose_context')?.loseContext()
        }
      } catch { /* SVG remains visible. */ }
    }, 220)
    return () => clearTimeout(timer)
  }, [reduced])
  return !reduced && canRender
}

export class SceneBoundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFail() }
  render() { return this.state.failed ? null : this.props.children }
}
