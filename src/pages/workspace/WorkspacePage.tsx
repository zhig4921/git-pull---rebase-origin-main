/**
 * 工作台页面
 *
 * ## 交互层状态设计说明（v0.2 结构固定）
 *
 * 当前交互状态正在从简单字符串状态逐步过渡到协议化结构：
 *
 * - interactionMode / semanticMode：UI 层模式选择，已对齐协议定义
 * - pendingInteraction：正在构建中的交互（当前阶段始终为 null，为 future anchor 预留）
 * - interactionRecords：已完成的交互记录（当前阶段始终为空数组）
 * - resultVersion：当前结果版本标识（当前阶段为固定值 "v1"）
 *
 * 当前阶段不实现真实 click / stroke picking，不实现后端提交。
 * 未来接入 picking 后，交互流程为：
 *   用户操作 → 生成 SpatialAnchor → 填入 PendingInteraction → 确认后转为 InteractionRecord
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { CaseListItem, CompletedCaseMeta } from '../../types/case'
import type { PointCloudData } from '../../types/pointcloud'
import type {
  InteractionMode,
  SemanticMode,
  InteractionRecord,
  PendingInteraction,
  SpatialAnchor,
} from '../../types/interaction'
import { loadCases } from '../../services/loadCases'
import { loadCaseMeta } from '../../services/loadCaseMeta'
import { loadAsciiPly } from '../../services/loadAsciiPly'
import PointCloudViewer, {
  type PointCloudBounds,
  type PointCloudViewerHandle,
} from '../../components/viewer/PointCloudViewer'
import {
  CaseSummaryPanel,
  DisplayControlPanel,
  FeedbackSummaryPanel,
  InteractionControlPanel,
  UncertaintySummaryPanel,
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
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('click')
  const [semanticMode, setSemanticMode] = useState<SemanticMode>('expand_boundary')

  // Display Controls（当前阶段仅做 UI 收口，不驱动 heatmap）
  const [colorMode, setColorMode] = useState<'geometry' | 'uncertainty'>('geometry')
  const [threshold, setThreshold] = useState<number>(0.7)

  // 当前结果版本标识（当前阶段固定为 "v1"，未来由后端每轮 refinement 更新）
  const [resultVersion] = useState<string>('v1')

  /**
   * 正在构建中的交互（当前阶段始终为 null）
   * 未来接入 picking 后：用户操作 → 生成 anchor → 填入此状态 → 确认后转为 InteractionRecord
   */
  const [pendingInteraction, setPendingInteraction] =
    useState<PendingInteraction | null>(null)

  // 已完成的交互记录（当前阶段始终为空数组，未来由用户确认提交后追加）
  const [interactionRecords, setInteractionRecords] = useState<
    InteractionRecord[]
  >([])
  // 仅用于验证 onBounds 是否触发父组件重渲染
  const [, setViewerBounds] = useState<PointCloudBounds | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [layoutInfo, setLayoutInfo] = useState({
    workspaceHeight: 0,
    mainHeight: 0,
  })
  const [submitMessage, setSubmitMessage] = useState<string | null>(null)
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

  const metaScalarFields = currentMeta?.scalar_fields ?? []
  const hasUncertainty = Boolean(
    pointCloud?.uncertainty ||
      currentMeta?.has_uncertainty ||
      metaScalarFields.includes('uncertainty'),
  )

  useEffect(() => {
    if (!hasUncertainty && colorMode === 'uncertainty') {
      setColorMode('geometry')
    }
  }, [hasUncertainty, colorMode])

  const currentColorModeLabel = useMemo(() => colorMode, [colorMode])
  const highRiskStats = useMemo(() => {
    const uncertainty = pointCloud?.uncertainty
    const totalPointCount = pointCloud?.count ?? 0
    if (!uncertainty || totalPointCount <= 0) {
      return { count: null as number | null, ratio: null as number | null }
    }

    const values: number[] = []
    for (let i = 0; i < totalPointCount; i += 1) {
      const value = uncertainty[i]
      if (Number.isFinite(value)) {
        values.push(value)
      }
    }

    if (values.length === 0) {
      return { count: 0, ratio: 0 }
    }

    values.sort((a, b) => a - b)
    const percentile = (p: number) => {
      const idx = Math.min(
        values.length - 1,
        Math.max(0, Math.floor((values.length - 1) * p)),
      )
      return values[idx]
    }

    const p05 = percentile(0.05)
    const p95 = percentile(0.95)
    const clipMin = Number.isFinite(p05) ? p05 : values[0]
    const clipMax = Number.isFinite(p95) ? p95 : values[values.length - 1]
    const denom = clipMax - clipMin
    const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

    let highRiskCount = 0
    for (let i = 0; i < totalPointCount; i += 1) {
      const value = uncertainty[i]
      const t =
        denom > 1e-12 && Number.isFinite(value) ? (value - clipMin) / denom : 0
      const t2 = Math.pow(clamp01(t), 0.85)
      if (t2 >= threshold) {
        highRiskCount += 1
      }
    }

    return {
      count: highRiskCount,
      ratio: totalPointCount > 0 ? highRiskCount / totalPointCount : 0,
    }
  }, [pointCloud?.count, pointCloud?.uncertainty, threshold])

  const handleClearCurrent = () => {
    setPendingInteraction(null)
    setSubmitMessage(null)
  }

  const handleClearAll = () => {
    setPendingInteraction(null)
    setInteractionRecords([])
    setSubmitMessage(null)
  }

  const handleCaseSelect = async (caseItem: CaseListItem) => {
    if (caseItem.case_id === currentCaseId) {
      return
    }
    setCurrentCaseId(caseItem.case_id)
    setPendingInteraction(null)
    setSubmitMessage(null)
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

  const handleAnchorPick = (anchor: SpatialAnchor) => {
    if (interactionMode !== 'click') {
      return
    }
    setSubmitMessage(null)
    setPendingInteraction({
      caseId,
      resultVersion,
      semanticMode,
      interactionMode: 'click',
      anchor,
    })
  }

  const pendingAnchor = pendingInteraction?.anchor
  const pendingAnchorWorldPoint = pendingAnchor?.worldPoint
    ? pendingAnchor.worldPoint.map((value) => value.toFixed(3)).join(', ')
    : '-'
  const pendingAnchorUncertainty =
    typeof pendingAnchor?.uncertaintyAtPoint === 'number' &&
    Number.isFinite(pendingAnchor.uncertaintyAtPoint)
      ? pendingAnchor.uncertaintyAtPoint.toFixed(4)
      : '-'
  const pendingAnchorRadius =
    typeof pendingAnchor?.radius === 'number' ? pendingAnchor.radius.toFixed(1) : '-'

  const handleRadiusChange = (nextRadius: number) => {
    setPendingInteraction((prev) => {
      if (!prev?.anchor) {
        return prev
      }
      return {
        ...prev,
        anchor: {
          ...prev.anchor,
          radius: nextRadius,
        },
      }
    })
  }

  const handleSubmitAnchor = () => {
    if (!pendingAnchor) {
      return
    }
    const payload = {
      caseId,
      resultVersion,
      interactionMode: 'click' as const,
      semanticMode,
      anchor: pendingAnchor,
    }
    console.log('[Click v1.1] Submit Anchor payload', payload)
    setSubmitMessage('Anchor payload logged locally (no backend submit in v1.1).')
  }

  return (
    <div ref={workspaceRef} className="workspace">
      <aside className="workspace__panel workspace__panel--left">
        <h2>Control Panel</h2>
        {loading && <p>Loading...</p>}
        {error && <p>{error}</p>}
        <section className="panel-section">
          <h3>Cases</h3>
          {cases.length === 0 ? (
            <p>No cases loaded.</p>
          ) : (
            <div className="control-group__options">
              {cases.map((item) => {
                const active = item.case_id === currentCaseId
                return (
                  <button
                    key={item.case_id}
                    type="button"
                    className={active ? 'is-active' : ''}
                    onClick={() => handleCaseSelect(item)}
                  >
                    {item.name || item.case_id}
                  </button>
                )
              })}
            </div>
          )}
        </section>
        <DisplayControlPanel
          colorMode={colorMode}
          hasUncertainty={hasUncertainty}
          threshold={threshold}
          onColorModeChange={setColorMode}
          onThresholdChange={setThreshold}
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
        <section className="panel-section">
          <h3>Case Info</h3>
          <p>Case ID: {currentMeta?.case_id ?? currentCaseId ?? '-'}</p>
          <p>Name: {currentMeta?.name ?? '-'}</p>
          <p>Type: {currentMeta?.type ?? '-'}</p>
          <p>Description: {currentMeta?.description ?? '-'}</p>
        </section>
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
        <div className="main-context">
          <section className="main-context__card">
            <h3 className="main-context__title">Result Context</h3>
            <div className="main-context__row">
              <span>Result version</span>
              <strong>{resultVersion}</strong>
            </div>
            <div className="main-context__row">
              <span>Uncertainty available</span>
              <strong>{hasUncertainty ? 'Yes' : 'No'}</strong>
            </div>
            <div className="main-context__row">
              <span>Current color mode</span>
              <strong>{currentColorModeLabel}</strong>
            </div>
            <div className="main-context__row">
              <span>Scalar fields</span>
              <span>
                {metaScalarFields.length > 0
                  ? metaScalarFields.join(', ')
                  : pointCloud?.uncertainty
                    ? 'uncertainty'
                    : '-'}
              </span>
            </div>
          </section>
          <section className="main-context__card">
            <h3 className="main-context__title">Interaction Context</h3>
            <div className="main-context__row">
              <span>Interaction mode</span>
              <strong>{interactionMode}</strong>
            </div>
            <div className="main-context__row">
              <span>Semantic mode</span>
              <span>{semanticMode}</span>
            </div>
            <div className="main-context__row">
              <span>Pending anchor</span>
              <span>{pendingInteraction?.anchor ? 'Yes' : 'None'}</span>
            </div>
            <div className="main-context__row">
              <span>Anchor ready</span>
              <strong>{pendingAnchor ? 'Yes' : 'No'}</strong>
            </div>
            <div className="main-context__row">
              <span>World point</span>
              <span>{pendingAnchorWorldPoint}</span>
            </div>
            <div className="main-context__row">
              <span>Nearest point index</span>
              <span>{pendingAnchor?.nearestPointIndex ?? '-'}</span>
            </div>
            <div className="main-context__row">
              <span>Uncertainty at point</span>
              <span>{pendingAnchorUncertainty}</span>
            </div>
            <div className="main-context__row">
              <span>Radius</span>
              <span>{pendingAnchorRadius}</span>
            </div>
            <div className="main-context__row">
              <span>Radius control</span>
              <span>{pendingAnchor ? pendingAnchorRadius : '-'}</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={5}
              step={0.1}
              value={pendingAnchor?.radius ?? 1.5}
              onChange={(event) => handleRadiusChange(Number(event.target.value))}
              disabled={!pendingAnchor}
              aria-label="Anchor radius"
            />
            <button
              type="button"
              onClick={handleSubmitAnchor}
              disabled={!pendingAnchor}
              title={!pendingAnchor ? 'Pick an anchor point first' : 'Submit current anchor'}
            >
              Submit Anchor
            </button>
            <p>{submitMessage ?? 'Click picks a point; Submit Anchor is the submit action.'}</p>
            <div className="main-context__row">
              <span>Records count</span>
              <span>{interactionRecords.length}</span>
            </div>
          </section>
        </div>
        {loading && <p>Loading...</p>}
        {error && <p>{error}</p>}
        {!loading && !error && pointCloud && (
          <PointCloudViewer
            ref={viewerRef}
            points={pointCloud.points}
            count={pointCloud.count}
            uncertainty={pointCloud.uncertainty}
            colorMode={colorMode}
            threshold={threshold}
            interactionMode={interactionMode}
            selectedAnchor={pendingInteraction?.anchor ?? null}
            onAnchorPick={handleAnchorPick}
            caseId={caseId}
            totalCasesCount={totalCasesCount}
            workspaceRenderCount={renderCount}
            onBounds={setViewerBounds}
            workspaceHeight={layoutInfo.workspaceHeight}
            mainHeight={layoutInfo.mainHeight}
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
        <UncertaintySummaryPanel
          hasUncertainty={hasUncertainty}
          minUncertainty={pointCloud?.uncertaintyMin ?? null}
          maxUncertainty={pointCloud?.uncertaintyMax ?? null}
          meanUncertainty={pointCloud?.uncertaintyMean ?? null}
          currentColorMode={currentColorModeLabel}
          threshold={threshold}
          highRiskPointCount={highRiskStats.count}
          highRiskRatio={highRiskStats.ratio}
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
