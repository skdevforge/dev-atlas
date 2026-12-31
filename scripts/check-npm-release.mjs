// Inspect our generated tarball without evaluating its package or lifecycle scripts.
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import path from 'node:path'
const [archive,version,channel]=process.argv.slice(2)
if(!archive||!version||!['lab','stable'].includes(channel))throw Error('Usage: node scripts/check-npm-release.mjs <archive> <version> <lab|stable>')
if(channel==='lab'?!/^\d+\.\d+\.\d+-lab\.\d+$/.test(version):!/^\d+\.\d+\.\d+$/.test(version))throw Error('Version/channel mismatch')
if(path.basename(archive)!=='devatlas-cli-'+version+'.tgz')throw Error('Archive filename/version mismatch')
const sha=createHash('sha256').update(readFileSync(archive)).digest('hex')
const expected=readFileSync(archive+'.sha256','utf8').trim()
if(expected!==sha+'  '+path.basename(archive))throw Error('Archive SHA-256 mismatch')
const entries=execFileSync('tar',['-tzf',archive],{encoding:'utf8',maxBuffer:8*1024*1024}).trim().split(/\r?\n/)
const allowed=new Set(['package.json','README.md','LICENSE','web','mcp-server','src','cli'])
if(entries.some(n=>!n.startsWith('package/')||n.split('/').includes('..')||!allowed.has(n.split('/')[1])||/(?:^|\/)(?:\.env(?:\.|$)|\.npmrc|node_modules|\.git)(?:\/|$)?/.test(n)))throw Error('Unexpected archive content')
for(const entry of ['package/package.json','package/LICENSE','package/cli/devatlas.mjs','package/mcp-server/server.mjs','package/web/index.html'])if(!entries.includes(entry))throw Error('Missing required archive entry: '+entry)
const pkg=JSON.parse(execFileSync('tar',['-xOzf',archive,'package/package.json'],{encoding:'utf8'}))
if(pkg.name!=='@skdevforge/devatlas-cli'||pkg.version!==version||pkg.bin?.devatlas!=='cli/devatlas.mjs'||pkg.publishConfig?.registry!=='https://registry.npmjs.org/'||pkg.publishConfig?.access!=='public'||Object.keys(pkg.scripts??{}).length)throw Error('Unexpected npm identity, version, entrypoint, publishing config or lifecycle scripts')
console.log(JSON.stringify({status:'verified-local-archive',name:pkg.name,version,channel,sha256:sha,files:entries.length,publication:false},null,2))
