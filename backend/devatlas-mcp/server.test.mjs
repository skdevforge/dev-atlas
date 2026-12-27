import test from 'node:test'
import assert from 'node:assert/strict'
import { createHandler } from './server.mjs'
import { fixture } from './fixture.mjs'

const endpoint = 'https://devatlas.example/mcp'
function invoke(handle, method, params, id = 1) {
  const message = { jsonrpc: '2.0', method, params }
  if (id !== null) message.id = id
  return handle(new Request(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-11-25' }, body: JSON.stringify(message) }))
}

test('stateless entrypoint initializes, lists four read-only tools and analyzes a public repository', async () => {
  const { fetcher, calls } = fixture()
  const handle = createHandler({ fetcher })
  const initial = await invoke(handle, 'initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1.0.0' } })
  assert.equal(initial.status, 200); assert.equal((await initial.json()).result.serverInfo.name, 'devatlas-public')
  const listing = await invoke(handle, 'tools/list', {})
  const tools = (await listing.json()).result.tools
  assert.equal(tools.length, 4)
  assert.ok(tools.every(t => t.annotations.readOnlyHint && !t.annotations.destructiveHint && t.annotations.openWorldHint))
  assert.equal(calls.length, 0)
  const result = await invoke(handle, 'tools/call', { name: 'get_public_repository_summary', arguments: { repository: 'example/demo' } })
  const output = (await result.json()).result
  assert.ok(!output.isError); assert.equal(JSON.parse(output.content[0].text).repository, 'example/demo')
  const invalid = await invoke(handle, 'tools/call', { name: 'get_public_repository_summary', arguments: { repository: 'https://internal.local/foo/bar' } })
  assert.equal((await invalid.json()).result.isError, true)
})

test('transport rejects browser origins, oversized input and unsupported methods', async () => {
  const handle = createHandler({ fetcher: fixture().fetcher })
  assert.equal((await handle(new Request(endpoint))).status, 405)
  assert.equal((await handle(new Request(endpoint, { method: 'POST', headers: { origin: 'https://evil.example' }, body: '{}' }))).status, 403)
  assert.equal((await handle(new Request(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify('x'.repeat(33000)) }))).status, 400)
})
