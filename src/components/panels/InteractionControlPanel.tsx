/**
 * 交互控制面板
 *
 * 所有模式类型均从 types/interaction.ts 导入，确保与协议定义一致。
 * 当前阶段仅做 UI 模式选择，不产生真实 SpatialAnchor。
 */
import type { InteractionMode, SemanticMode } from '../../types/interaction'

type InteractionControlPanelProps = {
  interactionMode: InteractionMode
  semanticMode: SemanticMode
  onInteractionModeChange: (mode: InteractionMode) => void
  onSemanticModeChange: (mode: SemanticMode) => void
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
            className={semanticMode === 'expand_boundary' ? 'is-active' : ''}
            onClick={() => onSemanticModeChange('expand_boundary')}
          >
            Expand Boundary
          </button>
          <button
            type="button"
            className={semanticMode === 'shrink_boundary' ? 'is-active' : ''}
            onClick={() => onSemanticModeChange('shrink_boundary')}
          >
            Shrink Boundary
          </button>
          <button
            type="button"
            className={semanticMode === 'refine_region' ? 'is-active' : ''}
            onClick={() => onSemanticModeChange('refine_region')}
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
