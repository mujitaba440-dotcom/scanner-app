const $=id=>document.getElementById(id),cv=$('cv'),cx=cv.getContext('2d'),vid=$('vid');
let stream=null,src=null,pts=[],drag=-1,pages=[],torchOn=false,timer=0;
const say=t=>$('msg').textContent=t;

// سهم الرجوع
const backBtn=document.createElement('button');
backBtn.id='backCapture';
backBtn.textContent='←';
backBtn.title='الرجوع إلى واجهة التقاط الصور';

Object.assign(backBtn.style,{
 position:'fixed',
 top:'calc(env(safe-area-inset-top, 0px) + 14px)',
 left:'14px',
 width:'46px',
 height:'46px',
 borderRadius:'50%',
 border:'none',
 background:'#202020',
 color:'#fff',
 fontSize:'30px',
 lineHeight:'1',
 zIndex:'99999',
 display:'none',
 alignItems:'center',
 justifyContent:'center',
 boxShadow:'0 2px 8px #0005',
 cursor:'pointer'
});

backBtn.onclick=()=>{
 reset();
};

document.body.appendChild(backBtn);

// إخفاء زر تشغيل الكاميرا؛ التشغيل سيكون تلقائياً
$('live').hidden=true;

function stop(){
 clearTimeout(timer);
 stream?.getTracks().forEach(t=>t.stop());
 stream=null;
 vid.srcObject=null;
 vid.hidden=$('frame').hidden=true;
 torchOn=false;
 $('torch').dataset.on='0';
 $('live').hidden=true;
}

function reset(){
 stop();
 src=null;
 cv.hidden=true;
 $('edit').hidden=$('res').hidden=true;
 $('start').hidden=false;
 $('hint').hidden=false;
 backBtn.style.display='none';
 say('');
 $('hint').textContent='وجّه على رمز، أو صوّر ورقة';
 document.body.classList.remove('cam');
 startLive();
}

function decode(c){
 if(!window.ZXing)return null;
 const w=c.width,h=c.height,d=c.getContext('2d').getImageData(0,0,w,h).data,g=new Uint8ClampedArray(w*h);
 for(let i=0;i<w*h;i++)g[i]=(d[i*4]*3+d[i*4+1]*6+d[i*4+2])/10;
 const Z=ZXing;
 try{
  return new Z.MultiFormatReader().decode(
   new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.RGBLuminanceSource(g,w,h))),
   new Map([[Z.DecodeHintType.TRY_HARDER,true]])
  ).getText()
 }catch(e){return null}
}

function toCanvas(s,w,h,max){
 const k=Math.min(1,max/Math.max(w,h)),c=document.createElement('canvas');
 c.width=Math.round(w*k);
 c.height=Math.round(h*k);
 c.getContext('2d').drawImage(s,0,0,c.width,c.height);
 return c;
}

function result(t){
 stop();
 document.body.classList.remove('cam');
 $('res').hidden=false;
 backBtn.style.display='flex';

 let pw='',shown=t;

 if(/^WIFI:/i.test(t)){
  const f={};
  for(const m of t.slice(5).matchAll(/([A-Z]):((?:\\.|[^;\\])*);/gi))
   f[m[1].toUpperCase()]=m[2].replace(/\\(.)/g,'$1');

  pw=f.P||'';
  shown='اسم الشبكة: '+(f.S||'')+'\nكلمة السر: '+(pw||'بدون')+(f.H==='true'?'\nشبكة مخفية: أضفها يدوياً':'');
 }

 $('out').textContent=shown;
 $('copy').textContent=pw?'نسخ كلمة السر':'نسخ';
 $('copy').dataset.v=pw||t;
 $('hint').hidden=false;
 $('hint').textContent='✓ تمت القراءة';

 const u=/^https?:\/\//i.test(t);
 $('open').hidden=!u;
 if(u)$('open').href=t;
 navigator.vibrate?.(80);
 say('');
}

function handle(c){
 stop();
 $('res').hidden=true;
 backBtn.style.display='flex';
 document.body.classList.remove('cam');

 if(window.ZXing)
  for(const m of[1600,1000,600]){
   const t=decode(toCanvas(c,c.width,c.height,m));
   if(t)return result(t);
  }

 src=c;
 const w=c.width,h=c.height;
 pts=[[w*.06,h*.06],[w*.94,h*.06],[w*.94,h*.94],[w*.06,h*.94]];
 $('hint').hidden=true;
 cv.hidden=false;
 $('start').hidden=true;
 $('edit').hidden=false;
 say('اسحب الدوائر الأربعة على زوايا الورقة');
 draw();
}

for(const id of['cam','gal'])
 $(id).onchange=async e=>{
  const f=e.target.files[0];
  e.target.value='';
  if(!f)return;
  const u=URL.createObjectURL(f),im=new Image();
  im.src=u;
  try{
   await im.decode();
   handle(toCanvas(im,im.naturalWidth,im.naturalHeight,1800));
  }catch(x){
   say('ما گدرت أفتح الصورة');
  }
  URL.revokeObjectURL(u);
 };

async function startLive(){
 if(stream)return;

 $('live').hidden=true;

 if(!navigator.mediaDevices?.getUserMedia){
  return say('الكاميرا غير متاحة. تحقق من صلاحيات التطبيق.');
 }

 try{
  say('جاري تشغيل الكاميرا...');

  stream=await navigator.mediaDevices.getUserMedia({
   audio:false,
   video:{
    facingMode:{ideal:'environment'},
    width:{ideal:1920}
   }
  });

  vid.srcObject=stream;
  vid.hidden=false;
  $('hint').hidden=true;
  await vid.play();

  document.body.classList.add('cam');
  $('frame').hidden=false;
  $('live').hidden=true;
  say('');
  loop();

 }catch(e){
  stop();
  say('تعذر تشغيل الكاميرا. تأكد من منح التطبيق إذن الكاميرا من إعدادات الهاتف.');
 }
}

$('live').onclick=startLive;

let det=null;
try{det=new BarcodeDetector()}catch(e){}

async function loop(){
 if(!stream)return;

 if(vid.videoWidth){
  const vw=vid.videoWidth,vh=vid.videoHeight;
  const k=Math.max(vid.clientWidth/vw,vid.clientHeight/vh);
  const n=Math.min(vw,vh,Math.round($('frame').offsetWidth/k));
  const c=document.createElement('canvas');
  c.width=c.height=Math.min(n,900);
  c.getContext('2d').drawImage(vid,(vw-n)/2,(vh-n)/2,n,n,0,0,c.width,c.height);

  const me=stream;
  let t=null;

  if(det)
   try{t=(await det.detect(c))[0]?.rawValue}catch(e){}

  if(stream!==me)return;
  t=t||decode(c);
  if(t)return result(t);
 }

 timer=setTimeout(loop,120);
}

$('snap').onclick=()=>{
 if(!stream)return $('cam').click();
 if(vid.videoWidth)
  handle(toCanvas(vid,vid.videoWidth,vid.videoHeight,1800));
};

$('torch').onclick=async()=>{
 const t=stream?.getVideoTracks()[0];
 if(!t)return say('الكاميرا غير مشغلة');
 if(!t.getCapabilities?.().torch)return say('الفلاش ما متاح هنا');

 try{
  await t.applyConstraints({advanced:[{torch:!torchOn}]});
  torchOn=!torchOn;
  $('torch').dataset.on=torchOn?'1':'0';
 }catch(e){
  say('ما اشتغل الفلاش');
 }
};

// رسم إطار المستند - تم تعديل هذه الدالة فقط
function draw(){
 cv.width=src.width;
 cv.height=src.height;
 cx.drawImage(src,0,0);

 const r=src.width/(cv.clientWidth||400);

 cx.strokeStyle='#2ed3b0';
 cx.lineWidth=4*r;
 cx.lineCap='round';
 cx.lineJoin='round';

 cx.beginPath();
 cx.moveTo(pts[0][0],pts[0][1]);
 cx.lineTo(pts[1][0],pts[1][1]);
 cx.lineTo(pts[2][0],pts[2][1]);
 cx.lineTo(pts[3][0],pts[3][1]);
 cx.lineTo(pts[0][0],pts[0][1]);
 cx.stroke();

 cx.fillStyle='#2ed3b0';
 pts.forEach(p=>{
  cx.beginPath();
  cx.arc(p[0],p[1],11*r,0,Math.PI*2);
  cx.fill();
 });
}

const at=e=>{
 const b=cv.getBoundingClientRect();
 return[
  Math.max(0,Math.min(cv.width,(e.clientX-b.left)*cv.width/b.width)),
  Math.max(0,Math.min(cv.height,(e.clientY-b.top)*cv.height/b.height))
 ];
};

cv.onpointerdown=e=>{
 const p=at(e),d=pts.map(q=>Math.hypot(q[0]-p[0],q[1]-p[1]));
 drag=d.indexOf(Math.min(...d));
 cv.setPointerCapture(e.pointerId);
};

cv.onpointermove=e=>{
 if(drag>=0){
  pts[drag]=at(e);
  draw();
 }
};

cv.onpointerup=cv.onpointercancel=()=>drag=-1;

$('rot').onclick=()=>{
 const c=document.createElement('canvas'),h=src.height;
 c.width=h;
 c.height=src.width;
 const x=c.getContext('2d');
 x.translate(h,0);
 x.rotate(Math.PI/2);
 x.drawImage(src,0,0);
 src=c;
 const n=pts.map(p=>[h-p[1],p[0]]);
 pts=[n[3],n[0],n[1],n[2]];
 draw();
};

$('cancel').onclick=reset;

function warp(s,q){
 const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const W=Math.max(2,Math.round(Math.max(len(q[0],q[1]),len(q[3],q[2]))));
 const H=Math.max(2,Math.round(Math.max(len(q[0],q[3]),len(q[1],q[2]))));
 const[[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q;
 const dx1=x1-x2,dx2=x3-x2,sx=x0-x1+x2-x3;
 const dy1=y1-y2,dy2=y3-y2,sy=y0-y1+y2-y3;
 const den=dx1*dy2-dx2*dy1||1;
 const g=(sx*dy2-dx2*sy)/den,h=(dx1*sy-sx*dy1)/den;
 const a=x1-x0+g*x1,b=x3-x0+h*x3;
 const d=y1-y0+g*y1,e=y3-y0+h*y3;
 const sd=s.getContext('2d').getImageData(0,0,s.width,s.height).data;
 const o=document.createElement('canvas');
 o.width=W;
 o.height=H;
 const ox=o.getContext('2d'),out=ox.createImageData(W,H);

 for(let j=0;j<H;j++)
  for(let i=0;i<W;i++){
   const u=i/(W-1),v=j/(H-1),z=g*u+h*v+1;
   const X=Math.max(0,Math.min(s.width-1,Math.round((a*u+b*v+x0)/z)));
   const Y=Math.max(0,Math.min(s.height-1,Math.round((d*u+e*v+y0)/z)));
   const k=(Y*s.width+X)*4,m=(j*W+i)*4;
   out.data[m]=sd[k];
   out.data[m+1]=sd[k+1];
   out.data[m+2]=sd[k+2];
   out.data[m+3]=255;
  }

 ox.putImageData(out,0,0);
 return o;
}

function thumbs(){
 $('pages').replaceChildren(...pages.map(p=>Object.assign(new Image(),{src:p.url,alt:'صفحة'})));
 $('doc').hidden=!pages.length;
}

$('ok').onclick=()=>{
 const o=warp(src,pts);
 pages.push({url:o.toDataURL('image/jpeg',.88),w:o.width,h:o.height});
 reset();
 thumbs();
 say('انضافت الصفحة '+pages.length+'. تگدر تصوّر صفحة ثانية.');
};

$('clear').onclick=()=>{
 pages=[];
 thumbs();
 say('');
};

$('pdf').onclick=()=>{
 const JsPDF=window.jspdf?.jsPDF;
 if(typeof JsPDF!=='function')
  return say('مكتبة PDF غير موجودة في مجلد lib. أضف jspdf.umd.min.js.');

 try{
  let doc;
  pages.forEach((p,i)=>{
   const f=[p.w,p.h],o=p.w>p.h?'l':'p';
   if(i)doc.addPage(f,o);
   else doc=new JsPDF({unit:'px',format:f,orientation:o});
   doc.addImage(p.url,'JPEG',0,0,p.w,p.h);
  });
  doc.save('scan.pdf');
  say('بدأ تنزيل ملف PDF');
 }catch(e){
  say('ما انحفظ الملف. جرب مرة ثانية.');
 }
};

$('copy').onclick=()=>navigator.clipboard.writeText($('copy').dataset.v)
 .then(()=>say('انتسخ'),()=>say('اضغط مطولاً على النص وانسخه'));

// تشغيل الكاميرا تلقائياً عند فتح التطبيق
startLive();
