/**
 * 点云数据类型
 *
 * ## 关于 pointIds
 * - pointIds 仅用于当前帧显示 / 调试 / 最近点查找
 * - 当前 pointIds[i] === i，不做 hash，不承诺跨版本稳定
 * - pointIds 不作为跨版本稳定 point identity
 * - 未来前后端交互将以 SpatialAnchor 为核心，而非 point id
 *
 * ## 关于 uncertainty
 * - uncertainty 是逐点不确定性值，用于前端 uncertainty-aware 着色与显示
 * - uncertaintyMin / uncertaintyMax / uncertaintyMean 为当前帧统计量，便于归一化和调色板映射
 */
import type { CompletedCaseMeta } from './case'

export type PointCloudData = {
  /** 点坐标 Float32Array，每3个连续值为一个点的 x, y, z */
  points: Float32Array

  /** 当前帧点数量 */
  count: number

  /**
   * 当前帧点索引数组
   *
   * 当前阶段：pointIds[i] = i，仅作为当前帧内辅助索引
   * 用途：显示层渲染 / hover debug / 最近点查找
   * 注意：不作为跨版本稳定标识，后端 refinement 后点顺序可能变化
   */
  pointIds: Uint32Array

  /** 逐点不确定性值（可选，后端未提供时为 undefined） */
  uncertainty?: Float32Array

  /** 当前帧 uncertainty 最小值 */
  uncertaintyMin?: number

  /** 当前帧 uncertainty 最大值 */
  uncertaintyMax?: number

  /** 当前帧 uncertainty 均值 */
  uncertaintyMean?: number
}

export type CompletedCaseData = {
  meta: CompletedCaseMeta
  pointcloud: PointCloudData
}
