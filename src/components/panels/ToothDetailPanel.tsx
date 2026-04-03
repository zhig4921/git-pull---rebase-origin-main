// 牙位详情面板
import type { ToothMeta } from '../../types/case'

type ToothDetailPanelProps = {
  tooth: ToothMeta | null
  loading?: boolean
  error?: string | null
}

function ToothDetailPanel({ tooth, loading, error }: ToothDetailPanelProps) {
  if (loading) {
    return (
      <section className="panel-section">
        <h3>Tooth Detail</h3>
        <p>Loading...</p>
      </section>
    )
  }

  if (error) {
    return (
      <section className="panel-section">
        <h3>Tooth Detail</h3>
        <p>{error}</p>
      </section>
    )
  }

  if (!tooth) {
    return (
      <section className="panel-section">
        <h3>Tooth Detail</h3>
        <p>No tooth selected.</p>
      </section>
    )
  }

  return (
    <section className="panel-section">
      <h3>Tooth Detail</h3>
      <p>Tooth ID: {tooth.tooth_id}</p>
      <p>Name: {tooth.name ?? '-'}</p>
      <p>Status: {tooth.status ?? '-'}</p>
      <p>Region indices: {tooth.region_indices?.length ?? 0}</p>
    </section>
  )
}

export default ToothDetailPanel
