/**
 * Core types for the multi-axis GraphRAG demo.
 *
 * The unit of retrieval is the `Artifact`: a small, typed, self-contained
 * piece of knowledge that carries (a) its text, (b) a set of orthogonal
 * retrieval "axes", and (c) a vector embedding. This mirrors the
 * artifact-first model used in production: every ingested claim becomes an
 * artifact with axes + an embedding, and retrieval runs over artifacts
 * rather than raw documents.
 */

/** Orthogonal retrieval dimensions, e.g. { funnel_stage: ['evaluation'], persona: ['cfo'] }. */
export type AxisMap = Record<string, string[]>

export type ArtifactType =
  | 'play' // a recommended GTM action
  | 'claim' // an asserted fact about the market/buyer
  | 'persona' // a buyer-role description
  | 'objection' // a buyer concern
  | 'metric' // a measured outcome
  | 'channel' // a distribution surface
  | 'note' // miscellaneous / unowned content

/** Authoring shape — no embedding yet. Embeddings are computed at graph-build time. */
export interface ArtifactInput {
  id: string
  text: string
  type: ArtifactType
  axes: AxisMap
}

/** A fully realized artifact with its embedding vector attached. */
export interface Artifact extends ArtifactInput {
  embedding: number[]
}

/** Typed, directed edge between two artifacts. */
export type EdgeType = 'RELATES_TO' | 'SUPPORTS' | 'CONTRADICTS' | 'PART_OF'

export interface Edge {
  from: string
  to: string
  type: EdgeType
  /** Edge confidence/strength in [0,1]; influences traversal scoring. */
  weight: number
  /** True when produced by the inference engine rather than authored by hand. */
  derived?: boolean
}

/** Which of the three signals contributed to a result, and how. */
export interface SignalContribution {
  signal: 'vector' | 'axis' | 'graph'
  /** 1-based rank of this artifact within that signal's ranked list. */
  rank: number
  /** Human-readable explanation, e.g. "cosine=0.41" or "SUPPORTS@depth2". */
  detail: string
}

/** A single ranked retrieval result with full provenance. */
export interface RetrievalResult {
  artifact: Artifact
  /** Final score after RRF fusion and MMR diversification. */
  score: number
  /** Pre-MMR Reciprocal Rank Fusion score. */
  rrfScore: number
  signals: SignalContribution[]
  /** Provenance strings, e.g. "graph_traversal:a17--RELATES_TO-->a22@depth1". */
  provenance: string[]
}
