import { test, expect } from 'bun:test'
import { buildDemoGraph } from '../src/index.js'
import { multiAxisRetrieve, vectorSearch } from '../src/retrieve.js'
import { runInference } from '../src/inference.js'
import { deriveAxes } from '../src/data.js'
import { embed, cosine } from '../src/embedding.js'

const QUERY = 'how do we shorten enterprise sales cycles?'

test('embedding is deterministic and L2-normalized', () => {
  const a = embed('mutual action plan')
  const b = embed('mutual action plan')
  expect(a).toEqual(b)
  expect(cosine(a, a)).toBeCloseTo(1, 5)
})

test('vector search ranks a sales-cycle artifact first', () => {
  const graph = buildDemoGraph()
  const top = vectorSearch(graph, QUERY, 5)
  const salesCycleIds = new Set(['a16', 'a17', 'a18', 'a02'])
  expect(salesCycleIds.has(top[0].id)).toBe(true)
})

test('query decomposition derives the sales_cycle axis', () => {
  expect(deriveAxes(QUERY).topic).toContain('sales_cycle')
})

test('a graph-only node surfaces via traversal even without a vector match', () => {
  const graph = buildDemoGraph()

  // a21 (procurement redlines) shares little wording with the query.
  const vectorTop5 = vectorSearch(graph, QUERY, 5).map((h) => h.id)
  expect(vectorTop5).not.toContain('a21')

  // But it is wired to a strong seed (a16) and should surface in fused results
  // specifically via the graph signal.
  const results = multiAxisRetrieve(graph, QUERY, deriveAxes(QUERY), { topK: 8 })
  const a21 = results.find((r) => r.artifact.id === 'a21')
  expect(a21).toBeDefined()
  expect(a21!.signals.some((s) => s.signal === 'graph')).toBe(true)
})

test('RRF fusion changes the ordering vs. pure vector ranking', () => {
  const graph = buildDemoGraph()
  const vectorOrder = vectorSearch(graph, QUERY, 8).map((h) => h.id)
  const fusedOrder = multiAxisRetrieve(graph, QUERY, deriveAxes(QUERY), { topK: 8 }).map(
    (r) => r.artifact.id,
  )
  expect(fusedOrder).not.toEqual(vectorOrder)
})

test('inference detects the planted orphan as drift', () => {
  const graph = buildDemoGraph()
  const report = runInference(graph)
  expect(report.drift.map((d) => d.id)).toContain('a22')
})

test('inference derives transitive SUPPORTS edges', () => {
  const graph = buildDemoGraph()
  const report = runInference(graph)
  // a18 SUPPORTS a17 and a17 SUPPORTS a16  ⇒  a18 SUPPORTS a16
  const keys = report.derivedEdges.map((d) => `${d.edge.from}->${d.edge.to}`)
  expect(keys).toContain('a18->a16')
  for (const d of report.derivedEdges) expect(d.edge.derived).toBe(true)
})

test('inference classifies a hub as high_leverage on the enriched graph', () => {
  const graph = buildDemoGraph()
  const report = runInference(graph)
  // a18 supports a17 (authored) and a16 (derived) ⇒ high_leverage hub.
  const hub = report.classifications.find((c) => c.id === 'a18')
  expect(hub?.label).toBe('high_leverage')
})
