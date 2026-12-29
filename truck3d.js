import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

let R,composer,bloom,cam,scene,road,posts=[],puffs=[],rig,host=null,raf=0,last=0,T=0;
const SUN=new THREE.Vector3(-.42,.05,-1).normalize();
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;

function skyMat(){
  return new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{sun:{value:SUN}},
  vertexShader:'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 v;uniform vec3 sun;
  void main(){float h=v.y;vec3 c=mix(vec3(1.,.5,.14),vec3(.6,.17,.04),smoothstep(.0,.1,h));
  c=mix(c,vec3(.14,.05,.03),smoothstep(.08,.3,h));c=mix(c,vec3(.02,.025,.03),smoothstep(.28,.7,h));
  c=mix(c,vec3(.12,.05,.03),smoothstep(0.,-.05,h));float d=max(dot(v,sun),0.);
  c+=vec3(1.,.75,.45)*pow(d,900.)*6.+vec3(1.,.45,.12)*pow(d,40.)*.8+vec3(1.,.4,.1)*pow(d,6.)*.25;
  gl_FragColor=vec4(c,1.);}`});
}

function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}

function build(){
  scene=new THREE.Scene();
  scene.fog=new THREE.Fog(0x2a0e06,70,420);
  const sky=new THREE.Mesh(new THREE.SphereGeometry(400,32,16),skyMat());scene.add(sky);
  // environment for chrome + paint reflections
  const pm=new THREE.PMREMGenerator(R);const es=new THREE.Scene();es.add(new THREE.Mesh(new THREE.SphereGeometry(10,32,16),skyMat()));
  const g=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.MeshBasicMaterial({color:0x140806}));g.rotation.x=-Math.PI/2;g.position.y=-.4;es.add(g);
  scene.environment=pm.fromScene(es,.02).texture;

  // lights
  scene.add(new THREE.HemisphereLight(0xff9a60,0x1a0c08,.35));
  const sun=new THREE.DirectionalLight(0xffa060,3.2);sun.position.copy(SUN).multiplyScalar(40).add(new THREE.Vector3(0,7,0));
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:1,far:90});sun.shadow.bias=-.0005;scene.add(sun);
  const fill=new THREE.DirectionalLight(0xb8c8e8,.9);fill.position.set(7,5,14);scene.add(fill);
  const kick=new THREE.PointLight(0xff7a30,8,14);kick.position.set(-3.5,3.5,6);scene.add(kick);

  // ground + road
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(800,800),new THREE.MeshStandardMaterial({color:0x140a07,roughness:1}));
  ground.rotation.x=-Math.PI/2;ground.position.y=-.01;ground.receiveShadow=true;scene.add(ground);
  const rt=canvasTex(256,512,(x,w,h)=>{x.fillStyle='#202124';x.fillRect(0,0,w,h);
    for(let i=0;i<5000;i++){const s=Math.random()*40+20;x.fillStyle=`rgba(${s},${s},${s+2},.5)`;x.fillRect(Math.random()*w,Math.random()*h,1.5,1.5)}
    x.fillStyle='#3a2a18';x.fillRect(0,0,14,h);x.fillRect(w-14,0,14,h);
    x.fillStyle='#d9d4c6';x.fillRect(16,0,5,h);
    x.fillStyle='#e8b830';for(let y=0;y<h;y+=128){x.fillRect(w-28,y,4,74);x.fillRect(w-21,y,4,74)}
    x.fillStyle='rgba(0,0,0,.25)';x.fillRect(w*.3,0,w*.14,h);});
  rt.wrapS=rt.wrapT=THREE.RepeatWrapping;rt.repeat.set(1,24);
  road=new THREE.Mesh(new THREE.PlaneGeometry(9.5,300),new THREE.MeshStandardMaterial({map:rt,roughness:.8,metalness:0,envMapIntensity:.25}));
  road.rotation.x=-Math.PI/2;road.position.set(.9,0,-120);road.receiveShadow=true;scene.add(road);

  // mountains
  const ridge=(z,amp,col,seed)=>{const s=new THREE.Shape();s.moveTo(-600,-5);let y=0;
    for(let x=-600;x<=600;x+=14){y=Math.max(2,Math.min(amp,y+(Math.sin(x*.013*seed)+Math.sin(x*.041+seed)*.6)*amp*.18+(Math.random()-.5)*amp*.12));s.lineTo(x,y)}
    s.lineTo(600,-5);const m=new THREE.Mesh(new THREE.ShapeGeometry(s),new THREE.MeshBasicMaterial({color:col}));m.position.z=z;scene.add(m)};
  ridge(-230,46,0x4a1a0c,1.3);ridge(-150,26,0x1f0b06,2.1);

  // roadside reflector posts
  const pg=new THREE.BoxGeometry(.09,1,.09),pm2=new THREE.MeshStandardMaterial({color:0xdddddd,roughness:.6}),rm=new THREE.MeshBasicMaterial({color:0xff6020});
  for(let i=0;i<14;i++)for(const sx of[-4.2,6.2]){const p=new THREE.Group();const a=new THREE.Mesh(pg,pm2);a.position.y=.5;const r=new THREE.Mesh(new THREE.BoxGeometry(.1,.14,.02),rm);r.position.set(0,.85,.05);p.add(a,r);p.position.set(sx,0,8-i*14);p.children.forEach(c=>c.castShadow=true);scene.add(p);posts.push(p)}

  rig=truck();scene.add(rig);

  // exhaust puffs
  const st=canvasTex(128,128,(x,w)=>{let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;for(let i=0;i<70;i++){const a=rnd()*6.283,d=rnd()*30,r=9+rnd()*24,cx=64+Math.cos(a)*d,cy=64+Math.sin(a)*d;const g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,'rgba(255,255,255,.17)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,w,w)}});
  for(let i=0;i<40;i++){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:st,color:0x9a918a,transparent:true,depthWrite:false,fog:true}));sp.userData={side:i%2?1:-1,t:(i>>1)/20,r:i*2.39,j:((i*7919)%100)/100-.5};scene.add(sp);puffs.push(sp)}

  cam=new THREE.PerspectiveCamera(36,1,.1,900);
}

function puff(s,k){const u=s.userData;s.position.set(rig.position.x+u.side*1.32+u.j*.5*k+k*.35,4.5+k*2.6+k*k*.8,-.78-k*7);s.scale.setScalar(.25+k*2.6+k*k*1.2);s.material.rotation=u.r+k*1.4;s.material.opacity=Math.min(1,k*10)*Math.pow(1-k,2)*.7}
function truck(){
  const G=new THREE.Group();
  const paint=new THREE.MeshPhysicalMaterial({color:0xd8460a,metalness:.45,roughness:.32,clearcoat:1,clearcoatRoughness:.06,envMapIntensity:1.2});
  const chrome=new THREE.MeshStandardMaterial({color:0xffffff,metalness:1,roughness:.07,envMapIntensity:1.6});
  const satin=new THREE.MeshStandardMaterial({color:0xcfd4d9,metalness:1,roughness:.3});
  const black=new THREE.MeshStandardMaterial({color:0x0c0d0f,roughness:.55,metalness:.3});
  const tread=canvasTex(256,32,(x,w,h)=>{x.fillStyle='#fff';x.fillRect(0,0,w,h);x.fillStyle='#000';for(let i=0;i<w;i+=8){x.fillRect(i,0,3,h)}x.fillRect(0,h*.45,w,h*.1)});tread.wrapS=tread.wrapT=THREE.RepeatWrapping;
  const rubber=new THREE.MeshStandardMaterial({color:0x161616,roughness:.88,bumpMap:tread,bumpScale:3});
  const glare=canvasTex(128,128,(x,w,h)=>{const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,'#000');g.addColorStop(.3,'#000');g.addColorStop(.5,'#5a3018');g.addColorStop(.75,'#000');x.fillStyle=g;x.fillRect(0,0,w,h);const v=x.createLinearGradient(0,0,0,h);v.addColorStop(0,'rgba(255,140,70,.35)');v.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=v;x.fillRect(0,0,w,h)});
  const glass=new THREE.MeshStandardMaterial({color:0x5a6470,metalness:1,roughness:.03,envMapIntensity:1.4,emissive:0xffffff,emissiveMap:glare,emissiveIntensity:.45});
  const lamp=new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xfff2d8,emissiveIntensity:5});
  const amber=new THREE.MeshStandardMaterial({color:0xffaa30,emissive:0xff9a20,emissiveIntensity:4});
  const alu=new THREE.MeshStandardMaterial({color:0xb4bcc4,metalness:.85,roughness:.38});
  const add=(geo,mat,x,y,z,rx=0,ry=0,rz=0,p=G)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=m.receiveShadow=true;p.add(m);return m};
  const RB=(w,h,d,r=.08)=>new RoundedBoxGeometry(w,h,d,4,r);
  const cyl=(r1,r2,h,s=32)=>new THREE.CylinderGeometry(r1,r2,h,s);
  const H=Math.PI/2;

  // frame + underbody
  add(new THREE.BoxGeometry(1.05,.28,8.6),black,0,.78,-1.2);
  add(new THREE.BoxGeometry(1.3,.5,3.4),black,0,1.0,1.4);
  // bumper
  add(RB(2.72,.4,.34,.12),chrome,0,.7,3.36);
  add(new THREE.BoxGeometry(2.4,.08,.2),black,0,.47,3.3);
  for(const s of[-1,1]){add(cyl(.085,.085,.04),lamp,s*.95,.7,3.54,H);add(new THREE.BoxGeometry(.12,.05,.02),amber,s*1.22,.84,3.53)}
  // grille
  add(RB(1.24,1.34,.14,.05),chrome,0,1.52,3.12);
  add(new THREE.BoxGeometry(1.06,1.16,.06),black,0,1.52,3.17);
  for(let i=0;i<15;i++)add(new THREE.BoxGeometry(1.04,.028,.035),chrome,0,.98+i*.077,3.2);
  add(new THREE.BoxGeometry(.04,1.16,.045),chrome,0,1.52,3.205);
  add(RB(.3,.1,.03,.02),new THREE.MeshStandardMaterial({color:0xff6a13,emissive:0xff4a00,emissiveIntensity:.6,metalness:.5,roughness:.3}),0,2.06,3.2);
  // hood + fender skirt
  {const hg=RB(1.4,.98,2.45,.16),P=hg.attributes.position;for(let i=0;i<P.count;i++){const k=(P.getZ(i)+1.225)/2.45;P.setX(i,P.getX(i)*(1.02-.1*k));if(P.getY(i)>0)P.setY(i,P.getY(i)-.07*k)}hg.computeVertexNormals();add(hg,paint,0,1.62,1.85)}
  add(new THREE.BoxGeometry(1.36,.02,.02),black,0,2.07,.62);
  {const fs=new THREE.Shape(),a0=.1,a1=Math.PI-.02,Ro=.76,Ri=.64;fs.moveTo(Math.cos(a0)*Ro,Math.sin(a0)*Ro);fs.absarc(0,0,Ro,a0,a1,false);fs.lineTo(Math.cos(a1)*Ri,Math.sin(a1)*Ri);fs.absarc(0,0,Ri,a1,a0,true);fs.closePath();
   const fg=new THREE.ExtrudeGeometry(fs,{depth:.5,bevelEnabled:true,bevelSize:.035,bevelThickness:.035,bevelSegments:4,curveSegments:40});fg.translate(0,0,-.25);fg.rotateY(-Math.PI/2);
   for(const s of[-1,1]){add(fg,paint,s*1.08,.53,2.3);add(new THREE.BoxGeometry(.04,.5,.06),black,s*.82,1.18,2.95)}}
  for(const s of[-1,1]){
    // wheel arch shadow
    add(new THREE.CylinderGeometry(.64,.64,.36,32,1,true,0,Math.PI),black,s*1.06,1.0,2.3,0,0,H).material=new THREE.MeshStandardMaterial({color:0x050505,side:THREE.DoubleSide});
    // headlights
    add(RB(.46,.24,.16,.05),chrome,s*.95,1.2,2.98);
    add(new THREE.BoxGeometry(.18,.14,.03),lamp,s*.85,1.2,3.065);
    add(new THREE.BoxGeometry(.16,.14,.03),lamp,s*1.05,1.2,3.065);
    add(new THREE.BoxGeometry(.14,.06,.03),amber,s*1.2,.98,2.96);
    const sl=new THREE.SpotLight(0xfff0d0,60,45,.42,.6,1.4);sl.position.set(s*.95,1.2,3.15);sl.target.position.set(s*.6,0,18);G.add(sl,sl.target);
    // air cleaner
    add(cyl(.22,.22,.95),chrome,s*1.35,1.95,.95);add(cyl(.23,.23,.05),black,s*1.35,1.95,.95);
    
  }
  // cab
  add(RB(2.36,1.78,1.56,.15),paint,0,2.41,-.15);
  add(new THREE.BoxGeometry(1.5,.18,.3),black,0,2.18,.66);
  add(new THREE.BoxGeometry(2.18,.82,.04),black,0,2.76,.615);add(new THREE.BoxGeometry(2.2,.03,.05),chrome,0,3.15,.64);add(new THREE.BoxGeometry(2.2,.03,.05),chrome,0,2.38,.66);
  for(const s of[-1,1]){const w=add(new THREE.PlaneGeometry(1.0,.72),glass,s*.54,2.76,.66,-.2,s*.07);w.castShadow=false;
    add(new THREE.PlaneGeometry(.92,.6),glass,s*1.185,2.78,-.02,0,s*H);
    // door handle + step
    add(new THREE.BoxGeometry(.03,.04,.18),chrome,s*1.19,2.2,-.3);
    add(new THREE.BoxGeometry(.4,.05,.9),satin,s*1.08,1.3,-.25);
    // mirrors
    add(cyl(.02,.02,.42),chrome,s*1.35,2.55,.45,0,0,H);add(cyl(.02,.02,.42),chrome,s*1.35,2.95,.45,0,0,H);
    add(RB(.1,.62,.24,.04),black,s*1.58,2.72,.45);add(new THREE.BoxGeometry(.02,.56,.2),glass,s*1.53,2.72,.45);
    // fuel tank
    const t=add(cyl(.32,.32,1.35),chrome,s*1.14,.98,-.2,H);add(cyl(.33,.33,.05),satin,s*1.14,.98,.25,H);add(cyl(.33,.33,.05),satin,s*1.14,.98,-.65,H);
    // stacks
    add(cyl(.11,.11,3.45),chrome,s*1.32,2.75,-.78);
    add(cyl(.14,.14,1.25),satin,s*1.32,2.4,-.78);
    add(cyl(.125,.11,.08),chrome,s*1.32,4.48,-.78);
    for(let i=0;i<4;i++)add(new THREE.BoxGeometry(.02,.02,.02),black,s*1.32,1.9+i*.25,-.64);
  }
  for(const s of[-1,1]){add(cyl(.035,.085,.55,20),chrome,s*.32,3.4,.05,H);add(cyl(.02,.02,.12),chrome,s*.32,3.33,-.1)}
  add(new THREE.BoxGeometry(2.39,.05,1.5),chrome,0,1.72,-.15);
  for(const s of[-1,1]){const x=s*1.187;
    add(new THREE.BoxGeometry(.012,1.45,.018),black,x,2.28,.5);add(new THREE.BoxGeometry(.012,1.45,.018),black,x,2.28,-.72);add(new THREE.BoxGeometry(.012,.018,1.22),black,x,1.56,-.11);
    add(cyl(.02,.02,.85,10),chrome,s*1.21,2.25,.62);
    add(new THREE.BoxGeometry(.02,.42,.7),glass,s*1.188,3.25,-2.1);add(new THREE.BoxGeometry(.012,.46,.74),black,s*1.186,3.25,-2.1);
    add(new THREE.BoxGeometry(.1,.04,.05),amber,s*1.08,1.3,2.62);
    for(let i=0;i<4;i++)add(new THREE.BoxGeometry(.012,.035,.32),black,s*.672,1.62+i*.08,2.45);
    add(new THREE.BoxGeometry(.5,.72,.03),rubber,s*1.08,.6,-4.6);add(new THREE.BoxGeometry(.5,.05,.04),chrome,s*1.08,.95,-4.6);
    add(cyl(.05,.05,1.0,10),satin,s*.9,.55,-5.8);add(new THREE.BoxGeometry(.25,.05,.25),satin,s*.9,.06,-5.8)}
  add(RB(.1,.08,.2,.02),chrome,0,2.13,3.0);
  for(let i=0;i<9;i++)add(new THREE.BoxGeometry(.03,1.1,.02),black,-.48+i*.12,1.52,3.185);
  // visor + cab lights
  add(new THREE.BoxGeometry(2.24,.06,.34),black,0,3.17,.74,.16);
  for(let i=0;i<5;i++){add(RB(.12,.05,.05,.02),amber,-.48+i*.24,3.31,.5)}
  // sleeper + roof fairing
  add(RB(2.36,2.56,2.1,.15),paint,0,2.81,-2.0);
  const sh=new THREE.Shape();sh.moveTo(.45,0);sh.lineTo(-1.0,0);sh.lineTo(-1.0,.8);sh.lineTo(-.55,.8);sh.quadraticCurveTo(-.1,.7,.45,0);
  const f=add(new THREE.ExtrudeGeometry(sh,{depth:2.24,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:3}),paint,1.12,3.26,0,0,-H);
  add(new THREE.BoxGeometry(2.37,.06,2.12),new THREE.MeshStandardMaterial({color:0x14161a,metalness:.4,roughness:.4}),0,1.95,-2.0);
  // wheels
  const wheel=(x,z,s)=>{const w=new THREE.Group();
    add(cyl(.53,.53,.34,40),rubber,0,0,0,0,0,H,w);
    add(new THREE.TorusGeometry(.47,.07,10,40),rubber,s*.15,0,0,0,H,0,w);
    add(cyl(.34,.34,.35,32),chrome,0,0,0,0,0,H,w);
    add(new THREE.TorusGeometry(.345,.025,10,48),chrome,s*.176,0,0,0,H,0,w);
    add(new THREE.TorusGeometry(.385,.018,8,48),black,s*.172,0,0,0,H,0,w);
    add(cyl(.11,.17,.1,24),chrome,s*.2,0,0,0,0,H,w);
    for(let i=0;i<10;i++){const a=i/10*Math.PI*2;add(cyl(.022,.022,.36,8),satin,0,Math.cos(a)*.22,Math.sin(a)*.22,0,0,H,w)}
    w.position.set(x,.53,z);G.add(w);return w};
  for(const s of[-1,1]){wheel(s*1.08,2.3,s);wheel(s*1.08,-2.55,s);wheel(s*1.08,-3.85,s);
    add(new THREE.BoxGeometry(.46,.05,2.2),black,s*1.08,1.12,-3.2);}
  // trailer
  add(RB(2.6,2.95,14,.06),alu,0,2.7,-11.2);
  for(let i=0;i<14;i++)add(new THREE.BoxGeometry(.02,2.9,.03),satin,i%2?1.31:-1.31,2.7,-4.4-i*.9);
  for(const s of[-1,1])add(new THREE.BoxGeometry(.1,.08,.04),amber,s*1.2,4.12,-4.17);
  add(new THREE.BoxGeometry(2.4,.5,.4),black,0,1.0,-4.4);
  // trailer wheels: tandem axle at the back, with its frame, mud flaps and rear bumper
  add(new THREE.BoxGeometry(1.4,.22,3.4),black,0,1.12,-14.8);
  for(const s of[-1,1]){wheel(s*1.08,-14.15,s);wheel(s*1.08,-15.45,s);
    add(new THREE.BoxGeometry(.46,.05,2.6),black,s*1.08,1.12,-14.8);
    add(new THREE.BoxGeometry(.5,.62,.03),rubber,s*1.08,.55,-16.25);
    add(new THREE.BoxGeometry(.12,.08,.03),new THREE.MeshStandardMaterial({color:0xff2a10,emissive:0xff1a00,emissiveIntensity:2}),s*1.05,1.55,-18.22)}
  add(new THREE.BoxGeometry(2.3,.12,.12),satin,0,.72,-18.0);
  for(const s of[-1,1])add(new THREE.BoxGeometry(.08,.5,.08),satin,s*.9,.97,-18.0);
  G.position.x=-.4;
  return G;
}

// Taller boxes (like the Face ID welcome page) keep the same side-to-side framing as the normal first page:
// the extra height is added as sky above, never as more road below, so the whole truck front stays in view.
const A0=1.29;
function size(){if(!host)return;const w=host.clientWidth||390,h=host.clientHeight||380;R.setSize(w,h,false);composer.setSize(w,h);bloom.setSize(w,h);
  if(w/h>=A0){cam.clearViewOffset();cam.aspect=w/h;cam.fov=34}
  else{const hb=w/A0,F=2*h-hb;cam.aspect=w/F;cam.fov=2*Math.atan(Math.tan(17*Math.PI/180)*F/hb)*180/Math.PI;cam.setViewOffset(w,F,0,0,w,h)}
  cam.updateProjectionMatrix()}

function frame(now){
  raf=requestAnimationFrame(frame);
  const dt=Math.min(.05,(now-(last||now))/1000);last=now;if(!still)T+=dt;
  const v=11;
  road.material.map.offset.y-=dt*v/12.5*(still?0:1);
  for(const p of posts){p.position.z+=dt*v*(still?0:1);if(p.position.z>14)p.position.z-=196}
  rig.position.y=Math.sin(T*23)*.006+Math.sin(T*1.7)*.01;rig.rotation.z=Math.sin(T*1.3)*.004;
  for(const s of puffs){const u=s.userData;u.t=(u.t+dt*.42)%1;puff(s,u.t)}
  const a=Math.sin(T*.13);
  cam.position.set(3.1+a*1.6,1.25+Math.sin(T*.21)*.15,10.8-Math.abs(a)*.6);
  cam.lookAt(-.1,2.05,.4);
  composer.render();
  if(host&&!host.classList.contains('live'))host.classList.add('live');
}

document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf){cancelAnimationFrame(raf);raf=0}}else if(host&&host.isConnected&&R&&!raf){last=0;raf=requestAnimationFrame(frame)}});

function mount(){
  const el=document.getElementById('scene3d');
  if(!el){if(raf){cancelAnimationFrame(raf);raf=0}host=null;return}
  if(host===el&&raf)return;
  host=el;el.appendChild(R.domElement);el.classList.add('gl');el.classList.remove('nogl');size();
  if(!raf){last=0;raf=requestAnimationFrame(frame)}
}

/* the phone can briefly refuse a 3D context (too many open, just reloaded): try again a few times before falling back to the still picture */
let tries=0;
function start(){
try{
  R=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  R.setPixelRatio(Math.min(devicePixelRatio,2));R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
  R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=.9;R.outputColorSpace=THREE.SRGBColorSpace;
  R.domElement.setAttribute('aria-hidden','true');
  /* if the phone takes the 3D away (memory, app switch), show the still picture until it comes back */
  R.domElement.addEventListener('webglcontextlost',()=>{if(host)host.classList.remove('live')});
  build();
  composer=new EffectComposer(R,new THREE.WebGLRenderTarget(390,380,{type:THREE.HalfFloatType,samples:4}));composer.addPass(new RenderPass(scene,cam));
  bloom=new UnrealBloomPass(new THREE.Vector2(390,380),.55,.4,.95);composer.addPass(bloom);composer.addPass(new OutputPass());
  window.__ssgl='ok';
  addEventListener('ss-draw',mount);addEventListener('resize',size);mount();
}catch(e){R=null;if(++tries<4){window.__ssgl='';return setTimeout(start,1200*tries)}window.__ssgl='fail';const el=document.getElementById('scene3d');if(el)el.classList.add('nogl');console.error(e)}
}
start();
