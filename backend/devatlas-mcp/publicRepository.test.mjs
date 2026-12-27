import test from 'node:test'
import assert from 'node:assert/strict'
import { readPublicRepository, normalizeRepository, boundedText, LIMITS } from './publicRepository.mjs'
import { summarizePublicRepository, publicDependencies, publicImpact, publicArchitecture } from './analysis.mjs'

import { fixture, sources, blob, commit } from './fixture.mjs'

test('normalizes only public GitHub identifiers; rejects arbitrary URLs and traversal', () => {
  assert.equal(normalizeRepository('https://github.com/example/demo.git'), 'example/demo')
  for (const value of ['http://github.com/example/demo', 'https://internal.local/example/demo', 'https://github.com/example/demo?token=x', 'https://github.com/example/demo/tree/main', 'example/..', 'https://user@github.com/example/demo']) assert.throws(() => normalizeRepository(value))
})
test('public preview produces source-evidenced dependencies and potential impact', async () => {
  const { fetcher } = fixture()
  const scan = await readPublicRepository({ repository: 'example/demo' }, fetcher)
  assert.equal(scan.commit, commit); assert.equal(scan.coverage.partial, false)
  assert.equal(summarizePublicRepository(scan).data.counts.sourceFiles, 4)
  const deps = publicDependencies(scan, 'src/app.ts')
  assert.equal(deps.data.outgoing.some(e => e.to === 'src/service.ts' && e.status === 'verified'), true)
  assert.equal(publicImpact(scan, 'src/service.ts').data.affected.some(e => e.path === 'src/app.ts'), true)
  assert.ok(publicArchitecture(scan).data.nodes.length > 0)
  assert.equal(JSON.stringify(deps).includes('getUser();'), false)
})
test('private and truncated repositories fail before fetching any source', async () => {
  for (const options of [{ privateRepo: true }, { truncated: true }]) {
    const { fetcher, calls } = fixture(options)
    await assert.rejects(readPublicRepository({ repository: 'example/demo' }, fetcher))
    assert.ok(calls.every(url => url.startsWith('https://api.github.com/')))
  }
})
test('focus path is prioritized, source budget bounded and symlinks and sensitive paths skipped', async () => {
  const data = Object.fromEntries(Array.from({ length: LIMITS.files + 5 }, (_, i) => ['src/' + i + '.ts', 'export const value = 1;']))
  data['src/private-key.ts'] = 'SECRET'; data['src/.env.ts'] = 'SECRET'
  const { fetcher, calls } = fixture({ data, extra: [{ path: 'link.ts', mode: '120000', type: 'blob', sha: blob('target'), size: 6 }] })
  const scan = await readPublicRepository({ repository: 'example/demo', focus_path: 'src/44.ts' }, fetcher)
  assert.ok(scan.coverage.partial); assert.equal(scan.files.length, LIMITS.files)
  assert.ok(scan.files.some(f => f.path === 'src/44.ts'))
  assert.ok(calls.every(url => !/private-key|\.env\.ts|link\.ts/.test(url)))
  await assert.rejects(readPublicRepository({ repository: 'example/demo', focus_path: '../secret.ts' }, fetcher))
})
test('bounded text rejects an oversized streaming response', async () => {
  await assert.rejects(boundedText(new Response('12345'), 4), /size limit/)
})
test('content inconsistent with Git blob metadata is not analyzed', async () => {
  const { fetcher } = fixture()
  const altered = (url, options) => url.endsWith('/src/app.ts') ? Promise.resolve(new Response(sources['src/app.ts'].replace('getUser();', 'notUser();'))) : fetcher(url, options)
  await assert.rejects(readPublicRepository({ repository: 'example/demo', focus_path: 'src/app.ts' }, altered), /No requested supported source/)
})
