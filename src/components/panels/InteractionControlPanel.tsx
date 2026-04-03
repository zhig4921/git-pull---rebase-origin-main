// 交互控制面板
type InteractionControlPanelProps = {
  interactionMode: 'click' | 'stroke'
  semanticMode: 'expand' | 'shrink' | 'refine'
  onInteractionModeChange: (mode: 'click' | 'stroke') => void
  onSemanticModeChange: (mode: 'expand' | 'shrink' | 'refine') => void
  onClearCurrent: () => void
  onClearAll: () => void
  loading?: boolean
  error?: string | null
}

function InteractionControlPanel({
  interactionMode,
  semanticMode,
  onInteractionModeChange,
  onSemanticModeChange,
  onClearCurrent,
  onClearAll,
  loading,
  error,
}: InteractionControlPanelProps) {
  if (loading) {
    return (
      <section className="panel-section">
        <h3>Interaction Controls</h3>
        <p>Loading...</p>
      </section>
    )
  }

  if (error) {
    return (
      <section className="panel-section">
        <h3>Interaction Controls</h3>
        <p>{error}</p>
      </section>
    )
  }

  return (
    <section className="panel-section">
      <h3>Interaction Controls</h3>
      <div className="control-group">
        <p className="control-group__title">Interaction Mode</p>
        <div className="control-group__options">
          <button
            type="button"
            className={interactionMode === 'click' ? 'is-active' : ''}
            onClick={() => onInteractionModeChange('click')}
          >
            Click
          </button>
          <button
            type="button"
            className={interactionMode === 'stroke' ? 'is-active' : ''}
            onClick={() => onInteractionModeChange('stroke')}
          >
            Stroke
          </button>
        </div>
      </div>
      <div className="control-group">
        <p className="control-group__title">Semantic Mode</p>
        <div className="control-group__options">
          <button
            type="button"
            className={semanticMode === 'expand' ? 'is-active' : ''}
            onClick={() => onSemanticModeChange('expand')}
          >
            Expand Boundary
          </button>
          <button
            type="button"
            className={semanticMode === 'shrink' ? 'is-active' : ''}
            onClick={() => onSemanticModeChange('shrink')}
          >
            Shrink Boundary
          </button>
          <button
            type="button"
            className={semanticMode === 'refine' ? 'is-active' : ''}
            onClick={() => onSemanticModeChange('refine')}
          >
            Refine Region
          </button>
        </div>
      </div>
      <div className="control-group">
        <p className="control-group__title">Interaction Actions</p>
        <div className="control-group__options">
          <button type="button" onClick={onClearCurrent}>
            Clear Current
          </button>
          <button type="button" onClick={onClearAll}>
            Clear All
          </button>
          <button type="button" disabled>
            Submit
          </button>
        </div>
      </div>
    </section>
  )
}

export default InteractionControlPanel
