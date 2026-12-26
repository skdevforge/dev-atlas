import { buildDependencyGraph } from '../../src/lib/dependencyGraph.mjs'
import { buildAdditionalDependencyGraph } from '../../src/lib/languages/adapters.mjs'
import { buildHierarchicalGraph } from '../../src/lib/hierarchicalGraph.mjs'
import { analyzeFullStackArchitecture } from '../../src/lib/intelligence/fullStackArchitecture.mjs'

const LIMIT = 80
const limitations = [
  'Bounded public-source preview; omitted files may hide dependencies or change the apparent impact.',
  'Language adapters use static heuristic analysis. Inferred edges are not proof of runtime behavior.',
  'No live database, private repository, source execution, or local machine access.',
]

function dependencyInfo(scan) {
  const source = scan.files.filter(file => file.kind === 'source')
  const pubspec = scan.files.find(file => file.path.endsWith('pubspec.yaml'))
  const packageName = pubspec?.content.match(/^name:\s*([A-Za-z0-9_]+)/m)?.[1] ?? ''
  const goModules = scan.files.filter(file => file.path.endsWith('go.mod')).flatMap(file => {
    const module = file.content.match(/^module\s+([^\s]+)/m)?.[1]
    return module ? [{ module, directory: file.path.split('/').slice(0,-1).join('/') }] : []
  })
  const base = buildDependencyGraph(source.filter(file => ['dart', 'python'].includes(file.language)), { packageName })
  const extra = buildAdditionalDependencyGraph(source.filter(file => file.language !== 'sql'), goModules)
  const verified = [...base.edges, ...extra.edges].filter(edge => edge.status === 'verified').map(({ from, to, line, status }) => ({ from, to, line, status }))
  const unresolved = [...base.unresolved, ...extra.unresolved].map(({ from, line, reason }) => ({ from, line, reason }))
  const hierarchy = buildHierarchicalGraph(source.map(({ path, language }) => ({ path, language, kind: 'source' })), verified)
  return { source, verified, unresolved, hierarchy }
}
function envelope(scan, data) {
  return { repository: scan.repository, commit: scan.commit, coverage: scan.coverage, evidenceBase: 'https://github.com/' + scan.repository + '/blob/' + scan.commit + '/', limitations, data }
}

export function summarizePublicRepository(scan) {
  const { source, verified, unresolved, hierarchy } = dependencyInfo(scan)
  const languages = {}
  for (const file of source) languages[file.language] = (languages[file.language] ?? 0) + 1
  return envelope(scan, { counts: { sourceFiles: source.length, modules: hierarchy.modules.length, verifiedImports: verified.length, unresolvedImports: unresolved.length }, languages, modules: hierarchy.modules.map(module => ({ id: module.id, paths: module.files.map(file => file.path) })), moduleLinks: hierarchy.edges.slice(0, LIMIT), linksTruncated: hierarchy.edges.length > LIMIT })
}

export function publicDependencies(scan, filePath) {
  const { source, verified, unresolved } = dependencyInfo(scan)
  if (!source.some(file => file.path === filePath)) throw new Error('File not included in the bounded preview.')
  const incoming = verified.filter(edge => edge.to === filePath), outgoing = verified.filter(edge => edge.from === filePath), unknown = unresolved.filter(edge => edge.from === filePath)
  return envelope(scan, { filePath, incoming: incoming.slice(0, LIMIT), outgoing: outgoing.slice(0, LIMIT), unresolved: unknown.slice(0, LIMIT), resultTruncated: [incoming, outgoing, unknown].some(a => a.length > LIMIT) })
}

export function publicImpact(scan, filePath) {
  const { source, verified } = dependencyInfo(scan)
  if (!source.some(file => file.path === filePath)) throw new Error('File not included in the bounded preview.')
  const seen = new Set([filePath]), queue = [{ path: filePath, depth: 0 }], affected = []
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i]
    for (const edge of verified.filter(edge => edge.to === node.path)) {
      if (seen.has(edge.from)) continue
      seen.add(edge.from); const next = { path: edge.from, depth: node.depth + 1 }; queue.push(next)
      affected.push({ ...next, via: edge.to, line: edge.line, status: 'potential-impact' })
    }
  }
  return envelope(scan, { filePath, affected: affected.slice(0, LIMIT), resultTruncated: affected.length > LIMIT })
}

export function publicArchitecture(scan) {
  const graph = analyzeFullStackArchitecture(scan.files.filter(file => file.kind === 'source'))
  // Keep evidence metadata but never return source excerpts, arbitrary strings or credentials.
  const nodes = graph.nodes.slice(0, LIMIT).map(n => ({ id: n.id, label: n.label, type: n.type, path: n.evidence.path, line: n.evidence.lineStart, status: n.evidence.status }))
  const ids = new Set(nodes.map(n => n.id))
  const edges = graph.edges.filter(e => ids.has(e.from) && ids.has(e.to)).slice(0, LIMIT).map(e => ({ from: e.from, to: e.to, type: e.type, path: e.evidence.path, line: e.evidence.lineStart, status: e.status }))
  return envelope(scan, { summary: graph.summary, nodes, edges, resultTruncated: graph.summary.truncated || nodes.length < graph.nodes.length || edges.length < graph.edges.length, architectureLimitations: graph.limitations })
}
