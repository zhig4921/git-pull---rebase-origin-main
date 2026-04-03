// 点云视图组件
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { Camera } from 'three'
import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from 'react'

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
  onBounds?: (bounds: PointCloudBounds) => void
  caseId?: string
  totalCasesCount?: number
  workspaceRenderCount?: number
  workspaceHeight?: number
  mainHeight?: number
  /** 预留：当前选中的牙位 ID，未来用于分牙高亮 */
  selectedToothId?: string
  /** 预留：高亮模式；当前仅占位，不改变点云 */
  highlightMode?: 'none' | 'placeholder'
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
  onBounds,
  caseId,
  totalCasesCount,
  workspaceRenderCount,
  workspaceHeight,
  mainHeight,
  selectedToothId,
  highlightMode = 'none',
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
    // 预留：选中牙位（未来由分牙结果驱动高亮）
    { label: 'Selected tooth (viewer)', value: selectedToothId ?? '-' },
    // 预留：高亮模式（placeholder 表示仅占位，无真实着色）
    { label: 'Highlight mode', value: highlightMode },
    // 说明：牙位联动仍为占位，未来将替换为真实分牙高亮
    { label: 'Tooth highlight', value: 'placeholder (no mesh change)' },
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
        <color attach="background" args={['#111827']} />
        <axesHelper args={[axisSize]} />
        <points>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[centeredPositions, 3]}
            />
          </bufferGeometry>
          <pointsMaterial
            size={2}
            sizeAttenuation={false}
            color="#60a5fa"
          />
        </points>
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
        <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #374151' }}>
          Tooth-level link: placeholder only — real highlight will use segmentation.
        </div>
      </div>
    </div>
  )
  },
)

PointCloudViewer.displayName = 'PointCloudViewer'

export default PointCloudViewer
