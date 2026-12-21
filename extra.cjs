const {query}=require('./collect.cjs'),fs=require('fs'),assert=require('assert/strict')
async function extra(){
 let skills=[],pages=1,total
 for(let page=1;page<=pages;page++){
  const d=await query('skillBuilder.searchSkillBuilds',{page,searchTerm:'',classId:'fighter',tags:[]})
  if(page===1){pages=d.pageCount;total=d.totalHits;assert(total>0&&pages<=100)}
  assert.equal(d.currentPage,page);assert.equal(d.totalHits,total)
  for(const x of d.pageData){assert.equal(x.classId,'fighter');skills.push(x)}
 }
 assert.equal(new Set(skills.map(x=>x.id)).size,total)
 fs.writeFileSync('skills.json',JSON.stringify(skills))
 const jobs=new Map()
 function add(slug,k){assert(/^[\w-]+$/.test(slug));jobs.set('cache/'+k+'-'+slug+'.json',[k,slug])}
 for(const x of skills)add(x.user.slug,'skill')
 for(const x of require('./rows.json')){
  const d=require('./cache/'+x.id+'.json')
  for(const b of d.builds){
   if(b.skillBuildId)add(d.character.user.slug,'skill')
   if(b.daevanionBuildId)add(d.character.user.slug,'board')
  }
 }
 const q=[...jobs];console.log(skills.length,q.length)
 async function worker(){
  while(q.length){
   const [file,[k,slug]]=q.shift()
   if(fs.existsSync(file)&&Date.now()-fs.statSync(file).mtimeMs<3600000)continue
   const d=await query(k==='skill'?'skillBuilder.getSkillBuilderBySlug':'daevanionPlanner.getDaevanionPlannerBySlug',{slug})
   fs.writeFileSync(file,JSON.stringify((d?.builds||[]).filter(b=>b.isPublic===true)))
   await new Promise(r=>setTimeout(r,300))
  }
 }
 await Promise.all(Array.from({length:4},worker))
}
if(require.main===module)extra()
module.exports=extra
