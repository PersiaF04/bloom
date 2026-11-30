import './loading.css'

/** Branded loading screen while the world chunk downloads: the island silhouette bobbing on water. */
export function WorldLoading() {
  return (
    <div className="wl" role="status" aria-live="polite">
      <div className="wl-island" aria-hidden="true"><span /><span /><span /></div>
      <p className="wl-brand">Bloom</p>
      <p>Growing your island…</p>
    </div>
  )
}
