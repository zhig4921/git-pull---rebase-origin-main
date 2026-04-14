// 读取最基础的 ASCII PLY 点云
import type { PointCloudData } from '../types/pointcloud'

export async function loadAsciiPly(fileUrl: string): Promise<PointCloudData> {
  const response = await fetch(fileUrl)
  if (!response.ok) {
    throw new Error('无法读取 PLY 文件')
  }

  const text = await response.text()
  return parseAsciiPly(text)
}

function parseAsciiPly(text: string): PointCloudData {
  const lines = text.replace(/\r/g, '').split('\n')
  let vertexCount = 0
  let headerEndIndex = -1
  let formatOk = false
  const propertyNames: string[] = []
  let inVertexElement = false

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim()
    if (!line) {
      continue
    }

    if (line === 'format ascii 1.0') {
      formatOk = true
      continue
    }

    if (line.startsWith('element vertex')) {
      const parts = line.split(/\s+/)
      vertexCount = Number(parts[2]) || 0
      inVertexElement = true
      continue
    }

    if (line.startsWith('element ')) {
      inVertexElement = false
      continue
    }

    if (inVertexElement && line.startsWith('property')) {
      const parts = line.split(/\s+/)
      const name = parts[2]
      if (name) {
        propertyNames.push(name)
      }
      continue
    }

    if (line === 'end_header') {
      headerEndIndex = i
      break
    }
  }

  if (!formatOk) {
    throw new Error('仅支持 format ascii 1.0 的 PLY')
  }

  if (headerEndIndex === -1) {
    throw new Error('PLY 头部不完整')
  }

  const xIndex = propertyNames.indexOf('x')
  const yIndex = propertyNames.indexOf('y')
  const zIndex = propertyNames.indexOf('z')
  const uncertaintyIndex = propertyNames.indexOf('uncertainty')

  if (xIndex === -1 || yIndex === -1 || zIndex === -1) {
    throw new Error('PLY 顶点属性不包含 x/y/z')
  }

  const rawPoints = new Float32Array(vertexCount * 3)
  const rawUncertainty =
    uncertaintyIndex === -1 ? null : new Float32Array(vertexCount)
  let readCount = 0

  for (let i = headerEndIndex + 1; i < lines.length; i += 1) {
    if (readCount >= vertexCount) {
      break
    }
    const line = lines[i].trim()
    if (!line) {
      continue
    }

    const parts = line.split(/\s+/)
    const x = Number(parts[xIndex])
    const y = Number(parts[yIndex])
    const z = Number(parts[zIndex])
    if (Number.isNaN(x) || Number.isNaN(y) || Number.isNaN(z)) {
      continue
    }
    const base = readCount * 3
    rawPoints[base] = x
    rawPoints[base + 1] = y
    rawPoints[base + 2] = z
    if (rawUncertainty) {
      const u = Number(parts[uncertaintyIndex])
      rawUncertainty[readCount] = Number.isFinite(u) ? u : 0
    }
    readCount += 1
  }

  const points =
    readCount === vertexCount ? rawPoints : rawPoints.slice(0, readCount * 3)
  const pointIds = new Uint32Array(readCount)
  for (let i = 0; i < readCount; i += 1) {
    pointIds[i] = i
  }

  if (!rawUncertainty) {
    return {
      points,
      count: readCount,
      pointIds,
    }
  }

  const uncertainty =
    readCount === vertexCount ? rawUncertainty : rawUncertainty.slice(0, readCount)

  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  let sum = 0
  let validCount = 0
  for (let i = 0; i < uncertainty.length; i += 1) {
    const value = uncertainty[i]
    if (!Number.isFinite(value)) continue
    min = Math.min(min, value)
    max = Math.max(max, value)
    sum += value
    validCount += 1
  }

  const uncertaintyMin = validCount > 0 ? min : 0
  const uncertaintyMax = validCount > 0 ? max : 0
  const uncertaintyMean = validCount > 0 ? sum / validCount : 0

  return {
    points,
    count: readCount,
    pointIds,
    uncertainty,
    uncertaintyMin,
    uncertaintyMax,
    uncertaintyMean,
  }
}
