import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

export const commit = 'a'.repeat(40), tree = 'b'.repeat(40)
export const sources = {
  'src/app.ts': "import { getUser } from './service';\ngetUser();",
  'src/service.ts': 'export function getUser() { return 1; }',
  'src/client.ts': "fetch('/users');",
  'src/api.ts': "app.get('/users', function handler(req,res) { return res.json([]); });",
}
export const blob = content => createHash('sha1').update('blob ' + Buffer.byteLength(content) + '\0').update(content).digest('hex')
export function fixture({ privateRepo = false, data = sources, extra = [], truncated = false } = {}) {
  const calls = []
  const entries = Object.entries(data).map(([path, content]) => ({ path, mode: '100644', type: 'blob', sha: blob(content), size: Buffer.byteLength(content) })).concat(extra)
  const fetcher = async (url, options) => {
    calls.push(url)
    assert.equal(options.redirect, 'error'); assert.equal(options.headers.Authorization, undefined)
    if (url === 'https://api.github.com/repos/example/demo') return Response.json({ full_name: 'example/demo', private: privateRepo, visibility: privateRepo ? 'private' : 'public', default_branch: 'main' })
    if (url === 'https://api.github.com/repos/example/demo/commits/main' || url.endsWith('/commits/' + commit)) return Response.json({ sha: commit, commit: { tree: { sha: tree } } })
    if (url.endsWith('/git/trees/' + tree + '?recursive=1')) return Response.json({ sha: tree, tree: entries, truncated })
    const prefix = 'https://raw.githubusercontent.com/example/demo/' + commit + '/'
    if (url.startsWith(prefix)) return new Response(data[decodeURIComponent(url.slice(prefix.length))] ?? '', { status: 200 })
    throw new Error('Unexpected network request: ' + url)
  }
  return { fetcher, calls }
}

