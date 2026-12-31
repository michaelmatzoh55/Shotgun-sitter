/* QA preview only (temporary, removed after testing): fake signed-in user (driver or carrier), sample data, no network. Not part of the app. */
(function(){
const AS=(new URLSearchParams(location.search).get('as'))||'driver';
const now=Date.now(),ago=h=>new Date(now-h*3600e3).toISOString();
const MEA={rig:0,yrs:2,trans:0,teamx:0,home:[0],hrs:7,freight:[0],smoke:[0],cab:0,pets:0,sleep:2,bunk:[1],music:1,cam:0,temp:2,sex:0,gender:0};
const D=(id,h,c,y,a)=>({id,role:'driver',handle:h,city:c,years_exp:y,answers:{me:Object.assign({},MEA,a),cdl:{cls:'A',end:[],st:c.slice(-2),exp:''}},cdl_status:'stated',founding:true,psp_shared:id==='d1',id_status:'verified',banned:false,looking:true,company:null,carrier_status:'none'});
const CO={id:'qa-co',role:'carrier',handle:null,company:'Gulf Coast Haulers',name:'Gulf Coast Haulers',city:'Clearwater, FL',answers:{co:{hm:1,end:[0],haz:0,rec:1,kind:'co',pets:0,team:1,minYrs:1,trucks:0,freight:[0]}},cdl_status:'none',carrier_status:'approved',is_admin:false,psp_shared:false,founding:true,id_status:'none',fmcsa:{proof:'owner_demo',result:'approved'}};
const ME_D=Object.assign(D('qa-driver','Night Owl','Tulsa, OK',2,{}),{is_admin:false,fmcsa:null,answers:{me:MEA,cdl:{cls:'A',end:[],st:'OK',exp:''}}});
if(new URLSearchParams(location.search).get('empty'))Object.assign(ME_D,{handle:null,city:'',years_exp:0,answers:{},cdl_status:'none',founding:false,id_status:'none',psp_shared:false});
const T={
 profiles:[ME_D,CO,D('d1','Road Hawk','Dallas, TX',6,{hrs:7,home:[0]}),D('d2','Diesel Dana','Joplin, MO',4,{hrs:5,smoke:[1]}),D('d3','Mile Marker','Little Rock, AR',9,{hrs:6,pets:1})],
 jobs:[{id:'j1',carrier_id:'qa-co',title:'Dallas, TX to Atlanta, GA',lanes:'Dallas, TX to Atlanta, GA',equipment:'Dry van',pay:'$0.85/mi team',home_time:'Every 2 weeks',details:'Late-model Freightliners, no touch freight.',active:true,created_at:ago(30),info:{kind:'co',pt:'mi',bonus:'1000',a:'Dallas, TX',b:'Atlanta, GA',pay:'0.85',freight:0,hm:1,trucks:0,pets:0,end:[0],haz:0,minYrs:1,rec:1,team:1}},
       {id:'j2',carrier_id:'qa-co',title:'Tulsa, OK to Phoenix, AZ',lanes:'Tulsa, OK to Phoenix, AZ',equipment:'Reefer',pay:'$0.80/mi team',home_time:'Weekly',details:'',active:true,created_at:ago(80),info:{kind:'co',pt:'mi',bonus:'',a:'Tulsa, OK',b:'Phoenix, AZ',pay:'0.80',freight:1,hm:0,trucks:0,pets:1,end:[0],haz:0,minYrs:2,rec:1,team:1}}],
 applications:[{id:'a1',job_id:'j1',driver_a:'d1',driver_b:'d3',status:'sent',created_at:ago(5),hired_at:null,shake:null,split_by:null,split_state:null,split_at:null,fee_status:null,fee_cents:99900,rehire:false}],
 conversations:[{id:'c1',user_a:'qa-driver',user_b:'d1'},{id:'c2',user_a:'qa-co',user_b:'d1'}],
 messages:[{conversation_id:'c1',sender:'d1',body:'Hey, saw we both like 7 hour shifts. You run Dallas lanes?',created_at:ago(3)},{conversation_id:'c1',sender:'qa-driver',body:'Yeah mostly Dallas to Atlanta. You smoke?',created_at:ago(2.5)},{conversation_id:'c1',sender:'d1',body:'Nope, clean cab. Want to try a shakedown run?',created_at:ago(2)},
           {conversation_id:'c2',sender:'d1',body:'Hi, my partner and I applied to your Dallas to Atlanta job.',created_at:ago(4)}],
 channel_messages:[{id:1,sender:'d2',name:'Diesel Dana',body:'Bad wreck on I-40 eastbound near mile 120, take 64.',created_at:ago(1)},{id:2,sender:'d1',name:'Road Hawk',body:'Anybody know a good shower stop near Amarillo?',created_at:ago(2)}],
 passes:[],reviews:[],trials:[],job_invites:[],blocks:[],reports:[],support_messages:[],push_tokens:[]
};
if(new URLSearchParams(location.search).get('run'))T.applications.unshift({id:'a9',job_id:'j1',driver_a:'qa-driver',driver_b:'d1',status:'hired',created_at:ago(110),hired_at:ago(4*24+3),shake:null,split_by:null,split_state:null,split_at:null,fee_status:'pending',fee_cents:99900,rehire:false});
const UID=AS==='carrier'?'qa-co':'qa-driver';
function chain(table){const f=[];let single=false,op='select';
 const rows=()=>{let r=(T[table]||[]).slice();if(table==='conversations')r=r.filter(x=>x.user_a===UID||x.user_b===UID);for(const [k,c,v] of f){if(k==='eq')r=r.filter(x=>x[c]===v||(x[c]===undefined&&!['id','carrier_id','role'].includes(c)));else if(k==='neq')r=r.filter(x=>x[c]!==v);else if(k==='in')r=r.filter(x=>(v||[]).includes(x[c]))}return r};
 const res=()=>{if(op!=='select')return {data:single?{id:'new',status:'sent'}:[{id:'new'}],error:null};const r=rows();return {data:single?(r[0]||null):r,error:null,count:r.length}};
 const p=new Proxy(function(){},{get(_,k){if(k==='then')return (a,b)=>Promise.resolve(res()).then(a,b);
   if(k==='maybeSingle'||k==='single')return ()=>{single=true;return p};
   if(k==='insert'||k==='update'||k==='delete'||k==='upsert')return ()=>{op=k;return p};
   if(k==='eq'||k==='neq'||k==='in')return (c,v)=>{f.push([k,c,v]);return p};
   return ()=>p},apply(){return p}});return p}
const sess={user:{id:UID,email:AS==='carrier'?'carrier@example.com':'driver@example.com'}};
const rpcs={me_private:{name:AS==='carrier'?'Gulf Coast Haulers':(new URLSearchParams(location.search).get('empty')?'':'Demo Driver')},app_counts:{drivers:41,carriers:6,new_week:9,founding_left:59},hire_founding_left:7,
 start_chat:AS==='carrier'?'c2':'c1',real_names:[],photo_list:[],badge_stats:[],ready_teams:[{trial_id:'t9',a:'d1',b:'d3'}],handle_free:true,trial_plan:null,split_flags:[]};
const fake={auth:{getSession:async()=>({data:{session:new URLSearchParams(location.search).get('out')?null:sess}}),getUser:async()=>({data:{user:sess.user}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({}),signInWithPassword:async()=>({data:{session:sess}}),signUp:async()=>({data:{}}),resend:async()=>({}),resetPasswordForEmail:async()=>({}),updateUser:async()=>({})},
 from:t=>chain(t),rpc:async(n)=>({data:n in rpcs?rpcs[n]:null,error:null}),
 channel:()=>{const c={on:()=>c,subscribe:()=>c,send:async()=>({})};return c},removeChannel(){},
 functions:{invoke:async()=>({data:null,error:{message:'qa'}})},
 storage:{from:()=>({createSignedUrl:async()=>({data:null}),createSignedUrls:async()=>({data:[]}),list:async()=>({data:[]}),remove:async()=>({}),upload:async()=>({}),getPublicUrl:()=>({data:{publicUrl:''}})})}};
window.supabase={createClient:()=>fake};
{const q=new URLSearchParams(location.search);if(q.get('unread'))try{localStorage.setItem('ss-qa-'+(q.get('k')||'x'),JSON.stringify({seenInit:1,seen:{},v:q.get('prev')||'app',role:AS}))}catch(e){}}
if(!new URLSearchParams(location.search).get('out'))try{localStorage.setItem('sb-qa-auth-token','x')}catch(e){}
/* fake iPhone app: records every native call so the page can be checked without a phone */
if(new URLSearchParams(location.search).get('native')){
 const log=window.__cap=[];const rec=(n,m)=>(a)=>{log.push(n+'.'+m+' '+JSON.stringify(a||{}));const el=document.getElementById('caplog');if(el)el.textContent=log.join('\n');return Promise.resolve(m==='checkPermissions'||m==='requestPermissions'?{display:window.__perm||'prompt',receive:'prompt'}:{})};
 const Q=new URLSearchParams(location.search),LS={};
 const tapEv=()=>{const [k,x]=(Q.get('tap')||'').split('.');const d={kind:k};if(k==='msg')d.from=x;else if(x)d.job=x;return {notification:{data:d}}};
 const fireTap=()=>{log.push('TAP '+Q.get('tap'));(LS['Push.pushNotificationActionPerformed']||[]).forEach(cb=>cb(tapEv()))};
 const plug=(n,ms)=>{const o={};for(const m of ms)o[m]=rec(n,m);o.addListener=(e,cb)=>{log.push(n+'.listen '+e);(LS[n+'.'+e]=LS[n+'.'+e]||[]).push(cb);
   if(n==='Push'&&e==='pushNotificationActionPerformed'&&Q.get('tap')&&!Q.get('when'))setTimeout(()=>cb(tapEv()),30);return Promise.resolve({remove(){}})};return o};
 if(Q.get('tap')&&Q.get('when')==='open')setTimeout(fireTap,2500);
 if(Q.get('tap')&&Q.get('when')==='bg'){let hid=false,off=0;const dn=Date.now.bind(Date);Date.now=()=>dn()+off;Object.defineProperty(document,'hidden',{get:()=>hid});
   setTimeout(()=>{hid=true;document.dispatchEvent(new Event('visibilitychange'));off=31*60*1000;log.push('BG 31 min')},1500);
   setTimeout(fireTap,2000);setTimeout(()=>{hid=false;document.dispatchEvent(new Event('visibilitychange'));log.push('FG')},2100)}
 window.Capacitor={isNativePlatform:()=>true,Plugins:{PushNotifications:plug('Push',['checkPermissions','requestPermissions','register']),LocalNotifications:plug('Local',['checkPermissions','requestPermissions','schedule','cancel']),Share:plug('Share',['share']),Haptics:plug('Haptics',['impact','notification']),FaceLogin:(()=>{const bt=Q.get('bio')||'face';if(Q.get('biosaved')&&!localStorage.getItem('qa-bio'))localStorage.setItem('qa-bio',JSON.stringify({email:'driver@example.com',password:'x'}));const g=()=>{try{return JSON.parse(localStorage.getItem('qa-bio'))}catch(e){return null}};
  return {status:async()=>{const v=g();log.push('Face.status');return {available:bt!=='none',type:bt,saved:!!v,email:v?v.email:''}},
   save:async o=>{log.push('Face.save '+o.email);await new Promise(r=>setTimeout(r,300));if(Q.get('biocancel'))throw {code:'canceled'};localStorage.setItem('qa-bio',JSON.stringify(o));return {saved:true}},
   read:async()=>{log.push('Face.read');await new Promise(r=>setTimeout(r,400));if(Q.get('biocancel'))throw {code:'canceled'};const v=g();if(!v)throw {code:'none'};return v},
   remove:async()=>{log.push('Face.remove');localStorage.removeItem('qa-bio');return {saved:false}}}})()}};
 window.__perm='prompt';
 if(new URLSearchParams(location.search).get('log'))document.addEventListener('DOMContentLoaded',()=>{const p=document.createElement('pre');p.id='caplog';p.style.cssText='position:fixed;left:0;right:0;bottom:0;max-height:40%;overflow:auto;margin:0;background:#000;color:#0f0;font:11px monospace;z-index:99999;white-space:pre-wrap';document.body.appendChild(p)});
 // after a requestPermissions, act as if the person tapped Allow
 const L=window.Capacitor.Plugins.LocalNotifications,rq=L.requestPermissions;L.requestPermissions=a=>{rq(a);window.__perm='granted';return Promise.resolve({display:'granted'})};
}
if(new URLSearchParams(location.search).get('sa')){document.documentElement.style.setProperty('--sat','62px');document.addEventListener('DOMContentLoaded',()=>{const b=document.createElement('div');b.style.cssText='position:fixed;left:0;right:0;top:0;height:62px;z-index:999;pointer-events:none;display:flex;align-items:center;justify-content:space-between;padding:0 34px;font:600 17px -apple-system,Helvetica,sans-serif;color:#fff';b.innerHTML='<span>10:07</span><span style="width:124px;height:36px;border-radius:20px;background:#000;position:absolute;left:50%;top:11px;transform:translateX(-50%)"></span><span>5G ▮</span>';document.body.appendChild(b)})}
})();