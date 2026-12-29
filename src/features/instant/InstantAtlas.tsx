import {useEffect,useMemo,useRef,useState,type FormEvent} from 'react'
import {RepositoryOverviewGraph} from '../authorized-github/RepositoryOverviewGraph'
import {classifyRepositoryLayers} from '../../lib/intelligence/repositoryLayers.mjs'
import {createInstantDemo,instantShareLink,parseInstantRepository,readInstantLink,INSTANT_LIMITS,type InstantProgress,type InstantResult} from '../../lib/intelligence/publicInstantGraph.mjs'
import {exportInstantGraph} from './exportInstantGraph'
import './instant.css'

type Mode='modules'|'files'|'module'|'focus'
type Scan={result:InstantResult;demo:boolean}
const showcases=[
 {repository:'expressjs/express',name:'Express',detail:'JavaScript · HTTP framework'},
 {repository:'pallets/flask',name:'Flask',detail:'Python · web framework'},
 {repository:'fastapi/fastapi',name:'FastAPI',detail:'Python · API framework'},
 {repository:'honojs/hono',name:'Hono',detail:'TypeScript · web framework'},
 {repository:'gothinkster/node-express-realworld-example-app',name:'RealWorld API',detail:'Node.js · application backend'},
 {repository:'sindresorhus/ky',name:'Ky',detail:'TypeScript · HTTP client'},
]
const backendTypes=new Set(['backend-route','backend-handler','backend-service','edge-function','database-object'])

export function InstantAtlas(){
  const [shared]=useState(()=>readInstantLink(window.location.search))
  const [input,setInput]=useState(shared?'https://github.com/'+shared.repository:'')
  const [pin,setPin]=useState(shared?.commit)
  const [scan,setScan]=useState<Scan|null>(null)
  const [progress,setProgress]=useState<InstantProgress|null>(null)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [mode,setMode]=useState<Mode>('modules')
  const [selected,setSelected]=useState('')
  const [exporting,setExporting]=useState(false)
  const worker=useRef<Worker|null>(null)
  const timer=useRef<number|undefined>(undefined)
  const resultRef=useRef<HTMLDivElement>(null)
  const sectionRef=useRef<HTMLElement>(null)
  const graph=scan?.result.graph
  const layers=useMemo(()=>graph?classifyRepositoryLayers(graph):null,[graph])
  const share=scan&&!scan.demo?instantShareLink(scan.result.graph.repository,scan.result.graph.commit):null
  function stop(){worker.current?.terminate();worker.current=null;if(timer.current!==undefined)window.clearTimeout(timer.current);timer.current=undefined}
  useEffect(()=>()=>{worker.current?.terminate();if(timer.current!==undefined)window.clearTimeout(timer.current)},[])
  useEffect(()=>{if(window.location.hash==='#instant')sectionRef.current?.scrollIntoView({block:'start'})},[])
  useEffect(()=>{if(scan)resultRef.current?.scrollIntoView({block:'nearest',behavior:'instant'})},[scan])
  function show(next:Scan){stop();setProgress(null);setScan(next);setMode('modules');setSelected('');setNotice('');setError('')}
  function demo(){stop();setError('');try{const graph=createInstantDemo();show({result:{graph,candidateCount:graph.files.length,skipped:0},demo:true})}catch{setProgress(null);setError('The bundled example could not be analyzed.')}}
  function submit(event:FormEvent){event.preventDefault();startScan(input,pin)}
  function startScan(value:string,requestedCommit?:string){
    const repository=parseInstantRepository(value)
    if(!repository){setError('Enter a public GitHub URL such as https://github.com/owner/repo.');return}
    stop();setScan(null);setError('');setNotice('');setProgress({phase:'Starting public repository scan',done:0,total:0})
    try{
      const next=new Worker(new URL('./instant.worker.ts',import.meta.url),{type:'module'});worker.current=next
      const fail=(message:string)=>{if(worker.current!==next)return;stop();setProgress(null);setError(message)}
      next.onmessage=(event:MessageEvent<{type:'progress';progress:InstantProgress}|{type:'result';result:InstantResult}|{type:'error';message:string}>)=>{
        if(worker.current!==next)return
        const value=event.data
        if(value.type==='progress')setProgress(value.progress)
        else if(value.type==='result')show({result:value.result,demo:false})
        else fail(value.message)
      }
      next.onerror=()=>fail('The analyzer could not start. Reload or use the workspace folder import.')
      timer.current=window.setTimeout(()=>fail('Scan timed out. Try a smaller repository or use the local workspace.'),120000)
      next.postMessage({repository,commit:requestedCommit})
    }catch{stop();setProgress(null);setError('This browser could not start the analyzer. Try the local workspace.')}
  }
  async function copy(value:string,message:string){try{await navigator.clipboard.writeText(value);setNotice(message)}catch{setNotice('Copy the link manually from the field below.')}}
  async function download(){if(!graph||!scan)return;setExporting(true);try{await exportInstantGraph(graph,scan.demo);setNotice('Module overview PNG downloaded.')}catch(error){setNotice(error instanceof Error?error.message:'PNG export failed.')}finally{setExporting(false)}}
  return <section id="instant" className="instant-atlas" ref={sectionRef} aria-labelledby="instant-title">
    <div className="instant-entry">
      <div className="instant-copy">
        <h1 id="instant-title">Understand a codebase.<br/><span>See the connections.</span></h1>
        <p>Turn a public GitHub repository into an interactive architecture graph. Explore modules, files, and verified imports without creating an account.</p>
      </div>
      <form className="instant-form" onSubmit={submit}>
        <label htmlFor="instant-repo">Public GitHub repository</label>
        <div className="instant-input-row"><input id="instant-repo" type="text" value={input} placeholder="github.com/owner/repository" onChange={e=>{setInput(e.target.value);setPin(undefined);setError('')}} disabled={!!progress} spellCheck={false} autoCapitalize="none" autoComplete="off"/><button className="landing-primary" type="submit" disabled={!!progress}>{progress?'Analyzing…':'Generate graph ↗'}</button></div>
        {pin&&<p className="instant-note">Shared snapshot · pinned commit <code>{pin.slice(0,12)}</code> <button type="button" className="instant-text-button" onClick={()=>setPin(undefined)} disabled={!!progress}>Use latest instead</button></p>}
        <div className="instant-form-meta"><span>Free · No login · Analysis stays in your browser</span><button className="instant-text-button" type="button" onClick={demo}>Explore example →</button></div>
        <p className="instant-note">Reads supported public source only; up to {INSTANT_LIMITS.files} files. No code execution or source upload.</p>
      </form>
    </div>
    <section className="instant-gallery" aria-label="Explore popular repositories">
      <div className="instant-gallery-heading"><h2>Explore real codebases</h2><p>Choose a repository to build its graph from public source. Larger projects may be partial.</p></div>
      <div className="instant-gallery-grid">{showcases.map(repo=><button type="button" key={repo.repository} className="instant-gallery-card" disabled={!!progress} onClick={()=>{setInput('https://github.com/'+repo.repository);setPin(undefined);startScan(repo.repository)}}><span className="instant-repo-mark" aria-hidden="true">{repo.name.slice(0,2).toUpperCase()}</span><span><strong>{repo.name}</strong><small>{repo.detail}</small><small className="instant-repo-address">{repo.repository}</small></span><span className="instant-repo-arrow" aria-hidden="true">↗</span></button>)}</div>
    </section>
    {progress&&<div className="instant-progress" role="status" aria-live="polite"><div><strong>{progress.phase}</strong>{progress.total>0&&<span> · {progress.done}/{progress.total}</span>}</div><progress max={progress.total||undefined} value={progress.total?progress.done:undefined}/><button type="button" className="landing-outline" onClick={()=>{stop();setProgress(null);setNotice('Scan canceled.')}}>Cancel</button></div>}
    {error&&<div className="instant-error" role="alert">{error}</div>}
    {!scan&&notice&&<p className="instant-note" role="status">{notice}</p>}
    {scan&&graph&&layers&&<div className="instant-result" ref={resultRef}>
      <div className="instant-result-top">
        <div><p className="instant-note">{scan.demo?'BUNDLED EXAMPLE · computed from sample source':graph.partial?'PARTIAL PUBLIC SNAPSHOT':'PUBLIC REPOSITORY SNAPSHOT'}</p><h2>{scan.demo?'Task app · example architecture':graph.repository}</h2><p className="instant-note">{scan.demo?'No GitHub request needed.':<>Commit <a href={'https://github.com/'+graph.repository+'/commit/'+graph.commit} target="_blank" rel="noopener noreferrer"><code>{graph.commit.slice(0,12)}</code></a></>}</p></div>
        <div className="instant-result-actions"><button type="button" className="landing-outline" disabled={exporting} onClick={()=>void download()}>{exporting?'Exporting…':'↓ Export module PNG'}</button>{share&&<button type="button" className="landing-primary" onClick={()=>void copy(share,'Public snapshot link copied.')}>Copy share link</button>}</div>
      </div>
      <div className="instant-stats"><div><strong>{graph.files.length}</strong><span>Indexed files</span></div><div><strong>{graph.dependencies.length}</strong><span>Verified imports</span></div><div><strong>{layers.frontendCount}</strong><span>Frontend files</span></div><div><strong>{layers.backendCount}</strong><span>Backend files</span></div></div>
      {graph.partial&&<p className="instant-warning">Partial graph: {scan.result.skipped} supported file(s) skipped or omitted; tree or analyzer limits may also apply. Missing edges are not proof of missing dependencies.</p>}
      <RepositoryOverviewGraph ariaLabel="Public repository graph" key={graph.repository+graph.commit+String(scan.demo)} graph={graph} layers={layers.byPath} selected={selected} mode={mode} onMode={setMode} onSelect={setSelected}/>
      <section className="instant-backend" aria-label="Backend trace">
        <div className="instant-gallery-heading"><h3>Backend trace</h3><p>Follow detected API calls, routes, handlers and SQL declarations. Static evidence only.</p></div>
        <div className="instant-trace-summary">{[['Routes','backend-route'],['Handlers','backend-handler'],['Edge functions','edge-function'],['Database objects','database-object']].map(([label,type])=><div key={type}><strong>{graph.nodes.filter(n=>n.type===type).length}</strong><span>{label}</span></div>)}</div>
        {graph.edges.some(e=>graph.nodes.some(n=>n.id===e.to&&backendTypes.has(n.type)))?<div className="instant-trace-list">{graph.edges.filter(e=>graph.nodes.some(n=>n.id===e.to&&backendTypes.has(n.type))).slice(0,12).map(edge=>{const from=graph.nodes.find(n=>n.id===edge.from),to=graph.nodes.find(n=>n.id===edge.to);return <div key={edge.id} className="instant-trace-row"><div><strong>{from?.label}</strong><small>{from?.path}:{from?.line}</small></div><span aria-label={edge.type}>→</span><div><strong>{to?.label}</strong><small>{to?.path}:{to?.line}</small></div><span className="instant-trace-status">{edge.status}</span></div>})}</div>:<p className="instant-note">No backend relationships resolved in this snapshot. This does not mean the repository has no backend.</p>}
        {graph.nodes.some(n=>backendTypes.has(n.type))&&<details><summary>Detected backend locations</summary>{graph.nodes.filter(n=>backendTypes.has(n.type)).slice(0,20).map(n=><div className="instant-backend-location" key={n.id}><strong>{n.label}</strong><span>{n.path}:{n.line} · {n.status}</span></div>)}</details>}
      </section>
      {share&&<div className="instant-share"><label htmlFor="instant-share-url">Public snapshot link</label><input id="instant-share-url" readOnly value={share} onFocus={e=>e.currentTarget.select()}/><button className="instant-text-button instant-readme-copy" type="button" onClick={()=>void copy('[Explore architecture with DevAtlas]('+share+')','README Markdown link copied.')}>Copy README Markdown link</button><p>Share this URL or the exported image. Recipients can rebuild the same public commit with supported analyzers; availability and scan limits still apply. No code or access token is embedded.</p></div>}
      {notice&&<p role="status" className="instant-note">{notice}</p>}
      <p className="instant-note">Static analysis only; frontend/backend classification is evidence-based, not proof of deployed architecture. File focus shows resolved import relationships.</p>
    </div>}
  </section>
}
