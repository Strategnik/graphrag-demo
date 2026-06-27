/**
 * In-memory knowledge graph: typed artifact nodes + typed edges, with a
 * breadth-first traversal used by the graph-expansion retrieval signal.
 *
 * Edges are authored as directed, but traversal treats them as bidirectional
 * — reaching a supporting metric from a play is just as useful as reaching
 * the play from the metric. Each traversal step records which edge type was
 * crossed so the retriever can emit provenance like `SUPPORTS@depth2`.
 */

import type { Artifact, ArtifactInput, Edge } from './types.js'
import { embed } from './embedding.js'

export interface TraversalHit {
  id: string
  /** Hops from the nearest seed (seeds themselves are depth 0). */
  depth: number
  /** Edge type crossed on the final hop into this node. */
  viaEdge: Edge['type']
  /** The seed this node was reached from (shortest path). */
  fromSeed: string
  /** Immediate predecessor on the shortest path. */
  fromNode: string
}

interface Adjacent {
  neighbor: string
  edge: Edge
}

export class KnowledgeGraph {
  readonly artifacts: Map<string, Artifact> = new Map()
  readonly edges: Edge[] = []
  private readonly adjacency: Map<string, Adjacent[]> = new Map()

  /** Build a graph from authoring inputs, computing embeddings up front. */
  static build(inputs: ArtifactInput[], edges: Edge[]): KnowledgeGraph {
    const graph = new KnowledgeGraph()
    for (const input of inputs) {
      graph.artifacts.set(input.id, { ...input, embedding: embed(input.text) })
    }
    for (const edge of edges) graph.addEdge(edge)
    return graph
  }

  addEdge(edge: Edge): void {
    if (!this.artifacts.has(edge.from) || !this.artifacts.has(edge.to)) {
      throw new Error(`Edge references unknown node: ${edge.from} -> ${edge.to}`)
    }
    this.edges.push(edge)
    this.link(edge.from, edge.to, edge)
    this.link(edge.to, edge.from, edge)
  }

  private link(from: string, to: string, edge: Edge): void {
    const list = this.adjacency.get(from) ?? []
    list.push({ neighbor: to, edge })
    this.adjacency.set(from, list)
  }

  neighbors(id: string): Adjacent[] {
    return this.adjacency.get(id) ?? []
  }

  /** Undirected degree (count of incident edges). */
  degree(id: string): number {
    return this.neighbors(id).length
  }

  /** Outgoing edges of a given type (directed) from a node. */
  outgoing(id: string, type: Edge['type']): Edge[] {
    return this.edges.filter((e) => e.from === id && e.type === type)
  }

  list(): Artifact[] {
    return [...this.artifacts.values()]
  }

  /**
   * Breadth-first expansion from a set of seed nodes up to `maxDepth` hops.
   * Returns one hit per reachable node (excluding the seeds), keeping the
   * shortest path. Visiting in BFS order guarantees first-seen == shortest.
   */
  traverse(seeds: string[], maxDepth: number): TraversalHit[] {
    const visited = new Set<string>(seeds)
    const hits: TraversalHit[] = []
    let frontier: Array<{ id: string; seed: string }> = seeds.map((id) => ({ id, seed: id }))

    for (let depth = 1; depth <= maxDepth && frontier.length > 0; depth++) {
      const next: Array<{ id: string; seed: string }> = []
      for (const { id, seed } of frontier) {
        for (const { neighbor, edge } of this.neighbors(id)) {
          if (visited.has(neighbor)) continue
          visited.add(neighbor)
          hits.push({ id: neighbor, depth, viaEdge: edge.type, fromSeed: seed, fromNode: id })
          next.push({ id: neighbor, seed })
        }
      }
      frontier = next
    }
    return hits
  }
}
