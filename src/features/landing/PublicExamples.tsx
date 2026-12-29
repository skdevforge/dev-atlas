import {useEffect,useMemo,useState} from 'react'
import {RepositoryOverviewGraph} from '../authorized-github/RepositoryOverviewGraph'
import {classifyRepositoryLayers} from '../../lib/intelligence/repositoryLayers.mjs'
import {focusedArchitecturePath} from '../../lib/intelligence/focusedArchitecturePath.mjs'
import type {AuthorizedGithubGraph} from '../../lib/intelligence/authorizedGithubContract.mjs'
import type {FullStackResult} from '../../lib/intelligence/fullStackArchitecture.mjs'

const examples=[
 {id:'full-stack',name:'Full-stack walkthrough',detail:'API → handler → service → database',sample:true},
 {id:'supabase-js',name:'Supabase JS',detail:'TypeScript · database & Edge Functions'},
 {id:'express',name:'Express',detail:'JavaScript · HTTP framework'},
 {id:'flask',name:'Flask',detail:'Python · web framework'},
 {id:'takenote',name:'TakeNote',detail:'React · Express application'},
] as const
type Snapshot={graph:AuthorizedGithubGraph;architecture:FullStackResult;coverage:{scannedSourceFiles:number;skippedSourceFiles:number};dead:{totalCandidates:number;coverage:{parsedFiles:number;parserFailures:number};candidates:{kind:string;path:string;name:string;line:number;reason:string}[]}}
type Tab='graph'|'backend'|'dead'
export function PublicExamples(){
 const [index,setIndex]=useState(0),[snapshot,setSnapshot]=useState<Snapshot|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0)
 const [tab,setTab]=useState<Tab>('backend'),[mode,setMode]=useState<'modules'|'files'|'module'|'focus'>('modules'),[file,setFile]=useState(''),[node,setNode]=useState('')
 const selected=examples[index]
 useEffect(()=>{
  const controller=new AbortController()
  setSnapshot(null);setError('');setMode('modules');setFile('');setNode('')
  fetch('./examples/'+selected.id+'.json',{signal:controller.signal}).then(r=>{if(!r.ok)throw new Error();return r.json() as Promise<Snapshot>}).then(data=>{
   if(controller.signal.aborted)return
   setSnapshot(data)
   const connected=new Set(data.architecture.edges.map(e=>e.from))
   const best=data.architecture.nodes.find(n=>n.type==='api-client-call'&&connected.has(n.id))??data.architecture.nodes.find(n=>connected.has(n.id))??data.architecture.nodes[0]
   setNode(best?.id??'')
  }).catch(()=>{if(!controller.signal.aborted)setError('Could not load the example snapshot.')})
  return ()=>controller.abort()
 },[selected.id,attempt])
 const layers=useMemo(()=>snapshot?classifyRepositoryLayers(snapshot.graph):null,[snapshot])
 const focus=useMemo(()=>focusedArchitecturePath(snapshot?.architecture??null,node),[snapshot,node])
 const selectedNode=snapshot?.architecture.nodes.find(n=>n.id===node)
 const evidenceUrl=(path:string,line:number)=>'https://github.com/'+snapshot?.graph.repository+'/blob/'+snapshot?.graph.commit+'/'+path.split('/').map(encodeURIComponent).join('/')+'#L'+line
 function choose(i:number){setIndex(i);setTab(i===0?'backend':'graph')}
 return <section id="examples" className="landing-examples" aria-labelledby="examples-title">
  <div className="landing-example-header"><div><h2 id="examples-title">Explore real repositories</h2><p>Open an indexed snapshot. No account, download or GitHub API request required.</p></div></div>
  <div className="landing-example-picker" role="group" aria-label="Example repositories">{examples.map((sample,i)=><button key={sample.id} type="button" onClick={()=>choose(i)} aria-pressed={index===i}><strong>{sample.name}</strong><small>{sample.detail}</small></button>)}</div>
  {error?<div role="alert" className="example-empty">{error} <button className="landing-outline" onClick={()=>setAttempt(i=>i+1)}>Retry</button></div>:!snapshot?<p className="example-empty" role="status">Loading indexed snapshot…</p>:<>
    <div className="example-report-head"><div><strong>{snapshot.graph.repository}</strong><small>{index===0?'Original illustrative source fixture':'Pinned public commit · '+snapshot.graph.commit.slice(0,8)}{snapshot.graph.partial?' · Partial scan':''}</small></div>{index!==0&&<a href={'https://github.com/'+snapshot.graph.repository+'/tree/'+snapshot.graph.commit} target="_blank" rel="noopener noreferrer">View source ↗</a>}</div>
    <div className="example-metrics"><span><strong>{snapshot.graph.files.length}</strong>indexed files</span><span><strong>{snapshot.graph.dependencies.length}</strong>verified imports</span><span><strong>{snapshot.architecture.summary.edges}</strong>inferred backend links</span><span><strong>{snapshot.dead.totalCandidates}</strong>review candidates</span></div>
    <div className="example-tabs" role="group" aria-label="Snapshot view">{([['graph','Repository graph'],['backend','Backend tracing'],['dead','Dead-code review']] as const).map(([id,label])=><button key={id} type="button" aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</div>
    {tab==='graph'&&layers&&<RepositoryOverviewGraph key={selected.id} graph={snapshot.graph} layers={layers.byPath} selected={file} mode={mode} onMode={setMode} onSelect={setFile}/>}
    {tab==='backend'&&<div className="example-panel">
     <h3>Backend trace</h3><p>Static source evidence, not a live database or runtime trace. {snapshot.architecture.summary.unresolved} unresolved references.</p>
     {snapshot.architecture.nodes.length===0?<p>No supported backend patterns in this snapshot. Python backend tracing is not yet supported.</p>:<>
      <label className="example-node-picker">Select a source node<select value={node} onChange={e=>setNode(e.target.value)}>{snapshot.architecture.nodes.map(n=><option key={n.id} value={n.id}>{n.type}: {n.label} · {n.evidence.path}:{n.evidence.lineStart}</option>)}</select></label>
      {focus.nodes.length>0&&<div className="example-trace" aria-label="Connected source evidence">{focus.nodes.map((step,i)=><div key={step.id} className="example-trace-step">{i>0&&<span className="example-trace-arrow" title={focus.edges[i-1].type}>→</span>}<button type="button" aria-pressed={node===step.id} onClick={()=>setNode(step.id)}><small>{step.type.replaceAll('-',' ')}</small><strong>{step.label}</strong><small>{step.evidence.path}:{step.evidence.lineStart}</small></button></div>)}</div>}
      {focus.edges.length===0&&<p>No matched relationship for this node. DevAtlas does not invent missing links.</p>}
      {selectedNode&&index!==0&&<a className="landing-link" href={evidenceUrl(selectedNode.evidence.path,selectedNode.evidence.lineStart)} target="_blank" rel="noopener noreferrer">Inspect source evidence ↗</a>}
     </>}
    </div>}
    {tab==='dead'&&<div className="example-panel"><h3>Review potentially unused code</h3><p>{snapshot.dead.coverage.parsedFiles} JS/TS files parsed with Tree-sitter · {snapshot.dead.coverage.parserFailures} parser fallbacks. Candidates are advisory; never automatically removed.</p>
     {snapshot.dead.coverage.parsedFiles===0?<p>Dead-code analysis currently covers JavaScript and TypeScript, not this repository’s primary language.</p>:snapshot.dead.candidates.length===0?<p>No candidates surfaced in this bounded analysis; this does not prove the repository has no unused code.</p>:<><ul className="example-dead-list">{snapshot.dead.candidates.map((c,i)=><li key={i}><div><strong>{c.name}</strong><small>{c.kind.replaceAll('-',' ')} · {c.path}:{c.line}</small><p>{c.reason}</p></div>{index!==0&&<a href={evidenceUrl(c.path,c.line)} target="_blank" rel="noopener noreferrer">Source ↗</a>}</li>)}</ul>{snapshot.dead.totalCandidates>snapshot.dead.candidates.length&&<p>Showing {snapshot.dead.candidates.length} of {snapshot.dead.totalCandidates} candidates.</p>}</>}
    </div>}
  </>}
 </section>
}
