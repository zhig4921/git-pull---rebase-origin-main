// Uncertainty 概览面板（不实现 heatmap，仅展示统计与可用性）
type UncertaintySummaryPanelProps = {
  hasUncertainty: boolean
  minUncertainty: number | null
  maxUncertainty: number | null
  meanUncertainty: number | null
  currentColorMode: string
  loading?: boolean
  error?: string | null
}

function formatNumber(value: number | null) {
  if (value === null || !Number.isFinite(value)) return '-'
  return value.toFixed(4)
}

function UncertaintySummaryPanel({
  hasUncertainty,
  minUncertainty,
  maxUncertainty,
  meanUncertainty,
  currentColorMode,
  loading,
  error,
}: UncertaintySummaryPanelProps) {
  if (loading) {
    return (
      <section className="panel-section">
        <h3>Uncertainty Summary</h3>
        <p>Loading...</p>
      </section>
    )
  }

  if (error) {
    return (
      <section className="panel-section">
        <h3>Uncertainty Summary</h3>
        <p>{error}</p>
      </section>
    )
  }

  return (
    <section className="panel-section">
      <h3>Uncertainty Summary</h3>
      <p>Has uncertainty: {hasUncertainty ? 'Yes' : 'No'}</p>
      <p>Min uncertainty: {hasUncertainty ? formatNumber(minUncertainty) : '-'}</p>
      <p>Max uncertainty: {hasUncertainty ? formatNumber(maxUncertainty) : '-'}</p>
      <p>Mean uncertainty: {hasUncertainty ? formatNumber(meanUncertainty) : '-'}</p>
      <p>Current color mode: {currentColorMode}</p>
    </section>
  )
}

export default UncertaintySummaryPanel

