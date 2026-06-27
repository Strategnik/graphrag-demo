/**
 * Synthetic GTM knowledge graph for a FICTIONAL company: "Acme Telemetry",
 * a made-up B2B observability/telemetry SaaS. Every persona, metric, and
 * play below is invented for demonstration. None of it is real customer,
 * tenant, or proprietary data.
 *
 * The corpus is intentionally small (22 artifacts, 26 edges) and coherent
 * so the retrieval mechanics are easy to follow by eye.
 *
 * Axes used throughout:
 *   funnel_stage : awareness | consideration | evaluation | decision | expansion
 *   persona      : vp_revops | platform_engineer | cfo | ciso | sales_director
 *   topic        : sales_cycle | pricing | security | integration | roi |
 *                  onboarding | competition
 */

import type { ArtifactInput, Edge, AxisMap } from './types.js'

export const ARTIFACTS: ArtifactInput[] = [
  {
    id: 'a01',
    type: 'play',
    text: 'Compress enterprise evaluations by shipping a 30-minute guided proof-of-value sandbox so buyers see telemetry flowing before procurement gets involved.',
    axes: { funnel_stage: ['evaluation', 'decision'], persona: ['platform_engineer', 'vp_revops'], topic: ['sales_cycle', 'onboarding'] },
  },
  {
    id: 'a02',
    type: 'claim',
    text: 'Enterprise deals at Acme Telemetry stall in security review; the evaluation runs 71 days on average when the CISO is looped in late.',
    axes: { funnel_stage: ['evaluation'], persona: ['ciso', 'vp_revops'], topic: ['sales_cycle', 'security'] },
  },
  {
    id: 'a03',
    type: 'play',
    text: 'Pre-clear security by publishing the SOC 2 report and a self-serve data-handling FAQ, shrinking CISO review from weeks to days.',
    axes: { funnel_stage: ['evaluation', 'decision'], persona: ['ciso'], topic: ['security', 'sales_cycle'] },
  },
  {
    id: 'a04',
    type: 'persona',
    text: 'The VP of RevOps owns pipeline forecast accuracy and is measured on win rate and how long deals take to close.',
    axes: { persona: ['vp_revops'], topic: ['sales_cycle', 'roi'] },
  },
  {
    id: 'a05',
    type: 'persona',
    text: 'Platform engineers evaluate Acme Telemetry on ingestion latency, SDK ergonomics, and how much integration effort it takes to wire up.',
    axes: { persona: ['platform_engineer'], topic: ['integration'] },
  },
  {
    id: 'a06',
    type: 'objection',
    text: 'Buyers object that ripping out the incumbent observability stack mid-quarter is too risky.',
    axes: { funnel_stage: ['decision'], persona: ['platform_engineer', 'ciso'], topic: ['competition', 'integration'] },
  },
  {
    id: 'a07',
    type: 'play',
    text: 'Run a side-by-side dual-write integration so Acme Telemetry ingests in parallel with the incumbent, eliminating rip-and-replace risk.',
    axes: { funnel_stage: ['evaluation', 'decision'], persona: ['platform_engineer'], topic: ['integration', 'competition'] },
  },
  {
    id: 'a08',
    type: 'metric',
    text: 'Accounts that finish the guided sandbox convert at 3.1x the rate of demo-only accounts.',
    axes: { funnel_stage: ['evaluation'], topic: ['roi', 'sales_cycle'] },
  },
  {
    id: 'a09',
    type: 'claim',
    text: 'ROI lands with the CFO when framed as incident-minutes avoided rather than seats purchased.',
    axes: { funnel_stage: ['decision'], persona: ['cfo'], topic: ['roi', 'pricing'] },
  },
  {
    id: 'a10',
    type: 'play',
    text: 'Arm champions with a one-page CFO business case that translates telemetry coverage into downtime cost avoided.',
    axes: { funnel_stage: ['decision'], persona: ['cfo', 'vp_revops'], topic: ['roi', 'pricing'] },
  },
  {
    id: 'a11',
    type: 'claim',
    text: 'Usage-based pricing creates budget anxiety for CFOs who fear an unbounded ingestion bill.',
    axes: { funnel_stage: ['decision'], persona: ['cfo'], topic: ['pricing'] },
  },
  {
    id: 'a12',
    type: 'play',
    text: 'Offer a spend cap and monthly usage alerts to neutralize the CFO unbounded-bill objection.',
    axes: { funnel_stage: ['decision'], persona: ['cfo'], topic: ['pricing'] },
  },
  {
    id: 'a13',
    type: 'channel',
    text: 'Technical webinars on instrumentation best practices drive the highest-intent platform-engineer pipeline.',
    axes: { funnel_stage: ['awareness', 'consideration'], persona: ['platform_engineer'], topic: ['integration'] },
  },
  {
    id: 'a14',
    type: 'claim',
    text: 'Most top-of-funnel traffic arrives through engineering blog posts about reducing alert fatigue.',
    axes: { funnel_stage: ['awareness'], persona: ['platform_engineer'], topic: ['integration'] },
  },
  {
    id: 'a15',
    type: 'play',
    text: 'Nurture consideration-stage platform engineers with a hands-on instrumentation course instead of sales emails.',
    axes: { funnel_stage: ['consideration'], persona: ['platform_engineer'], topic: ['onboarding', 'integration'] },
  },
  {
    id: 'a16',
    type: 'objection',
    text: 'Sales directors complain that long enterprise cycles wreck quarterly forecast accuracy.',
    axes: { funnel_stage: ['evaluation', 'decision'], persona: ['sales_director', 'vp_revops'], topic: ['sales_cycle'] },
  },
  {
    id: 'a17',
    type: 'play',
    text: 'Install mutual action plans with dated close steps to keep enterprise evaluations on a predictable timeline.',
    axes: { funnel_stage: ['evaluation', 'decision'], persona: ['sales_director', 'vp_revops'], topic: ['sales_cycle'] },
  },
  {
    id: 'a18',
    type: 'metric',
    text: 'Deals with a signed mutual action plan close 22 days faster on average.',
    axes: { funnel_stage: ['decision'], persona: ['sales_director'], topic: ['sales_cycle'] },
  },
  {
    id: 'a19',
    type: 'claim',
    text: 'Expansion revenue concentrates in accounts that adopt distributed tracing within 60 days of go-live.',
    axes: { funnel_stage: ['expansion'], persona: ['platform_engineer'], topic: ['onboarding', 'roi'] },
  },
  {
    id: 'a20',
    type: 'play',
    text: 'Trigger an expansion play once tracing adoption crosses 60% of services, pitching the premium tier to the economic buyer.',
    axes: { funnel_stage: ['expansion'], persona: ['cfo', 'vp_revops'], topic: ['roi', 'pricing'] },
  },
  {
    // Graph-only relevance: this artifact shares the sales_cycle axis and is
    // wired to a strong seed (a16), but its wording barely overlaps the
    // sample query — so it surfaces via traversal, not vector search.
    id: 'a21',
    type: 'claim',
    text: 'Procurement legal redlines on the master agreement add unpredictable delay near the finish line.',
    axes: { funnel_stage: ['decision'], persona: ['vp_revops'], topic: ['sales_cycle'] },
  },
  {
    // Planted ORPHAN: zero edges. The inference engine should flag it as drift.
    id: 'a22',
    type: 'note',
    text: 'Legacy on-prem agent runbook from the 2019 product line; no current owner.',
    axes: { topic: ['integration'] },
  },
]

export const EDGES: Edge[] = [
  { from: 'a01', to: 'a02', type: 'SUPPORTS', weight: 0.9 }, // sandbox addresses the security-stall claim
  { from: 'a08', to: 'a01', type: 'SUPPORTS', weight: 0.85 }, // conversion metric backs the sandbox play
  { from: 'a03', to: 'a02', type: 'SUPPORTS', weight: 0.9 }, // pre-clearing security addresses the stall
  { from: 'a01', to: 'a03', type: 'RELATES_TO', weight: 0.6 },
  { from: 'a07', to: 'a06', type: 'CONTRADICTS', weight: 0.9 }, // dual-write refutes rip-and-replace risk
  { from: 'a07', to: 'a05', type: 'RELATES_TO', weight: 0.6 },
  { from: 'a06', to: 'a05', type: 'RELATES_TO', weight: 0.5 },
  { from: 'a10', to: 'a09', type: 'SUPPORTS', weight: 0.9 }, // CFO business case backs the ROI framing
  { from: 'a12', to: 'a11', type: 'CONTRADICTS', weight: 0.9 }, // spend cap neutralizes pricing anxiety
  { from: 'a12', to: 'a09', type: 'RELATES_TO', weight: 0.5 },
  { from: 'a09', to: 'a11', type: 'RELATES_TO', weight: 0.5 },
  { from: 'a17', to: 'a16', type: 'SUPPORTS', weight: 0.95 }, // MAPs address the forecast objection
  { from: 'a18', to: 'a17', type: 'SUPPORTS', weight: 0.9 }, // metric backs the MAP play
  { from: 'a16', to: 'a21', type: 'RELATES_TO', weight: 0.7 }, // forecast pain vs procurement delay (graph-only path from a top seed)
  { from: 'a16', to: 'a04', type: 'RELATES_TO', weight: 0.5 },
  { from: 'a16', to: 'a18', type: 'RELATES_TO', weight: 0.5 },
  { from: 'a02', to: 'a16', type: 'RELATES_TO', weight: 0.6 }, // two views of the same sales-cycle problem
  { from: 'a13', to: 'a05', type: 'RELATES_TO', weight: 0.5 },
  { from: 'a14', to: 'a13', type: 'RELATES_TO', weight: 0.5 },
  { from: 'a15', to: 'a14', type: 'RELATES_TO', weight: 0.5 },
  { from: 'a15', to: 'a13', type: 'SUPPORTS', weight: 0.6 },
  { from: 'a19', to: 'a20', type: 'SUPPORTS', weight: 0.9 }, // expansion claim backs the expansion play
  { from: 'a20', to: 'a09', type: 'RELATES_TO', weight: 0.5 },
  { from: 'a10', to: 'a20', type: 'RELATES_TO', weight: 0.5 },
  { from: 'a08', to: 'a18', type: 'RELATES_TO', weight: 0.5 },
  { from: 'a04', to: 'a05', type: 'RELATES_TO', weight: 0.4 },
]

/**
 * Tiny, transparent query→axis lexicon. Production decomposes the query into
 * axes with an LLM; here a keyword map keeps it deterministic and inspectable.
 * Maps surface phrases to (axis, value) pairs that exist in the corpus above.
 */
export const AXIS_LEXICON: Record<string, Record<string, string[]>> = {
  funnel_stage: {
    awareness: ['awareness', 'top of funnel', 'discover'],
    consideration: ['consideration', 'nurture', 'educate'],
    evaluation: ['evaluation', 'evaluate', 'poc', 'proof of value', 'trial', 'sandbox'],
    decision: ['decision', 'procurement', 'closing', 'close', 'contract', 'negotiat'],
    expansion: ['expansion', 'expand', 'upsell', 'renewal', 'renew'],
  },
  persona: {
    vp_revops: ['revops', 'revenue operations', 'forecast'],
    platform_engineer: ['engineer', 'platform', 'developer', 'sdk', 'instrumentation'],
    cfo: ['cfo', 'finance', 'budget', 'economic buyer'],
    ciso: ['ciso', 'security', 'compliance'],
    sales_director: ['sales director', 'quota', 'rep', 'sales team'],
  },
  topic: {
    sales_cycle: ['sales cycle', 'cycle', 'shorten', 'faster', 'speed up', 'stall', 'timeline', 'enterprise sales', 'deal velocity'],
    pricing: ['pricing', 'price', 'cost', 'budget', 'bill', 'spend'],
    security: ['security', 'soc 2', 'compliance', 'data handling'],
    integration: ['integration', 'integrate', 'migrate', 'rip', 'incumbent'],
    roi: ['roi', 'value', 'business case', 'return'],
    onboarding: ['onboarding', 'adoption', 'go-live', 'go live', 'activate'],
    competition: ['competitor', 'competition', 'incumbent', 'displace', 'switch'],
  },
}

/**
 * Decompose a natural-language query into target axes using AXIS_LEXICON.
 * Returns only the axes/values whose trigger phrases appear in the query.
 */
export function deriveAxes(query: string): AxisMap {
  const lower = query.toLowerCase()
  const axes: AxisMap = {}
  for (const [axis, values] of Object.entries(AXIS_LEXICON)) {
    for (const [value, triggers] of Object.entries(values)) {
      if (triggers.some((t) => lower.includes(t))) {
        axes[axis] = axes[axis] ?? []
        if (!axes[axis].includes(value)) axes[axis].push(value)
      }
    }
  }
  return axes
}
