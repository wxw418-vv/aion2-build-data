const fs=require('node:fs'),assert=require('node:assert/strict')
const endpoint='https://questlog.gg/aion-2/api/trpc/'
async function query(method,args){
 for(let i=0;i<5;i++){
  try{
   const res=await fetch(endpoint+method+'?input='+encodeURIComponent(JSON.stringify(args)),{signal:AbortSignal.timeout(30000)})
   if(!res.ok)throw Error(method+' '+res.status)
   return (await res.json()).result.data
  }catch(e){if(i===4)throw e;await new Promise(r=>setTimeout(r,2000*2**i))}
 }
}
async function collect(){
 let rows=[],total,pages=1
 for(let page=1;page<=pages;page++){
  const d=await query('characterBuilder.searchCharacters',{searchTerm:'',page,classId:'fighter',tags:[]})
  if(page===1){pages=d.pageCount;total=d.totalHits;assert(total>0&&pages>0&&pages<=100)}
  assert.equal(d.currentPage,page);assert.equal(d.totalHits,total)
  for(const x of d.pageData){assert.equal(x.classId,'fighter');assert(/^[\w-]+$/.test(x.url));rows.push(x)}
 }
 assert.equal(rows.length,total);assert.equal(new Set(rows.map(x=>x.url)).size,total)
 fs.mkdirSync('cache',{recursive:true})
 fs.writeFileSync('rows.json',JSON.stringify(rows))
 console.log(pages,total)
 let queue=rows.slice()
 async function worker(){
  while(queue.length){
   const x=queue.shift(),file='cache/'+x.id+'.json'
   if(fs.existsSync(file)&&JSON.parse(fs.readFileSync(file)).character.updatedAt===x.updatedAt)continue
   const d=await query('characterBuilder.getCharacter',{slug:x.url})
   assert(d.status==='ACCESSIBLE'&&d.character.url===x.url&&d.character.privacy==='public'&&d.character.classId==='fighter'&&d.builds.some(b=>b.id===x.buildId),x.url)
   fs.writeFileSync(file,JSON.stringify(d))
   await new Promise(r=>setTimeout(r,300))
  }
 }
 await Promise.all(Array.from({length:4},worker))
}
if(require.main===module)collect()
module.exports={query,collect}
