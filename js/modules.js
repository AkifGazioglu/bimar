/* ═══════════════════════════════════════════
   BIM-AR Module System
   modules.js — Plugin architecture
═══════════════════════════════════════════ */

// ─────────────────────────────────────
// MODULE REGISTRY
// ─────────────────────────────────────
const MODULE_REGISTRY = [
  {
    id: 'iot-live',
    name: 'IoT Canlı İzleme',
    desc: 'Sensör verilerini gerçek zamanlı izle',
    icon: '📡',
    status: 'active',  // active | available | locked | soon
    version: '1.2.0',
    author: 'BIM-AR Core',
    color: 'var(--layer-sensor)',
    onActivate() {
      document.getElementById('iot-panel').style.display = 'block';
      notify('IoT modülü aktif edildi', 'success');
    },
    onDeactivate() {
      document.getElementById('iot-panel').style.display = 'none';
    }
  },
  {
    id: 'ar-mode',
    name: 'AR Modu (WebXR)',
    desc: 'Telefon kamerası ile artırılmış gerçeklik',
    icon: '👁',
    status: 'available',
    version: '0.9.1',
    author: 'BIM-AR Core',
    color: 'var(--accent)',
    onActivate() {
      if (!navigator.xr) { notify('Bu tarayıcı WebXR desteklemiyor', 'warn'); return; }
      notify('AR modu başlatılıyor...', 'success');
      startARMode();
    },
    onDeactivate() { stopARMode(); }
  },
  {
    id: 'ai-fault',
    name: 'AI Arıza Analizi',
    desc: 'Yapay zeka ile tesisat hatası tahmini',
    icon: '🤖',
    status: 'available',
    version: '1.0.0',
    author: 'BIM-AR AI',
    color: 'var(--blue)',
    onActivate() {
      showAIPanel();
      notify('AI Arıza modülü yüklendi', 'success');
    },
    onDeactivate() {
      closeAIPanel();
    }
  },
  {
    id: 'navigation',
    name: 'Akıllı Navigasyon',
    desc: 'Bina içi yol tarifi ve yönlendirme',
    icon: '🧭',
    status: 'available',
    version: '1.1.0',
    author: 'BIM-AR Core',
    color: 'var(--yellow)',
    onActivate() {
      showNavPanel();
      notify('Navigasyon modülü aktif', 'success');
    },
    onDeactivate() { closeNavPanel(); }
  },
  {
    id: 'measure',
    name: 'Ölçüm Aracı',
    desc: 'İki nokta arasındaki mesafeyi ölç',
    icon: '📐',
    status: 'available',
    version: '1.0.2',
    author: 'BIM-AR Core',
    color: 'var(--layer-structural)',
    onActivate() {
      notify('Ölçüm modu: Sahnede iki noktaya tıklayın', 'success');
      enableMeasure();
    },
    onDeactivate() { disableMeasure(); }
  },
  {
    id: 'compare',
    name: 'Versiyon Karşılaştır',
    desc: 'Eski ve yeni model farklarını göster',
    icon: '⊟',
    status: 'available',
    version: '1.0.0',
    author: 'BIM-AR Core',
    color: 'var(--orange)',
    onActivate() { showComparePanel(); notify('Karşılaştırma modu açıldı', 'success'); },
    onDeactivate() { closeComparePanel(); }
  },
  {
    id: 'energy',
    name: 'Enerji Analizi',
    desc: 'Elektrik tüketimi ısı haritası',
    icon: '⚡',
    status: 'soon',
    version: '—',
    author: 'BIM-AR AI',
    color: 'var(--yellow)',
    onActivate() { notify('Çok yakında!', 'warn'); },
    onDeactivate(){}
  },
  {
    id: '3d-tiles',
    name: 'Şehir Entegrasyonu',
    desc: 'Google 3D Tiles ile şehir haritası',
    icon: '🏙',
    status: 'locked',
    version: '—',
    author: 'BIM-AR Pro',
    color: 'var(--text3)',
    onActivate() { notify('Bu özellik Pro lisans gerektirir', 'warn'); },
    onDeactivate(){}
  },
];

const activeModules = new Set(['iot-live']);

// ─────────────────────────────────────
// MODULE OVERLAY UI
// ─────────────────────────────────────
function openModules() {
  const overlay = document.getElementById('module-overlay');
  overlay.classList.add('open');
  renderModuleGrid();
}

function closeModules() {
  document.getElementById('module-overlay').classList.remove('open');
}

function renderModuleGrid() {
  const grid = document.getElementById('module-grid');
  grid.innerHTML = MODULE_REGISTRY.map(m => {
    const isActive = activeModules.has(m.id);
    const isLocked = m.status === 'locked';
    const isSoon   = m.status === 'soon';
    const statusLabel = isLocked ? '🔒 Pro' : isSoon ? 'Yakında' : isActive ? 'Aktif' : 'Yükle';
    const statusClass = isActive ? 'badge-accent' : isLocked ? 'badge-gray' : isSoon ? 'badge-orange' : 'badge-blue';

    return `
    <div class="module-card ${isActive?'active':''} ${isLocked?'locked':''}"
         onclick="toggleModule('${m.id}')"
         style="--mc:${m.color}">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px">
        <div class="module-icon" style="background:${m.color}18;border-color:${m.color}33;font-size:18px">${m.icon}</div>
        <span class="badge ${statusClass}" style="font-size:9px">${statusLabel}</span>
      </div>
      <div style="font-size:12px;font-weight:600;color:var(--text);margin-bottom:4px">${m.name}</div>
      <div style="font-size:10px;color:var(--text2);line-height:1.5;margin-bottom:8px">${m.desc}</div>
      <div style="font-size:9px;color:var(--text3)">v${m.version} · ${m.author}</div>
    </div>`;
  }).join('');
}

function toggleModule(id) {
  const m = MODULE_REGISTRY.find(x => x.id === id);
  if (!m || m.status === 'locked') return;

  if (activeModules.has(id)) {
    activeModules.delete(id);
    m.onDeactivate();
  } else {
    activeModules.add(id);
    m.onActivate();
  }
  renderModuleGrid();
  updateActiveModulesList();
}

function updateActiveModulesList() {
  const el = document.getElementById('active-modules-list');
  const msg = document.getElementById('no-modules-msg');
  const active = MODULE_REGISTRY.filter(m => activeModules.has(m.id) && m.id !== 'iot-live');

  if (!active.length) {
    msg.style.display = 'block';
    return;
  }
  msg.style.display = 'none';
  el.innerHTML = `
    ${msg.outerHTML}
    ${active.map(m=>`
    <div style="display:flex;align-items:center;gap:8px;padding:6px 8px;background:var(--surface2);border-radius:8px;border:1px solid var(--border)">
      <span style="font-size:14px">${m.icon}</span>
      <span style="font-size:11px;flex:1;color:var(--text)">${m.name}</span>
      <button class="btn btn-sm" style="padding:3px 8px;font-size:9px" onclick="toggleModule('${m.id}')">✕</button>
    </div>
  `).join('')}
  `;
  document.getElementById('no-modules-msg').style.display = 'none';
}

// Close on overlay click
document.getElementById('module-overlay').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeModules();
});

// ─────────────────────────────────────
// AR MODE (WebXR stub)
// ─────────────────────────────────────
function startARMode() {
  if (!navigator.xr) return;
  navigator.xr.requestSession('immersive-ar', {
    requiredFeatures: ['hit-test'],
    optionalFeatures: ['dom-overlay'],
    domOverlay: { root: document.body }
  }).then(session => {
    window._xrSession = session;
    notify('AR oturumu başladı', 'success');
  }).catch(e => {
    notify('AR başlatılamadı: ' + e.message, 'warn');
  });
}

function stopARMode() {
  if (window._xrSession) {
    window._xrSession.end();
    window._xrSession = null;
  }
}

// ─────────────────────────────────────
// AI FAULT ANALYSIS PANEL
// ─────────────────────────────────────
const AI_FAULTS = [
  { severity:'warn', component:'Elektrik — Grup Hattı B', msg:'Akım kapasite limitine yaklaşıyor (%87)', time:'12 dk önce' },
  { severity:'err',  component:'Su — Ana Boru (K2)',      msg:'Basınç düşüşü tespit edildi (3.8 bar)',   time:'2 saat önce' },
  { severity:'ok',   component:'HVAC — Ana Kanal',        msg:'Tüm değerler normal aralıkta',            time:'Anlık' },
];

let aiFaultPanel = null;

function showAIPanel() {
  if (aiFaultPanel) return;
  aiFaultPanel = document.createElement('div');
  aiFaultPanel.id = 'ai-panel';
  aiFaultPanel.className = 'panel anim-slideRight';
  aiFaultPanel.style.cssText = 'position:fixed;right:252px;top:56px;width:240px;z-index:100';
  aiFaultPanel.innerHTML = `
    <div class="panel-header">
      <span class="panel-title">// AI Analiz</span>
      <button class="btn btn-sm btn-ghost" onclick="closeAIPanel()">✕</button>
    </div>
    <div class="panel-body" style="display:flex;flex-direction:column;gap:6px">
      ${AI_FAULTS.map(f=>`
        <div style="padding:8px;background:var(--surface2);border-radius:8px;border:1px solid ${f.severity==='err'?'rgba(255,107,61,0.3)':f.severity==='warn'?'rgba(255,217,61,0.2)':'var(--border)'}">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px">
            <div class="status-dot ${f.severity==='err'?'offline':f.severity==='warn'?'warn':'live'}"></div>
            <span style="font-size:10px;color:var(--text2)">${f.component}</span>
          </div>
          <div style="font-size:11px;color:var(--text);margin-bottom:2px">${f.msg}</div>
          <div style="font-size:9px;color:var(--text3)">${f.time}</div>
        </div>
      `).join('')}
      <div style="font-size:10px;color:var(--text3);text-align:center;padding:4px">
        Model doğruluğu: %94.2
      </div>
    </div>
  `;
  document.body.appendChild(aiFaultPanel);
}

function closeAIPanel() {
  aiFaultPanel?.remove();
  aiFaultPanel = null;
  activeModules.delete('ai-fault');
  updateActiveModulesList();
}

// ─────────────────────────────────────
// NAVIGATION PANEL
// ─────────────────────────────────────
let navPanel = null;
const NAV_TARGETS = ['Sigorta kutusu','Ana su vanası','Havalandırma ünitesi','Güvenlik kamerası','Asansör makinesi'];

function showNavPanel() {
  if (navPanel) return;
  navPanel = document.createElement('div');
  navPanel.id = 'nav-panel';
  navPanel.className = 'panel anim-slideUp';
  navPanel.style.cssText = 'position:fixed;bottom:60px;left:50%;transform:translateX(-50%);width:340px;z-index:100';
  navPanel.innerHTML = `
    <div class="panel-header">
      <span class="panel-title">🧭 Akıllı Navigasyon</span>
      <button class="btn btn-sm btn-ghost" onclick="closeNavPanel()">✕</button>
    </div>
    <div class="panel-body">
      <div style="display:flex;gap:6px;margin-bottom:10px">
        <input class="input" id="nav-input" placeholder="Nereye gitmek istiyorsunuz?" style="flex:1">
        <button class="btn btn-primary btn-sm" onclick="startNav()">Git</button>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:4px">
        ${NAV_TARGETS.map(t=>`
          <button class="btn btn-sm" onclick="quickNav('${t}')" style="font-size:10px">${t}</button>
        `).join('')}
      </div>
      <div id="nav-result" style="margin-top:10px;font-size:11px;color:var(--text2);display:none"></div>
    </div>
  `;
  document.body.appendChild(navPanel);
}

function startNav() {
  const q = document.getElementById('nav-input').value;
  if (!q) return;
  quickNav(q);
}

function quickNav(target) {
  const res = document.getElementById('nav-result');
  if (!res) return;
  res.style.display = 'block';
  res.innerHTML = `<div class="status-dot live" style="display:inline-block;margin-right:6px"></div>
    <b>${target}</b> için rota hesaplanıyor...`;
  setTimeout(() => {
    const floor = Math.floor(Math.random()*4);
    const steps = Math.floor(Math.random()*8)+3;
    res.innerHTML = `
      <div style="color:var(--accent);margin-bottom:6px">✓ Rota bulundu</div>
      <div>📍 Kat: K${floor} — ${steps} adım</div>
      <div style="color:var(--text3);font-size:10px;margin-top:4px">Tahmini süre: ${steps*3} saniye</div>
    `;
    notify(`Rota: ${target} → ${steps} adım`, 'success');
  }, 900);
}

function closeNavPanel() {
  navPanel?.remove();
  navPanel = null;
  activeModules.delete('navigation');
  updateActiveModulesList();
}

// ─────────────────────────────────────
// MEASURE TOOL
// ─────────────────────────────────────
let measurePoints = [];
let measureMode = false;

function enableMeasure() {
  measureMode = true;
  measurePoints = [];
  renderer.domElement.addEventListener('click', measureClick);
  notify('Ölçüm: Sahnede 2 noktaya tıklayın', 'success');
}

function disableMeasure() {
  measureMode = false;
  renderer.domElement.removeEventListener('click', measureClick);
}

function measureClick(e) {
  if (!measureMode) return;
  const rc2 = new THREE.Raycaster();
  const m2  = new THREE.Vector2(
    (e.clientX/innerWidth)*2-1,
    -(e.clientY/innerHeight)*2+1
  );
  rc2.setFromCamera(m2, camera);
  const hits = rc2.intersectObjects(clickable);
  if (!hits.length) return;

  measurePoints.push(hits[0].point.clone());
  if (measurePoints.length === 2) {
    const dist = measurePoints[0].distanceTo(measurePoints[1]).toFixed(2);
    notify(`Ölçüm: ${dist} m`, 'success');
    measurePoints = [];
  } else {
    notify('İlk nokta seçildi, ikincisini seçin', 'success');
  }
}

// ─────────────────────────────────────
// COMPARE PANEL
// ─────────────────────────────────────
let comparePanel = null;

function showComparePanel() {
  if (comparePanel) return;
  comparePanel = document.createElement('div');
  comparePanel.className = 'panel anim-slideLeft';
  comparePanel.style.cssText = 'position:fixed;left:232px;top:56px;width:220px;z-index:100';
  comparePanel.innerHTML = `
    <div class="panel-header">
      <span class="panel-title">// Versiyon Karşılaştır</span>
      <button class="btn btn-sm btn-ghost" onclick="closeComparePanel()">✕</button>
    </div>
    <div class="panel-body" style="display:flex;flex-direction:column;gap:8px">
      <div>
        <label class="input-label">Mevcut versiyon</label>
        <div style="padding:8px;background:var(--surface2);border-radius:6px;border:1px solid var(--border);font-size:11px">
          v1.0.0 — 15 Mar 2024
        </div>
      </div>
      <div>
        <label class="input-label">Karşılaştır</label>
        <select class="input" style="font-size:11px">
          <option>v0.9.0 — Tadilat öncesi</option>
          <option>v0.8.0 — İlk tarama</option>
        </select>
      </div>
      <button class="btn btn-primary btn-sm" onclick="runCompare()" style="width:100%">Karşılaştır</button>
      <div id="compare-result" style="display:none;font-size:11px;color:var(--text2)"></div>
    </div>
  `;
  document.body.appendChild(comparePanel);
}

function runCompare() {
  const res = document.getElementById('compare-result');
  res.style.display = 'block';
  res.innerHTML = '<div class="status-dot live" style="display:inline-block;margin-right:6px"></div> Analiz ediliyor...';
  setTimeout(() => {
    res.innerHTML = `
      <div style="color:var(--accent);margin-bottom:6px">Farklar tespit edildi:</div>
      <div style="color:var(--layer-electric)">+ 2 yeni elektrik hattı</div>
      <div style="color:var(--layer-water)">~ 1 boru güzergahı değişti</div>
      <div style="color:var(--orange)">− 1 kolon kaydı güncellendi</div>
    `;
    notify('Karşılaştırma tamamlandı: 3 fark', 'success');
  }, 1200);
}

function closeComparePanel() {
  comparePanel?.remove();
  comparePanel = null;
  activeModules.delete('compare');
  updateActiveModulesList();
}
