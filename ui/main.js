const $=s=>document.querySelector(s), labels=['Pecah','Belum matang','Utuh','Kulit rusak','Berbintik']
const pct=x=>(100*x).toLocaleString('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2})+'%'
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let args,choice,pending,dispose,timer
function send(type,fields){parent.postMessage({isStreamlitMessage:true,type:'streamlit:'+type,...fields},'*')}
function reset(){
 clearTimeout(timer);pending=null;choice=null;dispose?.();dispose=null
 $('#output').replaceChildren();$('#status').textContent=''
 $('#preview').hidden=true;$('#run').disabled=true
 $('#prompt').textContent='Unggah atau tarik foto'
 document.querySelectorAll('#seeds button').forEach(b=>b.setAttribute('aria-pressed','false'))
}
function select(req,url){
 reset();choice=req
 $('#preview').src=url;$('#preview').hidden=false
 $('#prompt').textContent='Ganti foto'
 if(req.sample!=null)$('#seeds').children[req.sample].setAttribute('aria-pressed','true')
 $('#run').disabled=false
 $('#status').textContent='Foto siap. Pilih “Analisis foto” untuk membandingkan kedua model.'
}
let serial=0
async function upload(file){
 const ticket=++serial;reset()
 try{
 if(!file||file.size>8388608||!['image/jpeg','image/png'].includes(file.type))throw Error()
 const url=await new Promise((resolve,reject)=>{let reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)})
 const img=new Image();img.src=url;await img.decode()
 if(img.width*img.height>20000000)throw Error()
 if(serial===ticket)select({image:url.split(',')[1]},url)
 }catch{if(serial===ticket)$('#status').textContent='Gunakan foto JPG atau PNG yang valid, maksimal 8 MB dan 20 megapiksel.'}
}
$('#file').onchange=e=>{upload(e.target.files[0]);e.target.value=''}
$('#drop').ondragover=e=>e.preventDefault()
$('#drop').ondrop=e=>{e.preventDefault();upload(e.dataTransfer.files[0])}
$('#run').onclick=()=>{
 if(!choice||pending)return
 pending=Date.now()+'-'+Math.random()
 $('#run').disabled=true;$('#status').textContent='Memproses foto dengan CNN dan ResNet-18…'
 $('#output').replaceChildren()
 send('setComponentValue',{value:{...choice,id:pending},dataType:'json'})
 timer=setTimeout(()=>{pending=null;$('#run').disabled=false;$('#status').textContent='Waktu tunggu habis. Coba lagi.'},90000)
}
function show(answer){
 clearTimeout(timer);pending=null;$('#run').disabled=false
 if(answer.error){$('#status').textContent=answer.error;return}
 const winners=answer.results.map(r=>labels[r.p.indexOf(Math.max(...r.p))])
 $('#status').textContent=(winners[0]===winners[1]?'Kedua model memilih '+winners[0]+'.':'Prediksi berbeda. Bandingkan skor dan area perhatian.')+' Warna hangat menunjukkan area pendukung prediksi (Grad-CAM).'
 let csv='Model,Kelas,Skor\n'
 answer.results.forEach(({p,cam,name},i)=>{
 const card=document.createElement('article')
 card.innerHTML='<small>'+(i?'ResNet-18':'CNN')+'</small><h3>'+winners[i]+' · '+pct(Math.max(...p))+'</h3>'+p.map((v,j)=>{
 csv+=name+','+labels[j]+','+v+'\n'
 return '<div>'+labels[j]+'<b>'+pct(v)+'</b></div><meter aria-label="'+labels[j]+'" value="'+v+'"></meter>'}).join('')+'<canvas width="224" height="224" aria-label="Grad-CAM '+name+'"></canvas>'
 $('#output').append(card)
 const ctx=card.querySelector('canvas').getContext('2d'),map=new Image(),photo=$('#preview').cloneNode()
 map.onload=()=>{
 ctx.drawImage(map,0,0);const heat=ctx.getImageData(0,0,224,224).data
 ctx.drawImage(photo,0,0,224,224);const pixels=ctx.getImageData(0,0,224,224)
 for(let k=0;k<heat.length;k+=4){let t=heat[k]/255,a=t*.7;[255,190*(1-t),22].forEach((v,j)=>pixels.data[k+j]=pixels.data[k+j]*(1-a)+a*v)}
 ctx.putImageData(pixels,0,0)}
 map.src='data:image/png;base64,'+cam
 if(!reduced)gsap.from(card,{opacity:0,y:18,duration:.5,delay:i*.1})
 })
 const link=document.createElement('a');link.href='data:text/csv;charset=utf-8,'+encodeURIComponent(csv);link.download='prediksi-polong.csv';link.textContent='Unduh skor CSV';$('#output').append(link)
 if(innerWidth<720)$('#right').scrollIntoView()
}
function init(){
 args.samples.forEach((src,i)=>{
 const btn=document.createElement('button');btn.innerHTML='<img alt="" src="'+src+'">'+labels[i]
 btn.onclick=()=>{serial++;select({sample:i},src)}
 $('#seeds').append(btn)})
 $('#metrics').innerHTML='<tr><th>Model</th><th>Akurasi</th><th>Presisi</th><th>Recall</th><th>F1 makro</th></tr>'+args.metrics.map(m=>'<tr><td>'+m.Model+'</td>'+['Accuracy','Precision','Recall','Macro_F1'].map(k=>'<td>'+pct(m[k])+'</td>').join('')+'</tr>').join('')
 document.querySelectorAll('details').forEach((d,i)=>{const img=new Image();img.src=args.charts[i];img.alt=d.innerText;d.append(img)})
 $('#status').innerHTML='<canvas aria-hidden="true"></canvas>Hasil kedua model akan muncul di sini.'
 const c=$('#status canvas')
 if(!reduced&&innerWidth>720&&window.WebGL2RenderingContext)import('./scene.js').then(m=>{if(c.isConnected)dispose=m.plant(c)}).catch(()=>c.remove());else c.remove()
}
window.addEventListener('message',e=>{
 if(e.source!==parent||e.data.type!=='streamlit:render')return
 const first=!args;args=e.data.args
 if(first)init()
 if(pending&&args.answer?.id===pending)show(args.answer)
})
$('#info').onclick=()=>$('dialog').showModal()
$('#close').onclick=()=>$('dialog').close()
if(!reduced){
 gsap.from('.copy h1,.copy p',{y:32,opacity:0,stagger:.09,duration:.85,ease:'power3.out'})
 gsap.from('#photo',{scale:1.08,duration:1.6,ease:'power3.out'})
 const obs=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){gsap.from(e.target,{y:26,opacity:0,duration:.65});obs.unobserve(e.target)}}))
 document.querySelectorAll('h2,#seeds').forEach(el=>obs.observe(el))
 if(matchMedia('(pointer:fine)').matches){
 document.onpointermove=e=>{
 gsap.to('#cursor',{x:e.clientX,y:e.clientY,opacity:.8,scale:e.target.closest('button,a,label,summary')?1.4:.6,duration:.25,overwrite:true})
 if(e.target.closest('#home'))gsap.to('#photo',{x:(e.clientX/innerWidth-.5)*20,y:(e.clientY/innerHeight-.5)*14,duration:.7,overwrite:'auto'})}
 document.documentElement.onpointerleave=()=>gsap.to('#cursor',{opacity:0})
 }}
send('componentReady',{apiVersion:1})
send('setFrameHeight',{height:820})
