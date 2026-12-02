import {assetUrl} from './mable-assets.js';
import {LEVELS,buildLevel} from './levels.js';
const $=s=>document.querySelector(s),canvas=$('#game'),ctx=canvas.getContext('2d');
let W=1280,H=720,mode='loading',time=0,last=0,cam=0,loaded=false,muted=false,toastTimer=0,jumps=0,restarts=0,falls=0;
const touchPointers=new Map();let touchLayout=false,viewScale=1,viewOffset=0;
const held=new Set(),images={},animations={},names=[];
let coins=[],powerups=[],shots=[],ammo=0,shotCooldown=0,shotCount=0,zaps=0,bankedCoins=0,shotSound;
let music,chime,bounce,retrySound,defs,manifest,products=[],particles=[];
let levelIndex=0,levelClock=0,stomps=0,hits=0,stage=buildLevel(0);
let platforms=stage.platforms,shelves=stage.shelves,enemies=stage.enemies;
let player={x:145,y:570,vy:0,vx:0,ground:true,facing:1,checkpoint:0,support:'shelf-0',invincible:0,state:'idle',anim:0,coyote:.12};
const P=k=>window.MABLE_PARAMS?.[k]??defs[k].value;
function resize(){const d=Math.min(devicePixelRatio||1,2);touchLayout=matchMedia('(any-pointer: coarse)').matches||innerWidth<=1000;document.body.classList.toggle('touch-layout',touchLayout);canvas.width=Math.round(innerWidth*d);canvas.height=Math.round(innerHeight*d);viewScale=touchLayout?Math.min(innerWidth/800,Math.max(160,innerHeight-104)/720):innerHeight/720;W=innerWidth/viewScale;viewOffset=touchLayout?Math.max(0,(innerHeight-104-720*viewScale)/2):0;ctx.setTransform(viewScale*d,0,0,viewScale*d,0,viewOffset*d);clearInput();cam=Math.max(0,Math.min(Math.max(0,stage.width-W),player.x-W*.33));}
addEventListener('resize',resize);resize();
function loadImage(url){return new Promise((resolve,reject)=>{const im=new Image();im.crossOrigin='anonymous';const timer=setTimeout(()=>reject(new Error('An illustration took too long to arrive.')),25000);im.onload=()=>{clearTimeout(timer);resolve(im)};im.onerror=()=>{clearTimeout(timer);reject(new Error('An illustration could not load.'))};im.src=assetUrl(url)})}
function setMode(m){mode=m;document.body.dataset.screen=m;clearInput();$('#touchControls').hidden=m!=='playing';$('#title').hidden=m!=='title';$('#hud').hidden=!['playing','paused'].includes(m);$('#collection').hidden=!['playing','paused'].includes(m);$('#hint').hidden=m!=='playing';$('#pausePanel').hidden=m!=='paused';$('#win').hidden=m!=='win';$('#levelComplete').hidden=m!=='levelComplete';if(m==='playing')canvas.focus();syncAudio()}
function syncAudio(){if(!music)return;music.muted=muted;if(['playing','win','levelComplete'].includes(mode)&&!muted){music.play().catch(()=>{$('#mute').textContent='Sound unavailable'})}else music.pause();$('#mute').textContent=muted?'Sound off':'Sound on'}
function sound(audio){if(!muted&&audio){audio.currentTime=0;audio.play().catch(()=>{})}}
function reward(){sound(chime)}
function toast(t){$('#toast').textContent=t;$('#toast').classList.add('show');toastTimer=2.7}
function reset(){
 stage=buildLevel(levelIndex);platforms=stage.platforms;shelves=stage.shelves;enemies=stage.enemies;levelClock=0;stomps=0;hits=0;
 products=[0,2,5].map((shelf,i)=>{const p=shelves[shelf];return {x:p.x+(levelIndex===0?285:p.w*.66),y:p.y-42,found:false,index:levelIndex*3+i,shelf,alert:false}});
 coins=shelves.flatMap(p=>Array.from({length:5},(_,i)=>({x:p.x+80+i*(p.w-150)/4,y:p.y-42,found:false})));
 powerups=[0,3].map(i=>({x:shelves[i].x+170,y:shelves[i].y-48,ready:0}));shots=[];ammo=0;shotCooldown=0;shotCount=0;zaps=0;renderCollection();updateWallet();
 player={x:145,y:shelves[0].y,vy:0,vx:0,ground:true,facing:1,checkpoint:0,support:'shelf-0',invincible:0,state:'idle',anim:0,coyote:.12};
 cam=0;jumps=0;falls=0;particles=[];toastTimer=0;$('#toast').classList.remove('show');updateCollection();
 canvas.dataset.travel='start';canvas.dataset.jumps='0';canvas.dataset.falls='0';canvas.dataset.stomps='0';canvas.dataset.hits='0';canvas.dataset.restarts=String(restarts);canvas.dataset.level=String(levelIndex+1);
 $('#levelLabel').textContent=`${levelIndex+1} / ${LEVELS.length} · ${LEVELS[levelIndex].name}`;
 $('#pauseDescription').textContent=`Level ${levelIndex+1}: ${LEVELS[levelIndex].name}. Your caught treasures are safe.`;
}
function burst(x,y,color='#e8be63'){for(let n=0;n<20;n++)particles.push({x,y,vx:(Math.random()-.5)*200,vy:-Math.random()*190-20,life:1,color:n%2?color:'#fff6d1'})}
function respawn(reason){
 const p=shelves[player.checkpoint];burst(player.x,Math.min(player.y,p.y),'#d4bab0');
 player.x=p.x+80;player.y=p.y;player.vy=0;player.vx=0;player.ground=true;player.coyote=.12;player.support=p.id;player.invincible=1.2;
 clearInput();sound(retrySound);toast(reason);cam=Math.max(0,Math.min(Math.max(0,stage.width-W),player.x-W*.33));
}
function clearLevel(){
 reward();burst(stage.goal.x,stage.goal.y-80);$('#toast').classList.remove('show');toastTimer=0;
 if(levelIndex===LEVELS.length-1){$('#finalCoins').textContent=`${bankedCoins+coins.filter(c=>c.found).length} coins collected across the adventure.`;setMode('win');return}
 $('#clearEyebrow').textContent=`LEVEL ${levelIndex+1} OF ${LEVELS.length} · CLEARED`;
 $('#clearTitle').textContent=LEVELS[levelIndex].name+' complete!';
 $('#clearSummary').textContent=`Three new treasures rescued · ${coins.filter(c=>c.found).length} / ${coins.length} coins. Next: ${LEVELS[levelIndex+1].name}.`;
 $('#nextTip').textContent=LEVELS[levelIndex+1].tip;
 $('#stageTrail').replaceChildren(...LEVELS.map((l,i)=>{const dot=document.createElement('span');dot.textContent=i<=levelIndex?'✓':String(i+1);dot.className=i<=levelIndex?'complete':'';dot.title=l.name;return dot}));
 $('#nextLevel').textContent=`Level ${levelIndex+2} →`;setMode('levelComplete');
}
function updateCollection(){const count=products.filter(x=>x.found).length;$('#counter').textContent=`${count} / ${products.length} treasures`;canvas.dataset.collected=String(count);[...$('#collection').children].forEach((el,i)=>el.classList.toggle('found',products[i]?.found));}

function productImage(i,found=false){const im=document.createElement('img');im.crossOrigin='anonymous';im.src=assetUrl(manifest.images['product'+i]);im.alt=names[i];im.title=names[i];im.className='collect-item'+(found?' found':'');return im}
function renderCollection(){$('#collection').replaceChildren(...products.map(p=>productImage(p.index)))}
function updateWallet(){$('#coinCounter').textContent='● '+(bankedCoins+coins.filter(c=>c.found).length);$('#powerStatus').textContent=ammo?`✦ ${ammo} sparks`:'Find a glowing candle';$('#touchFire').classList.toggle('powered',ammo>0);$('#touchFire').setAttribute('aria-label',`Fire, ${ammo} sparks`);canvas.dataset.ammo=String(ammo);canvas.dataset.coins=String(coins.filter(c=>c.found).length);canvas.dataset.shots=String(shotCount);canvas.dataset.zaps=String(zaps)}
function fire(){if(mode!=='playing'||shotCooldown>0)return;if(ammo<=0){shotCooldown=.6;toast('Find a glowing candle to recharge your sparks.');return}ammo--;shotCount++;shotCooldown=.28;shots.push({x:player.x+player.facing*42,y:player.y-38,vx:player.facing*680,life:1.1});sound(shotSound||chime);updateWallet()}
function drawPickups(){for(const c of coins){if(c.found)continue;const y=c.y+Math.sin(time*3+c.x)*3;ellipse(c.x,y,12,16,'#c98f32');ellipse(c.x-2,y-2,9,13,'#ffe18a');text('•',c.x-2,y+5,20,'#b47d2b')}
 for(const p of powerups){const y=p.y+Math.sin(time*2)*4;if(p.ready>0){text(Math.ceil(p.ready)+'s',p.x,p.y,13,'#5a7765');continue}ellipse(p.x,y,32,39,'#b6f5d74d');rr(p.x-12,y-12,24,35,7,'#8bd5bb');rr(p.x-9,y-9,7,25,3,'#dbffe8');star(p.x,y-24,13,'#fff2a2');text('SPARK',p.x,y-47,11,'#376a53')}
}

function start(){reset();setMode('playing');canvas.focus();}
$('#start').onclick=()=>{levelIndex=0;bankedCoins=0;start()};$('#nextLevel').onclick=()=>{bankedCoins+=coins.filter(c=>c.found).length;levelIndex=Math.min(LEVELS.length-1,levelIndex+1);start();toast(LEVELS[levelIndex].tip)};$('#replayLevel').onclick=()=>{restarts++;start()};$('#pause').onclick=()=>setMode('paused');$('#resume').onclick=()=>setMode('playing');$('#restart').onclick=()=>{restarts++;start()};$('#again').onclick=()=>{levelIndex=0;bankedCoins=0;restarts++;start()};$('#mute').onclick=()=>{muted=!muted;try{localStorage.setItem('bramble-muted',String(muted))}catch{}syncAudio()};
function blocked(e){return e.composedPath().some(el=>el?.hasAttribute?.('data-mable-debug'))||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)}
addEventListener('keydown',e=>{if(blocked(e))return;if(e.code==='Escape'){if(mode==='playing')setMode('paused');else if(mode==='paused')setMode('playing');return}if(mode!=='playing'||e.target.closest('button'))return;if(['ArrowLeft','ArrowRight','ArrowUp','Space','KeyA','KeyD','KeyW','KeyF','KeyJ'].includes(e.code)){e.preventDefault();if(['Space','KeyW','ArrowUp'].includes(e.code)&&!e.repeat)jump();held.add(e.code)}});
function jump(){if(mode!=='playing'||player.coyote<=0)return;player.vy=-P('jumpSpeed');player.ground=false;player.coyote=0;jumps++;canvas.dataset.jumps=String(jumps);setAnim('jump');sound(bounce)}
function clearInput(){held.clear();touchPointers.clear();document.querySelectorAll('#touchControls button').forEach(b=>{b.classList.remove('pressed');b.setAttribute('aria-pressed','false')})}
function touchHeld(action){return [...touchPointers.values()].includes(action)}
for(const button of document.querySelectorAll('#touchControls button')){
 button.addEventListener('pointerdown',e=>{if(mode!=='playing'||blocked(e)||e.button!==0)return;e.preventDefault();touchPointers.set(e.pointerId,button.dataset.action);button.setPointerCapture(e.pointerId);button.classList.add('pressed');button.setAttribute('aria-pressed','true');if(button.dataset.action==='jump')jump();if(button.dataset.action==='fire')fire()});
 const release=e=>{touchPointers.delete(e.pointerId);const down=touchHeld(button.dataset.action);button.classList.toggle('pressed',down);button.setAttribute('aria-pressed',String(down))};
 for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,release);
 button.addEventListener('contextmenu',e=>e.preventDefault());
 button.addEventListener('click',e=>{e.preventDefault();if(e.detail===0&&button.dataset.action==='jump')jump();if(e.detail===0&&button.dataset.action==='fire')fire();if(mode==='playing')canvas.focus()});
}
addEventListener('keyup',e=>held.delete(e.code));addEventListener('blur',()=>{clearInput();if(mode==='playing')setMode('paused')});document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();if(mode==='playing')setMode('paused')}});canvas.tabIndex=0;canvas.style.outline='none';
function setAnim(s){if(player.state!==s){player.state=s;player.anim=0}}
function step(dt){
 time+=dt;if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('#toast').classList.remove('show')}
 if(mode!=='playing')return;levelClock+=dt;player.invincible=Math.max(0,player.invincible-dt);
 const cfg=LEVELS[levelIndex];
 shotCooldown=Math.max(0,shotCooldown-dt);if(held.has('KeyF')||held.has('KeyJ')||touchHeld('fire'))fire();
 for(const c of coins)if(!c.found&&Math.abs(player.x-c.x)<32&&Math.abs(player.y-40-c.y)<52){c.found=true;reward();burst(c.x,c.y);updateWallet()}
 for(const p of powerups){p.ready=Math.max(0,p.ready-dt);if(p.ready===0&&ammo<12&&Math.abs(player.x-p.x)<42&&Math.abs(player.y-42-p.y)<60){ammo=12;p.ready=8;reward();burst(p.x,p.y,'#9af5d7');updateWallet();toast('Spark power! Hold F / J or Fire · 12 shots.')}}
 for(const b of shots){b.x+=b.vx*dt;b.life-=dt;for(const e of enemies)if(!e.dead&&Math.abs(b.x-e.x)<34&&Math.abs(b.y-e.y)<30){e.dead=true;b.life=0;zaps++;canvas.dataset.zaps=String(zaps);burst(e.x,e.y,'#9af5d7');reward();break}}
 shots=shots.filter(b=>b.life>0);

 for(const p of platforms)if(p.moving){const old=p.x;p.x=p.baseX+Math.sin(levelClock*(cfg.bridgeSpeed||1.15)+p.phase)*(cfg.bridgeAmplitude||35);p.dx=p.x-old;}
 const support=platforms.find(p=>p.id===player.support);if(player.ground&&support?.moving)player.x+=support.dx;
 for(const e of enemies){if(e.dead)continue;e.x+=e.dir*cfg.enemySpeed*dt;if(e.x>e.right){e.x=e.right;e.dir=-1}if(e.x<e.left){e.x=e.left;e.dir=1}}
 const dir=(held.has('ArrowRight')||held.has('KeyD')||touchHeld('right')?1:0)-(held.has('ArrowLeft')||held.has('KeyA')||touchHeld('left')?1:0);player.vx=dir*P('moveSpeed');if(dir)player.facing=dir;
 const oldY=player.y;player.x=Math.max(65,Math.min(stage.width-80,player.x+player.vx*dt));player.vy+=P('gravity')*dt;player.y+=player.vy*dt;player.ground=false;player.support=null;
 for(const p of platforms)if(player.vy>=0&&oldY<=p.y+2&&player.y>=p.y&&player.x+22>p.x&&player.x-22<p.x+p.w){player.y=p.y;player.vy=0;player.ground=true;player.support=p.id;if(p.checkpoint)player.checkpoint=p.index;break}
 player.coyote=player.ground?.12:Math.max(0,player.coyote-dt);
 if(player.y>820){falls++;canvas.dataset.falls=String(falls);respawn('Back to the flag — your treasures are safe.');return}
 for(const e of enemies){if(e.dead||Math.abs(player.x-e.x)>42)continue;const top=e.y-23;
  if(player.vy>0&&oldY<=top+8&&player.y>=top){e.dead=true;player.y=top;player.vy=-P('jumpSpeed')*.62;player.ground=false;player.support=null;player.coyote=0;stomps++;canvas.dataset.stomps=String(stomps);burst(e.x,e.y,'#e7a6aa');sound(bounce);toast('Waxling squashed!');}
  else if(player.invincible<=0&&player.y>top+8&&player.y-70<e.y+20){hits++;canvas.dataset.hits=String(hits);respawn('A waxling bumped you! Jump over it or land on its head.');return}
 }
 setAnim(player.ground?(dir?'run':'idle'):'jump');player.anim+=dt;
 if(player.x>190)canvas.dataset.travel='moved';
 cam+=(Math.max(0,Math.min(stage.width-W,player.x-W*.33))-cam)*(1-Math.exp(-P('cameraFollow')*dt));
 for(const item of products){if(item.found)continue;const p=shelves[item.shelf];item.alert=Math.abs(player.x-item.x)<P('chaseRange')&&Math.abs(player.y-p.y)<130;
  if(item.alert)item.x=Math.min(p.x+p.w-72,item.x+P('chaseSpeed')*cfg.chase*dt);
  if(Math.abs(player.x-item.x)<58&&Math.abs(player.y-42-item.y)<65){item.found=true;reward();toast(`${names[item.index]} caught!`);burst(item.x,item.y);updateCollection();}
 }
 const allCaught=products.every(p=>p.found);
 if(Math.abs(player.x-stage.goal.x)<38&&Math.abs(player.y-stage.goal.y)<15){if(allCaught){clearLevel();return}else if(toastTimer<=0)toast('Catch all three treasures before leaving this level.');}
 particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=250*dt;p.life-=dt});particles=particles.filter(p=>p.life>0);
 $('#hint').textContent=allCaught?'All three caught! Reach the green flag →':levelIndex===0?(touchLayout?'Hold an arrow + tap Space. Catch three · glowing candles recharge sparks.':'A / D or ← → move · Space jumps · F fires · Catch three · glowing candles recharge sparks.') :cfg.tip;
}
function rr(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
function ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
function text(t,x,y,size,color='#536551',align='center'){ctx.fillStyle=color;ctx.font=`${size}px Trebuchet MS`;ctx.textAlign=align;ctx.fillText(t,x,y)}
function star(x,y,r,color){ctx.fillStyle=color;ctx.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,rr=i%2?r*.28:r;const px=x+Math.cos(a)*rr,py=y+Math.sin(a)*rr;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.closePath();ctx.fill()}
function drawSprite(state,x,y,size,facing=1,clock=0){const a=animations[state];if(!a)return;const m=a.meta;const frames=m.frames||m.frameCount;const fps=m.fps||12;let frame=Math.floor(clock*fps);frame=state==='jump'?Math.min(frames-1,frame):frame%frames;const fw=m.frameWidth,fh=m.frameHeight;const columns=m.columns||Math.floor(a.img.width/fw);const geo=m.spriteGeometry;let scale,pivot;
 if(geo?.version===1){scale=size/geo.pixelsPerUnit;pivot=geo.pivot||m.pivot}else{scale=size/Math.max(fw,fh);pivot=m.pivot||{x:fw*.5,y:fh*.9}}
 ctx.save();ctx.translate(x,y);ctx.scale(facing,1);ctx.drawImage(a.img,(frame%columns)*fw,Math.floor(frame/columns)*fh,fw,fh,-pivot.x*scale,-pivot.y*scale,fw*scale,fh*scale);ctx.restore();}
function drawFlag(x,y,goal){
 rr(x-3,y-(goal?132:64),6,goal?132:64,3,'#af905b');ellipse(x,y+1,14,4,'#6d644630');star(x,y-(goal?137:69),goal?8:5,'#f9d783');
 const ready=goal&&products.every(p=>p.found),top=y-(goal?127:60);ctx.fillStyle=goal?(ready?'#347b53':'#8c9d76'):'#6a9877';ctx.beginPath();ctx.moveTo(x+3,top);ctx.lineTo(x+54,top+5);ctx.lineTo(x+41,top+22);ctx.lineTo(x+54,top+38);ctx.lineTo(x+3,top+34);ctx.closePath();ctx.fill();
 if(goal){text(ready?'FINISH':'3 TREASURES',x-12,top-16,13,'#375a45');star(x+24,top+18,8,'#ffedab')}
}
function drawWaxling(e){
 const floor=shelves[e.id].y;ellipse(e.x,floor,28,5,'#4f364331');if(e.dead){ellipse(e.x,floor-3,27,5,'#d999a6');return}
 const bob=Math.sin(levelClock*7+e.id)*2;const g=ctx.createRadialGradient(e.x-9,e.y-12,3,e.x,e.y,32);g.addColorStop(0,'#ffe0dc');g.addColorStop(.5,'#d78999');g.addColorStop(1,'#9b566d');
 ellipse(e.x,e.y+bob,27,23,g);ellipse(e.x-18,floor-5,10,6,'#bd7585');ellipse(e.x+18,floor-5,10,6,'#bd7585');
 ellipse(e.x-8,e.y-3+bob,5,7,'#fff6e6');ellipse(e.x+8,e.y-3+bob,5,7,'#fff6e6');ellipse(e.x-8+e.dir*2,e.y-2+bob,2,4,'#543e54');ellipse(e.x+8+e.dir*2,e.y-2+bob,2,4,'#543e54');rr(e.x-3,e.y-29,6,10,3,'#866348');
 if(Math.abs(player.x-e.x)<240)text(ammo?'F / Fire to zap!':'Jump on top!',e.x,e.y-45,12,'#773c58');
}
function draw(){ctx.clearRect(0,-viewOffset/viewScale,W,innerHeight/viewScale);if(!loaded){rr(0,0,W,720,0,'#efe2cd');return}
 const bg=images.background;const bh=touchLayout?innerHeight/viewScale:720;const by=-viewOffset/viewScale;const bw=bh*bg.width/bg.height;const offset=-(cam*.15)%bw;for(let n=-1;n<Math.ceil(W/bw)+1;n++){ctx.save();ctx.translate(offset+n*bw,0);if(n%2){ctx.translate(bw,0);ctx.scale(-1,1)}ctx.drawImage(bg,0,by,bw,bh);ctx.restore()}
 rr(0,by,W,bh,0,LEVELS[levelIndex].tint);
 if(mode==='title'){const portrait=innerWidth<600&&innerHeight>innerWidth;const x=W*(portrait?.55:.75),y=portrait?(innerHeight*.79-viewOffset)/viewScale:585,size=portrait?Math.min(365,innerWidth*.7/viewScale):365;ellipse(x,y+4,size*.38,20,'#6e634726');drawSprite('idle',x,y,size,1,time);return}
 ctx.save();ctx.translate(-cam,0);
 for(const p of platforms){if(p.x+p.w<cam-60||p.x>cam+W+60)continue;
 const grad=ctx.createLinearGradient(0,p.y,0,p.y+65);grad.addColorStop(0,'#e3bda0');grad.addColorStop(.25,LEVELS[levelIndex].side);grad.addColorStop(1,'#9e7058');rr(p.x,p.y+8,p.w,55,15,grad);rr(p.x-6,p.y,p.w+12,20,10,p.moving?'#8fbfb5':LEVELS[levelIndex].top);rr(p.x+6,p.y+3,p.w-12,5,4,LEVELS[levelIndex].trim);
 if(p.moving){ctx.strokeStyle='#a18b65';ctx.lineWidth=3;for(const sx of [p.x+15,p.x+p.w-15]){ctx.beginPath();ctx.moveTo(p.baseX+(sx-p.x),140);ctx.lineTo(sx,p.y);ctx.stroke()}text('↔',p.x+p.w/2,p.y+42,22,'#fff8db')}
 else for(const sx of [p.x+50,p.x+p.w-70]){rr(sx,p.y+52,22,145,6,'#b28a70');rr(sx+3,p.y+57,5,133,3,'#d2ad8c')}
 if(!p.moving){rr(p.x+17,p.y+27,112,22,10,'#f2d9bb');text(['WELCOME','WAXLING WAY','TREASURE POST','SPARK STATION','HIGH SHELF','LAST TREASURE'][p.index],p.x+73,p.y+42,10,'#74583e');}
 if(p.checkpoint&&p.index!==5)drawFlag(p.x+32,p.y,false);
 // Clay pots and scalloped trim give each shelf a hand-made edge.
 for(let x=p.x+150;x<p.x+p.w-15;x+=34)ellipse(x,p.y+33,9,4,'#d4a98a');
 if(!p.moving&&p.index<5){text('↗',p.x+p.w-25,p.y+43,22,'#fff0d4')}
 }
 for(const item of products){if(item.found)continue;let bob=Math.sin(time*3+item.index)*5,x=item.x,y=item.y+bob;ellipse(x,shelves[item.shelf].y-2,35,6,'#69513c25');
 ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(time*4+item.index)*.05);ellipse(0,0,43,43,'#fff7e9');ctx.strokeStyle=item.alert?'#b38d47':'#dbbb81';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,43,0,Math.PI*2);ctx.stroke();ctx.save();ctx.beginPath();ctx.arc(0,0,37,0,Math.PI*2);ctx.clip();ctx.drawImage(images['product'+item.index],-37,-37,74,74);ctx.restore();star(-47,-28,7,'#ffe6a2');star(47,17,5,'#fff6cc');ctx.restore();
 text(names[item.index],x,y-58,14,'#49604e');if(item.alert)text('Catch me!',x,y-78,11,'#987047');}
 drawFlag(stage.goal.x,stage.goal.y,true);
 drawPickups();for(const e of enemies)drawWaxling(e);if(ammo){ellipse(player.x,player.y-50,54,64,'#a3f3d930');star(player.x-38*player.facing,player.y-74,11,'#e8ffd2')}for(const b of shots){ellipse(b.x,b.y,16,10,'#a7f5d590');star(b.x,b.y,13,'#fff5a6')}
 ellipse(player.x,player.y+2,40,7,'#5e513a30');ctx.save();if(player.invincible>0)ctx.globalAlpha=.55+.45*Math.abs(Math.sin(time*12));drawSprite(player.state,player.x,player.y,128,player.facing,player.anim);ctx.restore();
 for(const p of particles){ctx.globalAlpha=p.life;star(p.x,p.y,6,p.color)}ctx.globalAlpha=1;
 ctx.restore();
 const vign=ctx.createLinearGradient(0,640,0,720);vign.addColorStop(0,'#f8e8cf00');vign.addColorStop(1,'#f8e8cfee');rr(0,640,W,80,0,vign);
}
function loop(ts){let dt=Math.min((ts-last)/1000||0,.05);last=ts;if(loaded){let n=Math.max(1,Math.ceil(dt/(1/120)));for(let i=0;i<n;i++)step(dt/n)}draw();window.mableTuningFrame?.();requestAnimationFrame(loop)}requestAnimationFrame(loop);
async function boot(){const minimumLoadingEndsAt=performance.now()+8000;try{
 $('#loading').hidden=false;document.body.dataset.screen='loading';
 $('#retry').hidden=true;$('#loadMessage').textContent='Waking Bolbol and lighting the shop…';
 [defs,manifest]=await Promise.all([fetch('game-params.json').then(r=>r.json()),fetch('game-assets.json').then(r=>r.json())]);
 await Promise.all(Object.entries(manifest.images).map(async([id,url])=>{images[id]=await loadImage(url)}));
 for(const state of ['idle','run','jump'])animations[state]={img:images[state],meta:manifest.animations[state]};
 music=new Audio(assetUrl(manifest.music));music.loop=true;music.volume=.28;chime=new Audio(assetUrl(manifest.chime));chime.volume=.55;if(manifest.bounce){bounce=new Audio(assetUrl(manifest.bounce));bounce.volume=.35}if(manifest.retry){retrySound=new Audio(assetUrl(manifest.retry));retrySound.volume=.4}
 try{muted=localStorage.getItem('bramble-muted')==='true'}catch{}
 names.push(...manifest.products.map(p=>p.name));if(manifest.shot){shotSound=new Audio(assetUrl(manifest.shot));shotSound.volume=.35}
 for(let i=0;i<names.length;i++)$('#winProducts').append(productImage(i,true));
 if(window.MableDevlog?.available){$('#devlog').hidden=false;$('#devlog').textContent=`What’s new${window.MableDevlog.unseen>0?' •':''}`;$('#devlog').onclick=()=>window.MableDevlog.open()}
 await new Promise(resolve=>setTimeout(resolve,Math.max(0,minimumLoadingEndsAt-performance.now())));
 loaded=true;reset();$('#loading').hidden=true;setMode('title');$('#title').dataset.gameReady='true';canvas.dataset.gameReady='true';window.mableTuningReady?.();
 }catch(err){await new Promise(resolve=>setTimeout(resolve,Math.max(0,minimumLoadingEndsAt-performance.now())));$('#loadMessage').textContent=`${err.message} Please try again.`;$('#retry').hidden=false}}
$('#play').onclick=()=>{$('#posterScreen').hidden=true;boot()};
$('#retry').onclick=boot;
// Read-only state supports reproducible input-driven verification.
window.bolbolState=()=>({mode,level:levelIndex+1,levelName:LEVELS[levelIndex].name,platforms:platforms.map(p=>({...p})),enemies:enemies.map(e=>({...e})),goal:{...stage.goal},ammo,shotCount,zaps,coins:coins.map(c=>({...c})),powerups:powerups.map(p=>({...p})),shots:shots.map(b=>({...b})),bankedCoins,stomps,hits,player:{...player},products:products.map(p=>({...p})),jumps,falls,restarts,cam,animations:Object.fromEntries(Object.entries(animations).map(([k,a])=>[k,a.meta])),music:music?{paused:music.paused,currentTime:music.currentTime,muted:music.muted}:null});

window.brambleState=window.bolbolState;
