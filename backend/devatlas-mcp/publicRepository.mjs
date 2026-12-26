import { languageForPath } from '../../src/lib/languages/adapters.mjs'
import { isGithubFullName, isAuthorizedSourcePath } from '../../src/lib/intelligence/authorizedGithubContract.mjs'

export const LIMITS = Object.freeze({ files: 40, fileBytes: 32 * 1024, sourceBytes: 384 * 1024, treeBytes: 2 * 1024 * 1024, timeoutMs: 18000, workers: 4 })
const SHA = /^[a-f0-9]{40}$/
const API = 'https://api.github.com/repos/'
const RAW = 'https://raw.githubusercontent.com/'

export function normalizeRepository(value) {
  if (typeof value !== 'string' || value.length > 256) throw new Error('Use owner/repository or its public github.com URL.')
  const name = value.trim().replace(/^https:\/\/github\.com\//i, '').replace(/\/$/, '').replace(/\.git$/i, '')
  if (!isGithubFullName(name)) throw new Error('Use owner/repository or its public github.com URL (without a branch, query or credentials).')
  return name
}

export async function boundedText(response, maxBytes) {
  const length = Number(response.headers.get('content-length'))
  if (Number.isFinite(length) && length > maxBytes) throw new Error('Response exceeds the preview size limit.')
  if (!response.body) return ''
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0, content = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maxBytes) throw new Error('Response exceeds the preview size limit.')
      content += decoder.decode(value, { stream: true })
    }
    return content + decoder.decode()
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock() }
}

function classify(path) {
  if (!isAuthorizedSourcePath(path) || /(?:^|\/)[^/]*(?:secret|credential|password|token|\.env|private[-_]?key)[^/]*(?:\/|$)/i.test(path)) return null
  if (/(?:^|\/)(?:pubspec\.yaml|go\.mod)$/i.test(path)) return 'config'
  return languageForPath(path) ?? (/\.sql$/i.test(path) ? 'sql' : null)
}

// No bearer token, private repository, arbitrary URL, checkout, shell, or disk access.
// Inspection is pinned to a public immutable Git commit. Source is request-local.
export async function readPublicRepository({ repository, commit, focus_path }, fetcher = globalThis.fetch) {
  const name = normalizeRepository(repository)
  if (commit !== undefined && !SHA.test(commit)) throw new Error('Commit must be a full 40-character lowercase Git SHA.')
  if (focus_path !== undefined && !classify(focus_path)) throw new Error('Use a supported, repository-relative source path.')
  const signal = AbortSignal.timeout(LIMITS.timeoutMs)
  const base = API + name
  async function request(url, maxBytes, raw = false) {
    const response = await fetcher(url, { signal, redirect: 'error', headers: { Accept: raw ? 'text/plain' : 'application/vnd.github+json', 'User-Agent': 'DevAtlas-Public-MCP' } })
    if (!response.ok) {
      if ([403, 429].includes(response.status)) throw new Error('GitHub public API limit or access restriction; retry later or use local DevAtlas.')
      if (response.status === 404) throw new Error('Public repository or requested commit not found.')
      throw new Error('GitHub request failed; retry later.')
    }
    const text = await boundedText(response, maxBytes)
    return raw ? text : JSON.parse(text)
  }
  const meta = await request(base, 256 * 1024)
  if (meta.private !== false || meta.visibility !== 'public' || typeof meta.full_name !== 'string' || meta.full_name.toLowerCase() !== name.toLowerCase()) throw new Error('Only explicitly public GitHub repositories are supported.')
  if (!commit && (typeof meta.default_branch !== 'string' || !meta.default_branch || meta.default_branch.length > 200)) throw new Error('No default branch found.')
  const selected = await request(base + '/commits/' + encodeURIComponent(commit ?? meta.default_branch), 1024 * 1024)
  const revision = selected.sha, treeSha = selected.commit?.tree?.sha
  if (!SHA.test(revision ?? '') || !SHA.test(treeSha ?? '') || (commit && revision !== commit)) throw new Error('GitHub returned invalid commit metadata.')
  const tree = await request(base + '/git/trees/' + treeSha + '?recursive=1', LIMITS.treeBytes)
  if (tree.sha !== treeSha || !Array.isArray(tree.tree) || tree.truncated === true) throw new Error('Repository tree is incomplete or too large; use local DevAtlas instead.')
  const candidates = tree.tree.filter(item => item?.type === 'blob' && ['100644', '100755'].includes(item.mode)).flatMap(item => {
    const language = classify(item.path)
    return language && SHA.test(item.sha ?? '') && Number.isInteger(item.size) && item.size >= 0 ? [{ ...item, language }] : []
  })
  const seen = new Set(), selectedFiles = []
  let bytes = 0
  candidates.sort((a, b) => Number(b.path === focus_path) - Number(a.path === focus_path) || Number(b.language === 'config') - Number(a.language === 'config') || a.path.localeCompare(b.path))
  for (const item of candidates) {
    if (seen.has(item.path) || selectedFiles.length >= LIMITS.files || item.size > LIMITS.fileBytes || bytes + item.size > LIMITS.sourceBytes) continue
    seen.add(item.path); selectedFiles.push(item); bytes += item.size
  }
  if (focus_path && !selectedFiles.some(item => item.path === focus_path)) throw new Error('Requested file is not available in the bounded source preview.')
  const files = []
  for (let offset = 0; offset < selectedFiles.length; offset += LIMITS.workers) {
    const batch = await Promise.all(selectedFiles.slice(offset, offset + LIMITS.workers).map(async item => {
      const url = RAW + name + '/' + revision + '/' + item.path.split('/').map(encodeURIComponent).join('/')
      const content = await request(url, LIMITS.fileBytes, true)
      const data = new TextEncoder().encode(content)
      if (data.byteLength !== item.size || content.includes('\0')) return null
      // Confirm source bytes are from the immutable Git tree, not an HTML/error response.
      const header = new TextEncoder().encode('blob ' + data.byteLength + '\0')
      const blob = new Uint8Array(header.length + data.length); blob.set(header); blob.set(data, header.length)
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1', blob)), byte => byte.toString(16).padStart(2, '0')).join('')
      if (hash !== item.sha) return null
      return { path: item.path, name: item.path.split('/').at(-1), size: item.size, kind: item.language === 'config' ? 'manifest' : 'source', language: item.language, content }
    }))
    files.push(...batch.filter(Boolean))
  }
  if (!files.some(file => file.kind === 'source') || focus_path && !files.some(file => file.path === focus_path)) throw new Error('No requested supported source was available within preview limits.')
  return { repository: meta.full_name, commit: revision, files, coverage: { supportedFiles: candidates.length, scannedFiles: files.length, scannedBytes: files.reduce((n, f) => n + f.size, 0), partial: files.length !== candidates.length, limits: LIMITS } }
}
