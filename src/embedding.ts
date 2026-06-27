/**
 * Local, deterministic embedding function.
 *
 * IMPORTANT: this is a *stand-in*, not a production embedding model. It maps
 * text into a fixed-dimension vector using hashed lexical features (word
 * unigrams, word bigrams, and character trigrams) with signed feature
 * hashing and L2 normalization. It is deterministic, dependency-free, and
 * runs with zero external services — which is exactly what a public demo
 * needs.
 *
 * In production you swap this single module for a real embedding model
 * (e.g. a transformer) behind the same `embed(text) => number[]` interface.
 * Nothing else in the retrieval pipeline has to change: cosine similarity,
 * RRF fusion, graph traversal, and MMR all operate on the resulting vectors.
 */

/** Embedding dimensionality. Larger = fewer hash collisions, more memory. */
export const EMBEDDING_DIM = 256

/** FNV-1a 32-bit hash — fast, deterministic, well-distributed. */
function fnv1a(input: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/**
 * Add a hashed feature into the vector using the signed-hashing trick: the
 * low bits choose the bucket, one higher bit chooses the sign. Signed
 * hashing keeps collisions unbiased (they cancel in expectation rather than
 * always inflating a bucket).
 */
function addFeature(vector: number[], feature: string, weight: number): void {
  const h = fnv1a(feature)
  const index = h % EMBEDDING_DIM
  const sign = (h >>> 16) & 1 ? 1 : -1
  vector[index] += sign * weight
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
}

function l2normalize(vector: number[]): number[] {
  let sumSquares = 0
  for (const value of vector) sumSquares += value * value
  const norm = Math.sqrt(sumSquares) || 1
  return vector.map((value) => value / norm)
}

/**
 * Embed text into a deterministic, L2-normalized vector.
 *
 * Feature families (each weighted):
 *  - word unigrams  → topical signal
 *  - word bigrams   → short-phrase signal ("sales cycle")
 *  - char trigrams  → fuzzy / morphological robustness ("cycle" ~ "cycles")
 */
export function embed(text: string): number[] {
  const vector = new Array<number>(EMBEDDING_DIM).fill(0)
  const tokens = tokenize(text)

  for (const token of tokens) {
    addFeature(vector, `w:${token}`, 1.0)
    const padded = `#${token}#`
    for (let i = 0; i + 3 <= padded.length; i++) {
      addFeature(vector, `c:${padded.slice(i, i + 3)}`, 0.5)
    }
  }
  for (let i = 0; i + 1 < tokens.length; i++) {
    addFeature(vector, `b:${tokens[i]}_${tokens[i + 1]}`, 0.8)
  }

  return l2normalize(vector)
}

/**
 * Cosine similarity. Because `embed()` returns L2-normalized vectors, this
 * reduces to a dot product. Returns a value in roughly [-1, 1].
 */
export function cosine(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error(`Vector length mismatch: ${a.length} vs ${b.length}`)
  }
  let dot = 0
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i]
  return dot
}
