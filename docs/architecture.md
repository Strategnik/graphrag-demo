# Architecture

This demo is intentionally small enough to read in one sitting. The goal is to show the retrieval mechanics directly, without a vector database, hosted model, queue, or service boundary hiding the interesting parts.

## Pipeline

1. `deriveAxes()` maps the natural-language query to orthogonal metadata axes such as topic, persona, and funnel stage.
2. `vectorSearch()` ranks artifacts by cosine similarity over a deterministic local embedder.
3. `axisMatch()` boosts artifacts that sit on the right business dimensions even when the words do not match closely.
4. `KnowledgeGraph.traverse()` walks typed edges out from vector seed hits, with score decay by depth.
5. `reciprocalRankFusion()` combines rank positions from the vector, axis, and graph lists.
6. `diversifyMmr()` keeps the final context from being filled with near-duplicate artifacts.
7. `runInference()` derives transitive support edges, classifies leverage nodes, surfaces tensions, and flags graph drift.

## Why Three Retrieval Signals

Vector search answers "what reads like the query?" That is necessary, but it misses useful context whose text does not share the query terms. Axis retrieval answers "what belongs to the same business dimension?" Graph traversal answers "what is structurally connected to the likely hits?"

The interesting case is a weak vector hit that wins because the other signals agree. In the committed sample trace, `a01` is only `vector#8`, but it ranks first because axis and graph evidence both point at it.

## Why RRF

Cosine, axis fraction, and graph depth decay live on different numeric scales. Reciprocal Rank Fusion avoids pretending those scores are commensurable. It only asks where an artifact ranked in each signal, then rewards broad agreement.

## Why MMR

RRF can still produce redundant context when several artifacts describe the same point. Maximal Marginal Relevance applies a light diversity pass so the context window contains complementary evidence instead of eight variants of the same artifact.

## What Is Demo-Only

- The embedder is a deterministic hashed n-gram stand-in. It makes the repo runnable without keys, not production-grade semantic retrieval.
- The graph is in memory.
- The corpus is synthetic.
- The query-to-axis lexicon is deliberately small.

## Production Shape

The production version would keep the same retrieval contract but swap implementations behind it:

- learned embeddings or hybrid sparse/dense retrieval
- persisted graph storage
- a richer axis model inferred from artifacts
- eval sets that measure recall, groundedness, diversity, and drift detection
- tracing for each retrieval contribution, preserved as provenance
