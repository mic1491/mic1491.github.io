(() => { // 展示版假後端：全部是虛構資料，不連任何伺服器
let sd=11; const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647, pick=a=>a[Math.floor(rnd()*a.length)], ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));
const T0=Date.now(), MIN=6e4;
const WIN=[['未命名文件 - Word','WINWORD',420],['成績統計.xlsx - Excel','EXCEL',310],['分組報告.pptx - PowerPoint','POWERPNT',380],['Scratch 3.0','Scratch 3',290],['main.py - Visual Studio Code','Code',510],['Google 簡報 - Google Chrome','chrome',640],['線上字典 - Microsoft Edge','msedge',450],['小畫家','mspaint',95],['3D 方塊世界 - Google Chrome','chrome',880]];
const M=[]; const add=(g,pre,n,ip,o)=>{for(let i=1;i<=n;i++){const k=String(i).padStart(2,'0');M.push({id:pre+k,name:pre+'-'+k,label:g+' '+i+' 號',group:g,ip:`192.168.${ip}.${100+i}`,mac:`02:00:5E:${ip}:00:${(16+i).toString(16).toUpperCase()}`,on:!o.includes(i),w:pick(WIN),cpu:ri(4,45),mem:ri(32,72),rx:ri(2,400)*1024,tx:ri(1,60)*1024,idle:rnd()<.15?ri(320,1500):ri(0,60),user:rnd()<.1?'':'DEMO\\student'+k,shotAt:0,log:[],seen:T0-ri(40,900)*MIN,procs:null,hist:null});}};
add('電腦教室一','LAB1',16,'20',[7,13]); add('電腦教室二','LAB2',12,'21',[4,5,11]); add('圖書館','LIB',6,'22',[6]);
M[2].w=WIN[8]; M[2].cpu=91; M[9].mem=94; M[9].w=WIN[4];
const nm=m=>m.label||m.name; let aid=1;
const A=[]; const al=(m,min,kind,text,x={})=>A.push({aid:String(aid++),machineId:m.id,machine:nm(m),at:T0-min*MIN,kind,text,user:m.user,acked:false,...x});
al(M[5],2,'help','滑鼠沒有反應，請老師幫忙'); al(M[2],6,'blacklist','執行了 robloxplayer.exe',{killed:true}); al(M[18],14,'usb','插入 USB 隨身碟（32 GB）'); al(M[10],27,'tray','托盤被關閉，已自動重新開啟',{acked:true}); al(M[30],55,'blacklist','執行了 steam.exe',{acked:true});
let BL=[{pattern:'roblox*',action:'kill',note:'上課禁止'},{pattern:'steam',action:'warn',note:''}];
let SCH=[{name:'放學鎖機',enabled:true,days:[1,2,3,4,5],time:'17:15',action:'lock',args:{},target:{kind:'online'}},{name:'下課提醒存檔',enabled:true,days:[1,2,3,4,5],time:'11:55',action:'message',args:{text:'快下課了，記得存檔！'},target:{kind:'group',group:'電腦教室一'}}];
let RULES=[{name:'網頁遊戲',enabled:true,pattern:'*方塊世界*',action:'message',msg:'上課請專心喔'}];
let PK=[{pkgId:'p1',name:'Chrome',fname:'chrome.msi',size:112e6,iargs:'',type:'msi'},{pkgId:'p2',name:'7-Zip',fname:'7z-x64.exe',size:1.6e6,iargs:'/S',type:'exe'}];
const EV=[]; const ev=(min,kind,m,text)=>EV.push({at:T0-min*MIN,kind,mname:m?nm(m):'',text});
A.forEach(a=>ev((T0-a.at)/MIN,a.kind,M.find(m=>m.id===a.machineId),a.text)); ev(9,'cmd',M[3],'傳訊息：請開啟課本第 32 頁'); ev(70,'deploy',M[1],'派送 7-Zip：成功'); ev(90,'login',null,'管理者登入'); ev(1100,'schedule',null,'放學鎖機：已送出 28 台'); ev(130,'rule',M[2],'網頁遊戲：3D 方塊世界'); 
let upd=true;
const sum=m=>({id:m.id,name:m.name,label:m.label,group:m.group,ip:m.ip,mac:m.mac,online:m.on,lastSeen:m.on?Date.now()-3000:m.seen,user:m.on?m.user:'',cpu:m.cpu,mem:m.mem,rx:m.rx,tx:m.tx,fg:m.user?m.w[0]:'',idle:m.idle,shotAt:m.shotAt,alerts:A.filter(a=>a.machineId===m.id&&!a.acked).length});
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const tick=()=>M.forEach(m=>{if(!m.on)return;m.cpu=cl(m.cpu+Math.round(Math.random()*16-8),2,97);m.mem=cl(m.mem+Math.round(Math.random()*4-2),25,95);m.rx=cl(m.rx*(.6+Math.random()*.85),900,6e6);m.tx=cl(m.tx*(.6+Math.random()*.85),300,1e6);m.idle=m.idle>300?m.idle+5:Math.round(Math.random()*50);if(m.hist){m.hist.push([Date.now(),m.rx,m.tx]);if(m.hist.length>360)m.hist.shift();}});
setInterval(tick,5000);
function detail(m){
  if(!m.hist)m.hist=Array.from({length:180},(_,i)=>[Date.now()-(180-i)*1e4,m.rx*(.3+Math.random()*1.3)+(i>80&&i<100?2e6*Math.random():0),m.tx*(.3+Math.random()*1.3)]);
  if(!m.procs)m.procs=[[m.w[1],m.w[2]],['explorer',142],['chrome',388],['Teams',265],['notepad',18]].map(([n,x],i)=>({n,p:2100+i*412,u:m.user,m:x,c:ri(3,190),s:1})).concat([['svchost',46],['MsMpEng',210],['spoolsv',14]].map(([n,x],i)=>({n,p:600+i*88,u:'SYSTEM',m:x,c:ri(20,400),s:0})));
  const lib=m.id.startsWith('LIB');
  return {summary:sum(m),alerts:A.filter(a=>a.machineId===m.id),machine:{id:m.id,name:m.name,label:m.label,group:m.group,firstSeen:T0-40*1440*MIN,invAt:T0-95*MIN,agentVer:'__VER__',inv:{name:m.name,domain:'WORKGROUP',os:'Windows 11 教育版',ver:'24H2',build:'26100',arch:'64 位元',installed:'2026-08-20',boot:'今天 07:52',maker:'示範電腦',model:lib?'Mini 200':'Desktop 500',serial:'DEMO-'+m.id,cpu:lib?'Intel Core i3-12100':'Intel Core i5-12400',cores:lib?4:6,threads:lib?8:12,ramGB:lib?8:16,gpu:['Intel UHD Graphics 730'],disks:[{d:'C:',size:476,free:m.id==='LAB205'?31:ri(120,330)}],health:[{name:'示範 SSD',size:476,health:'Healthy',type:'SSD'}],nics:[{name:'乙太網路',status:'Up',speed:'1 Gbps',mac:m.mac,ip:m.ip,desc:'Gigabit Ethernet'}],monitors:[{maker:'示範',model:'24 吋螢幕',res:'1920x1080',serial:''}],printers:[{name:'教室雷射印表機',default:true,network:true}],av:[{name:'Microsoft Defender',enabled:true,updated:true}],sec:{firewall:['Domain','Private','Public'],bitlocker:'Off',activated:true,lastUpdate:new Date(T0-ri(4,45)*864e5).toISOString().slice(0,10),admins:['Administrator']},winget:{count:2,items:[{n:'7-Zip',cur:'24.07',avail:'24.09'},{n:'VLC',cur:'3.0.20',avail:'3.0.21'}]},software:[['Microsoft 365','16.0','Microsoft'],['Google Chrome','131.0','Google'],['Scratch 3','3.30','Scratch Foundation'],['Visual Studio Code','1.95','Microsoft'],['7-Zip','24.07','Igor Pavlov']].map(x=>({n:x[0],v:x[1],pub:x[2]}))}},
  live:{stat:{user:m.user,cpu:m.cpu,memUsed:Math.round((lib?8:16)*1024*m.mem/100),uptimeH:3.4},act:m.on&&m.user?{fg:m.w[0],idle:m.idle,wins:[m.w[0],'檔案總管','Google Chrome']}:null,procs:m.on?m.procs:[],procsAt:Date.now()-2000,conns:[{proc:'chrome',pid:2924,remote:'203.0.113.24:443'},{proc:'Teams',pid:3336,remote:'198.51.100.8:443'}],net:{rx:m.rx,tx:m.tx},hist:m.hist,shotAt:m.shotAt,log:m.log}};
}
const X=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
window.demoShot=id=>{const m=M.find(x=>x.id===id),t=m.w[0],h=(id.charCodeAt(3)*40+parseInt(id.slice(-2))*23)%360;let b='';const r=(x,y,w,hh,c,q=4)=>b+=`<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="${q}" fill="${c}"/>`;
 const W=m.w[1]; if(!m.user){r(0,0,960,540,'#1e3a5f',0);b+='<text x="480" y="260" fill="#fff" font-size="60" text-anchor="middle">10:20</text><text x="480" y="310" fill="#fff" font-size="20" text-anchor="middle">沒有人登入</text>';}
 else{r(90,50,780,430,'#fff',8);r(90,50,780,34,W==='EXCEL'?'#1d6f42':W==='WINWORD'?'#2b579a':W==='POWERPNT'?'#b7472a':'#3b4252',8);b+=`<text x="106" y="73" fill="#fff" font-size="16">${X(t)}</text>`;
 if(W==='EXCEL'){for(let i=0;i<11;i++)for(let j=0;j<7;j++)b+=`<rect x="${110+j*106}" y="${104+i*32}" width="106" height="32" fill="${i?'#fff':'#e8f3ec'}" stroke="#d5d9e0"/><text x="${122+j*106}" y="${126+i*32}" font-size="14" fill="#444">${i?60+(i*17+j*11)%40:'第'+(j+1)+'次'}</text>`;}
 else if(W==='Code'||W==='Scratch 3'){r(90,84,780,396,W==='Code'?'#1e1e2e':'#e9eef7',0);for(let i=0;i<11;i++)r(120+(i%4)*26,106+i*32,130+(i*83)%270,W==='Code'?12:24,['#89b4fa','#f9a03f','#59c059','#cb6ce6'][i%4]);}
 else if(t.includes('方塊')){r(90,84,780,396,'#8ecbff',0);for(let i=0;i<13;i++)r(90+i*60,480-60*(1+(i*7)%4),60,60*(1+(i*7)%4),i%2?'#5aa845':'#7a5a3a',0);}
 else{r(140,120,420,26,`hsl(${h},60%,55%)`);for(let i=0;i<8;i++)r(140,170+i*30,300+(i*97)%260,11,'#d5dae3');r(640,170,180,150,`hsl(${h},60%,80%)`,8);}}
 return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540" font-family="sans-serif"><rect width="960" height="540" fill="hsl(${h},45%,62%)"/>${b}<rect y="504" width="960" height="36" fill="#20242e"/><text x="944" y="528" fill="#fff" font-size="15" text-anchor="end">假畫面 · ${X(nm(m))}</text></svg>`);};
const CN={message:'傳訊息',lock:'鎖定',restart:'重新開機',shutdown:'關機',cancel:'取消關機',inventory:'重新盤點',screenshot:'截圖',kill:'結束程式',deploy:'派送'};
function cmd({ids,type,args={}}){let off=0;ids.forEach(id=>{const m=M.find(x=>x.id===id);const l={at:Date.now(),name:CN[type]||type,args,status:m.on?'sent':'queued',msg:''};m.log.unshift(l);EV.unshift({at:Date.now(),kind:type==='deploy'?'deploy':'cmd',mname:nm(m),text:(CN[type]||type)+(args.text?'：'+args.text:'')});if(!m.on){off++;return;}
 setTimeout(()=>{l.status='ok';l.msg='（模擬）';if(type==='screenshot')m.shotAt=Date.now();if(type==='lock')m.idle=0;if(type==='kill'&&m.procs)m.procs=m.procs.filter(p=>p.p!=args.pid&&p.n!==args.name);if(type==='shutdown'||type==='restart'){m.on=false;m.seen=Date.now();if(type==='restart')setTimeout(()=>m.on=true,12000);}},type==='shutdown'||type==='restart'?5000:900+Math.random()*2500);});return{sent:ids.length,offline:off};}
function route(p,q,b){switch(p){
 case'/api/login':case'/api/logout':return{};
 case'/api/state':return{machines:M.map(sum),unacked:A.filter(a=>!a.acked).length,ver:'__VER__',date:'__DATE__',author:'Matt',agentVer:'__VER__',agentOld:0};
 case'/api/machine':{const m=M.find(x=>x.id===q.get('id'));if(!m)throw 'not found';return detail(m);}
 case'/api/alerts':if(b)A.forEach(a=>{if(b.all||b.ids.includes(a.aid))a.acked=true;});return{alerts:A};
 case'/api/blacklist':if(b)BL=b.items;return{items:BL};
 case'/api/schedules':if(b)SCH=b.schedules;return{schedules:SCH};
 case'/api/rules':if(b)RULES=b.rules;return{rules:RULES};
 case'/api/packages':return{packages:PK};
 case'/api/package':PK.push({pkgId:'p'+Date.now(),name:q.get('name'),fname:q.get('fname'),size:5e6,iargs:q.get('iargs'),type:'exe'});return{};
 case'/api/package/delete':PK=PK.filter(x=>x.pkgId!==b.pkgId);return{};
 case'/api/meta':{const m=M.find(x=>x.id===b.id);if('label'in b)m.label=b.label;if('group'in b)m.group=b.group;return{};}
 case'/api/delete':M.splice(M.findIndex(x=>x.id===b.id),1);return{};
 case'/api/command':return cmd(b);
 case'/api/stats':{const k=q.get('days')==='30'?4:1;return{summary:{cmd:42*k,deploy:6*k,blacklist:17*k,rule:23*k,usb:9*k,help:5*k,remote:8*k,schedule:10*k,login:12*k},topRules:[{k:'網頁遊戲',v:15*k},{k:'影音網站',v:8*k}],topProgs:[{k:'roblox*',v:11*k},{k:'steam',v:6*k}],useTop:M.slice(0,5).map((m,i)=>({k:nm(m),v:(31-i*3)*k})),topUsb:M.slice(16,19).map((m,i)=>({k:nm(m),v:(4-i)*k}))};}
 case'/api/events':return{events:EV.filter(e=>!q.get('kind')||e.kind===q.get('kind')).sort((a,b)=>b.at-a.at)};
 case'/api/setup':return{urls:['http://192.168.1.10:8787'],port:8787,scheme:'http',agentKey:'DEMO-KEY',vncPassword:'demo',vncPort:5900,repo:'mic1491/PCWatch',vncBundled:true,vncSize:6.5e6,vncSource:'bundled'};
 case'/api/update':case'/api/update/check':case'/api/update/settings':if(b&&'autoUpdate'in b)upd=b.autoUpdate;return{autoUpdate:upd,curVer:'__VER__',latestVer:'__VER__',hasUpdate:false};
 case'/api/update/apply':case'/api/update/rollback':case'/api/setup/vnc-upload':case'/api/setup/vnc-clear':throw '展示版不會真的執行';
 default:return{ok:true};}}
window.fetch=async(u,o={})=>{const x=new URL(u,'http://demo.local');await new Promise(r=>setTimeout(r,60));let b;try{b=typeof o.body==='string'?JSON.parse(o.body):o.body}catch(_){}
 try{return new Response(JSON.stringify(route(x.pathname,x.searchParams,b)),{headers:{'Content-Type':'application/json'}});}catch(e){return new Response(JSON.stringify({error:String(e)}),{status:404});}};
})();
