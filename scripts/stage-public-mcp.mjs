import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const target = await mkdtemp(path.join(tmpdir(), 'devatlas-public-mcp-'))
const backend = 'backend/devatlas-mcp/'
for (const name of ['index.ts', 'server.mjs', 'analysis.mjs', 'publicRepository.mjs', 'deno.json']) {
  const source = await readFile(path.join(root, backend, name), 'utf8')
  await writeFile(path.join(target, name), source.replaceAll('../../src/lib/', './lib/'))
}
for (const name of ['dependencyGraph.mjs', 'hierarchicalGraph.mjs', 'languages/adapters.mjs', 'intelligence/authorizedGithubContract.mjs', 'intelligence/fullStackArchitecture.mjs', 'intelligence/contracts.mjs']) {
  const destination = path.join(target, 'lib', name)
  await mkdir(path.dirname(destination), { recursive: true })
  await writeFile(destination, await readFile(path.join(root, 'src/lib', name)))
}
console.log(target)
