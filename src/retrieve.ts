/**
 * Multi-axis retrieval — the heart of the demo.
 *
 * A query is answered by three independent signals, then fused:
 *
 *   1. VECTOR   — cosine similarity between the query embedding and each
 *                 artifact embedding. Produces the "seed" hits.
 *   2. AXIS     — orthogonal-dimension matching/boosting. The query carries
 *                 target axes (e.g. topic=sales_cycle); artifacts whose axes
 *                 intersect are boosted independently of lexical similarity.
 *   3. GRAPH    — BFS expansion from the top vector seeds along typed edges,
 *                 with depth-decayed scoring. This surfaces artifacts that are
 *                 *structurally* relevant even when their text barely matches
 *                 the query (the classic GraphRAG win).
 *
 * The three ranked lists are combined with Reciprocal Rank Fusion (RRF),
 * which is robust to wildly different score scales. A light MMR pass then
 * diversifies the top results so near-duplicates don't crowd the context.
 */

import type { AxisMap, Artifact, RetrievalResult, SignalContribution } from './types.js'
import { KnowledgeGraph, type TraversalHit } from './graph.js'
import { embed, cosine } from './embedding.js'

export interface RetrieveOptions {
  /** Number of final results to return. */
  topK?: number
  /** How many top vector hits seed the graph traversal. */
  vectorSeedK?: number
  /** How deep BFS expands from each seed. */
  maxDepth?: number
  /** Score multiplier per hop; graphScore = depthDecay ** depth. */
  depthDecay?: number
  /** MMR tradeoff: 1.0 = pure relevance, 0.0 = pure diversity. */
  mmrLambda?: number
  /** How many vector hits feed the RRF fusion list. */
  vectorRankDepth?: number
}

const DEFAULTS: Required<RetrieveOptions> = {
  topK: 8,
  vectorSeedK: 5,
  maxDepth: 2,
  depthDecay: 0.6,
  mmrLambda: 0.7,
  vectorRankDepth: 10,
}

/** Reciprocal Rank Fusion constant. 60 is the canonical default. */
const RRF_K = 60

interface VectorHit {
  id: string
  score: number
}

interface AxisHit {
  id: string
  /** Fraction of requested axis-values that matched, in [0,1]. */
  score: number
  matched: string[]
}

/** Rank artifacts purely by cosine similarity to the query embedding. */
export function vectorSearch(graph: KnowledgeGraph, queryText: string, limit: number): VectorHit[] {
  const queryVec = embed(queryText)
  return graph
    .list()
    .map((a) => ({ id: a.id, score: cosine(queryVec, a.embedding) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}

/** Boost artifacts whose axes intersect the query's target axes. */
function axisMatch(graph: KnowledgeGraph, axes: AxisMap): AxisHit[] {
  const requested: Array<[string, string]> = []
  for (const [key, values] of Object.entries(axes)) {
    for (const value of values) requested.push([key, value])
  }
  if (requested.length === 0) return []

  const hits: AxisHit[] = []
  for (const artifact of graph.list()) {
    const matched: string[] = []
    for (const [key, value] of requested) {
      if ((artifact.axes[key] ?? []).includes(value)) matched.push(`${key}=${value}`)
    }
    if (matched.length > 0) {
      hits.push({ id: artifact.id, score: matched.length / requested.length, matched })
    }
  }
  return hits.sort((a, b) => b.score - a.score)
}

/** Sum of RRF contributions across the ranked lists each id appears in. */
function rrfScore(ranks: Array<Map<string, number>>): Map<string, number> {
  const fused = new Map<string, number>()
  for (const list of ranks) {
    for (const [id, rank] of list) {
      fused.set(id, (fused.get(id) ?? 0) + 1 / (RRF_K + rank))
    }
  }
  return fused
}

/** Turn a score-sorted list into id -> 1-based rank. */
function toRankMap(ids: string[]): Map<string, number> {
  const map = new Map<string, number>()
  ids.forEach((id, index) => map.set(id, index + 1))
  return map
}

/**
 * Maximal Marginal Relevance reranking. Greedily selects the next result
 * that maximizes `lambda * relevance - (1 - lambda) * maxSimToAlreadyChosen`,
 * pushing down artifacts that are near-duplicates of higher-ranked ones.
 */
function mmrRerank(
  candidates: Array<{ artifact: Artifact; relevance: number }>,
  lambda: number,
  limit: number,
): Array<{ artifact: Artifact; mmr: number }> {
  const pool = [...candidates]
  const selected: Array<{ artifact: Artifact; mmr: number }> = []

  while (pool.length > 0 && selected.length < limit) {
    let bestIndex = 0
    let bestScore = -Infinity
    for (let i = 0; i < pool.length; i++) {
      let maxSim = 0
      for (const chosen of selected) {
        maxSim = Math.max(maxSim, cosine(pool[i].artifact.embedding, chosen.artifact.embedding))
      }
      const score = lambda * pool[i].relevance - (1 - lambda) * maxSim
      if (score > bestScore) {
        bestScore = score
        bestIndex = i
      }
    }
    const [picked] = pool.splice(bestIndex, 1)
    selected.push({ artifact: picked.artifact, mmr: bestScore })
  }
  return selected
}

/**
 * Run the full multi-axis retrieval pipeline.
 *
 * Mirrors the production `multiAxisRetrieve(clientId, queryText, axes, opts)`
 * signature — here the graph stands in for the tenant's stored corpus.
 */
export function multiAxisRetrieve(
  graph: KnowledgeGraph,
  queryText: string,
  axes: AxisMap,
  options: RetrieveOptions = {},
): RetrievalResult[] {
  const opts = { ...DEFAULTS, ...options }

  // --- Signal 1: vector similarity ---
  const vectorHits = vectorSearch(graph, queryText, graph.artifacts.size)
  const vectorScore = new Map(vectorHits.map((h) => [h.id, h.score]))
  const vectorRanked = vectorHits.slice(0, opts.vectorRankDepth)

  // --- Signal 2: axis matching ---
  const axisHits = axisMatch(graph, axes)
  const axisById = new Map(axisHits.map((h) => [h.id, h]))

  // --- Signal 3: graph traversal from top vector seeds ---
  const seeds = vectorHits.slice(0, opts.vectorSeedK).map((h) => h.id)
  const traversalHits = graph.traverse(seeds, opts.maxDepth)
  const graphById = new Map<string, TraversalHit>(traversalHits.map((h) => [h.id, h]))
  // Graph score decays with depth and is scaled by the edge weight crossed.
  const graphScored = traversalHits
    .map((h) => {
      const edge = graph.neighbors(h.fromNode).find((n) => n.neighbor === h.id)?.edge
      const weight = edge?.weight ?? 1
      return { id: h.id, score: opts.depthDecay ** h.depth * weight }
    })
    .sort((a, b) => b.score - a.score)

  // --- Reciprocal Rank Fusion across the three ranked lists ---
  const fused = rrfScore([
    toRankMap(vectorRanked.map((h) => h.id)),
    toRankMap(axisHits.map((h) => h.id)),
    toRankMap(graphScored.map((h) => h.id)),
  ])

  const maxRrf = Math.max(...fused.values(), 1e-9)
  const candidates = [...fused.entries()].map(([id, rrf]) => ({
    artifact: graph.artifacts.get(id)!,
    relevance: rrf / maxRrf,
    rrf,
  }))

  // --- MMR diversification ---
  const reranked = mmrRerank(candidates, opts.mmrLambda, opts.topK)

  // --- Assemble results with signals + provenance ---
  const vectorRankPos = toRankMap(vectorRanked.map((h) => h.id))
  const axisRankPos = toRankMap(axisHits.map((h) => h.id))
  const graphRankPos = toRankMap(graphScored.map((h) => h.id))

  return reranked.map(({ artifact, mmr }) => {
    const id = artifact.id
    const signals: SignalContribution[] = []
    const provenance: string[] = []

    if (vectorRankPos.has(id)) {
      signals.push({
        signal: 'vector',
        rank: vectorRankPos.get(id)!,
        detail: `cosine=${(vectorScore.get(id) ?? 0).toFixed(3)}`,
      })
      provenance.push(`vector_seed:cosine=${(vectorScore.get(id) ?? 0).toFixed(3)}`)
    }
    if (axisRankPos.has(id)) {
      const hit = axisById.get(id)!
      signals.push({ signal: 'axis', rank: axisRankPos.get(id)!, detail: hit.matched.join(',') })
      provenance.push(`axis_match:${hit.matched.join(',')}`)
    }
    if (graphRankPos.has(id)) {
      const hit = graphById.get(id)!
      signals.push({
        signal: 'graph',
        rank: graphRankPos.get(id)!,
        detail: `${hit.viaEdge}@depth${hit.depth}`,
      })
      provenance.push(
        `graph_traversal:${hit.fromNode}--${hit.viaEdge}-->${hit.id}@depth${hit.depth}`,
      )
    }

    return {
      artifact,
      score: mmr,
      rrfScore: fused.get(id) ?? 0,
      signals,
      provenance,
    }
  })
}
