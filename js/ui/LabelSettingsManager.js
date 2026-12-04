/**
 * LabelSettingsManager.js - Global Settings & Per-Object Facility Label Manager
 * Step 9.3: Independent per-object label visibility, category filtering,
 * selected-only mode, font size scale, height offset, bilingual EN/ZH & persistence.
 */

export class LabelSettingsManager {
  constructor(sceneManager) {
    this.sceneManager = sceneManager;
    this.STORAGE_KEY = 'ntust_label_settings_v93';

    this.lang = 'zh';
    this.isOpen = false;
    this.selectedObjectId = null;
    this.searchQuery = '';
    this.expandedCategories = new Set(); // Step 9.4: All categories collapsed by default
    this._prevControlsEnabled = true;

    // Registry of all controllable labels: id -> { id, category, zhName, enName, mesh, baseY, defaultVisible }
    this.registry = new Map();

    // Persistent settings state
    this.state = {
      masterVisible: true,
      selectedOnly: false,
      fontSizeScale: 1.0,
      heightOffset: 0.0,
      perObject: {} // id -> boolean
    };

    this.categories = [
      { id: 'circulation', zh: '階梯與出入口', en: 'Stairs & Entrance' },
      { id: 'waste', zh: '垃圾與廚餘分類', en: 'Waste & Food Waste' },
      { id: 'tableware', zh: '餐盤、餐碗與餐具', en: 'Trays, Bowls & Utensils' },
      { id: 'hygiene', zh: '洗手台設施', en: 'Hygiene (Sink)' },
      { id: 'tables', zh: '餐桌 (12 張)', en: 'Dining Tables (12)' },
      { id: 'chairs', zh: '長椅 / 椅子 (12 組)', en: 'Benches / Chairs (12)' },
      { id: 'pillars', zh: '建築柱子 (4 根)', en: 'Structural Pillars (4)' },
      { id: 'walls', zh: '牆面系統', en: 'Walls' },
      { id: 'custom', zh: '其他新增物件', en: 'Other Added Objects' }
    ];

    this.registerSceneLabels();
    this.loadSettings();
    this.initDOM();
    this.bindEvents();
    this.applyAllLabels();
    this.loadFromBackend();
  }

  /**
   * Discover and register every individual object label from Facilities & DiningTableManager
   */
  registerSceneLabels() {
    this.registry.clear();

    const fac = this.sceneManager?.facilities;
    const dtm = this.sceneManager?.diningTableManager;

    if (fac) {
      if (fac.stairSignMeshes?.left) {
        this.registerLabel({
          id: 'stairs-left',
          category: 'circulation',
          zhName: '左側樓梯',
          enName: 'Left Staircase',
          mesh: fac.stairSignMeshes.left,
          defaultVisible: true
        });
      }
      if (fac.stairSignMeshes?.right) {
        this.registerLabel({
          id: 'stairs-right',
          category: 'circulation',
          zhName: '右側樓梯',
          enName: 'Right Staircase',
          mesh: fac.stairSignMeshes.right,
          defaultVisible: true
        });
      }
      if (fac.entranceSignMesh) {
        this.registerLabel({
          id: 'entrance',
          category: 'circulation',
          zhName: '餐廳出入口',
          enName: 'Cafeteria Entrance',
          mesh: fac.entranceSignMesh,
          defaultVisible: true
        });
      }

      // Recycling stations 1..11 individually categorized
      const stationMeta = {
        4: { category: 'waste', zh: '4. 一般垃圾', en: '4. General Trash' },
        5: { category: 'waste', zh: '5. 紙容器', en: '5. Paper Containers' },
        6: { category: 'waste', zh: '6. 資源回收', en: '6. Recyclables / Plastic' },
        7: { category: 'waste', zh: '7. 廚餘', en: '7. Food Waste' },
        3: { category: 'tableware', zh: '3. 餐盤', en: '3. Trays' },
        9: { category: 'tableware', zh: '9. 大碗', en: '9. Large Bowls' },
        8: { category: 'tableware', zh: '8. 小碗', en: '8. Small Bowls' },
        2: { category: 'tableware', zh: '2. 筷子 (左)', en: '2. Chopsticks (Left)' },
        10: { category: 'tableware', zh: '10. 筷子 (右)', en: '10. Chopsticks (Right)' },
        1: { category: 'tableware', zh: '1. 湯匙 (左)', en: '1. Spoons (Left)' },
        11: { category: 'tableware', zh: '11. 湯匙 (右)', en: '11. Spoons (Right)' }
      };

      Object.entries(stationMeta).forEach(([num, info]) => {
        const mesh = fac.recyclingSignMeshes?.[num];
        if (mesh) {
          this.registerLabel({
            id: `station-${num}`,
            category: info.category,
            zhName: info.zh,
            enName: info.en,
            mesh,
            defaultVisible: true
          });
        }
      });

      if (fac.sinkSignMesh) {
        this.registerLabel({
          id: 'sink',
          category: 'hygiene',
          zhName: '洗手台（Before 現況）',
          enName: 'Handwashing Sink (Before)',
          mesh: fac.sinkSignMesh,
          defaultVisible: true
        });
      }
      if (fac.afterBSinkSignMeshes?.sink_left) {
        this.registerLabel({
          id: 'sink_left',
          category: 'hygiene',
          zhName: '左側頂端洗手台（After B）',
          enName: 'Left Top Sink (After B)',
          mesh: fac.afterBSinkSignMeshes.sink_left,
          defaultVisible: true
        });
      }
      if (fac.afterBSinkSignMeshes?.sink_right) {
        this.registerLabel({
          id: 'sink_right',
          category: 'hygiene',
          zhName: '右側頂端洗手台（After B）',
          enName: 'Right Top Sink (After B)',
          mesh: fac.afterBSinkSignMeshes.sink_right,
          defaultVisible: true
        });
      }
    }

    if (dtm) {
      // 12 Dining Tables
      (dtm.tables || []).forEach(tbl => {
        if (tbl.labelMesh) {
          this.registerLabel({
            id: `table-${tbl.id}`,
            category: 'tables',
            zhName: `餐桌 ${tbl.name} (${tbl.id})`,
            enName: `Table ${tbl.id} (${tbl.seats} Seats)`,
            mesh: tbl.labelMesh,
            defaultVisible: true
          });
        }
        if (tbl.benchLabelMesh) {
          this.registerLabel({
            id: `bench-${tbl.id}`,
            category: 'chairs',
            zhName: `${tbl.name} 椅子/長椅`,
            enName: `Chairs / Benches (${tbl.id})`,
            mesh: tbl.benchLabelMesh,
            defaultVisible: false
          });
        }
      });

      // 4 Structural Pillars
      Object.entries(dtm.pillarLabels || {}).forEach(([lblId, mesh]) => {
        const shortId = lblId.replace('pillar-', '');
        this.registerLabel({
          id: lblId,
          category: 'pillars',
          zhName: `柱子 ${shortId}`,
          enName: `Pillar ${shortId}`,
          mesh,
          defaultVisible: false
        });
      });

      // Perimeter Walls
      const wallNames = {
        'wall-south': { zh: '南側外牆', en: 'South Perimeter Wall' },
        'wall-west': { zh: '西側外牆', en: 'West Perimeter Wall' },
        'wall-east': { zh: '東側外牆', en: 'East Perimeter Wall' }
      };
      Object.entries(dtm.wallLabels || {}).forEach(([wId, mesh]) => {
        const nm = wallNames[wId] || { zh: wId, en: wId };
        this.registerLabel({
          id: wId,
          category: 'walls',
          zhName: nm.zh,
          enName: nm.en,
          mesh,
          defaultVisible: false
        });
      });
    }
  }

  registerLabel({ id, category, zhName, enName, mesh, defaultVisible = true }) {
    if (!mesh) return;
    const baseY = mesh.userData?.baseY !== undefined ? mesh.userData.baseY : mesh.position.y;
    mesh.userData = { ...(mesh.userData || {}), labelId: id, baseY };
    this.registry.set(id, { id, category, zhName, enName, mesh, baseY, defaultVisible });
    if (this.state.perObject[id] === undefined) {
      this.state.perObject[id] = defaultVisible;
    }
  }

  unregisterLabel(id) {
    this.registry.delete(id);
    if (this.isOpen) this.renderBody();
  }

  refreshDynamicLabel(id, newMesh) {
    const entry = this.registry.get(id);
    if (entry && newMesh) {
      entry.mesh = newMesh;
      entry.baseY = newMesh.userData?.baseY !== undefined ? newMesh.userData.baseY : newMesh.position.y;
      this.applyAllLabels();
    }
  }

  setSelectedObject(objectId) {
    this.selectedObjectId = objectId || null;
    this.applyAllLabels();
  }

  /**
   * Apply visibility, scale, and height offset strictly to label meshes ONLY.
   * Never modifies object meshes, collisions, or navigation.
   */
  applyAllLabels() {
    const scale = this.state.fontSizeScale || 1.0;
    const heightOffset = this.state.heightOffset || 0.0;

    this.registry.forEach((entry) => {
      const mesh = entry.mesh;
      if (!mesh) return;

      // Step 9.8: Never display hidden-layout sink or station labels (e.g. Before ground sink in After B)
      if (mesh.userData?.layoutHidden) {
        mesh.visible = false;
        return;
      }

      let vis = this.state.masterVisible && (this.state.perObject[entry.id] !== false);
      if (this.state.selectedOnly) {
        vis = this.state.masterVisible && (this.selectedObjectId === entry.id);
      }

      mesh.visible = vis;
      mesh.scale.setScalar(scale);
      mesh.position.y = entry.baseY + heightOffset;
    });

    if (this.sceneManager) {
      this.sceneManager.labelsVisible = this.state.masterVisible;
      this.sceneManager.labelScale = scale;
      this.sceneManager.labelHeightOffset = heightOffset;
      this.sceneManager.selectedOnlyLabels = this.state.selectedOnly;
    }

    // Sync toolbar Labels button active state
    const btnToggle = document.getElementById('btn-toggle-labels');
    if (btnToggle) btnToggle.classList.toggle('active', this.state.masterVisible);
    const presBtn = document.getElementById('pres-toggle-labels');
    if (presBtn) presBtn.classList.toggle('active', this.state.masterVisible);
  }

  getAllRegisteredMeshes() {
    const arr = [];
    this.registry.forEach(entry => {
      if (entry.mesh) arr.push(entry.mesh);
    });
    return arr;
  }

  setMasterVisible(visible) {
    this.state.masterVisible = !!visible;
    this.applyAllLabels();
    this.saveSettings();
    if (this.isOpen) this.renderBody();
  }

  toggleMasterVisible() {
    this.setMasterVisible(!this.state.masterVisible);
    return this.state.masterVisible;
  }

  setObjectLabelVisible(id, visible) {
    this.state.perObject[id] = !!visible;
    if (visible) this.state.masterVisible = true;
    this.applyAllLabels();
    this.saveSettings();
  }

  setCategoryVisible(categoryId, visible) {
    this.registry.forEach(entry => {
      if (entry.category === categoryId) {
        this.state.perObject[entry.id] = !!visible;
      }
    });
    if (visible) this.state.masterVisible = true;
    this.applyAllLabels();
    this.saveSettings();
    if (this.isOpen) this.renderBody();
  }

  showAll() {
    this.state.masterVisible = true;
    this.state.selectedOnly = false;
    this.registry.forEach(entry => {
      this.state.perObject[entry.id] = true;
    });
    this.applyAllLabels();
    this.saveSettings();
    if (this.isOpen) this.renderBody();
  }

  hideAll() {
    this.state.masterVisible = false;
    this.state.selectedOnly = false;
    this.registry.forEach(entry => {
      this.state.perObject[entry.id] = false;
    });
    this.applyAllLabels();
    this.saveSettings();
    if (this.isOpen) this.renderBody();
  }

  resetDefaults() {
    this.state.masterVisible = true;
    this.state.selectedOnly = false;
    this.state.fontSizeScale = 1.0;
    this.state.heightOffset = 0.0;
    this.state.perObject = {};
    this.registry.forEach(entry => {
      this.state.perObject[entry.id] = entry.defaultVisible;
    });
    this.applyAllLabels();
    this.saveSettings();
    if (this.isOpen) this.renderBody();
  }

  exportState() {
    return JSON.parse(JSON.stringify(this.state));
  }

  importState(newState) {
    if (!newState || typeof newState !== 'object') return;
    this.state.masterVisible = newState.masterVisible !== undefined ? !!newState.masterVisible : true;
    this.state.selectedOnly = !!newState.selectedOnly;
    this.state.fontSizeScale = Number(newState.fontSizeScale) || 1.0;
    this.state.heightOffset = Number(newState.heightOffset) || 0.0;
    if (newState.perObject && typeof newState.perObject === 'object') {
      this.state.perObject = { ...this.state.perObject, ...newState.perObject };
    }
    this.applyAllLabels();
    this.saveSettings(false);
    if (this.isOpen) this.renderBody();
  }

  saveSettings(syncBackend = true) {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.warn('[LabelSettings] LocalStorage save failed:', e);
    }
    if (syncBackend) {
      fetch('/api/settings/labels', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(this.state)
      }).catch(() => {});
    }
  }

  loadSettings() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.state.masterVisible = parsed.masterVisible !== undefined ? !!parsed.masterVisible : true;
        this.state.selectedOnly = !!parsed.selectedOnly;
        this.state.fontSizeScale = Number(parsed.fontSizeScale) || 1.0;
        this.state.heightOffset = Number(parsed.heightOffset) || 0.0;
        this.state.perObject = { ...this.state.perObject, ...(parsed.perObject || {}) };
      }
    } catch (e) {
      console.warn('[LabelSettings] Load failed:', e);
    }
  }

  async loadFromBackend() {
    try {
      const res = await fetch('/api/settings/labels');
      if (!res.ok) return;
      const json = await res.json();
      if (json.settings) {
        this.importState(json.settings);
      }
    } catch {
      // Offline / fallback to localStorage silently
    }
  }

  setLanguage(lang) {
    this.lang = lang === 'en' ? 'en' : 'zh';
    if (this.isOpen) this.renderBody();
    this.updateHeaderTexts();
  }

  t(zh, en) {
    return this.lang === 'en' ? en : zh;
  }

  initDOM() {
    let modal = document.getElementById('global-settings-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'global-settings-modal';
      modal.className = 'global-settings-modal';
      document.body.appendChild(modal);
    }
    this.modal = modal;

    this.modal.innerHTML = `
      <div class="global-settings-dialog">
        <div class="gs-header">
          <div>
            <h2 id="gs-title">⚙️ 全域設定 — 設施標籤設定 (Label Settings)</h2>
            <div class="gs-sub" id="gs-subtitle">獨立控制每個物件的名稱顯示、字體大小與高度（不影響碰撞與導航）</div>
          </div>
          <button class="btn-page-close" id="btn-close-global-settings" style="color:#fff;">&times;</button>
        </div>
        <div class="gs-top-fixed" id="gs-top-fixed"></div>
        <div class="gs-scroll-list" id="gs-scroll-list"></div>
        <div class="gs-footer">
          <span id="gs-footer-hint" style="font-size:0.75rem; color:#64748b;">設定已自動永久儲存，支援中英文同步切換。</span>
          <button class="btn-primary" id="btn-done-global-settings" style="padding:7px 20px; border-radius:8px; font-weight:700;">完成設定</button>
        </div>
      </div>
    `;
  }

  updateHeaderTexts() {
    const title = document.getElementById('gs-title');
    const sub = document.getElementById('gs-subtitle');
    const hint = document.getElementById('gs-footer-hint');
    const doneBtn = document.getElementById('btn-done-global-settings');
    if (title) title.textContent = this.t('⚙️ 全域設定 — 設施標籤設定 (Label Settings)', '⚙️ Global Settings — Facility Label Settings');
    if (sub) sub.textContent = this.t('獨立控制每個物件的名稱顯示、字體大小與高度（僅影響文字顯示，不影響碰撞或導航）', 'Independently toggle each object label, font size & height (visual only; never affects collision or navigation)');
    if (hint) hint.textContent = this.t('設定已自動永久儲存，支援中英文同步切換。', 'Settings are saved permanently and synced across bilingual views.');
    if (doneBtn) doneBtn.textContent = this.t('完成設定', 'Done');
  }

  renderBody() {
    this.updateHeaderTexts();
    this.renderTopControls();
    this.renderCategoryList();
  }

  renderTopControls() {
    const topEl = document.getElementById('gs-top-fixed');
    if (!topEl) return;

    topEl.innerHTML = `
      <!-- Quick Actions -->
      <div class="gs-quick-bar">
        <button class="gs-btn" id="gs-btn-show-all">👁️ ${this.t('全部顯示', 'Show All')}</button>
        <button class="gs-btn" id="gs-btn-hide-all">🙈 ${this.t('全部隱藏', 'Hide All')}</button>
        <button class="gs-btn ${this.state.selectedOnly ? 'active' : ''}" id="gs-btn-selected-only">🎯 ${this.t('僅顯示選取物件', 'Selected Only')}</button>
        <button class="gs-btn gs-btn-danger" id="gs-btn-reset">🔄 ${this.t('恢復預設設定', 'Reset Defaults')}</button>
      </div>

      <!-- Font Size & Height Sliders -->
      <div class="gs-sliders-row">
        <div class="gs-slider-card">
          <div class="gs-slider-header">
            <span>🔤 ${this.t('標籤文字大小調整', 'Label Font Size')}</span>
            <strong id="gs-val-size">${Math.round(this.state.fontSizeScale * 100)}%</strong>
          </div>
          <input type="range" id="gs-slider-size" min="0.5" max="2.2" step="0.05" value="${this.state.fontSizeScale}" class="app-slider" style="width:100%;" />
        </div>
        <div class="gs-slider-card">
          <div class="gs-slider-header">
            <span>↕️ ${this.t('標籤高度調整', 'Label Height Offset')}</span>
            <strong id="gs-val-height">${this.state.heightOffset >= 0 ? '+' : ''}${this.state.heightOffset.toFixed(2)} m</strong>
          </div>
          <input type="range" id="gs-slider-height" min="-0.5" max="1.5" step="0.05" value="${this.state.heightOffset}" class="app-slider" style="width:100%;" />
        </div>
      </div>

      <!-- Object Name Search & Accordion Quick Expand/Collapse -->
      <div class="gs-search-row">
        <input type="text" id="gs-search-input" class="gs-search-input"
          placeholder="${this.t('🔍 搜尋物件名稱（例如：樓梯、廚餘、餐桌 T01、洗手台、柱子...）', '🔍 Search object name (e.g., Stair, Food Waste, Table T01, Sink...)')}"
          value="${(this.searchQuery || '').replace(/"/g, '&quot;')}" />
        <button class="gs-btn" id="gs-btn-expand-all">${this.t('全部展開', 'Expand All')}</button>
        <button class="gs-btn" id="gs-btn-collapse-all">${this.t('全部收合', 'Collapse All')}</button>
      </div>
    `;

    document.getElementById('gs-btn-show-all')?.addEventListener('click', () => this.showAll());
    document.getElementById('gs-btn-hide-all')?.addEventListener('click', () => this.hideAll());
    document.getElementById('gs-btn-selected-only')?.addEventListener('click', () => {
      this.state.selectedOnly = !this.state.selectedOnly;
      this.applyAllLabels();
      this.saveSettings();
      this.renderBody();
    });
    document.getElementById('gs-btn-reset')?.addEventListener('click', () => this.resetDefaults());

    const sliderSize = document.getElementById('gs-slider-size');
    if (sliderSize) {
      sliderSize.addEventListener('input', (e) => {
        this.state.fontSizeScale = parseFloat(e.target.value) || 1.0;
        const lbl = document.getElementById('gs-val-size');
        if (lbl) lbl.textContent = `${Math.round(this.state.fontSizeScale * 100)}%`;
        this.applyAllLabels();
        this.saveSettings();
      });
    }

    const sliderHeight = document.getElementById('gs-slider-height');
    if (sliderHeight) {
      sliderHeight.addEventListener('input', (e) => {
        this.state.heightOffset = parseFloat(e.target.value) || 0.0;
        const lbl = document.getElementById('gs-val-height');
        if (lbl) lbl.textContent = `${this.state.heightOffset >= 0 ? '+' : ''}${this.state.heightOffset.toFixed(2)} m`;
        this.applyAllLabels();
        this.saveSettings();
      });
    }

    const searchInput = document.getElementById('gs-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.trim();
        this.renderCategoryList();
      });
    }

    document.getElementById('gs-btn-expand-all')?.addEventListener('click', () => {
      this.categories.forEach(c => this.expandedCategories.add(c.id));
      this.renderCategoryList();
    });
    document.getElementById('gs-btn-collapse-all')?.addEventListener('click', () => {
      this.expandedCategories.clear();
      this.renderCategoryList();
    });
  }

  renderCategoryList() {
    const listEl = document.getElementById('gs-scroll-list');
    if (!listEl) return;

    const queryLower = (this.searchQuery || '').toLowerCase();
    const byCat = {};
    this.categories.forEach(c => { byCat[c.id] = []; });
    this.registry.forEach(entry => {
      if (!byCat[entry.category]) byCat[entry.category] = [];
      if (queryLower) {
        const hay = `${entry.zhName} ${entry.enName} ${entry.id}`.toLowerCase();
        if (!hay.includes(queryLower)) return;
      }
      byCat[entry.category].push(entry);
    });

    let html = '';
    let renderedCount = 0;

    this.categories.forEach(cat => {
      const items = byCat[cat.id] || [];
      if (items.length === 0) {
        if (cat.id === 'custom' && !queryLower) {
          const isExp = this.expandedCategories.has(cat.id);
          html += `
            <div class="gs-category-card ${isExp ? 'expanded' : ''}" data-cat-card="${cat.id}">
              <div class="gs-category-header" data-toggle-cat="${cat.id}">
                <span class="gs-cat-title-wrap">
                  <span class="gs-cat-chevron">${isExp ? '▾' : '▸'}</span>
                  <span>${this.t(cat.zh, cat.en)} (0)</span>
                </span>
              </div>
              <div class="gs-category-items" style="display:${isExp ? 'block' : 'none'};">
                <div style="font-size:0.78rem; color:#94a3b8; line-height:1.45;">
                  ${this.t('尚未新增自訂物件（可在 3D 場景編輯器中新增牆面或其他物件）', 'No custom objects added yet (add Walls or Objects in 3D Scene Editor)')}
                </div>
              </div>
            </div>
          `;
          renderedCount++;
        }
        return;
      }

      const isExpanded = queryLower ? true : this.expandedCategories.has(cat.id);
      const enabledCount = items.filter(it => this.state.masterVisible && this.state.perObject[it.id] !== false).length;

      html += `
        <div class="gs-category-card ${isExpanded ? 'expanded' : ''}" data-cat-card="${cat.id}">
          <div class="gs-category-header" data-toggle-cat="${cat.id}">
            <span class="gs-cat-title-wrap">
              <span class="gs-cat-chevron">${isExpanded ? '▾' : '▸'}</span>
              <span>${this.t(cat.zh, cat.en)} (${enabledCount}/${items.length})</span>
            </span>
            <div style="display:flex; gap:6px;">
              <button class="gs-btn gs-cat-show" data-cat="${cat.id}" style="padding:3px 9px; font-size:0.72rem;">${this.t('全開', 'All On')}</button>
              <button class="gs-btn gs-cat-hide" data-cat="${cat.id}" style="padding:3px 9px; font-size:0.72rem;">${this.t('全關', 'All Off')}</button>
            </div>
          </div>
          <div class="gs-category-items">
            ${items.map(it => {
              const checked = this.state.masterVisible && this.state.perObject[it.id] !== false;
              return `
                <label class="gs-toggle-item" data-label-id="${it.id}">
                  <span>${this.t(it.zhName, it.enName)}</span>
                  <input type="checkbox" class="gs-obj-checkbox" data-id="${it.id}" ${checked ? 'checked' : ''} />
                </label>
              `;
            }).join('')}
          </div>
        </div>
      `;
      renderedCount++;
    });

    if (renderedCount === 0) {
      html = `<div style="padding:28px; text-align:center; color:#64748b; font-size:0.84rem;">
        ${this.t('找不到符合搜尋關鍵字的物件。', 'No objects match your search query.')}
      </div>`;
    }

    listEl.innerHTML = html;

    // Accordion expand / collapse toggle
    listEl.querySelectorAll('.gs-category-header').forEach(hdr => {
      hdr.addEventListener('click', () => {
        const catId = hdr.dataset.toggleCat;
        if (!catId) return;
        if (this.expandedCategories.has(catId)) {
          this.expandedCategories.delete(catId);
        } else {
          this.expandedCategories.add(catId);
        }
        this.renderCategoryList();
      });
    });

    listEl.querySelectorAll('.gs-cat-show').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setCategoryVisible(btn.dataset.cat, true);
      });
    });
    listEl.querySelectorAll('.gs-cat-hide').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setCategoryVisible(btn.dataset.cat, false);
      });
    });
    listEl.querySelectorAll('.gs-obj-checkbox').forEach(chk => {
      chk.addEventListener('change', (e) => {
        this.setObjectLabelVisible(chk.dataset.id, e.target.checked);
        // Update header count badge without collapsing
        this.renderCategoryList();
      });
    });
  }

  bindEvents() {
    const btnGear = document.getElementById('btn-global-settings');
    if (btnGear) {
      btnGear.addEventListener('click', () => this.open());
    }
    const btnClose = document.getElementById('btn-close-global-settings');
    if (btnClose) btnClose.addEventListener('click', () => this.close());

    const btnDone = document.getElementById('btn-done-global-settings');
    if (btnDone) btnDone.addEventListener('click', () => this.close());

    this.modal?.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close();
    });

    // Step 9.4: Strict Mouse Wheel Isolation — scrolling inside Settings modal NEVER zooms the 3D scene!
    this.modal?.addEventListener('wheel', (e) => {
      e.stopPropagation();
      const scrollEl = document.getElementById('gs-scroll-list');
      if (!scrollEl || !scrollEl.contains(e.target)) {
        e.preventDefault();
      }
    }, { passive: false });
  }

  open() {
    this.isOpen = true;
    this.searchQuery = '';
    // Default collapsed on open for clean, uncluttered overview
    this.expandedCategories.clear();
    if (this.sceneManager?.controls) {
      this._prevControlsEnabled = this.sceneManager.controls.enabled;
      this.sceneManager.controls.enabled = false;
    }
    this.modal.style.display = 'flex';
    this.renderBody();
  }

  close() {
    this.isOpen = false;
    this.modal.style.display = 'none';
    if (this.sceneManager?.controls) {
      this.sceneManager.controls.enabled = this._prevControlsEnabled !== undefined ? this._prevControlsEnabled : true;
    }
  }
}
