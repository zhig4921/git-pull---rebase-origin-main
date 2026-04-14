// Case 数据类型
export type CaseListItem = {
  case_id: string
  name: string
  meta_file: string
  updated_at: string
  status: string
}

export type CaseIndex = {
  cases: CaseListItem[]
}

export type ToothMeta = {
  tooth_id: string
  name: string
  region_indices: number[]
  status: string
  completed_file?: string
}

export type FeedbackMeta = {
  plausibility_score: number | null
  coverage_score: number | null
  risk_summary: string
}

export type HistoryItem = {
  at: string
  action: string
  note?: string
}

export type CompletedCaseMeta = {
  case_id: string
  name: string
  type: string
  completed_file: string
  description: string
  source: string
  point_count: number
  /** 是否包含 uncertainty 标量（可选字段，后端/样例数据可提供） */
  has_uncertainty?: boolean
  /** 当前结果包含的标量字段列表（可选） */
  scalar_fields?: string[]
  teeth: ToothMeta[]
  feedback: FeedbackMeta
  history: HistoryItem[]
}
