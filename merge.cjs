const fs=require('node:fs'),z=require('node:zlib'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const hash=x=>crypto.createHash('sha256').update(x).digest('hex')
const read=f=>fs.readFileSync(f),json=f=>JSON.parse(read(f))
const m=json('base/manifest.json'),gz=read('base/catalog.json.gz'),assets=read('base/assets.zip')
assert.equal(hash(gz),m.catalog.sha256);assert.equal(hash(assets),m.assets.sha256)
const c=JSON.parse(z.gunzipSync(gz)),rows=json('rows.json'),skills=json('skills.json')
const now=new Date().toISOString()
const pick=(o,keys)=>Object.fromEntries(keys.split(' ').filter(k=>Object.hasOwn(o,k)).map(k=>[k,o[k]]))
const clean=b=>pick(b,'id name note equipment arcana pantheon titles wings gearScore order folderId daevanionBuildId skillBuildId tags classId publisher skills priority macros description selectedNodes')
const linked=(slug,k,ids)=>ids.size?json('cache/'+k+'-'+slug+'.json').filter(b=>b.isPublic===true&&ids.has(b.id)).map(clean):[]
const out=[]
function add(x,slug,kind,buildId,bundle){
 assert(/^[\w-]+$/.test(slug)&&Number.isSafeInteger(buildId)&&x.classId==='fighter')
 assert(bundle.builds.some(b=>b.id===buildId))
 const id=kind+':'+slug+(kind==='skill'?':'+buildId:'')
 const url='https://questlog.gg/aion-2/zh-nc/'+kind+'-builder/'+slug+'?build-id='+buildId
 out.push({id,type:kind,name:(x.characterName||x.name||x.buildName||'').trim()||'Fighter '+buildId,url,classKey:'fighter',publisher:x.publisher,summary:[x.buildName,...(x.tags||[])].filter(Boolean).join(' · '),capturedAt:now,detailCapturedAt:now,images:[],detailImages:[],publicBundle:bundle})
}
for(const x of rows){
 const d=json('cache/'+x.id+'.json'),a=d.character
 assert(a.privacy==='public'&&a.classId==='fighter'&&a.url===x.url&&d.status==='ACCESSIBLE')
 const character=pick(a,'name level classId raceId publisher desc monolith titles wings pets skins genusInsight')
 const builds=d.builds.filter(b=>b.isPublic!==false).map(clean)
 const links=(k,key)=>linked(a.user.slug,k,new Set(builds.map(b=>b[key]).filter(Boolean)))
 add(x,x.url,'character',x.buildId,{kind:'character',character,builds,linkedSkills:links('skill','skillBuildId'),daevanion:Object.fromEntries(links('board','daevanionBuildId').map(b=>[b.id,b]))})
}
for(const x of skills){
 const builds=linked(x.user.slug,'skill',new Set([x.id]))
 assert.equal(builds[0].classId,'fighter')
 add(x,x.user.slug,'skill',x.id,{kind:'skill',builds})
}
const fighter=r=>['brawler','fighter'].includes(r.classKey)
for(const [type,list] of [['character',rows],['skill',skills]])assert(list.length>0&&list.length>=c.records.filter(r=>fighter(r)&&r.type===type).length*.85)
const old=c.records.filter(r=>!fighter(r)),ids=new Set(old.map(r=>r.id))
for(const r of old)if(r.publicBundleRef&&!ids.has(r.publicBundleRef)){r.publicBundle=c.records.find(a=>a.id===r.publicBundleRef).publicBundle;r.publicBundleRef=null}
const digest=hash(JSON.stringify(out,(k,v)=>['capturedAt','detailCapturedAt'].includes(k)?undefined:v))
if(c.fighterDigest===digest){console.log('Unchanged');process.exit(0)}
c.fighterDigest=digest;c.records=old.concat(out)
assert.equal(new Set(c.records.map(r=>r.id)).size,c.records.length)
c.version=now.replace(/[-:.]/g,'')+'-'+digest.slice(0,6);c.capturedAt=now
c.coverage=c.coverage.split(' | fighter:')[0]+' | fighter:'+JSON.stringify({character:rows.length,skill:skills.length})
const raw=Buffer.from(JSON.stringify(c)),packed=z.gzipSync(raw,{level:9})
assert(raw.length<192000000)
Object.assign(m,{version:c.version,tag:'data-'+c.version,capturedAt:now,recordCount:c.records.length,catalog:{file:'catalog.json.gz',sha256:hash(packed),bytes:packed.length,unpackedSha256:hash(raw),unpackedBytes:raw.length}})
fs.mkdirSync('release',{recursive:true})
fs.writeFileSync('release/catalog.json.gz',packed)
fs.writeFileSync('release/assets.zip',assets)
fs.writeFileSync('release/manifest.json',JSON.stringify(m,null,2))
fs.writeFileSync('questlog-character-index.json',JSON.stringify({capturedAt:now,recordCount:rows.length,fighterCount:rows.length,records:out.slice(0,rows.length).map(({publicBundle,...r})=>r)},null,2))
console.log(m.tag,old.length,rows.length,skills.length,raw.length)
