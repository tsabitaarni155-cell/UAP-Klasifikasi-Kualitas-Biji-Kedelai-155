const $=s=>document.querySelector(s), labels=['Pecah','Belum matang','Utuh','Kulit rusak','Berbintik']
const pct=x=>(100*x).toLocaleString('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2})+'%'
let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let args,choice,pending,dispose,timer
function send(type,fields){parent.postMessage({isStreamlitMessage:true,type:'streamlit:'+type,...fields},'*')}
let log=[],paints=[]
function clean(){
 paints=[];$('#tools').hidden=true;$('#right').classList.remove('busy')
}
function reset(){
 clean();$('#clear').hidden=true
 clearTimeout(timer);pending=null;choice=null;dispose?.();dispose=null
 $('#output').replaceChildren();$('#status').textContent=''
 $('#preview').hidden=true;$('#run').disabled=true
 $('#prompt').textContent='Unggah atau tarik foto'
 document.querySelectorAll('#seeds button').forEach(b=>b.setAttribute('aria-pressed','false'))
}
function select(req,url){
 reset();choice=req;$("#clear").hidden=false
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
 clean();$("#right").classList.add("busy");pending=Date.now()+'-'+Math.random()
 $('#run').disabled=true;$('#status').textContent='Memproses foto dengan CNN dan ResNet-18…'
 $('#output').replaceChildren()
 send('setComponentValue',{value:{...choice,id:pending},dataType:'json'})
 timer=setTimeout(()=>{pending=null;clean();$('#run').disabled=false;$('#status').textContent='Waktu tunggu habis. Coba lagi.'},90000)
}
function show(answer,replay=false){
 clearTimeout(timer);pending=null;clean();$('#run').disabled=false
 if(answer.error){$('#status').textContent=answer.error;return}
 const winners=answer.results.map(r=>labels[r.p.indexOf(Math.max(...r.p))])
 $('#status').textContent=(winners[0]===winners[1]?'Kedua model memilih '+winners[0]+'.':'Prediksi berbeda. Bandingkan skor dan area perhatian.')+' Skor tertinggi menunjukkan pilihan tiap model.'
 $('#tools').hidden=false
 if(!replay){
   log.unshift({req:choice,src:$('#preview').src,answer,winners})
   log=log.slice(0,5)
   $('#count').textContent=log.length
 }
 let csv='Model,Kelas,Skor\n'
 answer.results.forEach(({p,cam,name},i)=>{
 const card=document.createElement('article')
 card.innerHTML='<small>'+(i?'ResNet-18':'CNN')+'</small><h3>'+winners[i]+' · '+pct(Math.max(...p))+'</h3>'+p.map((v,j)=>{
 csv+=name+','+labels[j]+','+v+'\n'
 return '<div>'+labels[j]+'<b>'+pct(v)+'</b></div><meter aria-label="'+labels[j]+'" value="'+v+'"></meter>'}).join('')+'<canvas width="224" height="224" aria-label="Grad-CAM '+name+'"></canvas>'
 $('#output').append(card)
 const ctx=card.querySelector('canvas').getContext('2d'),map=new Image(),photo=$('#preview').cloneNode()
 const draw=()=>{
 ctx.drawImage(map,0,0);const heat=ctx.getImageData(0,0,224,224).data
 ctx.drawImage(photo,0,0,224,224);const pixels=ctx.getImageData(0,0,224,224)
 for(let k=0;k<heat.length;k+=4){let t=heat[k]/255,a=t*Number($("#heat").value)/100;[255,190*(1-t),22].forEach((v,j)=>pixels.data[k+j]=pixels.data[k+j]*(1-a)+a*v)}
 ctx.putImageData(pixels,0,0)}
 map.onload=async()=>{
 await photo.decode()
 if(card.isConnected){paints.push(draw);draw()}
 }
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
 $('#status').innerHTML='<canvas aria-hidden="true"></canvas><strong>Bandingkan dua model</strong><p>Setelah analisis, lihat skor tiap kondisi dan area foto yang memengaruhi prediksi.</p>'
 const c=$('#status canvas')
 if(!reduced&&innerWidth>720&&window.WebGL2RenderingContext)import('./scene.js').then(m=>{if(c.isConnected)dispose=m.plant(c)}).catch(()=>c.remove());else c.remove()
}
window.addEventListener('message',e=>{
 if(e.source!==parent||e.data.type!=='streamlit:render')return
 const first=!args;args=e.data.args
 if(first){init();evaluation()}
 if(pending&&args.answer?.id===pending)show(args.answer)
})
const paths={
 book:'M12 6Q8 3 2 5V19Q8 17 12 20Q16 17 22 19V5Q16 3 12 6V20',
 down:'M12 3V21M5 14L12 21L19 14',arrow:'M4 20L20 4M5 4H20V19',
 close:'M5 5L19 19M19 5L5 19',clock:'M3 12A9 9 0 1 0 12 3Q7 3 4 7M3 3V8H8M12 7V12L15 14',
 mouse:'M5 9A7 7 0 0 1 19 9V15A7 7 0 0 1 5 15ZM12 6V10',
 upload:'M12 15V3M6 9L12 3L18 9M3 14V20H21V14'}
document.querySelectorAll('[data-icon]').forEach(el=>{
 el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[el.dataset.icon]+'"/></svg>'
})
const dialog=$('dialog'),panel=$('#panel'),main=$('main')
function modal(html){
 panel.innerHTML=html
 if(!dialog.open)dialog.showModal()
 if(!reduced)gsap.fromTo(dialog,{opacity:0,y:20},{opacity:1,y:0,duration:.3})
}
$('#info').onclick=()=>modal($('#about').innerHTML)
$('#close').onclick=()=>dialog.close()
$('#guide').onclick=()=>{
 modal('<h2>Tips <em>foto</em></h2><p>Letakkan satu biji di tengah latar polos yang kontras. Gunakan cahaya merata, lalu potong foto menjadi persegi agar biji terlihat jelas.</p><img src="'+args.samples[2]+'" alt="Contoh foto biji utuh"><p>Pilih foto, tekan <strong>Analisis foto</strong>, lalu bandingkan skor. Jika dua skor teratas berdekatan, coba ambil foto dari sisi lain. Model hanya mengenali lima kondisi kedelai.</p><button>Coba contoh biji utuh →</button>')
 panel.querySelector('button').onclick=()=>{dialog.close();$('#seeds').children[2].click();$('#lab').scrollIntoView()}
}
$('#history').onclick=()=>{
 modal('<h2>Riwayat</h2><p>'+(log.length?'Lima hasil terakhir selama halaman terbuka. Pilih untuk melihat kembali.':'Belum ada analisis pada halaman ini.')+'</p>')
 log.forEach(row=>{
 const b=document.createElement('button')
 b.innerHTML='<img alt="">'+row.winners.join(' / ')
 b.firstChild.src=row.src
 b.onclick=()=>{serial++;dialog.close();select(row.req,row.src);show(row.answer,true);$('.work').scrollIntoView()}
 panel.append(b)
 })
 if(log.length){
 const b=document.createElement('button');b.textContent='Bersihkan riwayat'
 b.onclick=()=>{log=[];$('#count').textContent='0';dialog.close()}
 panel.append(b)}
}
$('#clear').onclick=()=>{serial++;reset();$('#status').textContent='Pilih contoh atau unggah foto untuk memulai kembali.'}
$('#heat').oninput=e=>{$('#value').textContent=e.target.value+'%';paints.forEach(fn=>fn())}
function evaluation(){
 $('#bars').innerHTML=args.metrics.map(row=>'<div>Akurasi '+row.Model+'<strong>'+pct(row.Accuracy)+'</strong><b style="width:'+row.Accuracy*100+'%"></b></div>').join('')
 const sel=$('#category')
 labels.forEach((n,i)=>sel.add(new Option(n,i)))
 sel.onchange=()=>{
 const [x,y]=args.scores.map(a=>a[sel.value])
 $('#compare').textContent='CNN '+pct(x)+' · ResNet-18 '+pct(y)+'. F1 menggabungkan presisi dan recall untuk kelas ini.'
 }
 sel.onchange()
}
function motion(){
 document.documentElement.classList.toggle('paused',reduced)
 $('#motion').textContent=reduced?'Aktifkan animasi':'Jeda animasi'
 $('#motion').setAttribute('aria-pressed',String(reduced))
 if(reduced){$("#photo").style.translate="none";
 gsap.globalTimeline.getChildren().forEach(t=>t.progress(1))
 gsap.set('#photo',{x:0,y:0,scale:1})
 $('#cursor').style.opacity=0;dispose?.();dispose=null
 }
}
$('#motion').onclick=()=>{reduced=!reduced;motion()}
motion()
if(!reduced){
 gsap.from('h1 span',{clipPath:'inset(0 0 100% 0)',y:30,stagger:.11,ease:'power3.out',duration:1})
 gsap.from('.copy p',{opacity:0,y:18,duration:.75,delay:.2})
 gsap.from('#photo',{scale:1.13,duration:1.6,ease:'power3.out'})
}
const observer=new IntersectionObserver(entries=>entries.forEach(e=>{
 if(!e.isIntersecting)return
 if(!reduced){
 const el=e.target
 if(el.id==='bars')gsap.from('#bars b',{scaleX:0,duration:1.1,stagger:.15,ease:'power3.out'})
 else if(el.id==='seeds')gsap.from('#seeds button',{y:24,stagger:.06,duration:.42,ease:'power2.out'})
 else gsap.from(el,{y:25,opacity:0,duration:.65,ease:'power2.out'})
 }
 observer.unobserve(e.target)
}),{root:main,threshold:.05})
document.querySelectorAll('section h2,#bars,#seeds,.work,details').forEach(el=>observer.observe(el))
const scroll=()=>{
 const y=main.scrollTop
 $('#line').style.transform='scaleX('+y/Math.max(1,main.scrollHeight-main.clientHeight)+')'
 $('nav').classList.toggle('fixed',y>45)
 const section=$('#data').getBoundingClientRect().top<innerHeight*.45?'#data':$('#lab').getBoundingClientRect().top<innerHeight*.45?'#lab':''
 document.querySelectorAll('nav div a').forEach(a=>a.classList.toggle('active',a.hash===section))
 if(!reduced&&y<innerHeight)$('#photo').style.translate='0 '+y*.17+'px'
 else $('#photo').style.translate='none'
}
main.addEventListener('scroll',scroll,{passive:true})
document.querySelectorAll('details').forEach(d=>d.ontoggle=()=>{
 if(d.open&&!reduced)gsap.fromTo(d.querySelector('img'),{opacity:0,y:-10},{opacity:1,y:0,duration:.42})
})
if(matchMedia('(pointer:fine)').matches){
 document.onpointermove=e=>{
 if(reduced)return
 gsap.to('#cursor',{x:e.clientX,y:e.clientY,opacity:.8,scale:e.target.closest('button,a,label,summary')?1.4:.55,duration:.22,overwrite:true})
 if(e.target.closest('#home'))gsap.to('#photo',{x:(e.clientX/innerWidth-.5)*24,y:(e.clientY/innerHeight-.5)*18,duration:.65,overwrite:'auto'})
 }
 document.documentElement.onpointerleave=()=>gsap.to('#cursor',{opacity:0})
}
send('componentReady',{apiVersion:1})
send('setFrameHeight',{height:820})
