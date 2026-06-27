/**
 * CLI entrypoint. Wires the pieces together and prints a readable trace of
 * the full retrieval pipeline for a natural-language query.
 *
 * Usage:
 *   bun run demo -- "how do we shorten enterprise sales cycles?"
 */

import { buildDemoGraph } from './index.js'
import { multiAxisRetrieve, vectorSearch } from './retrieve.js'
import { runInference } from './inference.js'
import { deriveAxes } from './data.js'
import type { AxisMap } from './types.js'

// stdout is the product here, so we write to it directly rather than using a
// logger. A tiny color helper keeps the output readable; it degrades to plain
// text when stdout is not a TTY.
const useColor = process.stdout.isTTY
const c = (code: string, s: string) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : s)
const bold = (s: string) => c('1', s)
const dim = (s: string) => c('2', s)
const cyan = (s: string) => c('36', s)
const green = (s: string) => c('32', s)
const yellow = (s: string) => c('33', s)
const magenta = (s: string) => c('35', s)
const out = (s = '') => process.stdout.write(s + '\n')

function section(title: string): void {
  out()
  out(bold('━━ ' + title + ' ' + '━'.repeat(Math.max(0, 64 - title.length))))
}

function fmtAxes(axes: AxisMap): string {
  const parts = Object.entries(axes).map(([k, v]) => `${k}=[${v.join(', ')}]`)
  return parts.length ? parts.join('  ') : dim('(none derived)')
}

function main(): void {
  const query = process.argv.slice(2).join(' ').trim() || 'how do we shorten enterprise sales cycles?'

  const graph = buildDemoGraph()

  out()
  out(bold('Multi-Axis GraphRAG — retrieval trace'))
  out(dim(`corpus: ${graph.artifacts.size} artifacts, ${graph.edges.length} edges`))
  out(`query:  ${cyan(`"${query}"`)}`)

  // --- Query decomposition into axes ---
  const axes = deriveAxes(query)
  section('1. QUERY DECOMPOSITION (natural language → axes)')
  out('derived axes:  ' + fmtAxes(axes))

  // --- Signal 1: raw vector seeds ---
  section('2. VECTOR SEEDS (cosine similarity, top 5)')
  for (const hit of vectorSearch(graph, query, 5)) {
    const a = graph.artifacts.get(hit.id)!
    out(`  ${green(hit.id)} ${dim(`cos=${hit.score.toFixed(3)}`)} [${a.type}] ${a.text.slice(0, 64)}…`)
  }

  // --- Signal 2: axis boosts ---
  section('3. AXIS BOOSTS (artifacts matching derived axes)')
  const boosted = graph
    .list()
    .map((a) => {
      const matched: string[] = []
      for (const [k, vs] of Object.entries(axes)) {
        for (const v of vs) if ((a.axes[k] ?? []).includes(v)) matched.push(`${k}=${v}`)
      }
      return { id: a.id, matched }
    })
    .filter((x) => x.matched.length > 0)
  if (boosted.length === 0) out(dim('  (no axis matches)'))
  for (const b of boosted) out(`  ${yellow(b.id)} ${dim('←')} ${b.matched.join(', ')}`)

  // --- Signal 3: graph expansion ---
  section('4. GRAPH EXPANSION (BFS from vector seeds, depth ≤ 2)')
  const seeds = vectorSearch(graph, query, 5).map((h) => h.id)
  out(dim(`  seeds: ${seeds.join(', ')}`))
  for (const hit of graph.traverse(seeds, 2)) {
    const a = graph.artifacts.get(hit.id)!
    out(
      `  ${magenta(hit.id)} ${dim(`${hit.fromNode}--${hit.viaEdge}-->${hit.id} @depth${hit.depth}`)} ` +
        `[${a.type}] ${a.text.slice(0, 48)}…`,
    )
  }

  // --- Fused + reranked final context set ---
  section('5. FUSED + RERANKED CONTEXT (RRF → MMR)')
  const results = multiAxisRetrieve(graph, query, axes, { topK: 8 })
  results.forEach((r, i) => {
    const sig = r.signals.map((s) => `${s.signal}#${s.rank}`).join(' ')
    out(
      `  ${bold(String(i + 1).padStart(2))}. ${green(r.artifact.id)} ` +
        `${dim(`score=${r.score.toFixed(3)} rrf=${r.rrfScore.toFixed(4)}`)}  [${sig}]`,
    )
    out(`      ${r.artifact.text}`)
    out(`      ${dim('provenance: ' + r.provenance.join('  |  '))}`)
  })

  // --- Inference / drift report ---
  section('6. INFERENCE & DRIFT (self-enriching graph)')
  const report = runInference(graph)

  out(bold('  Derived edges (transitive SUPPORTS):'))
  for (const d of report.derivedEdges) {
    out(`    ${d.edge.from} SUPPORTS ${d.edge.to} ${dim(`(w=${d.edge.weight}, via ${d.via.join(' + ')})`)}`)
  }

  out(bold('  Classifications:'))
  for (const cls of report.classifications) {
    out(`    ${cls.id} → ${cyan(cls.label)} ${dim('(' + cls.reason + ')')}`)
  }

  out(bold('  Tensions surfaced (CONTRADICTS in shared context):'))
  for (const t of report.tensions) {
    out(`    ${t.from} ⟂ ${t.to} ${dim('on ' + t.sharedAxis)}`)
  }

  out(bold('  Drift signals (orphaned nodes):'))
  if (report.drift.length === 0) out(dim('    none'))
  for (const dft of report.drift) {
    out(`    ${yellow('⚠ ' + dft.id)} ${dim('— ' + dft.reason)}`)
  }

  out()
}

main()
