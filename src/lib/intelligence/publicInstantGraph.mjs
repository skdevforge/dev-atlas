import { languageForPath } from '../languages/adapters.mjs'
import { AUTHORIZED_GRAPH_LIMITS, isGithubFullName, isAuthorizedSourcePath } from './authorizedGithubContract.mjs'
import { buildGithubGraphFromSource, validBranch } from './authorizedGithubScan.mjs'

export const INSTANT_LIMITS = Object.freeze({ files: AUTHORIZED_GRAPH_LIMITS.files, fileBytes: 512 * 1024, sourceBytes: 10 * 1024 * 1024 })
const SHA = /^[a-f0-9]{40}$/
const API = 'https://api.github.com/repos/'
const RAW = 'https://raw.githubusercontent.com/'
const SITE = 'https://skdevforge.github.io/dev-atlas/'

export function parseInstantRepository(input) {
  const text = String(input ?? '').trim()
  if (isGithubFullName(text)) return text
  try {
    const url = new URL(text.startsWith('github.com/') ? 'https://'+text : text)
    if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.port || url.username || url.password) return null
    const path = url.pathname.replace(/^\//, '').replace(/\/$/, '').replace(/\.git$/i, '')
    return isGithubFullName(path) ? path : null
  } catch { return null }
}
export function instantShareLink(repository, commit) {
  if (!isGithubFullName(repository) || !SHA.test(commit)) throw new Error('Invalid public repository or commit.')
  const url = new URL(SITE)
  url.searchParams.set('repo', repository)
  url.searchParams.set('commit', commit)
  url.hash = 'instant'
  return url.href
}
export function readInstantLink(search) {
  const params = new URLSearchParams(search)
  const repository = params.get('repo'), commit = params.get('commit')
  return isGithubFullName(repository) && SHA.test(commit ?? '') ? {repository, commit} : null
}
function language(path) {
  return languageForPath(path) ?? (/\.sql$/i.test(path) ? 'sql' : /(^|\/)(pubspec\.yaml|go\.mod)$/.test(path) ? 'config' : null)
}
function checkAbort(signal) {
  if (signal?.aborted) throw new DOMException('Scan canceled.', 'AbortError')
}
async function bytesBounded(response, maximum) {
  const length = Number(response.headers?.get('content-length'))
  if (length > maximum) throw new Error('Response exceeds the scan limit.')
  if (!response.body) {
    const bytes = new Uint8Array(await response.arrayBuffer())
    if (bytes.length > maximum) throw new Error('Response exceeds the scan limit.')
    return bytes
  }
  const reader = response.body.getReader(), chunks = []
  let size = 0
  try {
    while (true) {
      const {done, value} = await reader.read()
      if (done) break
      size += value.length
      if (size > maximum) throw new Error('Response exceeds the scan limit.')
      chunks.push(value)
    }
  } catch (error) { await reader.cancel().catch(()=>{}); throw error }
  finally { reader.releaseLock() }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
  return bytes
}
async function verifySource(response, entry) {
  const bytes = await bytesBounded(response, INSTANT_LIMITS.fileBytes)
  if (bytes.length !== entry.size || bytes.includes(0)) return null
  const prefix = new TextEncoder().encode('blob ' + bytes.length + '\0')
  const input = new Uint8Array(prefix.length + bytes.length)
  input.set(prefix); input.set(bytes, prefix.length)
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1', input)), byte=>byte.toString(16).padStart(2,'0')).join('')
  if (hash !== entry.sha) return null
  try { return new TextDecoder('utf-8',{fatal:true}).decode(bytes) } catch { return null }
}

/** Public-only, read-only, pinned local analysis. No tokens, execution, upload or storage. */
export async function scanPublicInstant(input, {commit: requestedCommit, fetcher = fetch, signal, onProgress = ()=>{}} = {}) {
  const repository = parseInstantRepository(input)
  if (!repository) throw new Error('Enter a public GitHub repository URL, e.g. https://github.com/owner/repo.')
  if (requestedCommit !== undefined && !SHA.test(requestedCommit)) throw new Error('Invalid shared commit.')
  checkAbort(signal)
  const request = async (url, label, maxBytes) => {
    checkAbort(signal)
    let response
    try { response = await fetcher(url, {signal, credentials:'omit', redirect:'error', headers:{Accept:'application/vnd.github+json'}}) }
    catch (error) { checkAbort(signal); throw new Error(label + ' could not be reached. Check your connection and retry.', {cause:error}) }
    if (response.status === 403 || response.status === 429) throw new Error('GitHub rate limit or access restriction. Wait and retry, or use local folder import in the workspace.')
    if (response.status === 404) throw new Error(label + ' not found. Check that this repository and commit are public.')
    if (!response.ok) throw new Error(label + ' failed (HTTP ' + response.status + ').')
    return JSON.parse(new TextDecoder().decode(await bytesBounded(response,maxBytes)))
  }
  onProgress({phase:'Resolving public repository',done:0,total:0})
  const meta = await request(API+repository,'Public repository',512*1024)
  if (meta.private !== false || !validBranch(meta.default_branch)) throw new Error('Only public repositories with a valid default branch are supported.')
  const ref = requestedCommit ?? meta.default_branch
  const revision = await request(API+repository+'/commits/'+encodeURIComponent(ref),'Commit',2*1024*1024)
  const commit = revision.sha, treeSha = revision.commit?.tree?.sha
  if (!SHA.test(commit ?? '') || !SHA.test(treeSha ?? '') || (requestedCommit && commit !== requestedCommit)) throw new Error('GitHub did not return the requested commit.')
  const tree = await request(API+repository+'/git/trees/'+treeSha+'?recursive=1','Repository tree',12*1024*1024)
  if (tree.sha !== treeSha || !Array.isArray(tree.tree)) throw new Error('Unexpected GitHub tree response.')
  const candidates = tree.tree.filter(entry=>entry?.type==='blob' && ['100644','100755'].includes(entry.mode) && isAuthorizedSourcePath(entry.path) && language(entry.path))
  if (!candidates.some(entry=>language(entry.path)!=='config')) throw new Error('No supported source files found. Instant supports JavaScript, TypeScript, Python, Dart, Java, Go, Rust and SQL.')
  const selected=[], seen=new Set()
  let plannedBytes=0
  // Keep root manifests available for Dart/Go import resolution.
  const auxiliary=entry=>Number(/(?:^|\/)(?:tests?|__tests__|fixtures|examples|docs|benchmarks?)(?:\/|$)|\.(?:spec|test)\.[^.]+$/i.test(entry.path))
  const ordered=[...candidates].sort((a,b)=>Number(language(b.path)==='config')-Number(language(a.path)==='config') || auxiliary(a)-auxiliary(b) || a.path.localeCompare(b.path))
  for (const entry of ordered) {
    if(selected.length>=INSTANT_LIMITS.files) break
    if(seen.has(entry.path)||!SHA.test(entry.sha??'')||!Number.isInteger(entry.size)||entry.size<0||entry.size>INSTANT_LIMITS.fileBytes||plannedBytes+entry.size>INSTANT_LIMITS.sourceBytes)continue
    selected.push(entry);seen.add(entry.path);plannedBytes+=entry.size
  }
  let done=0
  const source=[]
  onProgress({phase:'Reading supported public files',done,total:selected.length})
  for (let i=0;i<selected.length;i+=6) {
    checkAbort(signal)
    const batch=await Promise.all(selected.slice(i,i+6).map(async entry=>{
      try {
        const url=RAW+repository+'/'+commit+'/'+entry.path.split('/').map(encodeURIComponent).join('/')
        const response=await fetcher(url,{signal,credentials:'omit',redirect:'error'})
        if (!response.ok) return null
        const content=await verifySource(response,entry)
        return content===null?null:{path:entry.path,language:language(entry.path),content}
      } catch { checkAbort(signal); return null }
    }))
    for(const file of batch) if(file)source.push(file)
    done+=batch.length
    onProgress({phase:'Reading supported public files',done,total:selected.length})
  }
  checkAbort(signal)
  if (!source.some(file=>file.language!=='config')) throw new Error('No source files could be verified within the scan limits. Try a smaller repository or the local workspace.')
  onProgress({phase:'Building the architecture graph',done,total:selected.length})
  const graph=buildGithubGraphFromSource(source,repository,requestedCommit?'Pinned commit':meta.default_branch,commit,Boolean(tree.truncated)||source.length!==candidates.length)
  if(new TextEncoder().encode(JSON.stringify(graph)).length>AUTHORIZED_GRAPH_LIMITS.bytes)throw new Error('Graph exceeds export limits. Use a smaller repository.')
  return {graph,candidateCount:candidates.length,skipped:candidates.length-source.length}
}

export function createInstantDemo() {
  const files = [
    ['frontend/App.tsx', "import {loadTasks} from './api'\nexport function App(){return loadTasks()}"],
    ['frontend/api.ts', "import {Task} from '../shared/task'\nexport async function loadTasks(): Promise<Task[]> {return fetch('/api/tasks').then(r=>r.json())}"],
    ['shared/task.ts', "export type Task = { id: string; title: string }"],
    ['backend/routes.ts', "import {listTasks} from './service'\napp.get('/api/tasks', listTasks)"],
    ['backend/service.ts', "import {Task} from '../shared/task'\nimport {db} from './db'\nexport function listTasks(){return db.from('tasks').select('*')}"],
    ['backend/db.ts', "export const db = createClient('https://example.invalid','public-placeholder')"],
    ['database/schema.sql', "CREATE TABLE tasks (id text PRIMARY KEY, title text NOT NULL);"]
  ]
  return buildGithubGraphFromSource(files.map(([path,content])=>({path,content,language:language(path)})),'devatlas/example','demo','0'.repeat(40),false)
}
