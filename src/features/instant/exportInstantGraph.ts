import {buildRepositoryOverview,layoutRepositoryOverview} from '../../lib/intelligence/repositoryOverview.mjs'
import {classifyRepositoryLayers} from '../../lib/intelligence/repositoryLayers.mjs'
import type {AuthorizedGithubGraph} from '../../lib/intelligence/authorizedGithubContract.mjs'

const colors={frontend:'#69b9df',backend:'#d6a760',both:'#b29bdf',unclassified:'#96aab9'}
const shorten=(text:string,max:number)=>text.length>max?text.slice(0,max-1)+'…':text

/** Export a self-contained image of the complete module overview, not raw source. */
export async function exportInstantGraph(graph:AuthorizedGithubGraph,demo:boolean) {
  const {byPath}=classifyRepositoryLayers(graph), overview=buildRepositoryOverview(graph,byPath)
  const columns=Math.min(6,Math.max(3,Math.ceil(Math.sqrt(overview.nodes.length))))
  const layout=layoutRepositoryOverview(overview.nodes,columns)
  const width=Math.max(720,layout.width),height=layout.height+156
  const canvas=document.createElement('canvas')
  const scale=Math.min(2,4096/width,4096/height,Math.sqrt(12_000_000/(width*height)))
  canvas.width=Math.ceil(width*scale);canvas.height=Math.ceil(height*scale)
  const context=canvas.getContext('2d')
  if(!context)throw new Error('Image export is not available in this browser.')
  context.scale(scale,scale)
  context.fillStyle='#10161e';context.fillRect(0,0,width,height)
  const text=(value:string,x:number,y:number,font:string,color:string)=>{context.fillStyle=color;context.font=font;context.fillText(value,x,y)}
  text(demo?'DevAtlas · Example architecture':graph.repository,24,32,'bold 23px system-ui','#eaf2f6')
  text('Module architecture · '+graph.files.length+' files · '+graph.dependencies.length+' verified import references',24,57,'13px system-ui','#c3d1df')
  text(demo?'Bundled example · Not a live repository':('Commit '+graph.commit.slice(0,12)+(graph.partial?' · Partial scan':' · Supported files scanned')),24,78,'12px system-ui','#a9c88c')
  context.save()
  context.translate(Math.max(0,(width-layout.width)/2),92)
  const positions=new Map(layout.items.map(node=>[node.id,node]))
  context.strokeStyle='#7295ac';context.fillStyle='#7295ac'
  for(const edge of overview.edges){
    const from=positions.get(edge.from),to=positions.get(edge.to)
    if(!from||!to)continue
    const forward=to.x>=from.x, x1=from.x+(forward?layout.nodeWidth:0), x2=to.x+(forward?0:layout.nodeWidth)
    const y1=from.y+layout.nodeHeight/2,y2=to.y+layout.nodeHeight/2
    const bend=from.x===to.x?34:Math.max(22,Math.abs(x2-x1)*.42), dir=forward?1:-1
    const end=from.x===to.x?x1:x2
    const control2=from.x===to.x?end+bend:end-dir*bend
    context.beginPath();context.moveTo(x1,y1);context.bezierCurveTo(x1+dir*bend,y1,control2,y2,end,y2);context.lineWidth=Math.min(3,1+Math.log2(edge.count)/2);context.stroke()
    const sign=from.x===to.x?-1:dir
    context.beginPath();context.moveTo(end,y2);context.lineTo(end-sign*7,y2-4);context.lineTo(end-sign*7,y2+4);context.closePath();context.fill()
  }
  for(const node of layout.items){
    const color=colors[node.layer];context.fillStyle='#202c38';context.strokeStyle=color;context.lineWidth=1
    context.beginPath();context.roundRect(node.x,node.y,layout.nodeWidth,layout.nodeHeight,9);context.fill();context.stroke()
    context.fillStyle=color;context.fillRect(node.x+1,node.y+4,4,layout.nodeHeight-8)
    text(shorten(node.label,24),node.x+13,node.y+28,'bold 14px system-ui','#edf4f8')
    text(shorten(node.detail,32),node.x+13,node.y+52,'12px system-ui','#b9c9d7')
  }
  context.restore()
  text('Frontend · Backend · Mixed · Other  |  Arrows: verified imports',24,height-38,'12px system-ui','#a9bccb')
  text('Made with DevAtlas · skdevforge.github.io/dev-atlas/',24,height-18,'bold 12px system-ui','#c3e580')
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(result=>result?resolve(result):reject(new Error('Could not create PNG.')),'image/png'))
  const url=URL.createObjectURL(blob),link=document.createElement('a')
  link.href=url;link.download='devatlas-'+(demo?'example':graph.repository.replace('/','-')+'-'+graph.commit.slice(0,8))+'.png'
  document.body.appendChild(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),5000)
}
