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
  teeth: ToothMeta[]
  feedback: FeedbackMeta
  history: HistoryItem[]
}
