// 读取单个案例的元信息
import type { CompletedCaseMeta } from '../types/case'

export async function loadCaseMeta(metaFile: string): Promise<CompletedCaseMeta> {
  const response = await fetch(metaFile)
  if (!response.ok) {
    throw new Error('无法读取 meta.json')
  }
  return (await response.json()) as CompletedCaseMeta
}
