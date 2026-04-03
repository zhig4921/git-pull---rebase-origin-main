// Case 概览面板
type CaseSummaryPanelProps = {
  caseId?: string
  name?: string
  type?: string
  description?: string
  loading?: boolean
  error?: string | null
}

function CaseSummaryPanel({
  caseId,
  name,
  type,
  description,
  loading,
  error,
}: CaseSummaryPanelProps) {
  if (loading) {
    return (
      <section className="panel-section">
        <h3>Case Summary</h3>
        <p>Loading...</p>
      </section>
    )
  }

  if (error) {
    return (
      <section className="panel-section">
        <h3>Case Summary</h3>
        <p>{error}</p>
      </section>
    )
  }

  return (
    <section className="panel-section">
      <h3>Case Summary</h3>
      <p>Case ID: {caseId ?? '-'}</p>
      <p>Name: {name ?? '-'}</p>
      <p>Type: {type ?? '-'}</p>
      <p>Description: {description ?? '-'}</p>
    </section>
  )
}

export default CaseSummaryPanel
