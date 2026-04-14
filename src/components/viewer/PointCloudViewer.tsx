// 点云视图组件
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import type { ThreeEvent } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { Camera } from 'three'
import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { SpatialAnchor, InteractionMode } from '../../types/interaction'

// 是否启用诊断模式：冻结相机与渲染节奏，便于排查问题
const DIAGNOSTIC_MODE = true
// 是否启用 OrbitControls：恢复最基础观察交互
const ENABLE_CONTROLS = true
// 是否允许旋转：验证模型能否稳定绕目标点观察
const ENABLE_ROTATE = true
// 是否允许平移：验证视图平移是否稳定
const ENABLE_PAN = true
// 是否允许缩放：恢复缩放能力并观察稳定性
const ENABLE_ZOOM = true
// 是否回传 onBounds：排查父组件 setState 是否引发重渲染
const ENABLE_ON_BOUNDS = !DIAGNOSTIC_MODE
// 是否自动相机适配：排查相机 fit 是否引起画面变化
const ENABLE_AUTO_FIT = !DIAGNOSTIC_MODE

// 点云包围盒信息
export type PointCloudBounds = {
  minX: number
  maxX: number
  minY: number
  maxY: number
  minZ: number
  maxZ: number
  center: { x: number; y: number; z: number }
  sizeX: number
  sizeY: number
  sizeZ: number
  maxDimension: number
  centered: boolean
  cameraDistance: number
}

type PointCloudViewerProps = {
  points: Float32Array
  count: number
  uncertainty?: Float32Array
  colorMode?: 'geometry' | 'uncertainty'
  threshold?: number
  interactionMode?: InteractionMode
  selectedAnchor?: SpatialAnchor | null
  onAnchorPick?: (anchor: SpatialAnchor) => void
  onBounds?: (bounds: PointCloudBounds) => void
  caseId?: string
  totalCasesCount?: number
  workspaceRenderCount?: number
  workspaceHeight?: number
  mainHeight?: number
}

export type PointCloudViewerHandle = {
  resetView: () => void
  fitAll: () => void
}

type CameraState = {
  x: number
  y: number
  z: number
  distance: number
}

function CanvasSizeTracker({
  onSize,
}: {
  onSize: (size: { width: number; height: number }) => void
}) {
  const { size } = useThree()
  useEffect(() => {
    onSize({ width: Math.round(size.width), height: Math.round(size.height) })
  }, [onSize, size.width, size.height])
  return null
}

function CameraStateTracker({
  onChange,
  controlsRef,
}: {
  onChange: (state: CameraState) => void
  controlsRef: React.RefObject<OrbitControlsImpl | null>
}) {
  const { camera } = useThree()
  useFrame(() => {
    const pos = camera.position
    const target = controlsRef.current?.target
    const distance = target ? pos.distanceTo(target) : pos.length()
    onChange({ x: pos.x, y: pos.y, z: pos.z, distance })
  })
  return null
}

function CameraBinder({
  onReady,
}: {
  onReady: (camera: Camera, invalidate: () => void) => void
}) {
  const { camera, invalidate } = useThree()
  useEffect(() => {
    onReady(camera, invalidate)
  }, [camera, invalidate, onReady])
  return null
}

const PointCloudViewer = forwardRef<PointCloudViewerHandle, PointCloudViewerProps>(
  function PointCloudViewer(
    {
  points,
  count,
  uncertainty,
  colorMode = 'geometry',
  threshold = 0.7,
  interactionMode = 'click',
  selectedAnchor = null,
  onAnchorPick,
  onBounds,
  caseId,
  totalCasesCount,
  workspaceRenderCount,
  workspaceHeight,
  mainHeight,
    }: PointCloudViewerProps,
    ref,
  ) {
  const renderCountRef = useRef(0)
  renderCountRef.current += 1
  const renderCount = renderCountRef.current
  console.count('PointCloudViewer render')
  const viewerRef = useRef<HTMLDivElement | null>(null)
  const controlsRef = useRef<OrbitControlsImpl | null>(null)
  const cameraRef = useRef<Camera | null>(null)
  const invalidateRef = useRef<(() => void) | null>(null)
  const basePositions = useMemo(() => {
    const expectedLength = Math.min(points.length, count * 3)
    return points.length === expectedLength ? points : points.slice(0, expectedLength)
  }, [points, count])

  const bounds = useMemo<PointCloudBounds>(() => {
    let minX = Number.POSITIVE_INFINITY
    let minY = Number.POSITIVE_INFINITY
    let minZ = Number.POSITIVE_INFINITY
    let maxX = Number.NEGATIVE_INFINITY
    let maxY = Number.NEGATIVE_INFINITY
    let maxZ = Number.NEGATIVE_INFINITY

    for (let i = 0; i < basePositions.length; i += 3) {
      const x = basePositions[i]
      const y = basePositions[i + 1]
      const z = basePositions[i + 2]
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        continue
      }
      minX = Math.min(minX, x)
      minY = Math.min(minY, y)
      minZ = Math.min(minZ, z)
      maxX = Math.max(maxX, x)
      maxY = Math.max(maxY, y)
      maxZ = Math.max(maxZ, z)
    }

    if (!Number.isFinite(minX)) {
      minX = 0
      minY = 0
      minZ = 0
      maxX = 0
      maxY = 0
      maxZ = 0
    }

    const center = {
      x: (minX + maxX) / 2,
      y: (minY + maxY) / 2,
      z: (minZ + maxZ) / 2,
    }
    const sizeX = maxX - minX
    const sizeY = maxY - minY
    const sizeZ = maxZ - minZ
    const maxDimension = Math.max(sizeX, sizeY, sizeZ, 1)
    const radius = maxDimension / 2
    const fov = (50 * Math.PI) / 180
    const cameraDistance = (radius / Math.sin(fov / 2)) * 1.2

    return {
      minX,
      maxX,
      minY,
      maxY,
      minZ,
      maxZ,
      center,
      sizeX,
      sizeY,
      sizeZ,
      maxDimension,
      centered: true,
      cameraDistance,
    }
  }, [basePositions])

  const centeredPositions = useMemo(() => {
    const shifted = new Float32Array(basePositions.length)
    for (let i = 0; i < basePositions.length; i += 3) {
      shifted[i] = basePositions[i] - bounds.center.x
      shifted[i + 1] = basePositions[i + 1] - bounds.center.y
      shifted[i + 2] = basePositions[i + 2] - bounds.center.z
    }
    return shifted
  }, [basePositions, bounds.center.x, bounds.center.y, bounds.center.z])

  const positionsCount = Math.floor(centeredPositions.length / 3)

  const effectiveColorMode =
    colorMode === 'uncertainty' &&
    uncertainty &&
    positionsCount > 0 &&
    uncertainty.length >= positionsCount
      ? 'uncertainty'
      : 'geometry'

  const uncertaintyStats = useMemo(() => {
    if (effectiveColorMode !== 'uncertainty' || !uncertainty) {
      return null
    }

    let rawMin = Number.POSITIVE_INFINITY
    let rawMax = Number.NEGATIVE_INFINITY
    const values: number[] = []
    for (let i = 0; i < count; i += 1) {
      const value = uncertainty[i]
      if (!Number.isFinite(value)) continue
      rawMin = Math.min(rawMin, value)
      rawMax = Math.max(rawMax, value)
      values.push(value)
    }

    if (values.length === 0) {
      return {
        rawMin: 0,
        rawMax: 0,
        clipMin: 0,
        clipMax: 0,
        p05: 0,
        p95: 0,
      }
    }

    values.sort((a, b) => a - b)
    const p = (percent: number) => {
      const idx = Math.min(
        values.length - 1,
        Math.max(0, Math.floor((values.length - 1) * percent)),
      )
      return values[idx]
    }

    const p05 = p(0.05)
    const p95 = p(0.95)
    const clipMin = Number.isFinite(p05) ? p05 : values[0]
    const clipMax = Number.isFinite(p95) ? p95 : values[values.length - 1]

    return {
      rawMin: Number.isFinite(rawMin) ? rawMin : clipMin,
      rawMax: Number.isFinite(rawMax) ? rawMax : clipMax,
      clipMin,
      clipMax,
      p05,
      p95,
    }
  }, [count, effectiveColorMode, uncertainty])

  const uncertaintyRenderData = useMemo(() => {
    if (effectiveColorMode !== 'uncertainty' || !uncertainty || !uncertaintyStats) {
      return null
    }

    const { clipMin, clipMax } = uncertaintyStats
    const denom = clipMax - clipMin
    const allColors = new Float32Array(positionsCount * 3)
    const highPositions: number[] = []
    const highColors: number[] = []
    const lowPositions: number[] = []
    const lowColors: number[] = []

    const lerp = (a: number, b: number, t: number) => a + (b - a) * t
    const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

    // Fixed 5-anchor colormap (low -> high):
    // '#60a5fa' -> '#22d3ee' -> '#fde047' -> '#fb923c' -> '#ef4444'
    const anchors = [
      { t: 0.0, r: 0x60 / 255, g: 0xa5 / 255, b: 0xfa / 255 },
      { t: 0.25, r: 0x22 / 255, g: 0xd3 / 255, b: 0xee / 255 },
      { t: 0.5, r: 0xfd / 255, g: 0xe0 / 255, b: 0x47 / 255 },
      { t: 0.75, r: 0xfb / 255, g: 0x92 / 255, b: 0x3c / 255 },
      { t: 1.0, r: 0xef / 255, g: 0x44 / 255, b: 0x44 / 255 },
    ]

    const sampleColor = (t: number) => {
      const u = clamp01(t)
      const last = anchors.length - 1
      for (let i = 0; i < last; i += 1) {
        const a = anchors[i]
        const b = anchors[i + 1]
        if (u >= a.t && u <= b.t) {
          const span = b.t - a.t || 1
          const s = (u - a.t) / span
          return {
            r: lerp(a.r, b.r, s),
            g: lerp(a.g, b.g, s),
            b: lerp(a.b, b.b, s),
          }
        }
      }
      return anchors[last]
    }

    for (let i = 0; i < positionsCount; i += 1) {
      const value = uncertainty[i]
      // Fixed normalization:
      // t = clamp((u - p05) / (p95 - p05), 0, 1)
      const t =
        denom > 1e-12 && Number.isFinite(value) ? (value - clipMin) / denom : 0
      // Fixed shaping:
      // t2 = Math.pow(t, 0.85)
      const t2 = Math.pow(clamp01(t), 0.85)
      const c = sampleColor(t2)
      const base = i * 3
      const x = centeredPositions[base]
      const y = centeredPositions[base + 1]
      const z = centeredPositions[base + 2]

      allColors[base] = c.r
      allColors[base + 1] = c.g
      allColors[base + 2] = c.b

      if (t2 >= threshold) {
        highPositions.push(x, y, z)
        highColors.push(c.r, c.g, c.b)
      } else {
        const fadeMix = 0.45
        lowPositions.push(x, y, z)
        lowColors.push(
          lerp(c.r, 1, fadeMix),
          lerp(c.g, 1, fadeMix),
          lerp(c.b, 1, fadeMix),
        )
      }
    }

    return {
      allColors,
      highPositions: new Float32Array(highPositions),
      highColors: new Float32Array(highColors),
      lowPositions: new Float32Array(lowPositions),
      lowColors: new Float32Array(lowColors),
      highCount: Math.floor(highPositions.length / 3),
      lowCount: Math.floor(lowPositions.length / 3),
    }
  }, [
    centeredPositions,
    count,
    effectiveColorMode,
    positionsCount,
    threshold,
    uncertainty,
    uncertaintyStats,
  ])

  // In `frameloop="demand"` mode, ensure we draw at least one frame after switching
  // color mode or re-generating per-point colors, otherwise the canvas can appear
  // "stuck" on the previous render.
  useEffect(() => {
    invalidateRef.current?.()
  }, [effectiveColorMode, uncertaintyRenderData])

  const geometryPointAppearance = useMemo(() => {
    return {
      size: 2.2,
      color: '#7dd3fc',
      transparent: false,
      opacity: 1,
    }
  }, [])

  const uncertaintyPointAppearance = useMemo(() => {
    if (effectiveColorMode === 'uncertainty') {
      return {
        highRiskSize: 2.6,
        highRiskOpacity: 0.96,
        lowRiskSize: 2.2,
        lowRiskOpacity: 0.45,
      }
    }
    return {
      highRiskSize: 2.6,
      highRiskOpacity: 0.96,
      lowRiskSize: 2.2,
      lowRiskOpacity: 0.45,
    }
  }, [effectiveColorMode])

  const pointAppearance = useMemo(() => {
    if (effectiveColorMode === 'uncertainty') {
      return {
        size: uncertaintyPointAppearance.highRiskSize,
        color: '#ffffff',
        transparent: true,
        opacity: uncertaintyPointAppearance.highRiskOpacity,
      }
    }
    return geometryPointAppearance
  }, [effectiveColorMode, geometryPointAppearance, uncertaintyPointAppearance])

  const backgroundColor = useMemo(() => {
    if (effectiveColorMode === 'uncertainty') {
      return '#05070b'
    }
    return '#05070b'
  }, [effectiveColorMode])

  const vertexColorsEnabled =
    effectiveColorMode === 'uncertainty' && Boolean(uncertaintyRenderData)

  const axisSize = bounds.maxDimension * 0.6
  const stableCameraDistanceRef = useRef<number | null>(null)
  if (stableCameraDistanceRef.current === null) {
    stableCameraDistanceRef.current = bounds.cameraDistance
  }
  const autoCameraDistance = stableCameraDistanceRef.current
  const autoCameraPosition = [
    autoCameraDistance * 0.6,
    autoCameraDistance * 0.4,
    autoCameraDistance,
  ] as const
  const fixedCameraPosition = [2, 2, 6] as const
  const cameraPosition = ENABLE_AUTO_FIT ? autoCameraPosition : fixedCameraPosition
  const cameraDistance = ENABLE_AUTO_FIT
    ? autoCameraDistance
    : Math.sqrt(
        fixedCameraPosition[0] ** 2 +
          fixedCameraPosition[1] ** 2 +
          fixedCameraPosition[2] ** 2,
      )
  const minDistance = cameraDistance * 0.6
  const maxDistance = cameraDistance * 6
  const frameloopMode = DIAGNOSTIC_MODE ? 'demand' : 'always'
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 })
  const [viewerHeight, setViewerHeight] = useState(0)
  const [currentCamera, setCurrentCamera] = useState<CameraState>({
    x: cameraPosition[0],
    y: cameraPosition[1],
    z: cameraPosition[2],
    distance: cameraDistance,
  })
  const lastCameraRef = useRef<CameraState>(currentCamera)

  useEffect(() => {
    if (ENABLE_ON_BOUNDS && onBounds) {
      onBounds({
        ...bounds,
        cameraDistance,
      })
    }
    console.log('viewer bounds', bounds)
    console.log('viewer cameraDistance', cameraDistance)
  }, [bounds, cameraDistance, onBounds])

  const handleCameraChange = (next: CameraState) => {
    const last = lastCameraRef.current
    const delta =
      Math.abs(next.x - last.x) +
      Math.abs(next.y - last.y) +
      Math.abs(next.z - last.z) +
      Math.abs(next.distance - last.distance)
    if (delta < 0.001) {
      return
    }
    lastCameraRef.current = next
    setCurrentCamera(next)
  }

  const handleCameraReady = useCallback((camera: Camera, invalidate: () => void) => {
    cameraRef.current = camera
    invalidateRef.current = invalidate
  }, [])

  const handlePickPoint = useCallback(
    (event: ThreeEvent<MouseEvent>) => {
      if (interactionMode !== 'click' || !onAnchorPick) {
        return
      }
      const pickedIndex = event.index
      if (typeof pickedIndex !== 'number' || pickedIndex < 0 || pickedIndex >= positionsCount) {
        return
      }

      const base = pickedIndex * 3
      const worldPoint: [number, number, number] = [
        basePositions[base],
        basePositions[base + 1],
        basePositions[base + 2],
      ]
      const pointUncertainty = uncertainty?.[pickedIndex]
      const uncertaintyAtPoint = Number.isFinite(pointUncertainty)
        ? pointUncertainty
        : undefined

      onAnchorPick({
        worldPoint,
        nearestPointIndex: pickedIndex,
        uncertaintyAtPoint,
        radius: 1.5,
      })
      event.stopPropagation()
      invalidateRef.current?.()
    },
    [basePositions, interactionMode, onAnchorPick, positionsCount, uncertainty],
  )

  const applyView = (position: readonly [number, number, number]) => {
    const camera = cameraRef.current
    if (!camera) {
      return
    }
    camera.position.set(position[0], position[1], position[2])
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0)
      controlsRef.current.update()
    }
    invalidateRef.current?.()
  }

  useEffect(() => {
    if (!ref) {
      return
    }
    const api: PointCloudViewerHandle = {
      resetView: () => applyView(cameraPosition),
      fitAll: () => applyView(autoCameraPosition),
    }
    if (typeof ref === 'function') {
      ref(api)
    } else {
      ref.current = api
    }
  }, [autoCameraPosition, cameraPosition, ref])

  const selectedPointPosition = useMemo(() => {
    if (!selectedAnchor) {
      return null
    }

    const idx = selectedAnchor.nearestPointIndex
    if (typeof idx === 'number' && idx >= 0 && idx < positionsCount) {
      const base = idx * 3
      return new Float32Array([
        centeredPositions[base],
        centeredPositions[base + 1],
        centeredPositions[base + 2],
      ])
    }

    const worldPoint = selectedAnchor.worldPoint
    if (!worldPoint) {
      return null
    }
    return new Float32Array([
      worldPoint[0] - bounds.center.x,
      worldPoint[1] - bounds.center.y,
      worldPoint[2] - bounds.center.z,
    ])
  }, [bounds.center.x, bounds.center.y, bounds.center.z, centeredPositions, positionsCount, selectedAnchor])

  const radiusHighlightedPositions = useMemo(() => {
    if (!selectedAnchor?.worldPoint || positionsCount <= 0) {
      return null
    }

    const radius =
      typeof selectedAnchor.radius === 'number' && Number.isFinite(selectedAnchor.radius)
        ? selectedAnchor.radius
        : 1.5
    if (radius <= 0) {
      return null
    }

    const [cx, cy, cz] = selectedAnchor.worldPoint
    const radiusSquared = radius * radius
    const highlighted: number[] = []

    for (let i = 0; i < positionsCount; i += 1) {
      const base = i * 3
      const x = basePositions[base]
      const y = basePositions[base + 1]
      const z = basePositions[base + 2]
      const dx = x - cx
      const dy = y - cy
      const dz = z - cz
      if (dx * dx + dy * dy + dz * dz <= radiusSquared) {
        highlighted.push(
          centeredPositions[base],
          centeredPositions[base + 1],
          centeredPositions[base + 2],
        )
      }
    }

    return new Float32Array(highlighted)
  }, [basePositions, centeredPositions, positionsCount, selectedAnchor])

  useEffect(() => {
    const viewerElement = viewerRef.current
    if (!viewerElement || typeof ResizeObserver === 'undefined') {
      return
    }

    const updateViewerHeight = () => {
      setViewerHeight(Math.round(viewerElement.clientHeight))
    }

    updateViewerHeight()

    const observer = new ResizeObserver(() => {
      updateViewerHeight()
    })

    observer.observe(viewerElement)

    return () => {
      observer.disconnect()
    }
  }, [])

  const debugFields = [
    // Workspace 渲染次数：排查父组件重渲染
    { label: 'Workspace renders', value: workspaceRenderCount ?? 0 },
    // 工作区高度：排查外层布局是否在涨高
    { label: 'Workspace height', value: workspaceHeight ?? 0 },
    // Main View 高度：排查主区域是否被内容不断撑高
    { label: 'Main View height', value: mainHeight ?? 0 },
    // Viewer 渲染次数：排查 Viewer 内部重渲染
    { label: 'PointCloudViewer renders', value: renderCount },
    // Viewer 容器高度：排查 point-cloud-viewer 是否自增长
    { label: 'Viewer height', value: viewerHeight },
    // 当前案例：排查数据来源是否切换
    { label: 'Case ID', value: caseId ?? '-' },
    // 案例数量：确认列表是否加载完整
    { label: 'Total cases', value: totalCasesCount ?? 0 },
    // 点数量：确认点云是否加载完整
    { label: 'Point count', value: count },
    { label: 'Positions count', value: positionsCount },
    // BBox 尺寸：判断点云整体尺度
    {
      label: 'BBox size',
      value: `${bounds.sizeX.toFixed(2)} / ${bounds.sizeY.toFixed(2)} / ${bounds.sizeZ.toFixed(2)}`,
    },
    // 最大尺度：用于观察是否存在尺寸漂移
    { label: 'Max dimension', value: bounds.maxDimension.toFixed(2) },
    // 中心点：用于验证居中是否稳定
    {
      label: 'Center',
      value: `${bounds.center.x.toFixed(2)}, ${bounds.center.y.toFixed(2)}, ${bounds.center.z.toFixed(2)}`,
    },
    // 初始相机位置：静态基准
    {
      label: 'Initial camera pos',
      value: `${cameraPosition[0].toFixed(2)}, ${cameraPosition[1].toFixed(2)}, ${cameraPosition[2].toFixed(2)}`,
    },
    // 初始相机距离：静态基准
    { label: 'Initial camera distance', value: cameraDistance.toFixed(2) },
    // 实时相机位置：缩放/旋转会变化
    {
      label: 'Current camera pos',
      value: `${currentCamera.x.toFixed(2)}, ${currentCamera.y.toFixed(2)}, ${currentCamera.z.toFixed(2)}`,
    },
    // 实时相机距离：缩放会变化
    { label: 'Current distance', value: currentCamera.distance.toFixed(2) },
    // 画布尺寸：排查容器尺寸抖动
    { label: 'Canvas', value: `${canvasSize.width} x ${canvasSize.height}` },
    // OrbitControls 开关：排查交互控制影响
    { label: 'OrbitControls', value: ENABLE_CONTROLS ? 'On' : 'Off' },
    // 控制器类型：固定为 OrbitControls
    { label: 'Controls type', value: 'OrbitControls' },
    // 稳定总览模式：限制为稳定观察
    { label: 'Stable overview mode', value: 'On' },
    // 自由检查模式：不启用自由翻滚
    { label: 'Free inspect mode', value: 'Off' },
    // 自由滚转：OrbitControls 不支持自由 roll
    { label: 'Free roll', value: 'Off' },
    // 旋转开关：验证是否恢复基础旋转观察
    { label: 'Rotate', value: ENABLE_ROTATE ? 'On' : 'Off' },
    // 平移开关：验证是否恢复基础平移观察
    { label: 'Pan', value: ENABLE_PAN ? 'On' : 'Off' },
    // 缩放开关：排查缩放是否导致放大
    { label: 'Zoom', value: ENABLE_ZOOM ? 'On' : 'Off' },
    // 缩放最小距离：限制过度靠近导致放大失控
    { label: 'minDistance', value: minDistance.toFixed(2) },
    // 缩放最大距离：限制过度远离导致观察失控
    { label: 'maxDistance', value: maxDistance.toFixed(2) },
    // onBounds 开关：排查父组件 setState 影响
    { label: 'onBounds', value: ENABLE_ON_BOUNDS ? 'On' : 'Off' },
    // 自动相机适配：排查 fit 逻辑影响
    { label: 'Auto fit', value: ENABLE_AUTO_FIT ? 'On' : 'Off' },
    // 诊断模式：当前是否处于稳定化诊断
    { label: 'Diagnostic mode', value: DIAGNOSTIC_MODE ? 'On' : 'Off' },
    // 帧循环模式：观察是否持续渲染
    { label: 'Frameloop', value: frameloopMode },
    { label: 'Requested color mode', value: colorMode },
    { label: 'Effective color mode', value: effectiveColorMode },
    { label: 'Background color', value: backgroundColor },
    { label: 'Point color', value: pointAppearance.color },
    { label: 'Point size', value: pointAppearance.size },
    { label: 'Point transparent', value: pointAppearance.transparent ? 'Yes' : 'No' },
    { label: 'Point opacity', value: pointAppearance.opacity },
    { label: 'Material vertexColors', value: vertexColorsEnabled ? 'On' : 'Off' },
    { label: 'Interaction mode', value: interactionMode },
    { label: 'Anchor selected', value: selectedAnchor ? 'Yes' : 'No' },
    { label: 'Selected index', value: selectedAnchor?.nearestPointIndex ?? '-' },
    { label: 'Selected radius', value: selectedAnchor?.radius?.toFixed(1) ?? '-' },
    {
      label: 'Radius highlighted count',
      value: radiusHighlightedPositions
        ? Math.floor(radiusHighlightedPositions.length / 3)
        : 0,
    },
    { label: 'Threshold', value: threshold.toFixed(2) },
    { label: 'Has uncertainty array', value: uncertainty ? 'Yes' : 'No' },
    { label: 'Uncertainty length', value: uncertainty?.length ?? 0 },
    {
      label: 'Has per-point colors',
      value: uncertaintyRenderData?.allColors ? 'Yes' : 'No',
    },
    { label: 'Color attribute length', value: uncertaintyRenderData?.allColors.length ?? 0 },
    {
      label: 'Color attribute count',
      value: uncertaintyRenderData?.allColors
        ? Math.floor(uncertaintyRenderData.allColors.length / 3)
        : 0,
    },
    { label: 'High-risk points', value: uncertaintyRenderData?.highCount ?? 0 },
    { label: 'Low-risk points', value: uncertaintyRenderData?.lowCount ?? 0 },
    {
      label: 'Uncertainty clip',
      value: uncertaintyStats
        ? `${uncertaintyStats.clipMin.toFixed(4)} → ${uncertaintyStats.clipMax.toFixed(4)} (p05/p95)`
        : '-',
    },
    {
      label: 'Color[0]',
      value: uncertaintyRenderData?.allColors
        ? `${uncertaintyRenderData.allColors[0].toFixed(3)}, ${uncertaintyRenderData.allColors[1].toFixed(3)}, ${uncertaintyRenderData.allColors[2].toFixed(3)}`
        : '-',
    },
  ]

  return (
    <div ref={viewerRef} className="point-cloud-viewer">
      <Canvas
        frameloop={frameloopMode}
        camera={{
          position: cameraPosition,
          fov: 50,
          near: Math.max(cameraDistance / 1000, 0.01),
          far: cameraDistance * 10,
        }}
      >
        <CanvasSizeTracker onSize={setCanvasSize} />
        <CameraBinder onReady={handleCameraReady} />
        <CameraStateTracker onChange={handleCameraChange} controlsRef={controlsRef} />
        <color attach="background" args={[backgroundColor]} />
        <axesHelper args={[axisSize]} />
        <points onClick={handlePickPoint}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[centeredPositions, 3]}
            />
          </bufferGeometry>
          <pointsMaterial
            key="pickLayer"
            size={6}
            sizeAttenuation={false}
            color="#ffffff"
            transparent
            opacity={0}
            depthWrite={false}
          />
        </points>
        {effectiveColorMode === 'uncertainty' && uncertaintyRenderData ? (
          <>
            <points>
              <bufferGeometry>
                <bufferAttribute
                  attach="attributes-position"
                  args={[uncertaintyRenderData.lowPositions, 3]}
                />
                <bufferAttribute
                  attach="attributes-color"
                  args={[uncertaintyRenderData.lowColors, 3]}
                />
              </bufferGeometry>
              <pointsMaterial
                key="lowRisk"
                size={uncertaintyPointAppearance.lowRiskSize}
                sizeAttenuation={false}
                color="#ffffff"
                vertexColors
                transparent
                opacity={uncertaintyPointAppearance.lowRiskOpacity}
                depthWrite={false}
              />
            </points>
            <points>
              <bufferGeometry>
                <bufferAttribute
                  attach="attributes-position"
                  args={[uncertaintyRenderData.highPositions, 3]}
                />
                <bufferAttribute
                  attach="attributes-color"
                  args={[uncertaintyRenderData.highColors, 3]}
                />
              </bufferGeometry>
              <pointsMaterial
                key="highRisk"
                size={uncertaintyPointAppearance.highRiskSize}
                sizeAttenuation={false}
                color="#ffffff"
                vertexColors
                transparent
                opacity={uncertaintyPointAppearance.highRiskOpacity}
                depthWrite={false}
              />
            </points>
          </>
        ) : (
          <points>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                args={[centeredPositions, 3]}
              />
            </bufferGeometry>
            <pointsMaterial
              key={vertexColorsEnabled ? 'vertexColors' : 'solidColor'}
              size={pointAppearance.size}
              sizeAttenuation={false}
              color={pointAppearance.color}
              vertexColors={false}
              transparent={pointAppearance.transparent}
              opacity={pointAppearance.opacity}
            />
          </points>
        )}
        {selectedPointPosition && (
          <points>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                args={[radiusHighlightedPositions ?? new Float32Array(), 3]}
              />
            </bufferGeometry>
            <pointsMaterial
              key="radiusHighlightedPoints"
              size={3}
              sizeAttenuation={false}
              color="#ffffff"
              transparent
              opacity={0.72}
              depthWrite={false}
            />
          </points>
        )}
        {selectedPointPosition && (
          <points>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                args={[selectedPointPosition, 3]}
              />
            </bufferGeometry>
            <pointsMaterial
              key="selectedPoint"
              size={4}
              sizeAttenuation={false}
              color="#ffffff"
              transparent={false}
              opacity={1}
              depthWrite={false}
              depthTest={false}
            />
          </points>
        )}
        {ENABLE_CONTROLS && (
          <OrbitControls
            ref={controlsRef}
            makeDefault
            target={[0, 0, 0]}
            enableRotate={ENABLE_ROTATE}
            enablePan={ENABLE_PAN}
            enableZoom={ENABLE_ZOOM}
            minDistance={minDistance}
            maxDistance={maxDistance}
            enableDamping={false}
            autoRotate={false}
          />
        )}
      </Canvas>
      <div
        style={{
          position: 'absolute',
          top: 8,
          right: 8,
          padding: '8px 10px',
          background: 'rgba(17, 24, 39, 0.8)',
          color: '#e5e7eb',
          fontSize: 12,
          lineHeight: 1.4,
          borderRadius: 6,
          pointerEvents: 'none',
          textAlign: 'left',
          maxWidth: 320,
          whiteSpace: 'pre-wrap',
        }}
      >
        {debugFields.map((field) => (
          <div key={field.label}>
            {field.label}: {field.value}
          </div>
        ))}
      </div>
    </div>
  )
  },
)

PointCloudViewer.displayName = 'PointCloudViewer'

export default PointCloudViewer
