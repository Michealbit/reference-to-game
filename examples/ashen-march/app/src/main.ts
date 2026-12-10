import './style.css';
import * as THREE from 'three';

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9eb6a2);
scene.fog = new THREE.Fog(0x9eb6a2, 38, 115);
const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.1, 300);

scene.add(new THREE.HemisphereLight(0xdde9d5, 0x4b4935, 2.1));
const sun = new THREE.DirectionalLight(0xffefc8, 2.8);
sun.position.set(-35, 55, 25); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = sun.shadow.camera.bottom = -60; sun.shadow.camera.right = sun.shadow.camera.top = 60;
scene.add(sun);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), new THREE.MeshStandardMaterial({ color: 0x63784f, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

// Roads, fields and a restrained medieval borderland palette.
for (let i = 0; i < 5; i++) {
  const road = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 180), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x85805d : 0x9a9067, roughness: 1 }));
  road.rotation.x = -Math.PI / 2; road.position.set(-55 + i * 28, 0.008, 0); road.position.x += Math.sin(i) * 5; road.receiveShadow = true; scene.add(road);
}

function makeFort(x: number, z: number, faction: 'ember' | 'oak') {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: faction === 'oak' ? 0x9d9276 : 0x826d63, roughness: 0.9 });
  for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
    if (Math.abs(ix) === 1 && Math.abs(iz) === 1) continue;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.1, 7, 8), stone);
    tower.position.set(ix * 10, 3.5, iz * 10); tower.castShadow = tower.receiveShadow = true; g.add(tower);
  }
  const hall = new THREE.Mesh(new THREE.BoxGeometry(11, 6, 8), stone); hall.position.y = 3; hall.castShadow = true; g.add(hall);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(8, 4, 4), new THREE.MeshStandardMaterial({ color: 0x3b3b32, roughness: 1 }));
  roof.position.y = 8; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
  g.position.set(x, 0, z); scene.add(g);
  return g;
}
makeFort(-48, -50, 'oak');
const emberFort = makeFort(48, 48, 'ember');

const trees: THREE.Mesh[] = [];
for (let i = 0; i < 85; i++) {
  const x = (Math.random() - .5) * 150, z = (Math.random() - .5) * 150;
  if (Math.hypot(x + 48, z + 50) < 18 || Math.hypot(x - 48, z - 48) < 18) continue;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.18, .28, 2.2, 5), new THREE.MeshStandardMaterial({ color: 0x514433 }));
  trunk.position.set(x, 1.1, z); trunk.castShadow = true;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(1.8 + Math.random() * .7, 4 + Math.random() * 2, 7), new THREE.MeshStandardMaterial({ color: i % 3 ? 0x40573a : 0x52683f }));
  crown.position.set(x, 4.2, z); crown.castShadow = true;
  scene.add(trunk, crown); trees.push(crown);
}

// Faction banners and a movable rally marker.
function banner(color: number, x: number, z: number) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,8,6), new THREE.MeshStandardMaterial({color:0x4b3525})); pole.position.y=4;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(3.5,2.2), new THREE.MeshStandardMaterial({color,side:THREE.DoubleSide})); cloth.position.set(1.75,6.2,0);
  g.add(pole, cloth); g.position.set(x,0,z); scene.add(g); return g;
}
const oakBanner = banner(0x5b8171,-48,-50); banner(0x9d4b3d,48,48);

interface Fighter {
  root: THREE.Group; faction: 'oak'|'ember'; hp: number; speed: number; cooldown: number;
  kind:'sword'|'spear'|'horse'; target?: Fighter; alive:boolean;
}
const fighters: Fighter[] = [];
const oakMat = new THREE.MeshStandardMaterial({color:0x769188,roughness:.8});
const emberMat = new THREE.MeshStandardMaterial({color:0x9d4b3d,roughness:.8});

function createFighter(faction:'oak'|'ember', kind:'sword'|'spear'|'horse', x:number,z:number, player=false) {
  const g = new THREE.Group();
  const mat = faction==='oak' ? oakMat : emberMat;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.42,.9,4,8),mat); body.position.y=1.15; body.castShadow=true; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.28,8,6),new THREE.MeshStandardMaterial({color:0xd1b28c})); head.position.y=2.05; head.castShadow=true; g.add(head);
  if(kind==='horse') {
    const horse = new THREE.Mesh(new THREE.CapsuleGeometry(.55,1.5,4,8),new THREE.MeshStandardMaterial({color:faction==='oak'?0x4a4135:0x5c362d})); horse.position.set(0,.72,-.2); horse.rotation.x=Math.PI/2; horse.castShadow=true; g.add(horse);
  }
  const weapon = new THREE.Mesh(new THREE.BoxGeometry(.08,kind==='spear'?2.2:1.2,.08),new THREE.MeshStandardMaterial({color:0xd0d0b8,metalness:.5,roughness:.35})); weapon.position.set(.55,1.2,0.1); weapon.rotation.z=-.18; weapon.castShadow=true; g.add(weapon);
  if(player){const plume=new THREE.Mesh(new THREE.ConeGeometry(.22,.8,5),new THREE.MeshStandardMaterial({color:0xe1c765})); plume.position.set(0,2.55,0); g.add(plume)}
  g.position.set(x,kind==='horse'?.55:0,z); scene.add(g);
  const f:Fighter={root:g,faction,hp:kind==='horse'?5:3,speed:kind==='horse'?7:4.8,cooldown:Math.random(),kind,alive:true}; fighters.push(f); return f;
}

let player!:Fighter;
function resetGame(){
  for(const f of fighters) scene.remove(f.root); fighters.length=0;
  player=createFighter('oak','horse',-48,-42,true);
  for(let i=0;i<12;i++){const a=i/12*Math.PI*2;createFighter('oak',i%4===0?'spear':'sword',-48+Math.cos(a)*8,-42+Math.sin(a)*8)}
  for(let i=0;i<20;i++){const a=i/20*Math.PI*2,r=7+Math.random()*8;createFighter('ember',i%5===0?'horse':'sword',48+Math.cos(a)*r,48+Math.sin(a)*r)}
  renown=0; updateHUD();
}
let renown=0, started=false, ended=false, order:'follow'|'hold'|'charge'='follow';

const keys=new Set<string>();
let aim=0, strikeT=0;
addEventListener('keydown',e=>{keys.add(e.code);if(e.code==='KeyQ')recruit();if(e.code==='KeyR')rally();if(e.code==='Digit1')setOrder('follow');if(e.code==='Digit2')setOrder('hold');if(e.code==='Digit3')setOrder('charge');if(e.code==='KeyF'||e.code==='Space')strike();});
addEventListener('keyup',e=>keys.delete(e.code));
canvas.addEventListener('pointerdown',e=>{if(started&&!ended&&e.button===0)strike()});
canvas.addEventListener('mousemove',e=>{const rx=e.clientX/innerWidth-.5; aim += rx*.0025*(e.movementX?1:0)});

function setOrder(o:'follow'|'hold'|'charge'){order=o;notice(o==='follow?'Warband follows':o==='hold'?'Warband holds position':'Warband charges');}
function notice(text:string){const n=document.querySelector('#notice')!;n.textContent=text;n.classList.add('show');clearTimeout((notice as any).timer);(notice as any).timer=setTimeout(()=>n.classList.remove('show'),1800)}

function recruit(){
  if(!started||ended||renown<5||player.root.position.distanceTo(oakBanner.position)>9)return notice('Recruit at the Oak banner (needs 5 renown)');
  renown-=5;createFighter('oak',renown%3?'sword':'spear',player.root.position.x+(Math.random()-.5)*4,player.root.position.z+(Math.random()-.5)*4);notice('A new shield joins');updateHUD();
}
function rally(){for(const f of fighters)if(f.faction==='oak'&&f!==player){f.root.position.lerp(player.root.position,.15)}notice('Rally!')}

let rallyRing: THREE.Mesh|null=null;
function strike(){if(strikeT>0)return;strikeT=.65;
  for(const f of fighters){if(f.faction==='ember'&&f.alive&&f.root.position.distanceTo(player.root.position)<3.8){f.hp-=2;if(f.hp<=0)defeat(f)}}
}

function defeat(f:Fighter){f.alive=false;scene.remove(f.root);if(f.faction==='ember')renown+=2;else renown=Math.max(0,renown-1);updateHUD()}

function distance(a:THREE.Object3D,b:THREE.Object3D){return a.position.distanceTo(b.position)}

function updateHUD(){
  document.querySelector('#renown')!.textContent=String(renown);
  const living=fighters.filter(f=>f.faction==='oak'&&f.alive).length;
  document.querySelector('#troops')!.textContent=String(living);
  const emb=fighters.filter(f=>f.faction==='ember'&&f.alive).length;
  document.querySelector('#troopList')!.innerHTML=`<div><i class="dot oak"></i><span>Company</span><b>${living}</b></div><div><i class="dot ember"></i><span>Ember Banner</span><b>${emb}</b></div>`;
  if(living>12)document.querySelector('#rank')!.textContent='Border company';
}

function frame(dt:number){
  if(started&&!ended){
    strikeT=Math.max(0,strikeT-dt);
    const forward=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0);
    const side=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0);
    if(forward||side){
      const d=new THREE.Vector3(side,0,-forward).applyAxisAngle(new THREE.Vector3(0,1,0),aim).normalize();
      player.root.position.addScaledVector(d,player.speed*dt*(forward<0?.55:1));
    }
    player.root.rotation.y=aim;

    for(const f of fighters){
      if(!f.alive||f===player)continue;
      let closest:Fighter|undefined;
      let best=Infinity;
      for(const g of fighters){if(!g.alive||g===f||g.faction===f.faction)continue;const d=distance(f.root,g.root);if(d<best){best=d;closest=g}}
      let moveTarget:THREE.Vector3|undefined;
      if(f.faction==='oak'){
        if(order==='hold')moveTarget=undefined;
        else if(order==='charge'||closest&&best<14)moveTarget=closest?.root.position;
        else moveTarget=player.root.position;
      }else {
        moveTarget=closest?.root.position;
      }
      if(moveTarget&&best>1.25){const dir=moveTarget.clone().sub(f.root.position).setY(0).normalize();f.root.position.addScaledVector(dir,f.speed*.72*dt);f.root.rotation.y=Math.atan2(dir.x,dir.z)}
      f.cooldown-=dt;
      if(closest&&best<1.55&&f.cooldown<=0){closest.hp-=Math.random()<.35?1:0;if(closest.hp<=0)defeat(closest);f.cooldown=1.1+Math.random()*.7}
    }
    player.root.position.x=THREE.MathUtils.clamp(player.root.position.x,-82,82);player.root.position.z=THREE.MathUtils.clamp(player.root.position.z,-82,82);

    const emberAlive=fighters.filter(f=>f.faction==='ember'&&f.alive).length;
    if(emberAlive===0)finish(true);
    if(!player.alive)finish(false);
    if(fighters.filter(f=>f.faction==='oak'&&f.alive).length===0)finish(false);

    const behind=new THREE.Vector3(0,10,14).applyAxisAngle(new THREE.Vector3(0,1,0),aim);camera.position.lerp(player.root.position.clone().add(behind),.08);camera.lookAt(player.root.position.clone().add(new THREE.Vector3(0,1.5,0)));
    const degrees=(((-aim*180/Math.PI)%360)+360)%360;const dirs=['N','NE','E','SE','S','SW','W','NW'];document.querySelector('#heading')!.textContent=dirs[Math.round(degrees/45)%8];
  }
}

function finish(win:boolean){ended=true;document.querySelector('#hud')!.classList.add('hidden');const over=document.querySelector('#gameover')!;over.classList.remove('hidden');document.querySelector('#resultEyebrow')!.textContent=win?'Border secured':'Warband broken';document.querySelector('#resultTitle')!.textContent=win?'VICTORY':'DEFEAT';document.querySelector('#resultText')!.textContent=win?'The Ember Banner has broken. The border road is open again.':'You were overwhelmed beyond the old oak road.'}

let last=performance.now();
function loop(now:number){const dt=Math.min((now-last)/1000,.05);last=now;frame(dt);renderer.render(scene,camera);requestAnimationFrame(loop)}
requestAnimationFrame(loop);

resetGame();
const camPos=new THREE.Vector3(-42,16,-30);camera.position.copy(camPos);camera.lookAt(-48,-42);

document.querySelector('#play')!.addEventListener('click',()=>{started=true;document.querySelector('#start')!.classList.add('hidden');document.querySelector('#hud')!.classList.remove('hidden');notice('Ride to the Ember Banner')});
document.querySelector('#again')!.addEventListener('click',()=>location.reload());
document.querySelectorAll<HTMLButtonElement>('[data-order]').forEach(b=>b.addEventListener('click',()=>setOrder(b.dataset.order as any)));
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
