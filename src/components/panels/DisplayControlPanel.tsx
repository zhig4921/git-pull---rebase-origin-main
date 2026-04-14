/**
 * Display Controls
 *
 * 当前阶段负责：
 * - 颜色模式切换
 * - uncertainty threshold 调节
 */

type DisplayControlPanelProps = {
  colorMode: 'geometry' | 'uncertainty'
  hasUncertainty: boolean
  threshold: number
  onColorModeChange: (mode: 'geometry' | 'uncertainty') => void
  onThresholdChange: (value: number) => void
  loading?: boolean
  error?: string | null
}

function DisplayControlPanel({
  colorMode,
  hasUncertainty,
  threshold,
  onColorModeChange,
  onThresholdChange,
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
        <p className="control-group__title">Current: {threshold.toFixed(2)}</p>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={threshold}
          onChange={(event) => onThresholdChange(Number(event.target.value))}
          disabled={!hasUncertainty}
          aria-label="Uncertainty threshold"
        />
      </div>
    </section>
  )
}

export default DisplayControlPanel
