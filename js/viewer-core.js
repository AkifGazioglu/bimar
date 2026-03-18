/* ═══════════════════════════════════════════
   BIM-AR Viewer Core — Three.js Engine
   viewer-core.js
═══════════════════════════════════════════ */

const startTime = performance.now();

// ─────────────────────────────────────
// SCENE SETUP
// ─────────────────────────────────────
const scene    = new THREE.Scene();
scene.background = new THREE.Color(0x080c10);
scene.fog        = new THREE.Fog(0x080c10, 35, 80);

const camera = new THREE.PerspectiveCamera(44, innerWidth / innerHeight, 0.1, 200);
camera.position.set(16, 11, 16);
camera.lookAt(0, 2, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('canvas-wrap').appendChild(renderer.domElement);

// ─────────────────────────────────────
// LIGHTS
// ─────────────────────────────────────
scene.add(new THREE.AmbientLight(0x1a2a3a, 1.8));

const sun = new THREE.DirectionalLight(0x3dffc0, 0.5);
sun.position.set(12, 22, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun);

const fillA = new THREE.PointLight(0x3d9fff, 1.2, 28);
fillA.position.set(-6, 10, -6);
scene.add(fillA);

const fillB = new THREE.PointLight(0xffd93d, 0.7, 18);
fillB.position.set(6, 3, 6);
scene.add(fillB);

// ─────────────────────────────────────
// GRID
// ─────────────────────────────────────
scene.add(new THREE.GridHelper(50, 50, 0x141e24, 0x0e161c));

// ─────────────────────────────────────
// MATERIALS
// ─────────────────────────────────────
const M = {
  wall:     () => new THREE.MeshPhongMaterial({ color:0x1c2836, transparent:true, opacity:0.6, side:THREE.DoubleSide, depthWrite:false }),
  floor:    () => new THREE.MeshPhongMaterial({ color:0x111c28 }),
  column:   () => new THREE.MeshPhongMaterial({ color:0x4a5c6a }),
  beam:     () => new THREE.MeshPhongMaterial({ color:0x3c4e5c }),
  slab:     () => new THREE.MeshPhongMaterial({ color:0x141e2c }),
  electric: () => new THREE.MeshPhongMaterial({ color:0x3d9fff, emissive:0x1a3a77, emissiveIntensity:0.45 }),
  water:    () => new THREE.MeshPhongMaterial({ color:0x3dffc0, emissive:0x0a4437, emissiveIntensity:0.4  }),
  hvac:     () => new THREE.MeshPhongMaterial({ color:0xffd93d, emissive:0x443800, emissiveIntensity:0.35 }),
  sensor:   () => new THREE.MeshPhongMaterial({ color:0xff6b3d, emissive:0x551500, emissiveIntensity:0.6  }),
};

// ─────────────────────────────────────
// STATE
// ─────────────────────────────────────
const layerGroups = { structural:[], electric:[], water:[], hvac:[] };
const clickable   = [];
const allFloors   = [];
let wallOpacity   = 0.6;
let sectionHeight = Infinity;
let wireMode      = false;
let explodeMode   = false;
let explodeLerp   = 0;
let explodeTarget = 0;
let currentFloor  = 1;
let totalTris     = 0;

// ─────────────────────────────────────
// BUILDING BUILDER
// ─────────────────────────────────────
function addObj(mesh, layer, meta) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.layer = layer;
  mesh.userData.meta  = meta || null;
  mesh.userData.baseY = mesh.position.y;
  if (layer && layerGroups[layer]) layerGroups[layer].push(mesh);
  if (meta) clickable.push(mesh);
  totalTris += mesh.geometry.index
    ? mesh.geometry.index.count / 3
    : (mesh.geometry.attributes.position?.count || 0) / 3;
  return mesh;
}

function buildFloor(fy) {
  const g = new THREE.Group();
  g.userData.baseY = fy;
  allFloors.push(g);

  // Slab
  const slab = new THREE.Mesh(new THREE.BoxGeometry(14, 0.22, 11), M.slab());
  slab.position.set(0, fy, 0);
  g.add(addObj(slab, 'structural'));

  // Columns 4 corners + 2 center
  [[-5.5,-4.5],[5.5,-4.5],[-5.5,4.5],[5.5,4.5],[0,-4.5],[0,4.5]].forEach(([cx,cz],i) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.45,3.3,0.45), M.column());
    col.position.set(cx, fy+1.65, cz);
    g.add(addObj(col, 'structural', {
      label:'Betonarme Kolon', badge:'YAPI', badgeColor:'var(--layer-structural)',
      rows:[
        ['Kolon no', `K-${i+1}`], ['Kesit', '45×45 cm'],
        ['Beton sınıfı', 'C30/37'], ['Donatı', '8Ø16 + etriye Ø8/15'],
        ['Kat yüksekliği', '3.30 m'], ['Montaj', '2019-03-15'], ['Durum','Normal','ok']
      ]
    }));
  });

  // Beams X-dir
  [[-4.5],[-4.5],[4.5],[4.5],[0],[0]].forEach((_,i) => {}); // placeholder
  [
    {x:0,z:-4.5,len:11,axis:'z'},{x:0,z:4.5,len:11,axis:'z'},
    {x:-5.5,z:0,len:8,axis:'x'},{x:5.5,z:0,len:8,axis:'x'},
    {x:0,z:0,len:8,axis:'x'}
  ].forEach(({x,z,len,axis},i) => {
    const bw = axis==='x'?len:0.3, bd = axis==='z'?len:0.3;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(bw,0.5,bd), M.beam());
    beam.position.set(x, fy+3.05, z);
    g.add(addObj(beam, 'structural', {
      label:'Betonarme Kiriş', badge:'YAPI', badgeColor:'var(--layer-structural)',
      rows:[
        ['Kiriş no',`KR-${i+1}`],['Kesit','30×50 cm'],
        ['Uzunluk',`${len}.0 m`],['Beton','C25/30'],
        ['Montaj','2019-03-20'],['Durum','Normal','ok']
      ]
    }));
  });

  // Walls (transparent)
  [
    {w:14,h:3.1,d:0.15,x:0,z:-5.6},
    {w:14,h:3.1,d:0.15,x:0,z:5.6},
    {w:0.15,h:3.1,d:11,x:-7,z:0},
    {w:0.15,h:3.1,d:11,x:7,z:0},
    {w:5,h:3.1,d:0.12,x:-3,z:0},
    {w:0.12,h:3.1,d:5,x:1,z:2.5},
  ].forEach(({w,h,d,x,z}) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), M.wall());
    wall.position.set(x, fy+1.55, z);
    wall.userData.isWall = true;
    g.add(addObj(wall, 'structural'));
  });

  // === ELECTRIC ===
  [
    {sx:-6,sz:-3,ex:6,ez:-3,  label:'Ana Elektrik Hattı', wire:'NYY 4×16mm²',   voltage:'380V', amp:'63A'},
    {sx:-5,sz:-3,ex:-5,ez:3.5,label:'Grup Hattı A',       wire:'NYM 3×2.5mm²', voltage:'230V', amp:'20A'},
    {sx:2, sz:-3,ex:2, ez:3.5, label:'Grup Hattı B',       wire:'NYM 3×1.5mm²', voltage:'230V', amp:'16A'},
    {sx:-6,sz:2, ex:6, ez:2,   label:'Aydınlatma Hattı',   wire:'H07V 2×1.5mm²',voltage:'230V', amp:'10A'},
  ].forEach(({sx,sz,ex,ez,label,wire,voltage,amp},i) => {
    const len = Math.sqrt((ex-sx)**2+(ez-sz)**2);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.038,0.038,len,8), M.electric());
    pipe.position.set((sx+ex)/2, fy+2.82, (sz+ez)/2);
    if (Math.abs(ex-sx)>0.1) pipe.rotation.z = Math.PI/2;
    else pipe.rotation.x = Math.PI/2;
    g.add(addObj(pipe, 'electric', {
      label, badge:'ELEKTRİK', badgeColor:'var(--layer-electric)',
      rows:[
        ['Kablo tipi',wire],['Gerilim',voltage],['Akım kapasitesi',amp],
        ['Yalıtım','PVC/PVC'],['Montaj','2019-05-10'],['Durum','Normal','ok']
      ]
    }));

    // Junction box
    const jb = new THREE.Mesh(new THREE.BoxGeometry(0.22,0.22,0.22), M.electric());
    jb.position.set(sx, fy+2.82, sz);
    g.add(addObj(jb, 'electric', {
      label:'Buat — Dağıtım Kutusu', badge:'ELEKTRİK', badgeColor:'var(--layer-electric)',
      rows:[
        ['Tip','EM-80 IP44'],['Bağlantı','4 yollu'],['Derinlik','50mm'],
        ['Montaj','2019-05-12'],['Durum','Normal','ok']
      ]
    }));
  });

  // Fuse box
  const fuse = new THREE.Mesh(new THREE.BoxGeometry(0.5,0.65,0.1), M.electric());
  fuse.position.set(-6.95, fy+1.8, -2);
  g.add(addObj(fuse, 'electric', {
    label:'Sigorta Kutusu (Tablolu)', badge:'ELEKTRİK', badgeColor:'var(--layer-electric)',
    rows:[
      ['Tip','3-fazlı kompakt pano'],['Kapasite','16 devre'],
      ['Ana sigorta','3×63A'],['Kaçak akım','30mA'],
      ['Montaj','2019-05-15'],['Durum','Normal','ok']
    ]
  }));

  // === WATER ===
  [
    {sx:-5,sz:-4,ex:-5,ez:4,r:0.08, label:'Ana Su Borusu',     dia:'DN50',mat:'PPR',  bar:'6'},
    {sx:-5,sz:0, ex:5, ez:0, r:0.06, label:'Dağıtım Borusu',   dia:'DN32',mat:'PPR',  bar:'5'},
    {sx:0, sz:0, ex:0, ez:3.5,r:0.045,label:'Kullanım Suyu',   dia:'DN20',mat:'PPR',  bar:'4'},
    {sx:2, sz:0, ex:2, ez:-3.5,r:0.045,label:'Sıcak Su Hattı', dia:'DN20',mat:'PPR-izoleli',bar:'4'},
    {sx:-5,sz:-4,ex:5, ez:-4,r:0.05, label:'Pis Su Borusu',    dia:'DN110',mat:'PVC', bar:'gravite'},
  ].forEach(({sx,sz,ex,ez,r,label,dia,mat,bar},i) => {
    const len = Math.sqrt((ex-sx)**2+(ez-sz)**2);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,10), M.water());
    pipe.position.set((sx+ex)/2, fy+0.28, (sz+ez)/2);
    if (Math.abs(ex-sx)>0.1) pipe.rotation.z = Math.PI/2;
    else pipe.rotation.x = Math.PI/2;
    g.add(addObj(pipe, 'water', {
      label, badge:'SU TESİSATI', badgeColor:'var(--layer-water)',
      rows:[
        ['Boru çapı',dia],['Malzeme',mat],['Basınç',bar+' bar'],
        ['Yön', (ez-sz)>0?'Kuzey ↑':'Güney ↓'],
        ['Montaj','2019-04-22'],['Sızdırmazlık','Tamam','ok']
      ]
    }));
  });

  // Valves
  [[-5,-4],[-5,0],[0,0],[2,0],[-5,4]].forEach(([vx,vz]) => {
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.12,0.18,8), M.water());
    v.position.set(vx, fy+0.28, vz);
    v.rotation.z = Math.PI/2;
    g.add(addObj(v, 'water', {
      label:'Vana — Küresel DN32', badge:'SU TESİSATI', badgeColor:'var(--layer-water)',
      rows:[
        ['Tip','Küresel vana DN32'],['Basınç sınıfı','PN16'],
        ['Gövde','Pirinç'],['Kol','Kollu kumanda'],
        ['Montaj','2019-04-25'],['Durum','Açık','ok']
      ]
    }));
  });

  // === HVAC ===
  [
    {sx:-6,sz:-2,ex:6,ez:-2, w:0.45,h:0.28, label:'Ana Havalandırma Kanalı', flow:'Tedarik', debi:'1200'},
    {sx:-6,sz:2, ex:6,ez:2,  w:0.35,h:0.22, label:'Egzoz Kanalı',            flow:'Egzoz',   debi:'800'},
    {sx:-3,sz:-2,ex:-3,ez:2, w:0.28,h:0.20, label:'Oda Dağıtım Kanalı A',   flow:'Tedarik', debi:'400'},
    {sx:3, sz:-2,ex:3, ez:2, w:0.28,h:0.20, label:'Oda Dağıtım Kanalı B',   flow:'Egzoz',   debi:'400'},
  ].forEach(({sx,sz,ex,ez,w,h,label,flow,debi},i) => {
    const lx = Math.abs(ex-sx), lz = Math.abs(ez-sz);
    const duct = new THREE.Mesh(new THREE.BoxGeometry(lx||w, h, lz||w), M.hvac());
    duct.position.set((sx+ex)/2, fy+2.42, (sz+ez)/2);
    g.add(addObj(duct, 'hvac', {
      label, badge:'HVAC', badgeColor:'var(--layer-hvac)',
      rows:[
        ['Kanal tipi','Galvanizli çelik'],
        ['Boyut',`${Math.round(w*100)}×${Math.round(h*100)} cm`],
        ['Hava akışı',flow],['Debi',`${debi} m³/h`],
        ['Filtre','G4 + F7','ok'],['Montaj','2019-06-01']
      ]
    }));
  });

  // IoT sensors (orange dots)
  [[-5,2.8,-3],[5,2.8,0],[0,2.8,3],[-3,0.3,0]].forEach(([sx,sy,sz],i) => {
    const sens = new THREE.Mesh(new THREE.SphereGeometry(0.09,8,8), M.sensor());
    sens.position.set(sx, fy+sy, sz);
    g.add(addObj(sens, 'electric', {
      label:`IoT Sensör #${i+1}`, badge:'SENSÖR', badgeColor:'var(--layer-sensor)',
      rows:[
        ['Tip',['Nem+Sıcaklık','Hareket','CO₂','Su Kaçağı'][i]],
        ['Protokol','Zigbee 3.0'],['Güç','3.6V AA'],
        ['Son okuma','2 dk önce'],['Durum','Normal','ok']
      ]
    }));
  });

  return g;
}

// Build 4 floors
const FLOOR_Y = [0, 3.3, 6.6, 9.9];
FLOOR_Y.forEach(y => scene.add(buildFloor(y)));

// Stats
document.getElementById('stat-objects').textContent = clickable.length;
document.getElementById('stat-tris').textContent = Math.round(totalTris).toLocaleString('tr');
document.getElementById('stat-load').textContent = Math.round(performance.now() - startTime) + ' ms';

// ─────────────────────────────────────
// MINIMAP RENDERER
// ─────────────────────────────────────
const mmRenderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
mmRenderer.setSize(90, 90);
mmRenderer.setPixelRatio(1);
document.getElementById('minimap').appendChild(mmRenderer.domElement);

const mmCamera = new THREE.OrthographicCamera(-10,10,10,-10,0.1,100);
mmCamera.position.set(0, 30, 0);
mmCamera.lookAt(0, 0, 0);

// ─────────────────────────────────────
// CAMERA ORBIT
// ─────────────────────────────────────
let sph = { theta: Math.PI/4, phi: 0.72, r: 24 };
let sphT = { ...sph };
let dragging = false;
let prevM = {x:0,y:0};

function camUpdate() {
  camera.position.set(
    sph.r * Math.sin(sph.phi) * Math.sin(sph.theta),
    sph.r * Math.cos(sph.phi),
    sph.r * Math.sin(sph.phi) * Math.cos(sph.theta)
  );
  camera.lookAt(0, 3, 0);
}
camUpdate();

renderer.domElement.addEventListener('mousedown', e => { dragging=true; prevM={x:e.clientX,y:e.clientY}; });
addEventListener('mouseup', () => { dragging=false; });
addEventListener('mousemove', e => {
  if(!dragging) return;
  sphT.theta -= (e.clientX-prevM.x)*0.005;
  sphT.phi = Math.max(0.15, Math.min(Math.PI/2.05, sphT.phi+(e.clientY-prevM.y)*0.005));
  prevM={x:e.clientX,y:e.clientY};
});
renderer.domElement.addEventListener('wheel', e => {
  sphT.r = Math.max(5, Math.min(45, sphT.r+e.deltaY*0.025));
}, {passive:true});

// Touch
let pt = null;
renderer.domElement.addEventListener('touchstart', e=>{if(e.touches.length===1)pt={x:e.touches[0].clientX,y:e.touches[0].clientY};});
renderer.domElement.addEventListener('touchmove', e=>{
  if(e.touches.length===1&&pt){
    sphT.theta-=(e.touches[0].clientX-pt.x)*0.005;
    sphT.phi=Math.max(0.15,Math.min(Math.PI/2.05,sphT.phi+(e.touches[0].clientY-pt.y)*0.005));
    pt={x:e.touches[0].clientX,y:e.touches[0].clientY};
  }
});

// ─────────────────────────────────────
// RAYCASTER / INTERACTION
// ─────────────────────────────────────
const rc = new THREE.Raycaster();
const mouse2 = new THREE.Vector2();
let hovered = null;

function updateMouse(e) {
  mouse2.x = (e.clientX/innerWidth)*2-1;
  mouse2.y = -(e.clientY/innerHeight)*2+1;
}

renderer.domElement.addEventListener('mousemove', e => {
  updateMouse(e);
  rc.setFromCamera(mouse2, camera);
  const vis = clickable.filter(o => o.visible);
  const hits = rc.intersectObjects(vis);

  const tip = document.getElementById('tooltip');
  if (hits.length && hits[0].object.userData.meta) {
    const obj = hits[0].object;
    if (obj !== hovered) {
      if (hovered) hovered.material.emissiveIntensity = hovered.userData.baseEmissive || 0.4;
      hovered = obj;
      hovered.userData.baseEmissive = hovered.material.emissiveIntensity || 0;
      hovered.material.emissiveIntensity = (hovered.userData.baseEmissive || 0) + 0.35;
    }
    const m = obj.userData.meta;
    const ti = document.getElementById('tooltip-inner');
    ti.innerHTML = `<div class="t-label" style="margin-bottom:3px">${m.badge||''}</div><div style="font-size:12px">${m.label}</div>`;
    tip.style.cssText = `display:block;left:${e.clientX+14}px;top:${e.clientY-18}px`;
    renderer.domElement.style.cursor = 'pointer';

    const p = hits[0].point;
    document.getElementById('coords').textContent = `X: ${p.x.toFixed(2)} | Y: ${p.y.toFixed(2)} | Z: ${p.z.toFixed(2)}`;
  } else {
    if (hovered) { hovered.material.emissiveIntensity = hovered.userData.baseEmissive||0.4; hovered=null; }
    tip.style.display = 'none';
    renderer.domElement.style.cursor = 'default';
  }
});

renderer.domElement.addEventListener('click', e => {
  updateMouse(e);
  rc.setFromCamera(mouse2, camera);
  const hits = rc.intersectObjects(clickable.filter(o=>o.visible));
  if (hits.length && hits[0].object.userData.meta) {
    showDetail(hits[0].object.userData.meta);
  }
});

function showDetail(meta) {
  document.getElementById('detail-empty').style.display = 'none';
  document.getElementById('detail-close').style.display = 'block';
  const dc = document.getElementById('detail-content');
  dc.style.display = 'block';

  const rows = meta.rows.map(([k,v,s]) =>
    `<div class="detail-row"><span class="detail-key">${k}</span><span class="detail-val${s?' '+s:''}">${v}</span></div>`
  ).join('');

  dc.innerHTML = `
    <div style="margin-bottom:12px">
      <span class="badge" style="background:${meta.badgeColor}22;color:${meta.badgeColor};border:1px solid ${meta.badgeColor}44;margin-bottom:8px;display:inline-block">${meta.badge}</span>
      <div style="font-family:var(--font-display);font-size:14px;font-weight:700;margin-bottom:2px">${meta.label}</div>
      <div style="font-size:10px;color:var(--text2)">Seçili nesne</div>
    </div>
    <div>${rows}</div>
  `;
}

function clearDetail() {
  document.getElementById('detail-empty').style.display = 'block';
  document.getElementById('detail-content').style.display = 'none';
  document.getElementById('detail-close').style.display = 'none';
}

// ─────────────────────────────────────
// LAYER CONTROLS
// ─────────────────────────────────────
const layerOn = { structural:true, electric:true, water:true, hvac:true };

function toggleLayer(name) {
  layerOn[name] = !layerOn[name];
  layerGroups[name].forEach(o => o.visible = layerOn[name]);
  document.getElementById(`li-${name}`)?.classList.toggle('on', layerOn[name]);
  document.getElementById(`tg-${name}`)?.classList.toggle('on', layerOn[name]);
  // mobile
  document.getElementById(`mli-${name}`)?.classList.toggle('on', layerOn[name]);
}

let allOn = true;
function toggleAllLayers() {
  allOn = !allOn;
  ['structural','electric','water','hvac'].forEach(n => {
    layerOn[n] = allOn;
    layerGroups[n].forEach(o => o.visible = allOn);
    document.getElementById(`li-${n}`)?.classList.toggle('on', allOn);
    document.getElementById(`tg-${n}`)?.classList.toggle('on', allOn);
  });
  document.getElementById('all-layers-btn').textContent = allOn ? 'Hepsini Kapat' : 'Hepsini Aç';
}

// ─────────────────────────────────────
// OPACITY / SECTION
// ─────────────────────────────────────
function setOpacity(v) {
  wallOpacity = v/100;
  document.getElementById('opacity-val').textContent = v+'%';
  layerGroups.structural.forEach(o => {
    if (o.userData.isWall) o.material.opacity = wallOpacity;
  });
}

function setSectionHeight(v) {
  const pct = v/100;
  document.getElementById('section-val').textContent = v+'%';
  const maxH = FLOOR_Y[FLOOR_Y.length-1] + 3.3;
  sectionHeight = pct * maxH;
  scene.traverse(obj => {
    if (obj.isMesh && obj.userData.layer) {
      obj.visible = layerOn[obj.userData.layer] && obj.position.y <= sectionHeight;
    }
  });
}

// ─────────────────────────────────────
// WIREFRAME
// ─────────────────────────────────────
function toggleWire() {
  wireMode = !wireMode;
  document.getElementById('btn-wire').classList.toggle('active', wireMode);
  scene.traverse(o => { if(o.isMesh&&o.material) o.material.wireframe=wireMode; });
}

// ─────────────────────────────────────
// EXPLODE
// ─────────────────────────────────────
function toggleExplode() {
  explodeMode = !explodeMode;
  explodeTarget = explodeMode ? 1 : 0;
  document.getElementById('btn-explode').classList.toggle('active', explodeMode);
}

// ─────────────────────────────────────
// SECTION VIEW
// ─────────────────────────────────────
let sectionView = false;
function toggleSection() {
  sectionView = !sectionView;
  document.getElementById('btn-section').classList.toggle('active', sectionView);
  if (sectionView) {
    const sl = document.getElementById('section-slider');
    sl.value = 60; setSectionHeight(60);
  } else {
    const sl = document.getElementById('section-slider');
    sl.value = 100; setSectionHeight(100);
  }
}

// ─────────────────────────────────────
// VIEWS
// ─────────────────────────────────────
function setView(v) {
  ['3d','section','top','front'].forEach(id => document.getElementById(`vb-${id}`)?.classList.toggle('active',id===v));
  if (v==='top')     { sphT.phi=0.08;  sphT.r=30; }
  else if(v==='front'){sphT.theta=0;   sphT.phi=Math.PI/2.4; sphT.r=22; }
  else if(v==='section'){sphT.theta=Math.PI/2; sphT.phi=Math.PI/3; sphT.r=20; toggleSection(); }
  else               { sphT.theta=Math.PI/4; sphT.phi=0.72; sphT.r=24; }
}

function resetCamera() {
  sphT.theta=Math.PI/4; sphT.phi=0.72; sphT.r=24;
}

// ─────────────────────────────────────
// FLOOR SELECTOR
// ─────────────────────────────────────
function setFloor(idx) {
  currentFloor = idx;
  document.querySelectorAll('.floor-btn').forEach((b,i) => b.classList.toggle('active',(3-i)===idx));
  document.getElementById('stat-floor').textContent = idx===0?'Zemin':`K${idx}`;
  allFloors.forEach((fg,i) => {
    const visible = i === idx || explodeMode;
    fg.traverse(o => { if(o.isMesh) o.visible = visible && (layerOn[o.userData.layer]??true); });
    // always show all in explode
    if (explodeMode) fg.traverse(o => { if(o.isMesh) o.visible = (layerOn[o.userData.layer]??true); });
  });
}

// ─────────────────────────────────────
// SEARCH
// ─────────────────────────────────────
const searchIndex = clickable.map(o => ({
  obj: o,
  name: o.userData.meta?.label||'',
  badge: o.userData.meta?.badge||'',
  color: o.userData.meta?.badgeColor||'var(--text2)',
}));

function doSearch(q) {
  const el = document.getElementById('search-results');
  if (!q.trim()) { el.classList.remove('open'); return; }
  const results = searchIndex.filter(s =>
    s.name.toLowerCase().includes(q.toLowerCase()) ||
    s.badge.toLowerCase().includes(q.toLowerCase())
  ).slice(0, 6);

  if (!results.length) { el.innerHTML='<div class="sr-item" style="color:var(--text3)">Sonuç yok</div>'; el.classList.add('open'); return; }
  el.innerHTML = results.map((r,i) => `
    <div class="sr-item" onclick="focusObj(${i})">
      <div class="sr-icon" style="background:${r.color}"></div>
      <div>
        <div style="font-size:11px">${r.name}</div>
        <div style="font-size:9px;color:var(--text2)">${r.badge}</div>
      </div>
    </div>
  `).join('');
  el.classList.add('open');

  // store results for focusObj
  el._results = results;
}

function focusObj(i) {
  const sr = document.getElementById('search-results');
  const r = sr._results?.[i];
  if (!r) return;
  showDetail(r.obj.userData.meta);
  // Fly camera to object
  const p = r.obj.position;
  sphT.theta = Math.atan2(p.x, p.z) + 0.4;
  sphT.phi = 0.9; sphT.r = 12;
  sr.classList.remove('open');
  document.getElementById('search-input').value = '';
}

document.addEventListener('click', e => {
  if (!document.getElementById('search-wrap').contains(e.target)) {
    document.getElementById('search-results').classList.remove('open');
  }
});

// ─────────────────────────────────────
// IoT LIVE SIMULATION
// ─────────────────────────────────────
const iotSensors = [
  { id:'S-001', name:'Giriş Nem/Sıcaklık', val:()=>({temp:(21+Math.random()).toFixed(1)+'°C', hum:Math.round(45+Math.random()*10)+'%'}), type:'climate' },
  { id:'S-002', name:'Sigorta Kutusu', val:()=>({load:Math.round(60+Math.random()*20)+'%', status:'Normal'}), type:'electric' },
  { id:'S-003', name:'Ana Su Borusu', val:()=>({press:(4.5+Math.random()*0.5).toFixed(2)+' bar', flow:'OK'}), type:'water' },
  { id:'S-004', name:'Havalandırma', val:()=>({co2:Math.round(650+Math.random()*100)+' ppm', fan:'Aktif'}), type:'hvac' },
];

function renderIoT() {
  const el = document.getElementById('iot-list');
  el.innerHTML = iotSensors.map(s => {
    const v = s.val();
    const entries = Object.entries(v);
    const colorMap = {climate:'var(--layer-water)',electric:'var(--layer-electric)',water:'var(--accent)',hvac:'var(--layer-hvac)'};
    return `
    <div style="padding:8px;background:var(--surface2);border-radius:8px;border:1px solid var(--border);margin-bottom:6px">
      <div style="display:flex;justify-content:space-between;margin-bottom:4px">
        <span style="font-size:10px;color:${colorMap[s.type]};letter-spacing:0.06em">${s.id}</span>
        <div class="status-dot live" style="margin-top:3px"></div>
      </div>
      <div style="font-size:11px;color:var(--text);margin-bottom:5px">${s.name}</div>
      ${entries.map(([k,v2])=>`
        <div style="display:flex;justify-content:space-between;font-size:10px">
          <span style="color:var(--text2)">${k}</span>
          <span style="color:var(--text)">${v2}</span>
        </div>
      `).join('')}
    </div>`;
  }).join('');
}
renderIoT();
setInterval(renderIoT, 3000);

// ─────────────────────────────────────
// MOBILE LAYER DRAWER
// ─────────────────────────────────────
const mlLayers = [
  {name:'structural',label:'Yapısal',color:'var(--layer-structural)'},
  {name:'electric',  label:'Elektrik',color:'var(--layer-electric)'},
  {name:'water',     label:'Su',       color:'var(--layer-water)'},
  {name:'hvac',      label:'HVAC',     color:'var(--layer-hvac)'},
];
document.getElementById('mobile-layers').innerHTML = mlLayers.map(l=>`
  <div class="layer-item on" id="mli-${l.name}" onclick="toggleLayer('${l.name}')">
    <div class="layer-dot" style="background:${l.color};color:${l.color}"></div>
    <span class="layer-name">${l.label}</span>
    <button class="toggle on"></button>
  </div>
`).join('');

// ─────────────────────────────────────
// ANIMATE
// ─────────────────────────────────────
const clock = new THREE.Clock();
let fps = 60; let frameCount = 0; let fpsTimer = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  const t  = clock.getElapsedTime();

  // FPS
  frameCount++; fpsTimer += dt;
  if (fpsTimer >= 1) {
    fps = Math.round(frameCount / fpsTimer);
    document.getElementById('stat-fps').textContent = fps + ' fps';
    frameCount = 0; fpsTimer = 0;
  }

  // Smooth camera
  sph.theta += (sphT.theta - sph.theta) * 0.08;
  sph.phi   += (sphT.phi   - sph.phi)   * 0.08;
  sph.r     += (sphT.r     - sph.r)     * 0.08;
  camUpdate();

  // Explode floors
  explodeLerp += (explodeTarget - explodeLerp) * 0.06;
  allFloors.forEach((fg,i) => { fg.position.y = explodeLerp * i * 1.8; });

  // Pulse emissive
  if (layerOn.electric) {
    layerGroups.electric.forEach((o,i) => {
      if (o.material.emissive) o.material.emissiveIntensity = 0.35 + 0.15*Math.sin(t*2.2+i*0.6);
    });
  }
  if (layerOn.water) {
    layerGroups.water.forEach((o,i) => {
      if (o.material.emissive) o.material.emissiveIntensity = 0.3 + 0.1*Math.sin(t*1.5+i*0.8);
    });
  }

  // Floating point lights
  fillA.position.x = -6 + Math.sin(t*0.28)*2;
  fillA.position.z = -6 + Math.cos(t*0.28)*2;

  renderer.render(scene, camera);
  mmRenderer.render(scene, mmCamera);
}
animate();

// Resize
addEventListener('resize', () => {
  camera.aspect = innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// Notification helper (used by modules.js)
window.notify = function(msg, type='success') {
  const el = document.createElement('div');
  el.className = `notif-item ${type}`;
  el.textContent = msg;
  document.getElementById('notif').appendChild(el);
  setTimeout(() => el.remove(), 3500);
};

// Scanline on load
setTimeout(() => {
  const sl = document.getElementById('scanline');
  sl.classList.add('run');
  sl.addEventListener('animationend', () => sl.classList.remove('run'), {once:true});
  notify('Sahne yüklendi — ' + clickable.length + ' nesne');
}, 400);
