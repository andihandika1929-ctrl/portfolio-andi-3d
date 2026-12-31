import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { INLINE_ASSETS } from './assets-inline.js';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
const ease=t=>1-Math.pow(1-clamp(t),3);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile=matchMedia('(pointer: coarse)').matches||innerWidth<900;
const lowDevice=(navigator.hardwareConcurrency||4)<=4||(navigator.deviceMemory||4)<=4;
let lite=isMobile&&lowDevice;
const metrics={fps:0,frameMs:0,quality:'',drawCalls:0,triangles:0,segment:0,progress:0,ready:false,errors:[]};
window.__portfolio=metrics;

let renderer;
try{
  renderer=new THREE.WebGLRenderer({canvas:$('#stage'),antialias:!isMobile,powerPreference:'high-performance'});
}catch(e){document.body.classList.add('plain');$('#loader').classList.add('done');throw e}
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.08;
renderer.shadowMap.enabled=!lite;
renderer.shadowMap.type=THREE.PCFShadowMap;
const camera=new THREE.PerspectiveCamera(46,innerWidth/innerHeight,.1,220);

const manager=new THREE.LoadingManager();
const gltfLoader=new GLTFLoader(manager);
const texLoader=new THREE.TextureLoader(manager);
const textures={}, models={};
let loadDone=false;
manager.onProgress=(url,loaded,total)=>{
  const pct=Math.round(loaded/Math.max(total,1)*100);
  $('#loaderBar').style.width=pct+'%';$('#loaderPct').textContent=pct+'%';
  $('#loaderText').textContent=pct<45?'Menyiapkan ruang kerja…':pct<80?'Membangun Jalan Makaliwe Raya…':'Menyelaraskan kamera…';
};
manager.onError=url=>{metrics.errors.push(url);console.warn('Asset gagal dimuat:',url)};
function loadTexture(name,url,repeat){
  const t=texLoader.load(INLINE_ASSETS[url]||url);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
  if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeat[0],repeat[1])}
  textures[name]=t;return t;
}
loadTexture('asphalt','assets/asphalt.webp',[10,4]);
loadTexture('wood','assets/wood.webp',[5,5]);
loadTexture('plaster','assets/plaster.webp',[4,2]);
loadTexture('cobble','assets/cobble.webp',[8,8]);
loadTexture('rooftop','assets/photos/andi-rooftop.webp');
loadTexture('pantai','assets/photos/andi-pantai.webp');
['banten','kaibon','serang','monas','bri'].forEach(n=>loadTexture('polaroid-'+n,`assets/polaroid-${n}.webp`));
function loadModel(name,url){return new Promise(resolve=>gltfLoader.load(url,g=>{models[name]=g.scene;resolve(g.scene)},undefined,()=>resolve(null)))}
const critical=Promise.all([
  loadModel('kamar','assets/models/kamar.glb'),
  loadModel('bri','assets/models/gedung-bri.glb'),
  loadModel('pohon','assets/models/pohon.glb')
]);

const matCache=new Map();
function mat(color,rough=.82,metal=0,extra={}){
  const key=`${color}|${rough}|${metal}|${JSON.stringify(extra)}`;
  if(!matCache.has(key))matCache.set(key,new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal,...extra}));
  return matCache.get(key);
}
function box(parent,w,h,d,x,y,z,material,ry=0){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.rotation.y=ry;
  m.castShadow=!lite&&w>1.15&&h>1.15;m.receiveShadow=true;parent.add(m);return m;
}
function cyl(parent,rt,rb,h,x,y,z,material,seg=14){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),material);m.position.set(x,y,z);
  m.castShadow=!lite&&h>3;m.receiveShadow=true;parent.add(m);return m;
}
function plane(parent,w,h,x,y,z,material,rx=0,ry=0){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);m.position.set(x,y,z);m.rotation.set(rx,ry,0);
  m.receiveShadow=true;parent.add(m);return m;
}
function canvasTexture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
function signTexture(text,bg,fg,sub=''){
  return canvasTexture(1024,256,(g,w,h)=>{
    g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
    g.font='900 104px Archivo, Arial';g.fillText(text,w/2,sub?h/2-34:h/2);
    if(sub){g.font='600 42px Inter, Arial';g.globalAlpha=.85;g.fillText(sub,w/2,h/2+68)}
  });
}
function glowSprite(parent,x,y,z,color,scale,opacity=.55){
  const tex=canvasTexture(128,128,g=>{const r=g.createRadialGradient(64,64,2,64,64,64);r.addColorStop(0,'#fff');r.addColorStop(.25,color);r.addColorStop(1,'transparent');g.fillStyle=r;g.fillRect(0,0,128,128)});
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending}));
  s.position.set(x,y,z);s.scale.setScalar(scale);parent.add(s);return s;
}
function sky(scene,top,bottom,fogColor,fogNear=28,fogFar=95){
  scene.background=new THREE.Color(bottom);
  scene.fog=new THREE.Fog(fogColor,fogNear,fogFar);
  const geo=new THREE.SphereGeometry(105,24,14);
  const material=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
    uniforms:{top:{value:new THREE.Color(top)},bottom:{value:new THREE.Color(bottom)}},
    vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 top;uniform vec3 bottom;varying vec3 vP;void main(){float h=clamp(normalize(vP).y*.5+.5,0.,1.);gl_FragColor=vec4(mix(bottom,top,pow(h,.72)),1.);}'});
  scene.add(new THREE.Mesh(geo,material));
}
function lights(scene,{sun=2.4,sunColor=0xfff1d6,sunPos=[12,18,10],hemi=1.15,skyColor=0xbcd7ff,ground=0x5c5148}={}){
  scene.add(new THREE.HemisphereLight(skyColor,ground,hemi));
  const d=new THREE.DirectionalLight(sunColor,sun);d.position.set(...sunPos);
  d.castShadow=!lite;d.shadow.mapSize.set(lite?512:isMobile?1024:2048,lite?512:isMobile?1024:2048);
  d.shadow.camera.left=-24;d.shadow.camera.right=24;d.shadow.camera.top=24;d.shadow.camera.bottom=-18;d.shadow.camera.far=70;d.shadow.bias=-.0004;
  scene.add(d);return d;
}
function normalizeModel(source,targetHeight){
  if(!source)return new THREE.Group();
  const obj=source.clone(true);const bbox=new THREE.Box3().setFromObject(obj);const size=bbox.getSize(new THREE.Vector3());const center=bbox.getCenter(new THREE.Vector3());
  const s=targetHeight/Math.max(size.y,.001);obj.scale.setScalar(s);
  obj.position.set(-center.x*s,-bbox.min.y*s,-center.z*s);
  const wrap=new THREE.Group();wrap.add(obj);
  wrap.traverse(o=>{if(o.isMesh){o.castShadow=!lite;o.receiveShadow=true;if(o.material)o.material=o.material.clone()}});
  return wrap;
}
function particles(parent,count,color,size,area,opacity=.55){
  const pos=new Float32Array(count*3);
  for(let i=0;i<count;i++){pos[i*3]=(Math.random()-.5)*area[0];pos[i*3+1]=Math.random()*area[1];pos[i*3+2]=(Math.random()-.5)*area[2]}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const p=new THREE.Points(geo,new THREE.PointsMaterial({color,size,transparent:true,opacity,depthWrite:false}));
  parent.add(p);return p;
}
function tree(parent,x,z,s=1,ry=0){
  const t=normalizeModel(models.pohon,4.6*s);t.position.set(x,0,z);t.rotation.y=ry;parent.add(t);return t;
}

/* ---------- ROOM ---------- */
function buildRoom(morning=false){
  const scene=new THREE.Scene();sky(scene,morning?0x8fc3ee:0x07142c,morning?0xf4c99a:0x132b52,morning?0xd9c4aa:0x0b1b34,20,75);
  lights(scene,morning?{sun:2.2,sunColor:0xffd9a8,sunPos:[-8,10,8],hemi:1.25}:{sun:1.15,sunColor:0x8fb7ff,sunPos:[-8,9,7],hemi:1.02,skyColor:0x4a74ad,ground:0x3a2b20});
  const root=new THREE.Group();scene.add(root);
  const floor=new THREE.MeshStandardMaterial({map:textures.wood,roughness:.72});plane(root,24,18,0,0,0,floor,-Math.PI/2);
  const wall=new THREE.MeshStandardMaterial({map:textures.plaster,color:morning?0xf2e4d2:0xb8c7da,roughness:.94});
  plane(root,24,11,0,5.5,-5.4,wall);plane(root,18,11,-9,5.5,0,wall,0,Math.PI/2);
  // window + Jakarta skyline
  const cityTex=canvasTexture(1024,640,(g,w,h)=>{
    const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,morning?'#9fd0f5':'#071733');grad.addColorStop(1,morning?'#f7c98d':'#17365f');g.fillStyle=grad;g.fillRect(0,0,w,h);
    for(let i=0;i<70;i++){const bw=28+Math.random()*80,bh=100+Math.random()*380,x=Math.random()*w;g.fillStyle=morning?'rgba(70,95,125,.75)':'rgba(5,13,28,.92)';g.fillRect(x,h-bh,bw,bh);
      for(let j=0;j<28;j++){g.fillStyle=morning?'rgba(255,255,255,.5)':(Math.random()>.35?'rgba(255,190,92,.95)':'rgba(130,190,255,.8)');g.fillRect(x+5+Math.random()*(bw-12),h-bh+8+Math.random()*(bh-18),3,5)}}
  });
  plane(root,7.6,5.2,-4.7,5.6,-5.32,new THREE.MeshBasicMaterial({map:cityTex}));
  box(root,8,.18,.18,-4.7,8.25,-5.2,mat(0x1b2635,.5,.2));box(root,8,.18,.18,-4.7,2.95,-5.2,mat(0x1b2635,.5,.2));
  [-8.55,-4.7,-.85].forEach(x=>box(root,.16,5.4,.16,x,5.6,-5.2,mat(0x1b2635,.5,.2)));
  const desk=normalizeModel(models.kamar,3.35);desk.position.set(3.1,0,-2.7);desk.rotation.y=-.08;root.add(desk);
  // live dashboard screen
  const dash=canvasTexture(1024,600,(g,w,h)=>{
    g.fillStyle='#07172e';g.fillRect(0,0,w,h);g.fillStyle='#0d2b52';g.fillRect(0,0,w,76);
    g.fillStyle='#fff';g.font='700 34px Inter, Arial';g.fillText('MONITORING LAN · KC JELAMBAR',36,50);
    g.fillStyle='#ff7a1a';g.beginPath();g.arc(940,38,17,0,7);g.fill();
    const cards=[['CORE BANKING','ONLINE','#39e58c'],['IP TERPETAKAN','248','#4f8cff'],['LOOPING','0 DETEKSI','#ffb15e'],['EDC','42 AKTIF','#39e58c']];
    cards.forEach((c,i)=>{const x=36+(i%2)*480,y=112+Math.floor(i/2)*190;g.fillStyle='#0b213f';g.beginPath();g.roundRect(x,y,448,150,24);g.fill();g.fillStyle='#91a9c7';g.font='600 25px Inter';g.fillText(c[0],x+30,y+48);g.fillStyle=c[2];g.font='900 54px Archivo';g.fillText(c[1],x+30,y+112)});
    g.strokeStyle='#4f8cff';g.lineWidth=5;g.beginPath();for(let i=0;i<=20;i++){const x=40+i*47,y=545-Math.sin(i*.8)*28-Math.random()*12;i?g.lineTo(x,y):g.moveTo(x,y)}g.stroke();
  });
  const screen=plane(root,2.55,1.48,3.25,2.28,-2.48,new THREE.MeshBasicMaterial({map:dash}));screen.rotation.y=-.08;
  glowSprite(root,5.15,2.5,-2.5,'#ffb15e',2.7,morning?.28:.62);
  const lamp=new THREE.PointLight(0xffb15e,morning?14:52,14,1.7);lamp.position.set(5.1,2.7,-2.3);root.add(lamp);
  const blue=new THREE.PointLight(0x4f8cff,morning?6:34,15,1.7);blue.position.set(1.5,3.2,1.5);root.add(blue);
  // sofa, rug, shelf, plant, wall art
  box(root,4.6,.55,1.7,-4.8,.55,.8,mat(morning?0x365f7d:0x213d5c,.95));box(root,4.6,1.25,.35,-4.8,1.25,0,mat(morning?0x2d526f:0x1b334d,.95));
  [-7,-2.6].forEach(x=>box(root,.45,1.05,1.7,x,.95,.8,mat(0x24445f,.95)));
  plane(root,7,4.6,.4,.025,1.2,mat(morning?0xb56a43:0x51324a,1),-Math.PI/2);
  box(root,3.6,.14,.55,6.4,4.9,-5.05,mat(0x7a5233,.8));
  for(let i=0;i<11;i++)box(root,.2,.72+Math.random()*.25,.36,5.05+i*.27,5.35,-5.05,mat([0x2f7bff,0xff7a1a,0x39a58c,0xe4e8ee,0xb84a5b][i%5],.8));
  cyl(root,.42,.52,.75,7.3,.38,-1.2,mat(0xb56a43,.9));
  for(let i=0;i<9;i++){const leaf=box(root,.13,1.5,.42,7.3,.9,-1.2,mat(0x2e7d55,.9));leaf.rotation.z=(i-4)*.18;leaf.rotation.y=i*.7;leaf.position.y=1.25}
  const art=plane(root,2.5,3.1,7.1,5.5,-5.3,new THREE.MeshStandardMaterial({map:textures.rooftop,roughness:.85}));
  box(root,2.7,3.3,.1,7.1,5.5,-5.38,mat(0x111b29,.55,.15));
  const dust=particles(root,lite?90:260,0xffd9a8,.035,[15,7,10],.5);dust.position.y=.4;
  return {scene,frame:1.35,track:[
    [0,[-7.5,3.4,10.5],[1.8,2.2,-2.5],50],[.45,[-3.8,2.8,7.8],[2.6,2,-2.8],46],[1,[.8,2.35,5.4],[3.25,2.05,-3.2],42]
  ],update:(t,dt)=>{if(!reduced){dust.rotation.y=t*.018;screen.material.color.setScalar(.96+Math.sin(t*2)*.04)}}};
}

/* ---------- MAKALIWE STREET ---------- */
function vehicle(kind,color,hasRider=true){
  const g=new THREE.Group();
  if(kind==='motor'){
    box(g,1.25,.16,.34,0,.55,0,mat(color,.45,.25));
    box(g,.55,.48,.38,-.08,.82,0,mat(0x151a22,.7));
    cyl(g,.29,.29,.13,-.58,.3,0,mat(0x111318,.9),18).rotation.x=Math.PI/2;
    cyl(g,.29,.29,.13,.58,.3,0,mat(0x111318,.9),18).rotation.x=Math.PI/2;
    const rider=new THREE.Group();rider.visible=hasRider;rider.position.set(-.05,.78,0);g.add(rider);
    cyl(rider,.19,.24,.72,0,.42,0,mat([0x2456a6,0xd94f30,0x2e7d55,0xe8e2d4][Math.floor(Math.random()*4)],.9),12);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.21,16,12),mat(0xc98d64,.75));head.position.y=.98;head.castShadow=!lite;rider.add(head);
    const helmet=new THREE.Mesh(new THREE.SphereGeometry(.235,16,10,0,Math.PI*2,0,Math.PI*.55),mat(color,.35,.2));helmet.position.y=1.03;rider.add(helmet);
    const arm=box(rider,.62,.13,.13,.28,.58,.22,mat(0xc98d64,.8));arm.rotation.z=-.35;
    const arm2=box(rider,.62,.13,.13,.28,.58,-.22,mat(0xc98d64,.8));arm2.rotation.z=-.35;
  }else if(kind==='bajaj'){
    box(g,1.55,.95,1.05,0,.78,0,mat(color,.5,.15));box(g,1.25,.72,.95,.12,1.48,0,mat(0x182838,.25,.35));
    box(g,.55,.55,.9,.86,.72,0,mat(color,.5,.15));
    [[-.55,.48],[.62,.48],[.62,-.48]].forEach(p=>cyl(g,.3,.3,.16,p[0],.3,p[1],mat(0x111318,.9),18).rotation.x=Math.PI/2);
    plane(g,.72,.42,.76,1.5,0,new THREE.MeshBasicMaterial({map:signTexture('BAJAJ','#f4f7fb','#17365f')}),0,Math.PI/2);
  }else{
    const bus=kind==='bus',L=bus?6.4:2.55,W=bus?1.65:1.18,H=bus?1.65:.72;
    box(g,L,H,W,0,.72+H/2,0,mat(color,.38,.35));
    box(g,L*.72,bus?.95:.58,W*.92,bus?0:-.08,1.35+H/2,0,mat(0x142638,.18,.45));
    box(g,L*.98,.18,W*1.02,0,.48,0,mat(0x1a2029,.7));
    for(let i=0;i<(bus?6:2);i++){
      const x=bus?-2.55+i*1.02:(i? .78:-.78);
      cyl(g,bus?.42:.34,bus?.42:.34,.2,x,bus?.42:.34,W/2,mat(0x0d1015,.92),20).rotation.x=Math.PI/2;
      cyl(g,bus?.42:.34,bus?.42:.34,.2,x,bus?.42:.34,-W/2,mat(0x0d1015,.92),20).rotation.x=Math.PI/2;
    }
    if(bus)plane(g,4.8,.62,0,1.25,W/2+.012,new THREE.MeshBasicMaterial({map:signTexture('TRANS JAKARTA','#0d6e4f','#fff','JELAMBAR · GROGOL')}));
    glowSprite(g,L/2+.15,.78,W*.32,'#fff2b0',.75,.5);glowSprite(g,L/2+.15,.78,-W*.32,'#fff2b0',.75,.5);
  }
  g.traverse(o=>{if(o.isMesh)o.castShadow=!lite});
  return g;
}
function ruko(parent,x,w,h,color,sign,bg,fg){
  const g=new THREE.Group();g.position.set(x,0,-5.2);parent.add(g);
  box(g,w,h,3.2,0,h/2,0,new THREE.MeshStandardMaterial({map:textures.plaster,color,roughness:.94}));
  const floors=Math.max(2,Math.floor(h/2.1));
  for(let f=1;f<floors;f++)for(let i=0;i<Math.max(2,Math.floor(w/1.55));i++){
    const wx=-w/2+.85+i*1.5,wy=f*2.05+.35;
    box(g,.78,1.05,.08,wx,wy,1.64,mat(0x39566e,.22,.4));
    box(g,.9,.08,.22,wx,wy-.62,1.72,mat(0x2b2f36,.7,.3));
    if((i+f)%2===0)box(g,.62,.48,.34,wx+.45,wy-.85,1.78,mat(0xd8dde2,.65,.25));
  }
  box(g,w*.92,1.55,.12,0,.85,1.66,mat(0x142638,.25,.35));
  const awn=box(g,w*.98,.12,1.15,0,1.82,2.05,mat(new THREE.Color(bg).getHex(),.8));awn.rotation.x=.16;
  plane(g,w*.94,.78,0,2.48,1.69,new THREE.MeshBasicMaterial({map:signTexture(sign,bg,fg)}));
  box(g,w+.25,.28,3.45,0,h+.12,0,mat(0x4b423c,.95));
  return g;
}
function cable(parent,a,b,sag=.75){
  const mid=a.clone().add(b).multiplyScalar(.5);mid.y-=sag;
  const curve=new THREE.QuadraticBezierCurve3(a,mid,b);
  const geo=new THREE.TubeGeometry(curve,20,.018,5,false);
  const m=new THREE.Mesh(geo,mat(0x15181d,.85));parent.add(m);return m;
}
function buildBRI(){
  const scene=new THREE.Scene();sky(scene,0x8fc7ef,0xdcecf5,0xc7dbe8,34,105);
  lights(scene,{sun:3.1,sunColor:0xfff0d2,sunPos:[-14,22,14],hemi:1.35,skyColor:0xcfe6ff,ground:0x6b6257});
  const root=new THREE.Group();scene.add(root);const orbit=new THREE.Group();root.add(orbit);
  // ground layers: forecourt, divided road, median, far carriageway, canal
  const asphalt=new THREE.MeshStandardMaterial({map:textures.asphalt,roughness:.96});
  plane(root,58,7,0,.01,5.2,asphalt,-Math.PI/2);
  plane(root,58,5.4,0,.005,12.2,asphalt,-Math.PI/2);
  plane(root,58,4.2,0,.035,-.2,mat(0xb9a894,.98),-Math.PI/2);
  for(let x=-27;x<28;x+=2.2){box(root,1.15,.025,.14,x,.055,5.15,mat(0xf4ead2,.8));box(root,1.15,.025,.14,x,.05,12.2,mat(0xf4ead2,.8))}
  box(root,58,.32,.18,0,.16,1.72,mat(0x8d9297,.95));
  box(root,58,.55,1.05,0,.28,8.85,mat(0x9aa0a3,.98));
  for(let x=-27;x<28;x+=4.8){box(root,.14,1.05,.14,x,.95,8.85,mat(0x59636b,.65,.45));box(root,1.25,.72,.28,x+1.6,.48,8.35,mat(0xf2c230,.85))}
  box(root,58,.12,.1,0,1.42,8.85,mat(0x59636b,.6,.5));box(root,58,.1,.08,0,1.02,8.85,mat(0x59636b,.6,.5));
  box(root,58,1.25,.55,0,.62,15.25,mat(0x8b8f8c,.98));
  plane(root,58,2.4,0,.04,16.7,mat(0x365d63,.35,.15),-Math.PI/2);
  // neighbouring ruko row
  ruko(orbit,-12.5,5.2,8.4,0x9fc6b8,'APOTEK','#0d6e4f','#fff');
  ruko(orbit,-7.6,4.4,10.2,0xe8c96a,'FOTOKOPI','#17365f','#fff');
  ruko(orbit,-3.7,3.6,7.4,0xd98c6a,'WARTEG','#b83a2e','#fff');
  ruko(orbit,8.7,4.8,9.2,0xd9c7b2,'SERVICE HP','#263746','#fff');
  ruko(orbit,13.6,5.2,11.4,0xc7d5df,'KELAS ONLINE','#1769d6','#fff');
  ruko(orbit,18.7,4.6,8.2,0xe3a6a0,'OPTIK','#6d3b8a','#fff');
  // big neighbour billboard
  box(orbit,5.6,3.1,.22,13.6,13.1,-4.6,mat(0x263746,.6,.3));
  plane(orbit,5.35,2.85,13.6,13.1,-4.47,new THREE.MeshBasicMaterial({map:signTexture('BELAJAR','#1769d6','#fff','KELAS ONLINE · JAKARTA')}));
  // BRI building, kept from Andi GLB and refined with signage/weathering planes
  const building=normalizeModel(models.bri,11.2);building.position.set(2.55,0,-3.55);orbit.add(building);
  const sign=plane(orbit,5.5,1.05,2.55,2.25,-.55,new THREE.MeshBasicMaterial({map:signTexture('BANK BRI','#0b3d91','#fff','KC JAKARTA JELAMBAR')}));
  box(orbit,5.75,.16,1.05,2.55,1.66,-.25,mat(0xff7a1a,.65));
  box(orbit,.22,6.8,.22,6.15,3.4,.35,mat(0x263746,.55,.4));
  plane(orbit,1.05,2.5,6.15,5.65,.48,new THREE.MeshBasicMaterial({map:canvasTexture(384,1024,(g,w,h)=>{g.fillStyle='#0b3d91';g.fillRect(0,0,w,h);g.fillStyle='#ff7a1a';g.fillRect(0,h-90,w,90);g.fillStyle='#fff';g.textAlign='center';g.font='900 118px Archivo, Arial';g.fillText('BRI',w/2,250);g.font='700 72px Inter, Arial';g.fillText('ATM',w/2,430);g.font='600 44px Inter, Arial';g.fillText('24 JAM',w/2,540)})}));
  plane(orbit,7.4,10.6,2.55,5.3,-.72,new THREE.MeshStandardMaterial({color:0xe8dcc4,transparent:true,opacity:.13,roughness:1,depthWrite:false}));
  // forecourt parking
  const parked=[];
  for(let i=0;i<(lite?6:10);i++){
    const m=vehicle('motor',[0x2456a6,0xd94f30,0x222831,0xe8e2d4,0x2e7d55][i%5],false);
    m.position.set(-3.4+i*.82,0,.72+(i%2)*.18);m.rotation.y=Math.PI/2+(i%3-1)*.08;m.scale.setScalar(.92);root.add(m);parked.push(m);
  }
  [[-5.6,1.05,0x222831],[6.9,1.0,0xe8e8e8],[9.4,1.05,0x8a2f2b]].forEach(p=>{const c=vehicle('car',p[2]);c.position.set(p[0],0,p[1]);c.rotation.y=.04;root.add(c)});
  for(let i=0;i<6;i++){const cone=cyl(root,.05,.24,.62,-4.8+i*2.1,.31,1.55,mat(0xff6a1a,.8),14);box(root,.42,.07,.42,-4.8+i*2.1,.035,1.55,mat(0xd94f30,.85))}
  // poles, lamps, dense overhead cables
  const poleTops=[];
  [-13,-5,3,11,19].forEach((x,i)=>{
    cyl(root,.09,.13,9.2,x,4.6,1.85,mat(0x4b535b,.7,.35),10);
    box(root,1.7,.12,.12,x,8.75,1.85,mat(0x4b535b,.7,.35));
    const arm=box(root,.12,.12,2.4,x,8.95,3.0,mat(0x4b535b,.7,.35));arm.rotation.x=.08;
    box(root,.55,.16,.32,x,9.02,4.15,mat(0xd8dde2,.5,.3));
    poleTops.push(new THREE.Vector3(x,8.75,1.85));
  });
  for(let i=0;i<poleTops.length-1;i++)for(let j=0;j<3;j++){
    const a=poleTops[i].clone();a.x+=(j-1.5)*.28;a.y-=j*.22;
    const b=poleTops[i+1].clone();b.x+=(j-1.5)*.28;b.y-=j*.22;
    cable(root,a,b,.65+j*.16);
  }
  [-8,0,8,16].forEach(x=>cable(root,new THREE.Vector3(x,8.4,1.85),new THREE.Vector3(x+2.5,6.8,-3.4),.55));
  // trees and far Jakarta blocks
  [10.5,16.5,22].forEach((x,i)=>tree(root,x,17.6,.9+(i%3)*.18,i));
  [-18.5,19].forEach(x=>tree(root,x,-1.2,.62,x));
  for(let i=0;i<14;i++){
    const h=7+((i*37)%17),x=-30+i*4.6;
    box(root,3.2,h,3,x,h/2,25+(i%3)*3,mat(i%3?0x9fb4c4:0xc4b8a6,.95));
    for(let y=1.6;y<h-1;y+=2.4)box(root,2.45,.55,.06,x,y,23.45+(i%3)*3,mat(0x5f7d96,.35,.25));
  }
  // moving traffic
  const traffic=[];
  const specs=[['motor',0x2456a6,4.55,1,7.5],['motor',0xd94f30,5.25,1,9],['car',0xe8e8e8,6.35,1,5.8],['bajaj',0x2f7bff,4.7,1,4.8],['motor',0x222831,10.65,-1,8.4],['car',0x315a7d,13.15,-1,6.2],['bus',0x0d6e4f,12.9,-1,4.2],['motor',0xe8e2d4,6.75,1,10.5]];
  specs.slice(0,lite?5:specs.length).forEach((s,i)=>{
    const v=vehicle(s[0],s[1]);v.position.set(-24+i*6.3,0,s[2]);v.rotation.y=s[3]>0?0:Math.PI;root.add(v);
    traffic.push({v,dir:s[3],speed:s[4],lane:s[2],phase:i*1.7});
  });
  const haze=particles(root,lite?70:180,0xffffff,.07,[48,11,24],.16);haze.position.set(0,1,5);
  const pins=[[-.2,1.4,.2,'Troubleshooting'],[.4,3.6,.2,'EDC & e-channel'],[1.2,5.8,.2,'LAN / WLAN'],[2.4,8,.2,'IP Management'],[3.7,10,.2,'Core banking']].map(p=>({pos:new THREE.Vector3(p[0]+2.55,p[1],p[2]),label:p[3]}));
  return {scene,frame:2.75,orbit,pins,track:[
    [0,[-13,3.2,25],[2.5,4.8,-2],50],[.28,[-7,3.6,21],[2.7,5,-2.5],47],
    [.55,[0,5,18],[2.7,5.5,-3],45],[.8,[7.5,8,14.5],[2.5,6.2,-3.2],43],
    [1,[11.5,11,11.5],[2.3,6.8,-3.4],41]
  ],update:(t,dt)=>{
    if(reduced)return;
    traffic.forEach(o=>{o.v.position.x+=o.dir*o.speed*dt;o.v.position.y=o.v===traffic[0].v?0:Math.abs(Math.sin(t*9+o.phase))*.018;
      if(o.dir>0&&o.v.position.x>29)o.v.position.x=-29;if(o.dir<0&&o.v.position.x<-29)o.v.position.x=29});
    haze.rotation.y=Math.sin(t*.05)*.012;
  }};
}

/* ---------- TOOLS / TUNNEL / GALLERY / ORIGIN ---------- */
function floatingCard(parent,x,y,z,title,sub,color){
  const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);
  box(g,2.5,1.45,.14,0,0,0,mat(0x0a1c34,.45,.25));
  plane(g,2.3,1.25,0,0,.085,new THREE.MeshBasicMaterial({map:canvasTexture(640,360,(c,w,h)=>{
    c.fillStyle='#0a1c34';c.fillRect(0,0,w,h);c.fillStyle=color;c.fillRect(0,0,w,18);
    c.fillStyle='#fff';c.font='900 58px Archivo, Arial';c.fillText(title,38,118);
    c.fillStyle='#b9c7da';c.font='500 34px Inter, Arial';sub.split('\n').forEach((s,i)=>c.fillText(s,38,190+i*48));
    c.fillStyle=color;c.beginPath();c.arc(548,270,42,0,7);c.fill();c.fillStyle='#07111f';c.font='900 46px Archivo';c.fillText('↗',528,288);
  })}));
  glowSprite(g,0,0,-.2,color,3.2,.28);return g;
}
function buildTools(){
  const scene=new THREE.Scene();sky(scene,0x274b7d,0xf0b47e,0xc99a7d,30,100);
  lights(scene,{sun:2.5,sunColor:0xffc98f,sunPos:[-13,15,10],hemi:1.05,skyColor:0x9fc0e8,ground:0x55483e});
  const root=new THREE.Group();scene.add(root);const orbit=new THREE.Group();root.add(orbit);
  const plaza=new THREE.MeshStandardMaterial({map:textures.cobble,roughness:.92});
  const disc=new THREE.Mesh(new THREE.CircleGeometry(15,56),plaza);disc.rotation.x=-Math.PI/2;disc.receiveShadow=true;root.add(disc);
  plane(root,70,45,0,-.04,-8,mat(0x49624f,1),-Math.PI/2);
  const towerHolder=new THREE.Group();towerHolder.position.set(3.2,0,-3.4);orbit.add(towerHolder);
  const cards=[
    floatingCard(orbit,-2.8,4.8,1.8,'PORTAL SOP','Direktori internal\nRujukan teknis','#4f8cff'),
    floatingCard(orbit,7.6,5.8,.6,'SPIN WHEEL','Grand Prize BCF\nUndian transparan','#ff7a1a'),
    floatingCard(orbit,6.9,2.5,3.4,'DUCK RACE','Pengacak giliran\nSharing session','#ffd23f')
  ];
  // spin wheel
  const wheel=new THREE.Group();wheel.position.set(-3.7,2.25,3.2);root.add(wheel);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(1.35,.11,12,48),mat(0xf4f7fb,.45,.25));wheel.add(rim);
  for(let i=0;i<8;i++){const seg=box(wheel,1.18,.48,.08,Math.cos(i*Math.PI/4)*.62,Math.sin(i*Math.PI/4)*.62,0,mat([0xff7a1a,0x2f7bff,0x39a58c,0xffd23f][i%4],.65));seg.rotation.z=i*Math.PI/4}
  cyl(root,.09,.13,2.2,-3.7,1.1,3.05,mat(0x263746,.6,.35),10);
  // abstract duck racer
  const duck=new THREE.Group();root.add(duck);
  const body=new THREE.Mesh(new THREE.SphereGeometry(.48,20,14),mat(0xffd23f,.65));body.scale.set(1.25,.82,.9);body.castShadow=!lite;duck.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.34,18,12),mat(0xffd23f,.65));head.position.set(.48,.48,0);duck.add(head);
  const beak=new THREE.Mesh(new THREE.ConeGeometry(.2,.48,14),mat(0xff7a1a,.7));beak.rotation.z=-Math.PI/2;beak.position.set(.86,.45,0);duck.add(beak);
  [-.16,.16].forEach(z=>{const eye=new THREE.Mesh(new THREE.SphereGeometry(.045,10,8),mat(0x111318,.5));eye.position.set(.68,.62,z);duck.add(eye)});
  // lamps, trees, skyline, particles
  [-9,-4,9,13].forEach((x,i)=>{tree(root,x,-6-(i%2)*3,.85+i*.12,i);cyl(root,.06,.09,4.2,x+2,2.1,2.5,mat(0x263746,.6,.35),8);glowSprite(root,x+2,4.35,2.5,'#ffb15e',1.7,.55)});
  for(let i=0;i<12;i++){const h=6+((i*29)%13);box(root,3,h,3,-26+i*4.8,h/2,-22-(i%3)*3,mat(0x6f87a0,.95))}
  const sparks=particles(root,lite?80:220,0xffc98f,.045,[28,9,18],.5);sparks.position.y=.5;
  const pins=[[-2.8,5.8,2,'Portal SOP'],[3.2,8.6,-3,'Tools internal'],[7.6,6.8,.8,'Spin Wheel'],[6.9,3.5,3.6,'Duck Race'],[-3.7,3.9,3.4,'Event tools']].map(p=>({pos:new THREE.Vector3(...p.slice(0,3)),label:p[3]}));
  return {scene,frame:1.45,orbit,pins,setTower:model=>{towerHolder.clear();const t=normalizeModel(model,11);towerHolder.add(t)},
    track:[[0,[-9,3,15],[2.8,4.8,-2],52],[.35,[-3,3.4,12],[3,5,-2.5],48],[.68,[5.5,5.8,10.5],[3.1,5.4,-3],45],[1,[10,8.8,7.5],[3,6,-3.2],42]],
    update:t=>{if(reduced)return;wheel.rotation.z=t*.55;cards.forEach((c,i)=>{c.position.y+=Math.sin(t*1.3+i*2)*.0018;c.rotation.y=Math.sin(t*.55+i)*.08});
      const a=t*.42;duck.position.set(Math.cos(a)*6.4,.55+Math.abs(Math.sin(t*5))*.12,4.7+Math.sin(a)*1.7);duck.rotation.y=-a;sparks.rotation.y=t*.014}};
}
function buildTunnel(){
  const scene=new THREE.Scene();sky(scene,0x06101f,0x0d213d,0x0a1a30,12,62);
  lights(scene,{sun:1.2,sunColor:0x9fc0ff,sunPos:[0,8,12],hemi:1.05,skyColor:0x4a74ad,ground:0x1a2029});
  const root=new THREE.Group();scene.add(root);
  plane(root,13,58,0,0,-10,mat(0x1a2a3f,.28,.4),-Math.PI/2);
  plane(root,13,58,0,7.2,-10,mat(0x182638,.9),Math.PI/2);
  plane(root,58,7.2,-6.5,3.6,-10,mat(0x24344a,.92),0,Math.PI/2);
  plane(root,58,7.2,6.5,3.6,-10,mat(0x24344a,.92),0,-Math.PI/2);
  const skills=[
    ['INFRASTRUKTUR','LAN/WLAN · EDC\nCore banking','#4f8cff'],
    ['FRONTEND','Vue.js · JavaScript\nTailwind CSS','#39e58c'],
    ['BACKEND','PHP · REST API\nMySQL','#ff7a1a'],
    ['OPERASIONAL','ATM/CRM · CCTV\nArsip & laporan','#ffd23f'],
    ['TOOLS','Excel · Dashboard\nOtomasi kantor','#c792ff']
  ];
  const plaques=[];
  for(let i=0;i<12;i++){
    const z=13-i*4.4;
    box(root,.32,7.2,.32,-6.15,3.6,z,mat(0x3b4c63,.55,.45));box(root,.32,7.2,.32,6.15,3.6,z,mat(0x3b4c63,.55,.45));
    box(root,12.6,.32,.32,0,7.05,z,mat(0x3b4c63,.55,.45));
    const strip=box(root,10.8,.09,.12,0,6.82,z,new THREE.MeshBasicMaterial({color:i%2?0xff7a1a:0x4f8cff}));
    glowSprite(root,0,6.75,z,i%2?'#ff7a1a':'#4f8cff',3.4,.3);
    box(root,.12,.08,4.2,-2.7,.06,z-2.1,new THREE.MeshBasicMaterial({color:0x2f7bff}));
    box(root,.12,.08,4.2,2.7,.06,z-2.1,new THREE.MeshBasicMaterial({color:0xff7a1a}));
    if(i<skills.length){
      const side=i%2?1:-1;const card=floatingCard(root,side*3.95,3.45,9-i*7.4,skills[i][0],skills[i][1],skills[i][2]);
      card.rotation.y=side*-.28;card.scale.setScalar(1.38);plaques.push(card);
    }
  }
  const portal=new THREE.Mesh(new THREE.TorusGeometry(3.4,.16,14,64),new THREE.MeshBasicMaterial({color:0xffb15e}));
  portal.position.set(0,3.6,-31);root.add(portal);glowSprite(root,0,3.6,-30.8,'#ffb15e',9,.55);
  const dust=particles(root,lite?100:320,0x9fc0ff,.04,[11,6.5,48],.55);dust.position.set(0,.3,-9);
  return {scene,frame:0,track:[[0,[0,3.3,16],[0,3.35,-8],55],[.35,[.7,3.15,4],[0,3.35,-14],52],[.7,[-.7,3.25,-6],[0,3.45,-22],50],[1,[0,3.45,-15],[0,3.6,-32],48]],
    update:t=>{if(reduced)return;portal.rotation.z=t*.25;plaques.forEach((p,i)=>p.position.y=3.45+Math.sin(t*1.2+i*1.7)*.08);dust.rotation.y=Math.sin(t*.08)*.01}};
}
function buildAbout(){
  const scene=new THREE.Scene();sky(scene,0x9fc8ea,0xf3d9b8,0xd8c7ae,24,80);
  lights(scene,{sun:2.4,sunColor:0xffe2b8,sunPos:[-9,14,10],hemi:1.25});
  const root=new THREE.Group();scene.add(root);
  plane(root,28,18,0,0,0,new THREE.MeshStandardMaterial({map:textures.wood,roughness:.72}),-Math.PI/2);
  plane(root,28,13,0,6.5,-5,mat(0xe9dfcf,.96));
  box(root,4.5,6.1,.22,-3.4,4.35,-4.82,mat(0x17263a,.5,.25));
  plane(root,4.05,5.65,-3.4,4.35,-4.68,new THREE.MeshStandardMaterial({map:textures.rooftop,roughness:.82}));
  box(root,3.1,3.9,.18,.75,3.55,-4.84,mat(0x17263a,.5,.25));
  plane(root,2.75,3.55,.75,3.55,-4.71,new THREE.MeshStandardMaterial({map:textures.pantai,roughness:.82}));
  plane(root,3.7,.72,-3.4,.82,-4.66,new THREE.MeshBasicMaterial({map:signTexture('ANDI HANDIKA','#17263a','#fff','BRI KC JAKARTA JELAMBAR')}));
  box(root,6.5,.42,1.25,-1.6,.55,1.8,mat(0x7a5233,.8));[-4.4,1.2].forEach(x=>box(root,.28,.55,1,x,.27,1.8,mat(0x263746,.6,.3)));
  [-6,-1,4].forEach(x=>{cyl(root,.05,.05,1.5,x,8.7,-2.8,mat(0x263746,.6,.3),8);const spot=new THREE.SpotLight(0xffd9a8,55,18,.48,.55,1.5);spot.position.set(x,8,-2.8);spot.target.position.set(x*.65,3.8,-4.8);root.add(spot,spot.target);glowSprite(root,x,7.95,-2.75,'#ffd9a8',1.5,.5)});
  tree(root,6.4,-1.5,.78,1.2);
  const dust=particles(root,lite?60:170,0xffe2b8,.035,[18,8,10],.38);dust.position.y=.5;
  return {scene,frame:-1.55,track:[[0,[7.5,3.6,11],[-1.8,3.8,-4],50],[.55,[3.8,3.2,8],[-2.2,3.9,-4.4],46],[1,[-.5,3,6.2],[-3,4,-4.6],43]],
    update:t=>{if(!reduced)dust.rotation.y=t*.012}};
}
function buildOrigin(){
  const scene=new THREE.Scene();sky(scene,0x87b9df,0xf2cf9f,0xd8c7ae,26,90);
  lights(scene,{sun:2.6,sunColor:0xffe0ae,sunPos:[-12,16,12],hemi:1.2});
  const root=new THREE.Group();scene.add(root);
  plane(root,36,22,0,0,0,mat(0x7d8f6d,1),-Math.PI/2);
  box(root,15.5,8.6,.35,1.2,4.6,-4.8,mat(0x8a6847,.95));
  plane(root,14.9,8,1.2,4.6,-4.6,new THREE.MeshStandardMaterial({map:textures.plaster,color:0xd9c3a3,roughness:.96}));
  const items=[
    ['polaroid-banten','Masjid Agung Banten',-4.2,6.2,-.08],['polaroid-kaibon','Keraton Kaibon',-.8,6.7,.06],
    ['polaroid-serang','Kota Serang',2.7,6.15,-.05],['polaroid-monas','Jakarta · Monas',5.9,6.65,.07],
    ['polaroid-bri','BRI KC Jelambar',3.9,2.9,-.04]
  ];
  const points=[];
  items.forEach(([tex,label,x,y,rot])=>{
    const g=new THREE.Group();g.position.set(x,y,-4.42);g.rotation.z=rot;root.add(g);
    box(g,2.55,3.15,.08,0,0,0,mat(0xffffff,.88));
    plane(g,2.25,2.25,0,.32,.055,new THREE.MeshStandardMaterial({map:textures[tex],roughness:.85}));
    plane(g,2.25,.55,0,-1.22,.056,new THREE.MeshBasicMaterial({map:signTexture(label,'#ffffff','#263746')}));
    const pin=new THREE.Mesh(new THREE.SphereGeometry(.11,14,10),mat(0xd93a2e,.45));pin.position.set(0,1.48,.12);g.add(pin);
    points.push(new THREE.Vector3(x,y+1.48,-4.28));
  });
  for(let i=0;i<points.length-1;i++)cable(root,points[i],points[i+1],.28);
  [-8,10].forEach((x,i)=>tree(root,x,-1.5,.95,i));
  for(let i=0;i<10;i++){const h=5+((i*23)%11);box(root,2.8,h,2.8,-22+i*4.8,h/2,-18-(i%2)*4,mat(0x9fb4c4,.95))}
  const dust=particles(root,lite?60:180,0xffe2b8,.04,[26,9,16],.35);dust.position.y=.5;
  return {scene,frame:2.35,track:[[0,[-8.5,3.4,13],[1.2,4.5,-4],52],[.5,[-2.5,3.5,9.5],[1.4,4.6,-4.4],47],[1,[4.8,4.2,7.5],[2.2,4.4,-4.5],44]],
    update:t=>{if(!reduced)dust.rotation.y=t*.01}};
}

/* ---------- FILM ENGINE + UI ---------- */
const segments=[
  {name:'Ruang kerja',weight:180,build:()=>buildRoom(false)},
  {name:'Jalan Makaliwe Raya',weight:380,build:buildBRI},
  {name:'Tools internal',weight:300,build:buildTools},
  {name:'Terowongan skill',weight:250,build:buildTunnel},
  {name:'Tentang Andi',weight:190,build:buildAbout},
  {name:'Serang ke Jakarta',weight:180,build:buildOrigin},
  {name:'Kontak',weight:190,build:()=>buildRoom(true)}
];
const totalWeight=segments.reduce((s,x)=>s+x.weight,0);
let acc=0;segments.forEach(s=>{s.start=acc/totalWeight;acc+=s.weight;s.end=acc/totalWeight});
const panelRanges={
  hero:[0,.86],bri0:[1,0,.34],bri1:[1,.34,.67],bri2:[1,.67,1],
  tools0:[2,0,.34],tools1:[2,.34,.67],tools2:[2,.67,1],
  skill:[3,0,1],about:[4,0,1],origin:[5,0,1],contact:[6,0,1]
};
const briLayers=[
  ['Troubleshooting cepat','PC, printer validasi/passbook, scanner, dan perangkat pekerja cabang.'],
  ['EDC & e-channel','Konfigurasi IP dan pemeliharaan mesin EDC untuk transaksi nasabah.'],
  ['LAN / WLAN','Menjaga jaringan cabang stabil untuk operasional harian.'],
  ['IP Management','Pemetaan alamat IP perangkat kerja, EDC, dan e-channel.'],
  ['Core banking','Deteksi dini network looping sebelum mengganggu transaksi.']
];
const toolsLayers=[
  ['Portal SOP','Rujukan teknis dan kontak internal dalam satu tempat.'],
  ['Direktori cabang','Informasi pekerja dan operasional terpusat.'],
  ['Spin Wheel BCF','Undian Grand Prize yang transparan dan interaktif.'],
  ['Duck Race','Pengacak giliran sharing session yang seru.'],
  ['Web internal','Vue, Tailwind, PHP, MySQL, dan REST API.']
];
const skillData=[
  ['Infrastruktur & jaringan','Troubleshooting · LAN/WLAN · EDC/e-channel · monitoring telekomunikasi'],
  ['Frontend web','Vue.js · JavaScript · Tailwind CSS · UI internal cabang'],
  ['Backend & data','PHP · MySQL · REST API · pemetaan IP'],
  ['Operasional perbankan','Core banking · ATM/CRM · CCTV · arsip dan laporan'],
  ['Tools & otomasi','Excel · dashboard monitoring · aplikasi event internal']
];
let sets=[],activeSegment=-1,activePanel='',targetProgress=0,progress=0,orbitYaw=0,orbitTarget=0,pointer={x:0,y:0};
const dots=$('#dots');
segments.forEach((s,i)=>{
  const b=document.createElement('button');b.dataset.jump=i;b.innerHTML=`<span>${s.name}</span><i></i>`;b.setAttribute('aria-label',s.name);dots.appendChild(b);
});
function segmentAt(p){return Math.max(0,segments.findIndex(s=>p>=s.start&&p<s.end))}
function localAt(i,p){const s=segments[i];return clamp((p-s.start)/(s.end-s.start))}
function panelAt(i,local){
  for(const [name,r] of Object.entries(panelRanges)){
    if(name==='hero'){if(i===0&&local<.92)return name;continue}
    if(r[0]===i&&local>=r[1]&&local<r[2])return name;
  }
  return i===0?'hero':'contact';
}
function setLayer(prefix,layers,local){
  const idx=Math.min(layers.length-1,Math.floor(local*layers.length));
  $(`#${prefix}LayerNo`).textContent=`LAPISAN ${idx+1} / ${layers.length}`;
  $(`#${prefix}LayerName`).textContent=layers[idx][0];
  $(`#${prefix}LayerDesc`).textContent=layers[idx][1];
  $(`#${prefix}LayerBar`).style.width=((idx+1)/layers.length*100)+'%';
}
function updateUI(i,local){
  if(i!==activeSegment){
    activeSegment=i;orbitTarget=0;
    $('#chapterNo').textContent=`${String(i+1).padStart(2,'0')} / 07`;
    $('#chapterName').textContent=segments[i].name;
    $$('#dots button').forEach((b,j)=>b.classList.toggle('active',j===i));
    $$('#topbar nav button').forEach(b=>b.classList.toggle('active',+b.dataset.jump===i));
    $('#hint').textContent=i===1||i===2?'Drag horizontal untuk orbit · scroll untuk lanjut':'Scroll untuk perjalanan';
  }
  const panel=panelAt(i,local);
  if(panel!==activePanel){activePanel=panel;$$('.panel').forEach(p=>p.classList.toggle('active',p.dataset.panel===panel))}
  if(i===1)setLayer('bri',briLayers,local);
  if(i===2)setLayer('tools',toolsLayers,local);
  if(i===3){
    const idx=Math.min(4,Math.floor(local*5));
    $('#skillNo').textContent=`0${idx+1} / 05`;$('#skillTitle').textContent=skillData[idx][0];$('#skillItems').textContent=skillData[idx][1];
  }
}
function trackPose(track,t){
  let a=track[0],b=track[track.length-1];
  for(let i=0;i<track.length-1;i++)if(t>=track[i][0]&&t<=track[i+1][0]){a=track[i];b=track[i+1];break}
  const local=smooth((t-a[0])/Math.max(.0001,b[0]-a[0]));
  return {
    pos:new THREE.Vector3(...a[1]).lerp(new THREE.Vector3(...b[1]),local),
    target:new THREE.Vector3(...a[2]).lerp(new THREE.Vector3(...b[2]),local),
    fov:lerp(a[3],b[3],local)
  };
}
function applyCamera(set,local,t){
  const pose=trackPose(set.track,local);
  const aspect=innerWidth/innerHeight;
  const mobile=aspect<.85;
  if(set.orbit)set.orbit.rotation.y=orbitYaw;
  if(mobile){
    const dir=pose.pos.clone().sub(pose.target);dir.multiplyScalar(1.32);pose.pos.copy(pose.target).add(dir);
    pose.target.y-=1.35;pose.fov+=19;
  }else{
    pose.target.x-=(set.frame||0)*clamp((aspect-1.05),0,.9);
  }
  if(!reduced){
    pose.pos.x+=pointer.x*.28;pose.pos.y+=-pointer.y*.16;
    pose.pos.x+=Math.sin(t*.55)*.035;pose.pos.y+=Math.sin(t*.72+1)*.025;
  }
  camera.position.copy(pose.pos);camera.lookAt(pose.target);
  if(Math.abs(camera.fov-pose.fov)>.01){camera.fov=pose.fov;camera.updateProjectionMatrix()}
}
const labelEls=[];
function updateLabels(set){
  const layer=$('#labels');
  const pins=(activeSegment===1||activeSegment===2)&&innerWidth>900?set.pins||[]:[];
  while(labelEls.length<pins.length){const el=document.createElement('div');el.className='pin';layer.appendChild(el);labelEls.push(el)}
  labelEls.forEach((el,i)=>{
    if(i>=pins.length){el.style.display='none';return}
    const v=pins[i].pos.clone();
    if(set.orbit)v.applyAxisAngle(new THREE.Vector3(0,1,0),orbitYaw);
    v.project(camera);
    const visible=v.z<1&&v.x>-1&&v.x<1&&v.y>-1&&v.y<1;
    el.style.display=visible?'flex':'none';el.textContent=pins[i].label;
    el.style.left=((v.x*.5+.5)*innerWidth)+'px';el.style.top=((-v.y*.5+.5)*innerHeight)+'px';
  });
}
function scrollProgress(){
  const max=document.documentElement.scrollHeight-innerHeight;
  return max>0?clamp(scrollY/max):0;
}
addEventListener('scroll',()=>{targetProgress=scrollProgress()},{passive:true});
let jumpAnim=null;
function jumpTo(i){
  const s=segments[i],max=document.documentElement.scrollHeight-innerHeight;
  const y=(s.start+(s.end-s.start)*.04)*max;
  $('#menuDialog').close?.();
  if(reduced||document.body.classList.contains('plain')){scrollTo(0,y);return}
  const from=scrollY,start=performance.now(),dur=Math.min(1800,650+Math.abs(y-from)*.12);
  cancelAnimationFrame(jumpAnim);
  const step=now=>{const t=clamp((now-start)/dur);scrollTo(0,lerp(from,y,ease(t)));if(t<1)jumpAnim=requestAnimationFrame(step)};
  jumpAnim=requestAnimationFrame(step);
}
document.addEventListener('click',e=>{
  const jump=e.target.closest('[data-jump]');if(jump)jumpTo(+jump.dataset.jump);
  if(e.target.closest('[data-close]'))e.target.closest('dialog')?.close();
});
$('#menuBtn').onclick=()=>{$('#menuDialog').showModal();$('#menuBtn').setAttribute('aria-expanded','true')};
$('#menuDialog').addEventListener('close',()=>$('#menuBtn').setAttribute('aria-expanded','false'));
$('#creditsBtn').onclick=()=>$('#creditsDialog').showModal();
$('#plainBtn').onclick=()=>{
  const plain=document.body.classList.toggle('plain');
  $('#plainBtn').textContent=plain?'Versi 3D':'Versi biasa';
  if(!plain){scrollTo(0,progress*(document.documentElement.scrollHeight-innerHeight));targetProgress=progress}
};
function applyQuality(){
  const dprCap=lite?1:isMobile?1.45:Math.min(devicePixelRatio||1,1.8);
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,dprCap));
  renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=!lite;
  metrics.quality=lite?'ringan':isMobile?'mobile':'desktop';
  $('#liteBtn').setAttribute('aria-pressed',String(lite));
  sets.forEach(set=>set.scene.traverse(o=>{if(o.isMesh&&o.castShadow)o.castShadow=!lite}));
}
$('#liteBtn').onclick=()=>{lite=!lite;applyQuality()};
addEventListener('pointermove',e=>{pointer.x=(e.clientX/innerWidth-.5)*2;pointer.y=(e.clientY/innerHeight-.5)*2},{passive:true});
let dragging=false,dragX=0;
const canvas=$('#stage');
canvas.addEventListener('pointerdown',e=>{if(activeSegment===1||activeSegment===2){dragging=true;dragX=e.clientX;canvas.setPointerCapture(e.pointerId)}});
canvas.addEventListener('pointermove',e=>{if(!dragging)return;orbitTarget=clamp(orbitTarget+(e.clientX-dragX)*.0035,-.55,.55);dragX=e.clientX});
['pointerup','pointercancel'].forEach(ev=>canvas.addEventListener(ev,()=>dragging=false));
addEventListener('keydown',e=>{
  if(e.key==='ArrowRight'||e.key==='PageDown')jumpTo(Math.min(6,activeSegment+1));
  if(e.key==='ArrowLeft'||e.key==='PageUp')jumpTo(Math.max(0,activeSegment-1));
});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();applyQuality()});

let last=performance.now(),fpsFrames=0,fpsTime=0,dynTimer=0;
function animate(now){
  requestAnimationFrame(animate);
  const rawDt=(now-last)/1000;const dt=Math.min(.05,rawDt);last=now;
  if(document.hidden||document.body.classList.contains('plain')||!sets.length)return;
  fpsFrames++;fpsTime+=dt;dynTimer+=dt;
  if(fpsTime>=1){metrics.fps=Math.round(fpsFrames/fpsTime);metrics.frameMs=+(1000/Math.max(metrics.fps,1)).toFixed(1);fpsFrames=0;fpsTime=0}
  if(dynTimer>3&&metrics.fps>0){
    dynTimer=0;const current=renderer.getPixelRatio();
    if(metrics.fps<38&&current>1)renderer.setPixelRatio(Math.max(1,current-.2));
    else if(metrics.fps>57&&current<(lite?1:isMobile?1.45:1.8))renderer.setPixelRatio(Math.min(lite?1:isMobile?1.45:1.8,current+.15));
  }
  targetProgress=scrollProgress();
  progress=reduced?targetProgress:lerp(progress,targetProgress,1-Math.pow(.0018,Math.min(rawDt,.25)));
  if(Math.abs(progress-targetProgress)<.00005)progress=targetProgress;
  const i=segmentAt(progress),local=localAt(i,progress),set=sets[i];
  orbitYaw=lerp(orbitYaw,orbitTarget,1-Math.pow(.001,dt));
  updateUI(i,local);applyCamera(set,local,now/1000);set.update?.(now/1000,dt);
  const boundaryDist=Math.min(Math.abs(progress-segments[i].start),Math.abs(progress-segments[i].end));
  $('#fade').style.opacity=String(clamp(1-boundaryDist/.006)*.82);
  renderer.render(set.scene,camera);updateLabels(set);
  metrics.segment=i;metrics.progress=+progress.toFixed(4);
  metrics.drawCalls=renderer.info.render.calls;metrics.triangles=renderer.info.render.triangles;
}
async function init(){
  applyQuality();
  await Promise.race([critical,new Promise(r=>setTimeout(r,12000))]);
  sets=segments.map(s=>s.build());
  const q=new URLSearchParams(location.search);
  if(q.has('p'))scrollTo(0,clamp(parseFloat(q.get('p'))||0)*(document.documentElement.scrollHeight-innerHeight));
  targetProgress=progress=scrollProgress();
  updateUI(segmentAt(progress),localAt(segmentAt(progress),progress));
  $('#loaderBar').style.width='100%';$('#loaderPct').textContent='100%';$('#loaderText').textContent='Siap masuk';
  setTimeout(()=>$('#loader').classList.add('done'),280);
  loadDone=true;metrics.ready=true;
  // progressive: tower after first paint, without blocking hero/BRI
  const loadTower=()=>loadModel('menara','assets/models/menara.glb').then(m=>sets[2]?.setTower?.(m));
  if('requestIdleCallback' in window)requestIdleCallback(loadTower,{timeout:2500});else setTimeout(loadTower,900);
  requestAnimationFrame(animate);
}
init().catch(err=>{
  console.error(err);metrics.errors.push(String(err));
  document.body.classList.add('plain');$('#loader').classList.add('done');
});
