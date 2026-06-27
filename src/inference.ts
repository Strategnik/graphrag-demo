/**
 * Self-enriching inference engine.
 *
 * Production runs these as Cypher queries against a graph database; here the
 * same rules are expressed in plain TypeScript over the in-memory graph. Each
 * rule either derives NEW edges, classifies nodes, or flags drift — mirroring
 * the transitive / classification / staleness rule categories used in prod.
 *
 * Rules implemented:
 *   1. TRANSITIVE SUPPORTS   (derives edges)  A→B, B→C  ⇒  A SUPPORTS C
 *   2. HUB CLASSIFICATION     (classifies)    out-degree(SUPPORTS) ≥ 2 ⇒ high_leverage
 *   3. ORPHAN / DRIFT         (flags)         degree(node) == 0 ⇒ drift signal
 *   4. TENSION SURFACING      (flags)         CONTRADICTS pair sharing an axis value
 */

import type { Edge } from './types.js'
import { KnowledgeGraph } from './graph.js'

export interface DerivedEdge {
  edge: Edge
  via: [string, string] // the two existing edges that justified it
}

export interface Classification {
  id: string
  label: string
  reason: string
}

export interface DriftFlag {
  id: string
  reason: string
}

export interface TensionFlag {
  from: string
  to: string
  sharedAxis: string
  note: string
}

export interface InferenceReport {
  derivedEdges: DerivedEdge[]
  classifications: Classification[]
  drift: DriftFlag[]
  tensions: TensionFlag[]
}

/** Rule 1: transitive SUPPORTS. Derives A SUPPORTS C from A→B→C. */
function transitiveSupports(graph: KnowledgeGraph): DerivedEdge[] {
  const existing = new Set(
    graph.edges.filter((e) => e.type === 'SUPPORTS').map((e) => `${e.from}->${e.to}`),
  )
  const derived: DerivedEdge[] = []
  const seen = new Set<string>()

  for (const ab of graph.edges) {
    if (ab.type !== 'SUPPORTS') continue
    for (const bc of graph.outgoing(ab.to, 'SUPPORTS')) {
      const key = `${ab.from}->${bc.to}`
      if (ab.from === bc.to) continue
      if (existing.has(key) || seen.has(key)) continue
      seen.add(key)
      derived.push({
        edge: {
          from: ab.from,
          to: bc.to,
          type: 'SUPPORTS',
          weight: Number((ab.weight * bc.weight).toFixed(2)),
          derived: true,
        },
        via: [`${ab.from}->${ab.to}`, `${bc.from}->${bc.to}`],
      })
    }
  }
  return derived
}

/**
 * Rule 2: classify nodes that support 2+ distinct artifacts as high-leverage
 * hubs. Runs over the ENRICHED graph (authored + derived edges) so the
 * transitive rule feeds the classification rule — the self-enriching loop.
 */
function classifyHubs(graph: KnowledgeGraph, derived: DerivedEdge[]): Classification[] {
  const supportsByNode = new Map<string, Set<string>>()
  const add = (from: string, to: string) => {
    const set = supportsByNode.get(from) ?? new Set<string>()
    set.add(to)
    supportsByNode.set(from, set)
  }
  for (const e of graph.edges) if (e.type === 'SUPPORTS') add(e.from, e.to)
  for (const d of derived) add(d.edge.from, d.edge.to)

  const out: Classification[] = []
  for (const [id, targets] of supportsByNode) {
    if (targets.size >= 2) {
      out.push({
        id,
        label: 'high_leverage',
        reason: `supports ${targets.size} artifacts (${[...targets].join(', ')}) incl. derived`,
      })
    }
  }
  return out
}

/** Rule 3: orphan / drift detection — any node with zero edges. */
function detectDrift(graph: KnowledgeGraph): DriftFlag[] {
  return graph
    .list()
    .filter((a) => graph.degree(a.id) === 0)
    .map((a) => ({ id: a.id, reason: 'zero edges — disconnected from the knowledge graph' }))
}

/** Rule 4: surface CONTRADICTS edges whose endpoints share an axis value. */
function surfaceTensions(graph: KnowledgeGraph): TensionFlag[] {
  const out: TensionFlag[] = []
  for (const edge of graph.edges) {
    if (edge.type !== 'CONTRADICTS') continue
    const a = graph.artifacts.get(edge.from)!
    const b = graph.artifacts.get(edge.to)!
    let shared: string | null = null
    for (const [axis, values] of Object.entries(a.axes)) {
      const overlap = values.find((v) => (b.axes[axis] ?? []).includes(v))
      if (overlap) {
        shared = `${axis}=${overlap}`
        break
      }
    }
    if (shared) {
      out.push({
        from: edge.from,
        to: edge.to,
        sharedAxis: shared,
        note: 'contradiction in shared context — likely a play that neutralizes an objection',
      })
    }
  }
  return out
}

/** Run every inference rule and return a consolidated report. */
export function runInference(graph: KnowledgeGraph): InferenceReport {
  const derivedEdges = transitiveSupports(graph)
  return {
    derivedEdges,
    classifications: classifyHubs(graph, derivedEdges),
    drift: detectDrift(graph),
    tensions: surfaceTensions(graph),
  }
}
