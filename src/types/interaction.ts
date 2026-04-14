/**
 * 交互协议相关类型
 *
 * ## 设计原则（对齐《点级不确定性与交互锚点策略 v0.2》）
 * - 显示层使用 pointIndex（当前帧辅助索引）
 * - 协议层使用 SpatialAnchor（空间锚点）
 * - 前后端交互不以稳定 point id 为核心
 *
 * ## 后端 refinement 的核心输入
 * 1. current result version — 当前结果版本标识
 * 2. current result — 当前完整结果文件（或引用路径）
 * 3. SpatialAnchor — 用户操作的空间锚点
 * 4. semantic — 交互语义（expand / shrink / refine）
 *
 * 后端理解方式：以当前完整结果为基底 → 找到 worldPoint 附近局部区域
 * → 根据 semantic 做 refinement → 输出新版本结果
 *
 * ## 当前阶段说明
 * - 当前不实现真实 click / stroke picking
 * - 当前不实现后端提交
 * - 以下类型仅做结构预留，为未来交互层接入做准备
 */

// ─── 共享枚举类型 ────────────────────────────────────────────

/** 交互语义模式：描述用户的交互意图 */
export type SemanticMode = 'expand_boundary' | 'shrink_boundary' | 'refine_region'

/** 交互操作模式：click 依赖单点锚点，stroke 记录空间轨迹 */
export type InteractionMode = 'click' | 'stroke'

// ─── SpatialAnchor：空间锚点 ───────────────────────────────

/**
 * 空间锚点 — 前后端交互协议的核心对象
 *
 * 当用户在 3D 视图中进行交互时，真正提交的不是"某个永久 point id"，
 * 而是：当前结果版本中的一个空间位置及其局部邻域约束。
 *
 * - worldPoint 是主语义（用户实际操作的 3D 空间坐标）
 * - nearestPointIndex 仅作辅助信息（当前帧内最近点索引）
 * - 后端不应依赖 point index 跨版本稳定
 */
export type SpatialAnchor = {
  /** 用户实际点击或选择的 3D 空间坐标 */
  worldPoint: [number, number, number]

  /** 当前帧内最近点索引，仅作辅助（不跨版本稳定） */
  nearestPointIndex?: number

  /** 该位置附近的 uncertainty 值，可作参考 */
  uncertaintyAtPoint?: number

  /** 以该点为中心的局部影响半径 */
  radius?: number

  /** 可选，用于定义邻域点数量 */
  k?: number
}

// ─── InteractionRecord：单条交互记录 ────────────────────────

/**
 * 单条交互记录 — 完整描述一次用户交互
 *
 * 每次用户在 3D 视图中完成一次操作（click 或 stroke），
 * 前端会生成一条 InteractionRecord，绑定到当前结果版本。
 */
export type InteractionRecord = {
  /** 交互记录唯一标识 */
  interaction_id: string

  /** 所属病例 ID */
  case_id: string

  /** 当前结果版本标识（保证交互始终绑定到某一版结果） */
  result_version: string

  /** 交互类型 */
  type: InteractionMode

  /** 交互语义：本次交互意图 */
  semantic: SemanticMode

  /** 空间锚点 */
  anchor: SpatialAnchor

  /** stroke 模式下的空间轨迹点（click 模式下通常为 undefined） */
  points?: [number, number, number][]

  /** 交互发生的时间戳 */
  timestamp: number
}

// ─── PendingInteraction：前端正在构建中的交互 ────────────────

/**
 * 正在构建中的交互 — 前端交互层的临时状态
 *
 * 当用户选择了交互模式和语义模式后，前端开始"构建"一条交互。
 * 用户完成 picking 操作后，anchor 和 points 才会被填入。
 * 用户确认提交后，PendingInteraction 会被转换为 InteractionRecord。
 *
 * 当前阶段：仅做状态占位，不产生真实 anchor。
 */
export type PendingInteraction = {
  /** 所属病例 ID */
  caseId: string

  /** 当前结果版本标识 */
  resultVersion: string

  /** 交互语义模式 */
  semanticMode: SemanticMode

  /** 交互操作模式 */
  interactionMode: InteractionMode

  /** 空间锚点（用户完成 picking 后填入，当前阶段始终为 undefined） */
  anchor?: SpatialAnchor

  /** stroke 模式下的轨迹点（当前阶段始终为 undefined） */
  points?: [number, number, number][]
}
