// 读取案例索引
import type { CaseIndex } from '../types/case'

export async function loadCases(): Promise<CaseIndex> {
  const response = await fetch('/data/cases.json')
  if (!response.ok) {
    throw new Error('无法读取 cases.json')
  }
  return (await response.json()) as CaseIndex
}
