const $=id=>document.getElementById(id);
const fm=v=>Math.abs(v)>=1e6||(v&&Math.abs(v)<1e-4)?v.toExponential(3):String(+v.toFixed(4));
function lg(z){if(z<.5)return Math.log(Math.PI/Math.sin(Math.PI*z))-lg(1-z);z--;const c=[676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];let x=.99999999999980993;c.forEach((v,i)=>x+=v/(z+i+1));const t=z+7.5;return .5*Math.log(2*Math.PI)+(z+.5)*Math.log(t)-t+Math.log(x)}
const lC=(n,k)=>lg(n+1)-lg(k+1)-lg(n-k+1),C=(n,k)=>Math.exp(lC(n,k));
const pw=(p,k)=>k?k*Math.log(p):0;
const int=v=>Number.isInteger(v)&&v>=0;

/* ===== Data distribusi (d: diskrit, p: [kunci,label,awal], lo/hi: rentang) ===== */
const D={
binomial:{n:'Binomial',d:1,desc:'Menghitung jumlah sukses x dari n percobaan yang independen. Tiap percobaan hanya punya dua hasil (sukses/gagal) dengan peluang sukses p yang tetap. Contoh: jumlah penerbangan terlambat dari 6 penerbangan. Dipakai pada pengendalian mutu, survei ya/tidak, dan uji coba berulang.',
f:'P(X=x) = C(n,x) pˣ (1−p)ⁿ⁻ˣ\nE(X) = np     Var(X) = np(1−p)',p:[['n','Jumlah percobaan n',6],['p','Peluang sukses p',.25]],x:2,
ok:q=>int(q.n)&&q.n>0&&q.n<=1000&&q.p>0&&q.p<1,lo:q=>0,hi:q=>q.n,pf:(k,q)=>Math.exp(lC(q.n,k)+pw(q.p,k)+pw(1-q.p,q.n-k)),mv:q=>[q.n*q.p,q.n*q.p*(1-q.p)],
s:(k,q)=>`C(${q.n},${k}) × ${q.p}^${k} × ${fm(1-q.p)}^${q.n-k} = ${fm(C(q.n,k))} × ${fm(q.p**k)} × ${fm((1-q.p)**(q.n-k))}`},
hipergeometrik:{n:'Hipergeometrik',d:1,desc:'Jumlah sukses dalam sampel n yang diambil tanpa pengembalian dari populasi terbatas N berisi S sukses. Antar pengambilan bersifat dependen sehingga peluangnya berubah. Contoh: karyawan yang pernah training di antara 5 yang dipilih dari 20.',
f:'P(X=x) = C(S,x) C(N−S,n−x) / C(N,n)\nE(X) = nS/N     Var(X) = n(S/N)(1−S/N)(N−n)/(N−1)',p:[['N','Populasi N',20],['S','Sukses di populasi S',8],['n','Ukuran sampel n',5]],x:3,
ok:q=>int(q.N)&&int(q.S)&&int(q.n)&&q.N>1&&q.N<=5000&&q.S<=q.N&&q.n>0&&q.n<=q.N,lo:q=>Math.max(0,q.n-(q.N-q.S)),hi:q=>Math.min(q.n,q.S),pf:(k,q)=>Math.exp(lC(q.S,k)+lC(q.N-q.S,q.n-k)-lC(q.N,q.n)),mv:q=>{const r=q.S/q.N;return[q.n*r,q.n*r*(1-r)*(q.N-q.n)/(q.N-1)]},
s:(k,q)=>`C(${q.S},${k}) × C(${q.N-q.S},${q.n-k}) / C(${q.N},${q.n}) = ${fm(C(q.S,k))} × ${fm(C(q.N-q.S,q.n-k))} / ${fm(C(q.N,q.n))}`},
geometrik:{n:'Geometrik',d:1,desc:'Banyaknya percobaan sampai sukses pertama muncul (x = 1, 2, 3, …). Percobaan independen dengan peluang p tetap, dan bersifat tanpa memori. Contoh: berapa panggilan sampai ada satu yang dijawab.',
f:'P(X=x) = (1−p)ˣ⁻¹ p\nE(X) = 1/p     Var(X) = (1−p)/p²',p:[['p','Peluang sukses p',.25]],x:3,
ok:q=>q.p>=.005&&q.p<1,lo:q=>1,hi:q=>Math.ceil(Math.log(1e-9)/Math.log(1-q.p))+1,pf:(k,q)=>(1-q.p)**(k-1)*q.p,mv:q=>[1/q.p,(1-q.p)/q.p**2],s:(k,q)=>`${fm(1-q.p)}^${k-1} × ${q.p}`},
poisson:{n:'Poisson',d:1,desc:'Jumlah kejadian dalam suatu interval waktu, jarak, luas, atau volume, dengan rata-rata λ. Antar interval independen dan peluang sebanding dengan panjang interval. Contoh: 5 nasabah per jam melaporkan keluhan ATM.',
f:'P(X=x) = e^(−λ) λˣ / x!\nE(X) = λ     Var(X) = λ',p:[['l','Rata-rata λ',5]],x:2,
ok:q=>q.l>0&&q.l<=200,lo:q=>0,hi:q=>Math.ceil(q.l+10*Math.sqrt(q.l)+10),pf:(k,q)=>Math.exp(-q.l+pw(q.l,k)-lg(k+1)),mv:q=>[q.l,q.l],s:(k,q)=>`e^(−${q.l}) × ${q.l}^${k} / ${k}!`},
normal:{n:'Normal',desc:'Kurva lonceng simetris: rata-rata, median, dan modus sama, ekornya asimtotik, total luas 1. Sekitar 68%, 95%, dan 99,7% data berada dalam 1, 2, dan 3 simpangan baku. Contoh: harga saham, tinggi badan, galat pengukuran.',
f:'f(x) = 1/(σ√(2π)) · e^(−(x−μ)²/(2σ²))\nZ = (x−μ)/σ',p:[['m','Rata-rata μ',4200],['s','Simpangan baku σ',225]],a:4200,b:4600,
ok:q=>q.s>0,lo:q=>q.m-6*q.s,hi:q=>q.m+6*q.s,pf:(x,q)=>Math.exp(-(((x-q.m)/q.s)**2)/2)/(q.s*Math.sqrt(2*Math.PI)),mv:q=>[q.m,q.s**2],s:(v,q)=>`Z = (${v} − ${q.m}) / ${q.s} = ${fm((v-q.m)/q.s)}`},
uniform:{n:'Uniform',desc:'Semua nilai di antara minimum a dan maksimum b sama mungkin, sehingga grafiknya persegi panjang. Contoh: lama penerbangan antara 70 dan 90 menit.',
f:'f(x) = 1/(b−a),  a ≤ x ≤ b\nE(X) = (a+b)/2     Var(X) = (b−a)²/12',p:[['lo','Minimum a',70],['hi','Maksimum b',90]],a:75,b:85,
ok:q=>q.hi>q.lo,lo:q=>q.lo,hi:q=>q.hi,pf:(x,q)=>x>=q.lo&&x<=q.hi?1/(q.hi-q.lo):0,mv:q=>[(q.lo+q.hi)/2,(q.hi-q.lo)**2/12],s:(v,q)=>`F(${v}) = (${v} − ${q.lo}) / (${q.hi} − ${q.lo}), dibatasi 0 sampai 1`},
gamma:{n:'Gamma',desc:'Variabel positif yang menceng ke kanan, misalnya waktu tunggu sampai kejadian ke-α. α adalah parameter bentuk dan θ parameter skala. α = 1 menghasilkan distribusi eksponensial. Di aplikasi ini α minimal 1.',
f:'f(x) = x^(α−1) e^(−x/θ) / (Γ(α) θ^α),  x ≥ 0\nE(X) = αθ     Var(X) = αθ²',p:[['k','Bentuk α (≥1)',2],['t','Skala θ',3]],a:2,b:8,
ok:q=>q.k>=1&&q.k<=100&&q.t>0,lo:q=>0,hi:q=>q.t*(q.k+10*Math.sqrt(q.k)+10),pf:(x,q)=>x<0?0:x===0?(q.k===1?1/q.t:0):Math.exp((q.k-1)*Math.log(x)-x/q.t-lg(q.k)-q.k*Math.log(q.t)),mv:q=>[q.k*q.t,q.k*q.t**2],s:(v,q)=>`F(${v}) = ∫ f(t) dt dari 0 sampai ${v} (integrasi numerik Simpson)`},
beta:{n:'Beta',desc:'Variabel bernilai 0 sampai 1, cocok untuk memodelkan proporsi atau peluang, misalnya tingkat konversi atau persentase cacat. α dan β mengatur bentuk kurva. Di aplikasi ini keduanya minimal 1.',
f:'f(x) = x^(α−1) (1−x)^(β−1) / B(α,β),  0 ≤ x ≤ 1\nE(X) = α/(α+β)     Var(X) = αβ/((α+β)²(α+β+1))',p:[['a','α (≥1)',2],['b','β (≥1)',5]],a:.1,b:.4,
ok:q=>q.a>=1&&q.b>=1&&q.a<=200&&q.b<=200,lo:q=>0,hi:q=>1,pf:(x,q)=>x<0||x>1?0:Math.exp(lg(q.a+q.b)-lg(q.a)-lg(q.b))*x**(q.a-1)*(1-x)**(q.b-1),mv:q=>[q.a/(q.a+q.b),q.a*q.b/((q.a+q.b)**2*(q.a+q.b+1))],s:(v,q)=>`F(${v}) = ∫ f(t) dt dari 0 sampai ${v} (integrasi numerik Simpson)`}};

let key,cur,timer;const hist=[];
function cdf(d,q,v){const L=d.lo(q),H=d.hi(q);if(v<=L)return 0;if(v>=H)return 1;if(key=='uniform')return(v-L)/(H-L);const n=4000,h=(v-L)/n;let s=d.pf(L,q)+d.pf(v,q);for(let i=1;i<n;i++)s+=(i%2?4:2)*d.pf(L+i*h,q);return Math.min(1,s*h/3)}

/* ===== Menu sidebar ===== */
for(const[g,dd]of[['Diskrit',1],['Kontinu',0]]){$('menu').insertAdjacentHTML('beforeend',`<div class="caption"><span>${g}</span></div>`);
for(const k in D)if(!!D[k].d==!!dd){const b=document.createElement('button');b.className='sidebar-link dark-sidebar-link menu-btn';b.textContent=D[k].n;b.id='m_'+k;b.onclick=()=>{pilih(k);if(innerWidth<1200)menu()};$('menu').append(b)}}
function menu(){for(const c of['hidden','-translate-x-full'])$('side').classList.toggle(c)}
$('burger').onclick=menu;

/* ===== Form ===== */
function pilih(k){key=k;const d=D[k];for(const x in D){$('m_'+x).classList.toggle('active',x==k);$('m_'+x).setAttribute('aria-pressed',x==k)}
$('nm').textContent='Distribusi '+d.n;$('desc').textContent=d.desc;$('rumus').textContent=d.f;
const inp=(i,l,v)=>`<label>${l}<input id="i_${i}" type="number" step="any" value="${v}"></label>`;
const ops=d.d?[['eq','P(X = x)'],['le','P(X ≤ x)'],['ge','P(X ≥ x)'],['bt','P(a ≤ X ≤ b)']]:[['bt','P(a ≤ X ≤ b)'],['le','P(X ≤ b)'],['ge','P(X ≥ a)']];
$('form').innerHTML=d.p.map(p=>inp(...p)).join('')+`<label>Yang dicari<select id="op">${ops.map(o=>`<option value="${o[0]}">${o[1]}</option>`).join('')}</select></label>`+inp('qa',d.d?'x atau a':'Batas a',d.d?d.x:d.a)+inp('qb','Batas b',d.d?d.x+1:d.b)+'<button class="btn" id="h">Hitung</button>';
$('h').onclick=()=>hitung(true);hitung(false)}

/* ===== Perhitungan ===== */
async function hitung(save){const k0=key;clearTimeout(timer);const d=D[key],q={},op=$('op').value;
for(const[i]of d.p)q[i]=parseFloat($('i_'+i).value);const a=parseFloat($('i_qa').value),b=parseFloat($('i_qb').value);
const need=op=='bt'?[a,b]:[!d.d&&op=='le'?b:a];
if(!d.ok(q)||need.some(v=>!isFinite(v)||(d.d&&!Number.isInteger(v)))||(op=='bt'&&a>b)){$('err').textContent='Periksa isian: parameter harus dalam rentang yang wajar, x diskrit harus bilangan bulat, dan a ≤ b.';return}
$('err').textContent='';const[m,v]=d.mv(q),st=['Diketahui: '+d.p.map(p=>`${p[1]} = ${q[p[0]]}`).join(', ')+'.'];let P=0,label,sel;
if(d.d){const L=d.lo(q),H=d.hi(q),from=op=='le'?L:Math.max(L,a),to=op=='ge'?H:Math.min(H,op=='bt'?b:a);
sel=k=>k>=from&&k<=to;for(let k=from;k<=to;k++)P+=d.pf(k,q);
label={eq:`P(X = ${a})`,le:`P(X ≤ ${a})`,ge:`P(X ≥ ${a})`,bt:`P(${a} ≤ X ≤ ${b})`}[op];
st.push(`Yang dicari ${label}. `+(to<from?'Tidak ada nilai yang mungkin, jadi peluangnya 0.':`Jumlahkan peluang untuk x = ${from} sampai ${to}.`));
for(let k=from;k<=Math.min(to,from+7);k++)st.push(`P(X=${k}) = ${d.s(k,q)} = ${fm(d.pf(k,q))}`);
if(to>from+7)st.push(`Suku berikutnya sampai x = ${to} dihitung dengan cara yang sama.`)}
else{const l=op=='le'?-Infinity:a,u=op=='ge'?Infinity:b;sel=x=>x>=l&&x<=u;
const Fu=u==Infinity?1:cdf(d,q,u),Fl=l==-Infinity?0:cdf(d,q,l);P=Math.max(0,Fu-Fl);
label={le:`P(X ≤ ${b})`,ge:`P(X ≥ ${a})`,bt:`P(${a} ≤ X ≤ ${b})`}[op];st.push('Yang dicari '+label+'.');
for(const e of need)st.push(d.s(e,q)+`, sehingga F(${e}) = ${fm(cdf(d,q,e))}`);
st.push(`${label} = ${fm(Fu)} − ${fm(Fl)} = ${fm(P)}`)}
try{const r=await fetch('/api/hitung',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dist:key,p:q,op,a,b})});if(r.ok)P=(await r.json()).p}catch(e){}
if(k0!==key)return;
st.push(`Rata-rata E(X) = ${fm(m)}, varians = ${fm(v)}, simpangan baku = ${fm(Math.sqrt(v))}.`);
$('steps').textContent='';for(const s of st){const li=document.createElement('li');li.textContent=s;$('steps').append(li)}
$('res').textContent=`${label} = ${fm(P)} (${(P*100).toFixed(2)}%)`;
/* titik grafik */
let L=d.lo(q),H=d.hi(q),xs=[],ys=[];
if(d.d){L=Math.max(L,Math.floor(m-5*Math.sqrt(v)));H=Math.min(H,Math.ceil(m+5*Math.sqrt(v))+1);const s=Math.ceil((H-L+1)/60);for(let k=L;k<=H;k+=s)xs.push(k),ys.push(d.pf(k,q));cur={d,q,xs,ys,sel,w:s}}
else{if(key=='normal')L=m-4*q.s,H=m+4*q.s;if(key=='gamma')H=m+5*Math.sqrt(v);const w=(H-L)/50;for(let i=0;i<50;i++){const x=L+(i+.5)*w;xs.push(x),ys.push(d.pf(x,q))}cur={d,q,xs,ys,sel,w}}
cur.P=P;gambar($('chart'));reset();$('arti').textContent=`Artinya: jika kejadian ini diulang 100 kali, hasil yang ditanyakan muncul sekitar ${Math.round(P*100)} kali.`;
if(save){hist.push(`${d.n}; ${d.p.map(p=>p[0]+'='+q[p[0]]).join(', ')}; ${label}=${fm(P)}; E=${fm(m)}; Var=${fm(v)}`);info()}}

/* ===== Grafik ===== */
function gambar(el,emp){const{xs,ys,sel,d,w}=cur,n=xs.length,W=600/n,unit=d.d?1:w,top=Math.max(...ys,...(emp||[]).map(e=>e/unit))||1;
let s='<svg viewBox="0 0 600 230" role="img" aria-label="Grafik distribusi">';
xs.forEach((x,i)=>{const h=ys[i]/top*200;s+=`<rect x="${i*W+.5}" y="${205-h}" width="${Math.max(1,W-(d.d?3:.5))}" height="${h}" fill="var(--${sel(x)?'hi':'acc'})"><title>${fm(x)}: ${fm(ys[i])}</title></rect>`;
if(emp)s+=`<circle cx="${i*W+W/2}" cy="${205-emp[i]/unit/top*200}" r="3" fill="var(--ink)"/>`;
if(i%Math.ceil(n/10)==0)s+=`<text x="${i*W+W/2}" y="222" font-size="11" text-anchor="middle" fill="var(--mut)">${+x.toPrecision(4)}</text>`});
el.innerHTML=s+'</svg>'}

/* ===== Simulasi dan animasi ===== */
function acak(){const{d,q}=cur,u=Math.random();if(!cur.t){const L=d.lo(q),H=d.hi(q),N=d.d?H-L:2000,h=d.d?1:(H-L)/N;let c=0;cur.t=[];for(let i=0;i<=(d.d?N:N-1);i++){const x=d.d?L+i:L+(i+.5)*h;c+=d.pf(x,q)*h;cur.t.push([x,c])}}
const t=cur.t,z=u*t[t.length-1][1];let l=0,r=t.length-1;while(l<r){const m=l+r>>1;t[m][1]<z?l=m+1:r=m}return t[l][0]}
let C2,N,hit,sum,jalan=false,jejak=[];
const titik=(x,y,r,warna,t,kelas='p')=>`<circle class="${kelas}" cx="${x}" cy="${y}" r="${r}" fill="${warna}" style="animation-delay:${t}s"/>`;
const tulis=(t,y=18)=>`<text x="300" y="${y}" text-anchor="middle" font-size="16" fill="var(--ink)">${t}</text>`;
function deret(arr){const k=Math.min(20,arr.length),g=580/k,baris=Math.ceil(arr.length/20),r=Math.min(12,g/3,45/baris);
return arr.map((ok,i)=>titik(10+g*(i%20+.5),40+(i/20|0)*(90/baris),r,ok?'var(--hi)':'var(--line)',i*Math.min(.12,1/arr.length))).join('')}
function panggung(x){const{d,q,sel}=cur;let g='',t='';
const acakUrut=a=>a.map(v=>[Math.random(),v]).sort((p,r)=>p[0]-r[0]).map(p=>p[1]);
if(key=='binomial'&&q.n<=100){g=deret(acakUrut([...Array(q.n)].map((_,i)=>i<x)));t=`${q.n} percobaan, ${x} sukses (kuning)`}
else if(key=='geometrik'&&x<=100){g=deret([...Array(x)].map((_,i)=>i==x-1));t=`Sukses pertama di percobaan ke-${x}`}
else if(key=='hipergeometrik'&&q.N<=100){const pilih=new Set([...acakUrut([...Array(q.S).keys()]).slice(0,x),...acakUrut([...Array(q.N-q.S).keys()].map(i=>i+q.S)).slice(0,q.n-x)]);
acakUrut([...Array(q.N).keys()]).forEach((id,i)=>{const cx=25+(i%20)*29,cy=40+(i/20|0)*22;g+=`<circle cx="${cx}" cy="${cy}" r="8" fill="var(--${id<q.S?'hi':'line'})"/>`;if(pilih.has(id))g+=`<circle class="p" cx="${cx}" cy="${cy}" r="11" fill="none" stroke="var(--ink)" stroke-width="3" style="animation-delay:${Math.random()*.8}s"/>`});t=`Dilingkari = terpilih. Sukses (kuning) yang terpilih: ${x}`}
else if(key=='poisson'&&x<=300){g='<path d="M20 75H580" stroke="var(--mut)" stroke-width="2"/>';const pos=[...Array(x)].map(Math.random).sort();pos.forEach((u,i)=>g+=titik(20+u*560,75,8,'var(--hi)',u*1.1));t=`Dalam satu interval terjadi ${x} kejadian`}
else if(!d.d){const{xs,w}=cur,L=xs[0]-w/2,R=xs[xs.length-1]+w/2,px=v=>20+Math.max(0,Math.min(1,(v-L)/(R-L)))*560;
g='<path d="M20 100H580" stroke="var(--mut)" stroke-width="2"/>'+jejak.map(v=>`<circle cx="${px(v)}" cy="100" r="4" fill="var(--acc)" opacity=".45"/>`).join('')+titik(px(x),100,10,sel(x)?'var(--hi)':'var(--acc)',0,'j')+`<text x="20" y="122" font-size="12" fill="var(--mut)">${fm(L)}</text><text x="580" y="122" font-size="12" text-anchor="end" fill="var(--mut)">${fm(R)}</text>`;t=`Nilai acak yang muncul: ${fm(x)}`;jejak=[...jejak,x].slice(-60)}
else t=`Hasil percobaan: ${x}`;
$('stage').innerHTML=`<svg viewBox="0 0 600 ${key=='hipergeometrik'?150:130}">${tulis(t)}${g}</svg>`}
function stop(){clearTimeout(timer);jalan=false;$('sim').textContent='▶ Putar'}
function reset(){stop();C2=cur.xs.map(()=>0);N=hit=sum=0;jejak=[];$('simc').textContent='';$('stage').textContent='';$('stat').textContent='Tekan Putar: tiap percobaan acak ditambahkan ke grafik di bawah ini.'}
function putaran(){const cepat=$('spd').value=='1';let x;
for(let j=0;j<(cepat?60:1);j++){x=acak();const{xs,w,d}=cur,i=Math.floor((x-xs[0]+(d.d?0:w/2))/w);if(i>=0&&i<C2.length)C2[i]+=d.d?1/w:1;N++;sum+=x;if(cur.sel(x))hit++}
panggung(x);gambar($('simc'),C2.map(v=>v/N));
$('stat').textContent=`Percobaan: ${N}. Masuk daerah yang ditanyakan: ${hit} (${(hit/N*100).toFixed(1)}%), teori ${(cur.P*100).toFixed(1)}%. Titik hitam = hasil simulasi.`;
if(N<3000)timer=setTimeout(putaran,cepat?200:1700);else stop()}
$('sim').onclick=()=>{if(jalan)return stop();if(N>=3000)reset();jalan=true;$('sim').textContent='⏸ Jeda';putaran()};
$('reset').onclick=reset;
$('chart').onclick=e=>{const t=e.target.querySelector&&e.target.querySelector('title');if(t){const[x,y]=t.textContent.split(': ');$('info').textContent=cur.d.d?`Peluang X = ${x} adalah ${y}.`:`Di sekitar x = ${x}, kepadatannya ${y}. Peluang adalah luas, bukan tinggi batang.`}};

/* ===== AI ===== */
function info(){
  $('count').textContent = hist.length
    ? `${hist.length} hasil tersimpan.`
    : 'Tekan Hitung pada satu atau beberapa distribusi untuk mengumpulkan hasil.';
}
async function mintaAI(jenis,tombol,keluaran){
  if(!hist.length){$(keluaran).textContent='Belum ada hasil. Tekan Hitung dulu.';return}
  $(tombol).disabled=true;
  $(keluaran).textContent=jenis==='rangkuman'?'AI sedang menyusun rangkuman…':'AI sedang menyusun soal studi kasus…';
  try{
    const r=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({jenis,hasil:hist.slice(-10)})});
    const j=await r.json();
    if(!r.ok){
      $(keluaran).textContent=j.error||`Gagal memuat (${r.status}).`;
    }else{
      const prefix=j.sumber==='fallback'?'[Mode cadangan lokal — AI sedang sibuk]\n\n':'';
      $(keluaran).textContent=prefix+(j.teks||j.error||'Tidak ada respons.');
    }
  }catch(e){
    $(keluaran).textContent='Server tidak merespons. Coba lagi.';
  }
  $(tombol).disabled=false;
}
$('aiR').onclick=()=>mintaAI('rangkuman','aiR','outR');
$('aiS').onclick=()=>mintaAI('soal','aiS','outS');
info();pilih('binomial');

/* ===== Kartu Hasil ===== */
function isiHasil(){
  const d=D[key],q={};for(const[i]of d.p)q[i]=parseFloat($('i_'+i).value);
  const a=parseFloat($('i_qa').value),b=parseFloat($('i_qb').value);
  if($('err').textContent){$('hasil').textContent=$('statistik').textContent='';return}
  const jumlah=(x,y)=>{let s=0;for(let k=Math.max(d.lo(q),x);k<=Math.min(d.hi(q),y);k++)s+=d.pf(k,q);return Math.min(1,s)};
  const peluang=d.d?[[`Peluang tepat, P(X = ${a})`,jumlah(a,a)],[`Paling banyak, P(X ≤ ${a})`,jumlah(d.lo(q),a)],[`Setidaknya, P(X ≥ ${a})`,1-jumlah(d.lo(q),a-1)]]
    :[[`Paling banyak, P(X ≤ ${b})`,cdf(d,q,b)],[`Setidaknya, P(X ≥ ${a})`,1-cdf(d,q,a)],[`Di antara, P(${a} ≤ X ≤ ${b})`,Math.max(0,cdf(d,q,b)-cdf(d,q,a))]];
  const[m,v]=d.mv(q);
  const modus={binomial:()=>Math.min(q.n,Math.floor((q.n+1)*q.p)),hipergeometrik:()=>Math.floor((q.n+1)*(q.S+1)/(q.N+2)),geometrik:()=>1,poisson:()=>Math.floor(q.l),
    normal:()=>q.m,uniform:()=>'semua nilai',gamma:()=>(q.k-1)*q.t,beta:()=>q.a+q.b>2?(q.a-1)/(q.a+q.b-2):'semua nilai'}[key]();
  const kotak=list=>list.map(([l,n])=>`<div>${l}<b>${typeof n=='number'?fm(n):n}</b></div>`).join('');
  $('hasil').innerHTML=kotak(peluang);
  $('statistik').innerHTML=kotak([['Mean (μ)',m],['Varians (σ²)',v],['Standar deviasi (σ)',Math.sqrt(v)],['Modus',modus]]);
}

/* ===== Tabel Distribusi ===== */
function isiTabel(){
  if($('err').textContent){$('tabel').innerHTML='';return}
  const{d,q,xs,sel,w}=cur,baris=[];
  if(d.d){
    let F=0;
    for(let k=d.lo(q);k<=xs[xs.length-1];k++){
      const p=d.pf(k,q);F+=p;
      if(k>=xs[0]&&(k-xs[0])%w==0)baris.push([k,p,F]);
    }
  }else{
    const L=xs[0]-w/2,H=xs[xs.length-1]+w/2;
    for(let i=0;i<=10;i++){const x=L+i*(H-L)/10;baris.push([x,d.pf(x,q),cdf(d,q,x)])}
  }
  $('tabel').innerHTML=`<tr><th>x</th><th>${d.d?'P(X = x)':'f(x)'}</th><th>P(X ≤ x)</th></tr>`+
    baris.map(([x,p,F])=>`<tr class="${sel(x)?'pilih':''}"><td>${fm(x)}</td><td>${fm(p)}</td><td>${fm(Math.min(1,F))}</td></tr>`).join('');
}

const hitungAsli=hitung;
hitung=async function(simpan){await hitungAsli(simpan);isiHasil();isiTabel()};
pilih(key);
