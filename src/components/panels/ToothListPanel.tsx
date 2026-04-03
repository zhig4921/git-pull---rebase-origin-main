// 牙位列表面板
import type { ToothMeta } from '../../types/case'

type ToothListPanelProps = {
  teeth: ToothMeta[]
  selectedToothId: string | null
  onSelect: (toothId: string) => void
  loading?: boolean
  error?: string | null
}

function ToothListPanel({
  teeth,
  selectedToothId,
  onSelect,
  loading,
  error,
}: ToothListPanelProps) {
  if (loading) {
    return (
      <section className="panel-section">
        <h3>Teeth</h3>
        <p>Loading...</p>
      </section>
    )
  }

  if (error) {
    return (
      <section className="panel-section">
        <h3>Teeth</h3>
        <p>{error}</p>
      </section>
    )
  }

  if (teeth.length === 0) {
    return (
      <section className="panel-section">
        <h3>Teeth</h3>
        <p>No teeth data.</p>
      </section>
    )
  }

  return (
    <section className="panel-section">
      <h3>Teeth</h3>
      <div style={{ display: 'grid', gap: 6 }}>
        {teeth.map((tooth) => {
          const active = tooth.tooth_id === selectedToothId
          return (
            <button
              key={tooth.tooth_id}
              type="button"
              onClick={() => onSelect(tooth.tooth_id)}
              style={{
                textAlign: 'left',
                padding: '6px 8px',
                borderRadius: 6,
                border: '1px solid #e5e7eb',
                background: active ? '#e0f2fe' : '#ffffff',
                color: '#111827',
                cursor: 'pointer',
              }}
            >
              {tooth.tooth_id}
            </button>
          )
        })}
      </div>
    </section>
  )
}

export default ToothListPanel
