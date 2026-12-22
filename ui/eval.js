function evaluation(){
 const {models:ms,n,total,split}=args.stats
 const names=['CNN','ResNet-18'], colors=['#a8ddd0','#e2f88d'], fmt=x=>x.toLocaleString('id-ID')
 const viz=$('#viz'), sum=a=>a.reduce((x,y)=>x+y,0)
 let tab=0,metric=0,model=1,curve=0,ratio=0,part=0
 $('#lead').innerHTML='<b>'+fmt(n)+' gambar uji</b><br>ResNet-18 mengenali '+(ms[1].correct-ms[0].correct)+' gambar lebih banyak dengan benar dibanding CNN.'
 function buttons(el,items,index,click){
 el.innerHTML=items.map((s,i)=>'<button aria-pressed="'+(i===index)+'">'+s+'</button>').join('')
 Array.from(el.children).forEach((b,i)=>b.onclick=()=>{
 if(b.ariaPressed==='true')return
 Array.from(el.children).forEach(t=>t.setAttribute('aria-pressed',String(t===b)))
 click(i)
 })
 }
 function enter(){
 if(reduced)return
 gsap.fromTo(viz,{opacity:.35,y:10},{opacity:1,y:0,duration:.36,overwrite:true})
 const animate=(sel,props)=>{const els=viz.querySelectorAll(sel);if(els.length)gsap.from(els,{duration:.65,ease:'power3.out',...props})}
 animate('.fill',{scaleX:0,stagger:.025})
 animate('.cell',{opacity:0,scale:.9,stagger:.006})
 animate('.trend',{strokeDashoffset:1,duration:1.1})
 }
 const key=(name,i)=>'<span class="key" style="--ink:'+colors[i]+'">'+name+'</span>'
 function frame(title,note,options,current,cb){
 viz.innerHTML='<div class="evtitle"><h3>'+title+'</h3><div class="choices"></div></div><div id="plot"></div><div id="note">'+note+'</div>'
 buttons($('#viz .choices'),options,current,i=>{cb(i);$('#viz .choices').children[i].focus({preventScroll:true})})
 }
 function overview(){
 const notes=['Proporsi gambar uji yang dikenali dengan benar.','Rata-rata ketepatan prediksi untuk tiap kelas, dengan bobot sama.','Rata-rata proporsi gambar tiap kelas yang berhasil dikenali.','Rata-rata F1 lima kelas. F1 menggabungkan presisi dan recall.']
 frame('Perbandingan model',notes[metric],['Akurasi','Presisi','Recall','F1 makro'],metric,i=>{metric=i;draw()})
 $('#plot').innerHTML='<div class="duo">'+ms.map((m,i)=>{
 let v=m.metrics[metric]
 return '<div class="score">'+key(names[i],i)+'<strong>'+pct(v)+'</strong><div class="track"><b class="fill" style="background:'+colors[i]+';width:'+v*100+'%"></b></div>'+(metric===0?'<div>'+m.correct+' benar · '+(n-m.correct)+' salah</div>':'')+'</div>'}).join('')+'</div><div class="delta">Selisih '+pct(Math.abs(ms[1].metrics[metric]-ms[0].metrics[metric])).replace('%','')+' poin persentase</div>'
 }
 function classes(){
 frame('F1 per kondisi','Angka menunjukkan F1 dari data uji untuk tiap kondisi biji.',[],0,null)
 $('#plot').innerHTML='<div class="legend">'+key('CNN',0)+key('ResNet-18',1)+'</div>'+labels.map((l,i)=>'<div class="cls"><div><img alt="" src="'+args.samples[i]+'">'+l+'</div><div>'+ms.map((m,j)=>'<div class="pair"><div class="track"><b class="fill" style="width:'+m.f1[i]*100+'%;background:'+colors[j]+'"></b></div>'+pct(m.f1[i])+'</div>').join('')+'</div></div>').join('')
 }
 function matrix(){
 frame('Matriks prediksi','Baris menunjukkan kondisi asli, kolom menunjukkan prediksi. Pilih sel untuk melihat rinciannya.',['Jumlah','Persen per baris'],ratio,i=>{ratio=i;draw()})
 const short=['Pecah','Belum<br>matang','Utuh','Kulit<br>rusak','Berbintik']
 $('#plot').innerHTML='<div class="duo">'+ms.map((m,z)=>'<div>'+key(names[z],z)+'<div class="matrix"><div>Asli ↓<br>Prediksi →</div>'+short.map(t=>'<div>'+t+'</div>').join('')+m.matrix.map((r,i)=>'<div>'+labels[i]+'</div>'+r.map((v,j)=>{
 const t=v/sum(r),val=ratio?(t*100).toFixed(1).replace('.',',')+'%':v
 return '<button class="cell" data-i="'+i+'" data-j="'+j+'" data-model="'+z+'" aria-label="'+names[z]+', '+labels[i]+' diprediksi '+labels[j]+', '+val+'" style="background:color-mix(in srgb,'+(i===j?colors[z]:'#ffbc7c')+' '+(Math.sqrt(t)*100)+'%,#234536);color:'+(t>.33?'#123025':'white')+'">'+val+'</button>'
 }).join('')).join('')+'</div></div>').join('')+'</div><div id="readout" aria-live="polite"></div>'
 function showCell(b){
 const {i,j,model:z}=b.dataset,r=ms[z].matrix[i]
 viz.querySelectorAll('.cell').forEach(t=>t.classList.toggle('chosen',t.dataset.i===i&&t.dataset.j===j))
 $('#readout').textContent=names[z]+' · '+r[j]+' dari '+sum(r)+' biji '+labels[i].toLowerCase()+' diprediksi '+labels[j].toLowerCase()+' ('+pct(r[j]/sum(r))+').'
 }
 viz.querySelectorAll('.cell').forEach(b=>b.onclick=b.onfocus=b.onmouseenter=()=>showCell(b))
 showCell($('#viz [data-i="4"][data-j="0"]'))
 }
 function training(){
 const m=ms[model],h=m.history, col=['accuracy','f1','loss'][curve],best=h.findIndex(r=>r.epoch===m.best)
 frame('Kurva pelatihan','Epoch '+m.best+' dipilih berdasarkan F1 makro validasi tertinggi. Geser penunjuk untuk melihat nilai tiap epoch.',names,model,i=>{model=i;draw()})
 $('#plot').innerHTML='<div class="evtitle"><div class="choices" id="curve"></div><div class="legend">'+key('Latih',0)+key('Validasi',1)+'</div></div><div id="graph"></div><input aria-label="Pilih epoch" id="epoch" type="range" min="0" max="'+(h.length-1)+'" value="'+best+'"><div id="readout"></div>'
 buttons($('#curve'),['Akurasi','F1 makro','Loss'],curve,i=>{curve=i;draw();$('#curve').children[i].focus({preventScroll:true})})
 const vals=['train_','val_'].map(k=>h.map(r=>r[k+col]))
 const W=Math.max(275,$('#graph').clientWidth),H=248,lo=curve===2?0:Math.floor(Math.min(...vals.flat())*10)/10,hi=curve===2?Math.ceil(Math.max(...vals.flat())*10)/10:1
 const x=i=>46+(W-60)*i/(h.length-1),y=v=>14+200*(hi-v)/(hi-lo)
 let svg='<svg viewBox="0 0 '+W+' '+H+'" aria-label="Nilai latih dan validasi per epoch">'
 for(let i=0;i<=4;i++){
 const v=lo+(hi-lo)*i/4
 svg+='<path stroke="#ffffff26" d="M46 '+y(v)+' H'+(W-14)+'"/><text x="0" y="'+(y(v)+4)+'">'+(curve===2?fmt(v):fmt(+(100*v).toFixed(1))+'%')+'</text>'
 }
 h.forEach((r,i)=>{if(i===0||r.epoch%5===0)svg+='<text x="'+x(i)+'" y="236" text-anchor="middle">'+r.epoch+'</text>'})
 vals.forEach((a,k)=>svg+='<polyline class="trend" pathLength="1" stroke-dasharray="1 1" stroke-linejoin="round" fill="none" stroke="'+colors[k]+'" stroke-width="3" points="'+a.map((v,i)=>x(i)+','+y(v)).join(' ')+'"/>')
 $('#graph').innerHTML=svg+'<g id="mark"></g></svg>'
 function update(i){
 $('#epoch').value=i
 $('#mark').innerHTML='<path stroke="#fff9" stroke-dasharray="3 4" d="M'+x(i)+' 10V214"/>'+vals.map((a,k)=>'<circle cx="'+x(i)+'" cy="'+y(a[i])+'" r="5" fill="'+colors[k]+'" stroke="#143527" stroke-width="2"/>').join('')
 $('#readout').textContent='Epoch '+h[i].epoch+vals.map((a,k)=>(k?' · Validasi ':' · Latih ')+(curve===2?a[i].toFixed(4).replace('.',','):pct(a[i]))).join('')
 }
 $('#epoch').oninput=e=>update(+e.target.value)
 $('#graph').onpointermove=$('#graph').onclick=e=>update(Math.min(h.length-1,Math.max(0,Math.round((e.clientX-$('#graph').getBoundingClientRect().left-46)/(W-60)*(h.length-1)))))
 update(best)
 }
 function dataset(){
 const groups=['Latih','Validasi','Uji'],palette=[...colors,'#ffbf87']
 frame('Pembagian dataset','Jumlah gambar setelah duplikat identik dikeluarkan. Panjang batang mengikuti jumlah gambar.', ['Semua',...groups],part,i=>{part=i;draw()})
 const values=split.map(r=>part?r[part-1]:sum(r)),max=Math.max(...values)
 $('#plot').innerHTML='<div class="legend">'+groups.map((g,i)=>'<span class="key" style="--ink:'+palette[i]+'">'+g+' · '+fmt(sum(split.map(r=>r[i])))+'</span>').join('')+'</div>'+split.map((r,i)=>'<div class="cls"><div><img alt="" src="'+args.samples[i]+'">'+labels[i]+'</div><div><div class="pair"><div class="track"><div class="fill" style="width:'+100*values[i]/max+'%">'+r.map((v,k)=>!part||part===k+1?'<b style="flex:'+v+';background:'+palette[k]+'"></b>':'').join('')+'</div></div>'+fmt(values[i])+'</div>'+(part?'':'<small>'+r.join(' / ')+'</small>')+'</div></div>').join('')
 }
 function draw(){[overview,classes,matrix,training,dataset][tab]();enter()}
 buttons($('#switch'),['Ringkasan','F1 per kelas','Matriks','Pelatihan','Dataset'],0,i=>{tab=i;draw()})
 draw()
 const view=new IntersectionObserver(es=>{if(es[0].isIntersecting){enter();view.disconnect()}},{root:main})
 view.observe(viz)
 let width=viz.clientWidth
 new ResizeObserver(()=>{if(width!==viz.clientWidth){width=viz.clientWidth;if(tab===3)training()}}).observe(viz)
}
