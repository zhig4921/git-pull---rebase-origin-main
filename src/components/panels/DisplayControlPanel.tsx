/**
 * Display Controls
 *
 * 当前阶段仅做 UI 收口与状态占位：
 * - 不实现 uncertainty heatmap
 * - 不实现 threshold 逻辑
 */

type DisplayControlPanelProps = {
  colorMode: 'geometry' | 'uncertainty'
  hasUncertainty: boolean
  onColorModeChange: (mode: 'geometry' | 'uncertainty') => void
  loading?: boolean
  error?: string | null
}

function DisplayControlPanel({
  colorMode,
  hasUncertainty,
  onColorModeChange,
  loading,
  error,
}: DisplayControlPanelProps) {
  if (loading) {
    return (
      <section className="panel-section">
        <h3>Display Controls</h3>
        <p>Loading...</p>
      </section>
    )
  }

  if (error) {
    return (
      <section className="panel-section">
        <h3>Display Controls</h3>
        <p>{error}</p>
      </section>
    )
  }

  return (
    <section className="panel-section">
      <h3>Display Controls</h3>
      <div className="control-group">
        <p className="control-group__title">Color Mode</p>
        <div className="control-group__options">
          <button
            type="button"
            className={colorMode === 'geometry' ? 'is-active' : ''}
            onClick={() => onColorModeChange('geometry')}
          >
            Geometry
          </button>
          <button
            type="button"
            className={colorMode === 'uncertainty' ? 'is-active' : ''}
            onClick={() => onColorModeChange('uncertainty')}
            disabled={!hasUncertainty}
            title={!hasUncertainty ? 'No uncertainty scalar in this result' : undefined}
          >
            Uncertainty
          </button>
        </div>
      </div>
      <div className="control-group">
        <p className="control-group__title">Threshold</p>
        <div className="control-group__options">
          <button type="button" disabled title="Not implemented yet">
            Set Threshold
          </button>
        </div>
      </div>
    </section>
  )
}

export default DisplayControlPanel
