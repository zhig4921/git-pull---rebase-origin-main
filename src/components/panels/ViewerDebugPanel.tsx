// Viewer 调试面板
type ViewerDebugPanelProps = {
  pointCount?: number
  workspaceRenders?: number
  totalCasesCount?: number
  caseId?: string
  loading?: boolean
  error?: string | null
}

function ViewerDebugPanel({
  pointCount,
  workspaceRenders,
  totalCasesCount,
  caseId,
  loading,
  error,
}: ViewerDebugPanelProps) {
  if (loading) {
    return (
      <section className="panel-section">
        <h3>Viewer Debug</h3>
        <p>Loading...</p>
      </section>
    )
  }

  if (error) {
    return (
      <section className="panel-section">
        <h3>Viewer Debug</h3>
        <p>{error}</p>
      </section>
    )
  }

  return (
    <section className="panel-section">
      <h3>Viewer Debug</h3>
      <p>Point count: {pointCount ?? '-'}</p>
      <p>Workspace renders: {workspaceRenders ?? '-'}</p>
      <p>Total cases: {totalCasesCount ?? 0}</p>
      <p>Current case: {caseId ?? '-'}</p>
    </section>
  )
}

export default ViewerDebugPanel
