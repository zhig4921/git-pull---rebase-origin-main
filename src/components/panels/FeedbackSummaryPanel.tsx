// 业务反馈面板
type FeedbackSummaryPanelProps = {
  plausibility?: number | null
  coverage?: number | null
  risk?: string | null
  historyCount?: number
  loading?: boolean
  error?: string | null
}

function FeedbackSummaryPanel({
  plausibility,
  coverage,
  risk,
  historyCount,
  loading,
  error,
}: FeedbackSummaryPanelProps) {
  if (loading) {
    return (
      <section className="panel-section">
        <h3>Feedback</h3>
        <p>Loading...</p>
      </section>
    )
  }

  if (error) {
    return (
      <section className="panel-section">
        <h3>Feedback</h3>
        <p>{error}</p>
      </section>
    )
  }

  return (
    <section className="panel-section">
      <h3>Feedback</h3>
      <p>Plausibility: {plausibility ?? 'N/A'}</p>
      <p>Coverage: {coverage ?? 'N/A'}</p>
      <p>Risk: {risk ?? 'No feedback'}</p>
      <p>History count: {historyCount ?? '-'}</p>
    </section>
  )
}

export default FeedbackSummaryPanel
