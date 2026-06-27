/** Public exports for the multi-axis GraphRAG demo. */

export * from './types.js'
export { embed, cosine, EMBEDDING_DIM } from './embedding.js'
export { KnowledgeGraph, type TraversalHit } from './graph.js'
export { multiAxisRetrieve, vectorSearch, type RetrieveOptions } from './retrieve.js'
export { runInference, type InferenceReport } from './inference.js'
export { ARTIFACTS, EDGES, AXIS_LEXICON, deriveAxes } from './data.js'

import { KnowledgeGraph } from './graph.js'
import { ARTIFACTS, EDGES } from './data.js'

/** Convenience: build the demo knowledge graph from the synthetic corpus. */
export function buildDemoGraph(): KnowledgeGraph {
  return KnowledgeGraph.build(ARTIFACTS, EDGES)
}
