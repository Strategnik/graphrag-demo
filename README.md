# multi-axis-graphrag-demo

[![CI](https://github.com/Strategnik/graphrag-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/Strategnik/graphrag-demo/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Runtime: Bun](https://img.shields.io/badge/runtime-Bun-black.svg)](https://bun.sh)
[![Zero runtime deps](https://img.shields.io/badge/runtime_deps-0-1de2c4.svg)](package.json)

A from-scratch, dependency-free multi-axis GraphRAG: vector + axis + graph-traversal retrieval with RRF fusion, MMR diversification, and graph-query inference.

It runs with **zero API keys, zero external services, and zero runtime dependencies**. Clone it, run one command, and watch multi-axis retrieval work end to end over a small synthetic knowledge graph.

```
┌──────────────┐
│  NL query    │  "how do we shorten enterprise sales cycles?"
└──────┬───────┘
       │  deriveAxes()  (query → orthogonal axes)
       ▼
┌─────────────────────────────────────────────────────────────┐
│                    multiAxisRetrieve()                        │
│                                                               │
│   ① VECTOR        ② AXIS            ③ GRAPH                    │
│   cosine over     match/boost on    BFS from vector seeds     │
│   local embedder  funnel_stage,     along typed edges,        │
│   → seed hits     persona, topic    depth-decayed scoring     │
│        │               │                  │                   │
│        └───────────────┴──────────────────┘                  │
│                        ▼                                      │
│              Reciprocal Rank Fusion (RRF)                     │
│                        ▼                                      │
│              MMR diversification (drop near-dupes)            │
└────────────────────────┬────────────────────────────────────┘
                          ▼
        ranked context, each with score + signals + provenance

        ── plus ──
   runInference():  transitive SUPPORTS · hub classification ·
                    tension surfacing · orphan/drift detection
```

## Quick start

Requires [Bun](https://bun.sh). No install step is needed for the demo or tests — there are no runtime dependencies.

```bash
git clone <this repo>
cd multi-axis-graphrag-demo

bun run demo -- "how do we shorten enterprise sales cycles?"
bun test
```

Try other queries to see the axes and graph paths change:

```bash
bun run demo -- "how do we get CFO budget approval on usage-based pricing?"
bun run demo -- "what wins over a skeptical platform engineer?"
```

For type-checking you do need the dev dependency (`typescript`):

```bash
bun install   # installs typescript + bun types (dev only)
bun run typecheck
```

> **Node fallback:** the library code (`src/embedding.ts`, `src/graph.ts`, `src/retrieve.ts`, `src/inference.ts`, `src/data.ts`) is plain TypeScript with no Bun-specific APIs and runs under Node via any TS loader (e.g. `tsx`). Only `bun test` (uses `bun:test`) and the `bun run` script wiring assume Bun.

## Developer proof

- [Architecture notes](docs/architecture.md) explain the retrieval tradeoffs and what is demo-only.
- [Committed trace](examples/retrieval-trace.txt) shows a full run with provenance.
- CI runs the demo, tests, and typecheck on every push.

## Annotated sample output

```
Multi-Axis GraphRAG — retrieval trace
corpus: 22 artifacts, 26 edges
query:  "how do we shorten enterprise sales cycles?"

━━ 1. QUERY DECOMPOSITION (natural language → axes) ━━━
derived axes:  topic=[sales_cycle]
                 └─ the query is decomposed into orthogonal retrieval axes

━━ 2. VECTOR SEEDS (cosine similarity, top 5) ━━━
  a16 cos=0.391 [objection] Sales directors complain that long enterprise cycles…
                 └─ pure lexical/semantic similarity from the local embedder

━━ 4. GRAPH EXPANSION (BFS from vector seeds, depth ≤ 2) ━━━
  a21 a16--RELATES_TO-->a21 @depth1 [claim] Procurement legal redlines…
                 └─ surfaced ONLY because it neighbors a seed — its text
                    barely matches the query (the GraphRAG win)

━━ 5. FUSED + RERANKED CONTEXT (RRF → MMR) ━━━
   1. a01 score=0.700 rrf=0.0472  [vector#8 axis#1 graph#2]
      Compress enterprise evaluations by shipping a 30-minute guided sandbox…
      provenance: vector_seed:cosine=0.044 | axis_match:topic=sales_cycle |
                  graph_traversal:a08--SUPPORTS-->a01@depth1
                 └─ a01 was a weak vector hit (#8) but three signals agree,
                    so fusion floats it to #1 — each contribution is logged

━━ 6. INFERENCE & DRIFT (self-enriching graph) ━━━
  Derived edges (transitive SUPPORTS):
    a18 SUPPORTS a16 (w=0.85, via a18->a17 + a17->a16)
  Classifications:
    a18 → high_leverage (supports 2 artifacts incl. derived)
  Drift signals (orphaned nodes):
    ⚠ a22 — zero edges — disconnected from the knowledge graph
```

(Run it yourself for the full, colorized trace.)

## How the multi-axis retrieval works

Each signal answers a different question, and that's the point — they fail in
different ways, so fusing them is more robust than any one alone.

| Signal | Question it answers | Where it lives |
|---|---|---|
| **Vector** | "What *reads* like the query?" | `vectorSearch()` in `src/retrieve.ts`, cosine over `embed()` |
| **Axis** | "What sits on the right *dimensions* (stage / persona / topic)?" | `axisMatch()` in `src/retrieve.ts`, driven by `deriveAxes()` |
| **Graph** | "What's *structurally* connected to the strong hits?" | `KnowledgeGraph.traverse()` in `src/graph.ts` (BFS, depth-decayed) |

**Fusion.** The three ranked lists are combined with **Reciprocal Rank Fusion**
(`score = Σ 1 / (k + rank)`, `k = 60`). RRF only looks at *rank position*, so it
doesn't care that cosine, axis fraction, and depth-decay live on totally
different scales. An item that ranks decently across multiple signals beats an
item that ranks #1 on only one — which is why a weak vector hit with strong
axis + graph agreement can float to the top.

**Diversification.** A light **MMR** pass (`λ = 0.7`) then reranks the fused
candidates, penalizing each pick by its maximum cosine similarity to
already-selected results. This stops three near-identical artifacts from
eating the whole context window.

**Provenance.** Every returned result carries the exact signals that produced
it (`[vector#8 axis#1 graph#2]`) and human-readable provenance strings
(`graph_traversal:a08--SUPPORTS-->a01@depth1`). Nothing is a black box.

**Self-enriching inference.** `runInference()` runs graph-query rules over the
in-memory graph (the same rule categories you'd express as Cypher against a
graph database):

- **Transitive SUPPORTS** — `A→B→C ⇒ A SUPPORTS C` (derives new edges).
- **Hub classification** — runs over the *enriched* graph (authored + derived
  edges), so the transitive rule feeds the classifier — nodes supporting 2+
  artifacts are labeled `high_leverage`.
- **Tension surfacing** — `CONTRADICTS` edges whose endpoints share an axis
  value are flagged (usually a play that neutralizes an objection).
- **Orphan / drift** — nodes with zero edges are flagged as drift signals.

## What's real vs. illustrative

- **The mechanics are real.** Vector similarity, orthogonal-axis matching,
  BFS graph traversal with depth-decay, RRF fusion, MMR diversification, and
  graph-query inference are all implemented honestly in plain TypeScript. Read
  `src/retrieve.ts` and `src/inference.ts` — there's no hand-waving.
- **The embedding is a local stand-in.** `src/embedding.ts` is a deterministic
  hashed-n-gram embedder, chosen so the demo runs with zero dependencies and
  zero API keys. In production you replace that one module with a real
  embedding model behind the identical `embed(text) => number[]` interface;
  the rest of the pipeline is unchanged. (A learned model would, of course,
  give far better semantic recall — the hashed embedder captures lexical and
  morphological overlap, not deep meaning.)
- **The data is synthetic.** "Acme Telemetry," its personas, plays, and metrics
  in `src/data.ts` are entirely invented for this demo. No real company,
  customer, or proprietary content is included.

## Project layout

| File | Purpose |
|---|---|
| `src/types.ts` | Core types: `Artifact`, `Edge`, `RetrievalResult`, signals |
| `src/embedding.ts` | Local deterministic embedder + cosine similarity |
| `src/graph.ts` | In-memory typed graph + BFS traversal |
| `src/retrieve.ts` | `multiAxisRetrieve()`: vector + axis + graph → RRF → MMR |
| `src/inference.ts` | Graph-query inference rules + drift detection |
| `src/data.ts` | Synthetic GTM knowledge graph + query→axis lexicon |
| `src/cli.ts` | CLI that prints the full retrieval trace |
| `src/index.ts` | Public exports + `buildDemoGraph()` |
| `test/retrieve.test.ts` | Assertions over retrieval, fusion, and inference |

## Background

This mirrors, in miniature and with synthetic data, the retrieval layer behind
[ontogent.ai](https://ontogent.ai) — an artifact-first knowledge graph where
every claim is retrievable along multiple independent axes and enriched by
graph inference.

## License

MIT © 2026 Nick Talbert (Strategnik)
