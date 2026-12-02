// Six stages, three unique catalog products per stage.
export const LEVELS = [
 {name:'The Candle Shop',difficulty:'Easy · learn to jump',tip:'An easy start: short jumps, no enemies. Catch three treasures and reach the flag.',widths:[500,500,500,500,500,500],gaps:[60,65,70,75,80],heights:[570,530,490,530,490,450],chase:.65,enemyShelves:[],enemySpeed:0,bridges:[],checkpoints:[0,1,2,3,4,5],tint:'#fff0da18',top:'#f3d8b5',side:'#bd8e6f',trim:'#fff2d5'},
 {name:'Petal Stairway',difficulty:'Medium · first waxling',tip:'Your first waxling! Collect a candle, then hold F / Fire or jump on its head.',widths:[460,430,420,410,400,430],gaps:[95,100,105,110,115],heights:[570,520,470,520,470,420],chase:.9,enemyShelves:[3],enemySpeed:32,bridges:[],checkpoints:[0,1,2,3,4,5],tint:'#efafc22a',top:'#f0c6c1',side:'#b98184',trim:'#ffe3d5'},
 {name:'Waxling Workshop',difficulty:'Tricky · longer jumps',tip:'Three waxlings and wider gaps. Jump close to the edge; keep sparks ready.',widths:[430,350,340,340,330,390],gaps:[140,145,145,150,145],heights:[570,500,450,530,450,500],chase:1.15,enemyShelves:[1,3,4],enemySpeed:55,bridges:[],checkpoints:[0,1,2,3,4,5],tint:'#867ca844',top:'#d7c9e1',side:'#8d809e',trim:'#f6e2f4'},
 {name:'The Moonlit Crown',difficulty:'Hard · moving shelves',tip:'Your first moving shelf spans the middle gap. Wait, jump aboard, then ride it across.',widths:[420,350,360,350,350,400],gaps:[145,150,300,155,150],heights:[570,510,450,510,450,510],chase:1.35,enemyShelves:[1,2,4,5],enemySpeed:70,bridges:[2],bridgeWidth:150,bridgeAmplitude:25,bridgeSpeed:.9,checkpoints:[0,1,2,3,4,5],tint:'#304b7660',top:'#afcbbb',side:'#618577',trim:'#e1ecd0'},
 {name:'The Gilded Gallery',difficulty:'Expert shelves',tip:'Three narrower moving shelves and fewer flags. Plan each landing before jumping.',widths:[400,320,320,310,320,370],gaps:[340,155,340,155,340],heights:[570,510,450,510,450,510],chase:1.6,enemyShelves:[1,2,3,4,5],enemySpeed:90,bridges:[0,2,4],bridgeWidth:110,bridgeAmplitude:40,bridgeSpeed:1.4,checkpoints:[0,2,4],tint:'#97622945',top:'#e9c48a',side:'#a67d4d',trim:'#fff0b9'},
 {name:'The Starlight Treasury',difficulty:'Final challenge',tip:'Five fast moving shelves, the quickest waxlings, and only two safe flags. Time every jump!',widths:[390,310,300,300,310,360],gaps:[360,340,360,340,360],heights:[570,510,450,510,450,510],chase:1.7,enemyShelves:[1,2,3,4,5],enemySpeed:105,bridges:[0,1,2,3,4],bridgeWidth:120,bridgeAmplitude:40,bridgeSpeed:1.65,checkpoints:[0,3],tint:'#48467b65',top:'#c6c2e4',side:'#81749e',trim:'#fff1db'}
];
export function buildLevel(index){
 const config=LEVELS[index],platforms=[],shelves=[],enemies=[];let x=40;
 config.widths.forEach((w,i)=>{
  const p={id:'shelf-'+i,index:i,x,baseX:x,y:config.heights[i],w,dx:0,moving:false,checkpoint:config.checkpoints.includes(i)};platforms.push(p);shelves.push(p);
  if(config.enemyShelves.includes(i))enemies.push({id:i,x:x+w*.5,home:x+w*.5,y:p.y-23,left:x+w*.5-35,right:x+w*.5+35,dir:i%2?1:-1,dead:false});
  if(config.bridges.includes(i)){const bx=x+w+(config.gaps[i]-(config.bridgeWidth||120))/2;platforms.push({id:'bridge-'+i,index:i,x:bx,baseX:bx,y:(config.heights[i]+config.heights[i+1])/2,w:config.bridgeWidth||120,dx:0,moving:true,phase:i*.8,checkpoint:false})}
  x+=w+(config.gaps[i]||0);
 });
 return {platforms,shelves,enemies,width:x+80,goal:{x:shelves[5].x+shelves[5].w-38,y:shelves[5].y}};
}
