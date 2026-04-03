// 点云数据类型
import type { CompletedCaseMeta } from './case'

export type PointCloudData = {
  points: Float32Array
  count: number
}

export type CompletedCaseData = {
  meta: CompletedCaseMeta
  pointcloud: PointCloudData
}
