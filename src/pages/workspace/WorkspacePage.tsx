// 工作台页面
import { useEffect, useRef, useState } from 'react'
import type { CaseListItem, CompletedCaseMeta, ToothMeta } from '../../types/case'
import type { PointCloudData } from '../../types/pointcloud'
import { loadCases } from '../../services/loadCases'
import { loadCaseMeta } from '../../services/loadCaseMeta'
import { loadAsciiPly } from '../../services/loadAsciiPly'
import PointCloudViewer, {
  type PointCloudBounds,
  type PointCloudViewerHandle,
} from '../../components/viewer/PointCloudViewer'
import {
  CaseSummaryPanel,
  FeedbackSummaryPanel,
  InteractionControlPanel,
  ToothDetailPanel,
  ToothListPanel,
  ViewerDebugPanel,
} from '../../components/panels'

function WorkspacePage() {
  const renderCountRef = useRef(0)
  renderCountRef.current += 1
  const renderCount = renderCountRef.current
  const workspaceRef = useRef<HTMLDivElement | null>(null)
  const mainRef = useRef<HTMLElement | null>(null)
  const viewerRef = useRef<PointCloudViewerHandle | null>(null)
  const [cases, setCases] = useState<CaseListItem[]>([])
  const [currentCaseId, setCurrentCaseId] = useState<string | null>(null)
  const [currentMeta, setCurrentMeta] = useState<CompletedCaseMeta | null>(null)
  const [pointCloud, setPointCloud] = useState<PointCloudData | null>(null)
  const [currentToothId, setCurrentToothId] = useState<string | null>(null)
  const [interactionMode, setInteractionMode] = useState<'click' | 'stroke'>(
    'click',
  )
  const [semanticMode, setSemanticMode] = useState<'expand' | 'shrink' | 'refine'>(
    'expand',
  )
  const [interactionRecords, setInteractionRecords] = useState<string[]>([])
  // 仅用于验证 onBounds 是否触发父组件重渲染
  const [, setViewerBounds] = useState<PointCloudBounds | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [layoutInfo, setLayoutInfo] = useState({
    workspaceHeight: 0,
    mainHeight: 0,
  })
  console.count('WorkspacePage render')

  useEffect(() => {
    let active = true

    async function loadCase(caseItem: CaseListItem) {
      try {
        setLoading(true)
        setError(null)
        setPointCloud(null)
        const meta = await loadCaseMeta(caseItem.meta_file)
        if (!active) return
        setCurrentMeta(meta)
        const pointcloud = await loadAsciiPly(meta.completed_file)
        if (!active) return
        setPointCloud(pointcloud)
        setLoading(false)
      } catch (err) {
        if (!active) return
        setError(err instanceof Error ? err.message : '加载失败')
        setLoading(false)
      }
    }

    async function loadCaseList() {
      try {
        setLoading(true)
        setError(null)
        const index = await loadCases()
        if (!active) return
        setCases(index.cases)
        const firstCase = index.cases[0]
        if (!firstCase) {
          setLoading(false)
          return
        }
        setCurrentCaseId(firstCase.case_id)
        await loadCase(firstCase)
      } catch (err) {
        if (!active) return
        setError(err instanceof Error ? err.message : '加载失败')
        setLoading(false)
      }
    }

    loadCaseList()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const workspaceElement = workspaceRef.current
    const mainElement = mainRef.current
    if (!workspaceElement || !mainElement || typeof ResizeObserver === 'undefined') {
      return
    }

    const updateLayoutInfo = () => {
      setLayoutInfo({
        workspaceHeight: Math.round(workspaceElement.clientHeight),
        mainHeight: Math.round(mainElement.clientHeight),
      })
    }

    updateLayoutInfo()

    const observer = new ResizeObserver(() => {
      updateLayoutInfo()
    })

    observer.observe(workspaceElement)
    observer.observe(mainElement)

    return () => {
      observer.disconnect()
    }
  }, [])

  const pointCount = pointCloud?.count ?? currentMeta?.point_count
  const plyLoaded = pointCloud !== null
  const feedback = currentMeta?.feedback
  const historyCount = currentMeta?.history.length ?? undefined
  const caseId = currentMeta?.case_id ?? currentCaseId ?? '-'
  const totalCasesCount = cases.length
  const teeth = currentMeta?.teeth ?? []
  const selectedTooth =
    teeth.find((tooth) => tooth.tooth_id === currentToothId) ?? null

  useEffect(() => {
    if (teeth.length === 0) {
      setCurrentToothId(null)
      return
    }
    const hasSelected = teeth.some((tooth) => tooth.tooth_id === currentToothId)
    if (!hasSelected) {
      setCurrentToothId(teeth[0].tooth_id)
    }
  }, [teeth, currentToothId])

  const handleToothSelect = (toothId: string) => {
    setCurrentToothId(toothId)
  }

  const handleClearCurrent = () => {
    setInteractionRecords([])
  }

  const handleClearAll = () => {
    setInteractionRecords([])
  }

  const handleCaseSelect = async (caseItem: CaseListItem) => {
    if (caseItem.case_id === currentCaseId) {
      return
    }
    setCurrentCaseId(caseItem.case_id)
    try {
      setLoading(true)
      setError(null)
      setPointCloud(null)
      const meta = await loadCaseMeta(caseItem.meta_file)
      setCurrentMeta(meta)
      const pointcloud = await loadAsciiPly(meta.completed_file)
      setPointCloud(pointcloud)
      setLoading(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败')
      setLoading(false)
    }
  }

  return (
    <div ref={workspaceRef} className="workspace">
      <aside className="workspace__panel workspace__panel--left">
        <h2>Control Panel</h2>
        {loading && <p>Loading...</p>}
        {error && <p>{error}</p>}
        {cases.length > 0 && (
          <div>
            <p>Cases:</p>
            <div style={{ display: 'grid', gap: 6 }}>
              {cases.map((item) => {
                const active = item.case_id === currentCaseId
                return (
                  <button
                    key={item.case_id}
                    type="button"
                    onClick={() => handleCaseSelect(item)}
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
                    {item.name || item.case_id}
                  </button>
                )
              })}
            </div>
          </div>
        )}
        <ToothListPanel
          teeth={teeth as ToothMeta[]}
          selectedToothId={currentToothId}
          onSelect={handleToothSelect}
          loading={loading}
          error={error}
        />
        <InteractionControlPanel
          interactionMode={interactionMode}
          semanticMode={semanticMode}
          onInteractionModeChange={setInteractionMode}
          onSemanticModeChange={setSemanticMode}
          onClearCurrent={handleClearCurrent}
          onClearAll={handleClearAll}
          loading={loading}
          error={error}
        />
        {!loading && !error && (
          <div>
            <p>Case ID: {currentMeta?.case_id ?? '-'}</p>
            <p>Name: {currentMeta?.name ?? '-'}</p>
            <p>Type: {currentMeta?.type ?? '-'}</p>
            <p>Description: {currentMeta?.description ?? '-'}</p>
          </div>
        )}
      </aside>
      <main ref={mainRef} className="workspace__main">
        <h2>Main View</h2>
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 8,
            marginBottom: 8,
          }}
        >
          <button
            type="button"
            onClick={() => viewerRef.current?.resetView()}
            title="Reset to initial view"
          >
            Reset View
          </button>
          <button
            type="button"
            onClick={() => viewerRef.current?.fitAll()}
            title="Fit full model"
          >
            Fit All
          </button>
          <button type="button" disabled title="Not implemented yet">
            Front View
          </button>
          <button type="button" disabled title="Not implemented yet">
            Side View
          </button>
          <button type="button" disabled title="Not implemented yet">
            Top View
          </button>
        </div>
        <div className="main-view__tooth-summary">
          <div className="main-view__tooth-summary-title">Selected tooth (placeholder)</div>
          {loading || error ? (
            <p className="main-view__tooth-summary-muted">
              {loading ? 'Loading...' : error}
            </p>
          ) : teeth.length === 0 ? (
            <p className="main-view__tooth-summary-muted">No teeth in this case.</p>
          ) : !selectedTooth ? (
            <p className="main-view__tooth-summary-muted">No tooth selected.</p>
          ) : (
            <>
              <div className="main-view__tooth-summary-row">
                <span>Tooth ID</span>
                <strong>{selectedTooth.tooth_id}</strong>
              </div>
              <div className="main-view__tooth-summary-row">
                <span>Name</span>
                <span>{selectedTooth.name ?? '-'}</span>
              </div>
              <div className="main-view__tooth-summary-row">
                <span>Status</span>
                <span>{selectedTooth.status ?? '-'}</span>
              </div>
              <div className="main-view__tooth-summary-row">
                <span>Region indices</span>
                <span>{selectedTooth.region_indices?.length ?? 0}</span>
              </div>
            </>
          )}
          <p className="main-view__tooth-summary-note">
            Tooth-level link is placeholder; real per-tooth highlight will replace this.
          </p>
        </div>
        <div className="main-view__interaction-summary">
          <div className="main-view__tooth-summary-title">Interaction (placeholder)</div>
          <div className="main-view__tooth-summary-row">
            <span>Interaction mode</span>
            <strong>{interactionMode}</strong>
          </div>
          <div className="main-view__tooth-summary-row">
            <span>Semantic mode</span>
            <span>{semanticMode}</span>
          </div>
          <div className="main-view__tooth-summary-row">
            <span>Records</span>
            <span>{interactionRecords.length}</span>
          </div>
          <p className="main-view__tooth-summary-note">
            Interaction layer is placeholder only — no picking or stroke capture yet.
          </p>
        </div>
        {loading && <p>Loading...</p>}
        {error && <p>{error}</p>}
        {!loading && !error && pointCloud && (
          <PointCloudViewer
            ref={viewerRef}
            points={pointCloud.points}
            count={pointCloud.count}
            caseId={caseId}
            totalCasesCount={totalCasesCount}
            workspaceRenderCount={renderCount}
            onBounds={setViewerBounds}
            workspaceHeight={layoutInfo.workspaceHeight}
            mainHeight={layoutInfo.mainHeight}
            selectedToothId={currentToothId ?? undefined}
            highlightMode={selectedTooth ? 'placeholder' : 'none'}
          />
        )}
        {!loading && !error && !pointCloud && (
          <div>
            <p>PLY loaded: {plyLoaded ? 'Yes' : 'No'}</p>
            <p>Point count: {pointCount ?? '-'}</p>
          </div>
        )}
      </main>
      <aside className="workspace__panel workspace__panel--right">
        <h2>Feedback Panel</h2>
        {loading && <p>Loading...</p>}
        {error && <p>{error}</p>}
        <CaseSummaryPanel
          caseId={currentMeta?.case_id ?? currentCaseId ?? '-'}
          name={currentMeta?.name}
          type={currentMeta?.type}
          description={currentMeta?.description}
          loading={loading}
          error={error}
        />
        <FeedbackSummaryPanel
          plausibility={feedback?.plausibility_score ?? null}
          coverage={feedback?.coverage_score ?? null}
          risk={feedback?.risk_summary ?? null}
          historyCount={historyCount}
          loading={loading}
          error={error}
        />
        <ToothDetailPanel
          tooth={selectedTooth}
          loading={loading}
          error={error}
        />
        <ViewerDebugPanel
          pointCount={pointCount}
          workspaceRenders={renderCount}
          totalCasesCount={totalCasesCount}
          caseId={caseId}
          loading={loading}
          error={error}
        />
      </aside>
    </div>
  )
}

export default WorkspacePage
