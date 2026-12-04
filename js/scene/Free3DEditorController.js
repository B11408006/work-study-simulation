/**
 * Free3DEditorController.js - Step 9.3 Upgraded 3D Scene Editor
 * Features:
 * - Independent Collapsible Left & Right Docks with persisted state & smooth 3D resize
 * - Auto-Clear Students on Edit Mode enter + dedicated "Clear Students" button (non-destructive to research logs)
 * - 60-step Undo / Redo (Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z) with drag-batching (1 step per drag)
 * - Permanent Project Management backed by Flask JSON API (/api/projects):
 *   Save, Save As, New Project (Copy Current / Default Baseline), Open, Rename, Duplicate, Delete, Export/Import JSON
 * - Free Editable Wall System (Add/Edit/Duplicate/Delete, 3D Resize Handles, Color/Opacity/Visibility/Collision, Transparent Mode)
 * - Dynamic Staircase, Recycling, Sink, Table & Wall Collision/Navigation Synchronization
 */

import * as THREE from 'three';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { CONFIG } from '../config.js';

export class Free3DEditorController {
  constructor(layoutEditor, sceneManager, studentManager, layoutManager, wallManager) {
    this.layoutEditor = layoutEditor;
    this.sceneManager = sceneManager;
    this.studentManager = studentManager;
    this.layoutManager = layoutManager;
    this.wallManager = wallManager;

    this.is3DEditMode = false;
    this.transformControls = null;
    this.transformMode = 'translate';
    this.controlMode = 'object'; // Step 9.4: 'camera' | 'object'
    this.moveStep = 0.05;        // Step 9.4: 0.01 (Fine) | 0.05 (Normal) | 0.20 (Fast)
    this._kbdPreSnapshot = null;
    this._kbdUndoTimer = null;
    this.selectedObjectId = 'sink';
    this.selected3DMesh = null;
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    // 60-step Undo / Redo History Stack
    this.maxHistory = 60;
    this.historyStack = [];
    this.redoStack = [];
    this._preDragSnapshot = null;
    this._preInputSnapshot = null;

    // Project Management State
    this.isDirty = false;
    this.activeProject = {
      id: null,
      name: '一餐現況配置 (Before Layout)',
      description: '預設基準配置',
      baseLayout: 'before',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.defaultBaselineSnapshot = null;

    // Store initial transforms for per-object Reset
    this.initialObjectTransforms = {};

    this.initDOM();
    this.bindEvents();

    // Wire WallManager drag callbacks for single-step Undo batching
    if (this.wallManager) {
      this.wallManager.onDragStart = () => {
        this._preDragSnapshot = this.captureFullProjectState();
      };
      this.wallManager.onWallChanged = (wall) => {
        if (this.selectedObjectId === wall.id) {
          this.updatePropertiesPanel(wall.id, wall.group);
        }
      };
      this.wallManager.onDragEnd = (wallId) => {
        if (this._preDragSnapshot) {
          this.pushHistorySnapshot(this._preDragSnapshot);
          this._preDragSnapshot = null;
        }
        const w = this.wallManager.getWall(wallId);
        if (w && this.selectedObjectId === wallId) {
          this.updatePropertiesPanel(wallId, w.group);
        }
        // Step 9.4: Rebuild NavGrid once after wall handle drag release
        this.syncNavigationAndObstacles(true);
      };
    }

    setTimeout(() => {
      this.captureInitialObjectTransforms();
      this.defaultBaselineSnapshot = this.captureFullProjectState();
    }, 150);
  }

  getEditableArchObjectIds() {
    return [
      'floor-corridor', 'floor-recycling', 'floor-dining',
      'platform-left-mid', 'platform-right-mid', 'platform-left-top', 'platform-right-top',
      'wall-arch-north', 'wall-arch-south-left', 'wall-arch-south-right',
      'wall-dining-south', 'wall-dining-west', 'wall-dining-east',
      'wall-stair-left-north', 'wall-stair-left-south', 'wall-stair-right-north', 'wall-stair-right-south',
      'sink_left', 'sink_right'
    ];
  }

  captureInitialObjectTransforms() {
    const ids = [
      'stairs-left', 'stairs-right', 'sink', 'entrance',
      ...Array.from({ length: 11 }, (_, i) => `station-${i + 1}`),
      ...(CONFIG.diningHall.tables || []).map(t => `table-${t.id}`),
      'pillar-P01', 'pillar-P02', 'pillar-P03', 'pillar-P04',
      'partition-S01_Left', 'partition-S01_Right',
      ...this.getEditableArchObjectIds()
    ];
    ids.forEach(id => {
      const m = this.get3DObjectMesh(id);
      if (m) {
        this.initialObjectTransforms[id] = {
          pos: m.position.clone(),
          rot: m.rotation.clone(),
          scale: m.scale.clone()
        };
      }
    });
  }

  // -----------------------------------------------------------------
  // DOM Setup (Toolbar, Collapsible Left/Right Docks, Modals)
  // -----------------------------------------------------------------

  initDOM() {
    // 1. Top 3D Editor Toolbar
    let toolbar = document.getElementById('free-editor-toolbar');
    if (!toolbar) {
      toolbar = document.createElement('div');
      toolbar.id = 'free-editor-toolbar';
      toolbar.className = 'free-editor-toolbar';
      toolbar.style.display = 'none';
      document.body.appendChild(toolbar);
    }
    this.toolbar3D = toolbar;

    toolbar.innerHTML = `
      <div class="free-editor-project-pill" title="目前開啟的場景專案">
        <span>📁</span>
        <span id="free-active-project-name">一餐現況配置</span>
        <span id="free-dirty-indicator" class="free-editor-dirty-dot" style="display:none;">*</span>
      </div>

      <!-- Step 9.4: Camera Mode vs Object Mode + Move Step Size -->
      <button class="editor-tool-btn" id="btn-mode-camera" title="相機控制模式：方向鍵平移視角、Q/E 旋轉、Home 重設視角">🎥 相機</button>
      <button class="editor-tool-btn active" id="btn-mode-object" title="物件編輯模式：方向鍵移動選取物件、Shift 加速、Alt+方向鍵平移視角">🎯 物件</button>
      <select id="free-move-step-select" class="le-select-small" title="鍵盤微調步距 (Move Step Size)" style="background: rgba(255,255,255,0.15); color: #ffffff; border: 1px solid rgba(255,255,255,0.3); border-radius: 10px; padding: 3px 6px; font-size: 0.72rem; font-weight: 700;">
        <option value="0.01" style="color:#0f172a;">步距 0.01m (精細)</option>
        <option value="0.05" selected style="color:#0f172a;">步距 0.05m (一般)</option>
        <option value="0.20" style="color:#0f172a;">步距 0.20m (快速)</option>
      </select>
      <div class="editor-divider"></div>

      <!-- Transform Tools -->
      <button class="editor-tool-btn active" id="btn-tool-translate" data-mode="translate" title="移動模式 (W)">✥ 移動(W)</button>
      <button class="editor-tool-btn" id="btn-tool-rotate" data-mode="rotate" title="旋轉模式 (E)">⟳ 旋轉(E)</button>
      <button class="editor-tool-btn" id="btn-tool-scale" data-mode="scale" title="縮放模式 (R)">⤢ 縮放(R)</button>
      <div class="editor-divider"></div>

      <!-- Undo / Redo (50+ steps) -->
      <button class="editor-tool-btn" id="btn-free-undo" title="復原 (Ctrl+Z)" disabled>↶ Undo (<span id="free-undo-count">0</span>)</button>
      <button class="editor-tool-btn" id="btn-free-redo" title="重做 (Ctrl+Y / Ctrl+Shift+Z)" disabled>↷ Redo (<span id="free-redo-count">0</span>)</button>
      <div class="editor-divider"></div>

      <!-- Wall & Student Controls -->
      <button class="editor-tool-btn" id="btn-free-add-wall" style="background:rgba(14,165,233,0.3); border-color:#38bdf8;" title="新增自由編輯牆面 (預設 3.00×0.15×2.80m)">🧱 +新增牆面</button>
      <button class="editor-tool-btn" id="btn-free-transparent-walls" title="切換透明牆面檢視（保留碰撞）">🪟 透明牆面</button>
      <button class="editor-tool-btn" id="btn-free-clear-students" title="清空場景所有人物與桌上餐盤（不計入離場）">🧹 清空人物</button>
      <div class="editor-divider"></div>

      <!-- Project Management Bar -->
      <button class="editor-tool-btn" id="btn-proj-save" title="儲存目前專案至後端 JSON">💾 Save</button>
      <button class="editor-tool-btn" id="btn-proj-saveas" title="另存為新專案">📑 Save As</button>
      <button class="editor-tool-btn" id="btn-proj-new" title="新增專案（從目前配置或預設配置）">✨ New</button>
      <button class="editor-tool-btn" id="btn-proj-open" title="開啟 / 管理已儲存專案 (Rename / Duplicate / Delete)">📂 Open</button>
      <button class="editor-tool-btn" id="btn-free-export" title="匯出專案 JSON">📤 Export</button>
      <button class="editor-tool-btn" id="btn-free-import" title="匯入專案 JSON">📥 Import</button>
      <input type="file" id="file-free-layout-json" accept=".json" style="display: none;" />
      <div class="editor-divider"></div>

      <!-- Preset Layout Switcher (Step 9.5: Before & After B only) -->
      <select id="free-scheme-select" class="le-select-small" style="background: rgba(255,255,255,0.15); color: #ffffff; border: 1px solid rgba(255,255,255,0.3); border-radius: 12px; padding: 4px 8px; font-size: 0.74rem; font-weight: 700;">
        <option value="before" style="color:#0f172a;">Before — 現況配置</option>
        <option value="afterB" style="color:#0f172a;">After B — 回收動線重組</option>
      </select>

      <button class="editor-tool-btn" id="btn-open-2d-cad" title="開啟 2D 建築平面圖">📐 2D圖</button>
      <button class="editor-tool-btn" id="btn-exit-3d-editor" style="background: #10b981; border-color: #34d399;" title="套用並重新開始人流模擬">▶ 套用並模擬</button>
    `;

    // 2. Collapsible Left Scene Hierarchy Dock + Edge Re-open Button
    let leftDock = document.getElementById('free-editor-left-dock');
    if (!leftDock) {
      leftDock = document.createElement('div');
      leftDock.id = 'free-editor-left-dock';
      leftDock.className = 'free-editor-left-dock';
      leftDock.style.display = 'none';
      document.body.appendChild(leftDock);
    }
    this.leftDock = leftDock;

    leftDock.innerHTML = `
      <div class="free-editor-panel-header">
        <h3><span>🌳 場景階層樹 (Hierarchy)</span></h3>
        <button id="btn-collapse-editor-left" class="btn-subtle" style="font-size: 0.72rem; padding: 2px 8px; background: rgba(255,255,255,0.12); color: #e2e8f0; border: 1px solid rgba(255,255,255,0.2);" title="向左收合面板">◀</button>
      </div>
      <div class="free-editor-search-box">
        <input type="text" id="free-hierarchy-search" placeholder="🔍 搜尋物件（牆面、樓梯、餐桌、垃圾櫃...）" />
      </div>
      <div class="free-editor-tree-list" id="free-editor-tree-list"></div>
    `;

    let reopenLeft = document.getElementById('btn-reopen-editor-left');
    if (!reopenLeft) {
      reopenLeft = document.createElement('button');
      reopenLeft.id = 'btn-reopen-editor-left';
      reopenLeft.className = 'editor-dock-reopen-btn editor-dock-reopen-left';
      reopenLeft.title = '展開左側階層樹面板';
      reopenLeft.textContent = '▶';
      document.body.appendChild(reopenLeft);
    }
    this.reopenLeftBtn = reopenLeft;

    // 3. Collapsible Right Object Properties Dock + Edge Re-open Button
    let rightDock = document.getElementById('free-editor-right-dock');
    if (!rightDock) {
      rightDock = document.createElement('div');
      rightDock.id = 'free-editor-right-dock';
      rightDock.className = 'free-editor-right-dock';
      rightDock.style.display = 'none';
      document.body.appendChild(rightDock);
    }
    this.rightDock = rightDock;

    rightDock.innerHTML = `
      <div class="free-editor-panel-header">
        <h3><span>⚙️ 物件屬性 (Properties)</span></h3>
        <button id="btn-collapse-editor-right" class="btn-subtle" style="font-size: 0.72rem; padding: 2px 8px; background: rgba(255,255,255,0.12); color: #e2e8f0; border: 1px solid rgba(255,255,255,0.2);" title="向右收合面板">▶</button>
      </div>
      <div class="free-prop-body" id="free-prop-body">
        <div>
          <input type="text" id="free-prop-obj-name-input" style="width:100%; background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.2); border-radius:6px; padding:4px 8px; color:#f8fafc; font-size:0.84rem; font-weight:700;" value="洗手台" />
          <div style="font-size: 0.70rem; color: #94a3b8; margin-top: 2px;" id="free-prop-obj-id">ID: sink</div>
        </div>

        <!-- Position X, Y, Z -->
        <div class="free-prop-section">
          <div class="free-prop-section-title">座標 Position (m)</div>
          <div class="free-prop-grid-3">
            <div class="free-prop-item"><label>X</label><input type="number" id="fp-pos-x" step="0.05" /></div>
            <div class="free-prop-item"><label>Y</label><input type="number" id="fp-pos-y" step="0.05" /></div>
            <div class="free-prop-item"><label>Z</label><input type="number" id="fp-pos-z" step="0.05" /></div>
          </div>
        </div>

        <!-- Dimensions L, W, H -->
        <div class="free-prop-section">
          <div class="free-prop-section-title">尺寸 Dimensions (m)</div>
          <div class="free-prop-grid-3">
            <div class="free-prop-item"><label>Length (L)</label><input type="number" id="fp-dim-l" step="0.05" min="0.05" /></div>
            <div class="free-prop-item"><label>Width (W)</label><input type="number" id="fp-dim-w" step="0.05" min="0.05" /></div>
            <div class="free-prop-item"><label>Height (H)</label><input type="number" id="fp-dim-h" step="0.05" min="0.05" /></div>
          </div>
        </div>

        <!-- Rotation X, Y, Z -->
        <div class="free-prop-section">
          <div class="free-prop-section-title">旋轉 Rotation (deg)</div>
          <div class="free-prop-grid-3">
            <div class="free-prop-item"><label>Rot X</label><input type="number" id="fp-rot-x" step="5" /></div>
            <div class="free-prop-item"><label>Rot Y</label><input type="number" id="fp-rot-y" step="5" /></div>
            <div class="free-prop-item"><label>Rot Z</label><input type="number" id="fp-rot-z" step="5" /></div>
          </div>
        </div>

        <!-- Wall-Specific Appearance & Drag Tip (Shown when a Wall is selected) -->
        <div class="free-prop-section" id="fp-wall-appearance-section" style="display:none; border-color:rgba(56,189,248,0.45);">
          <div class="free-prop-section-title">🧱 牆面外觀與控制點 (Wall Style)</div>
          <div style="display:flex; flex-direction:column; gap:8px;">
            <div class="free-prop-row">
              <label>牆面顏色 (Color):</label>
              <input type="color" id="fp-wall-color" value="#e2e8f0" style="width:46px; height:24px; border:none; background:none; cursor:pointer;" />
            </div>
            <div class="free-prop-row">
              <label>透明度 (Opacity): <strong id="fp-wall-opacity-val">100%</strong></label>
              <input type="range" id="fp-wall-opacity" min="0.05" max="1.0" step="0.05" value="1.0" style="width:110px;" />
            </div>
            <div style="font-size:0.68rem; color:#7dd3fc; line-height:1.35;">
              💡 拖曳3D控制球：青色＝拉伸長度、綠色＝調整厚度、橘色＝拉伸高度
            </div>
            <div style="display:flex; gap:6px; margin-top:2px;">
              <button id="fp-btn-dup-wall" class="btn-subtle" style="flex:1; font-size:0.74rem; padding:5px; background:rgba(59,130,246,0.28); color:#bfdbfe;">📋 複製牆面</button>
              <button id="fp-btn-del-wall" class="btn-subtle" style="flex:1; font-size:0.74rem; padding:5px; background:rgba(239,68,68,0.30); color:#fecaca;">🗑️ 刪除牆面</button>
            </div>
          </div>
        </div>

        <!-- Visibility & Collision -->
        <div class="free-prop-section">
          <div class="free-prop-section-title">顯示與碰撞 (State)</div>
          <div style="display: flex; flex-direction: column; gap: 6px;">
            <div class="free-prop-row"><label>顯示 (Visible):</label><input type="checkbox" id="fp-chk-visible" checked /></div>
            <div class="free-prop-row"><label>物理碰撞 (Collision):</label><input type="checkbox" id="fp-chk-collision" checked /></div>
          </div>
        </div>

        <!-- Provenance -->
        <div class="free-prop-section">
          <div class="free-prop-section-title">資料來源 (Provenance)</div>
          <select id="fp-meta-source" style="width: 100%; background: rgba(15,23,42,0.85); color: #cbd5e1; border: 1px solid rgba(255,255,255,0.2); border-radius: 6px; padding: 5px 8px; font-size: 0.76rem;">
            <option value="Observed">實地測繪 (Observed)</option>
            <option value="Estimated">工程估計 (Estimated)</option>
            <option value="Calculated">幾何推導 (Calculated)</option>
            <option value="User Custom">使用者自訂 (User Custom)</option>
          </select>
        </div>

        <!-- Actions -->
        <div style="display: flex; gap: 6px;">
          <button id="fp-btn-reset-obj" class="btn-subtle" style="flex: 1; font-size: 0.74rem; padding: 6px;">🔄 重設物件</button>
          <button id="fp-btn-focus-obj" class="btn-subtle" style="flex: 1; font-size: 0.74rem; padding: 6px; background: rgba(59,130,246,0.25); color: #93c5fd;">🎯 鏡頭置中</button>
        </div>
      </div>
    `;

    let reopenRight = document.getElementById('btn-reopen-editor-right');
    if (!reopenRight) {
      reopenRight = document.createElement('button');
      reopenRight.id = 'btn-reopen-editor-right';
      reopenRight.className = 'editor-dock-reopen-btn editor-dock-reopen-right';
      reopenRight.title = '展開右側屬性面板';
      reopenRight.textContent = '◀';
      document.body.appendChild(reopenRight);
    }
    this.reopenRightBtn = reopenRight;

    // 4. Facility Click Details Card
    let facCard = document.getElementById('facility-details-card');
    if (!facCard) {
      facCard = document.createElement('div');
      facCard.id = 'facility-details-card';
      facCard.className = 'facility-details-card';
      facCard.style.display = 'none';
      document.body.appendChild(facCard);
    }
    this.facilityDetailsCard = facCard;

    // 5. Project Manager Modal (Open / Rename / Duplicate / Delete / New)
    let pmModal = document.getElementById('project-manager-modal');
    if (!pmModal) {
      pmModal = document.createElement('div');
      pmModal.id = 'project-manager-modal';
      pmModal.className = 'global-settings-modal';
      document.body.appendChild(pmModal);
    }
    this.pmModal = pmModal;
  }

  // -----------------------------------------------------------------
  // Event Binding
  // -----------------------------------------------------------------

  bindEvents() {
    // 1. TransformControls with Drag-Batched Undo/Redo
    try {
      this.transformControls = new TransformControls(
        this.sceneManager.camera,
        this.sceneManager.renderer.domElement
      );
      this.transformControls.size = 0.82;

      this.transformControls.addEventListener('dragging-changed', (event) => {
        if (this.sceneManager.controls) {
          this.sceneManager.controls.enabled = !event.value;
        }
        if (event.value) {
          // Drag started: capture ONE pre-drag snapshot
          this._preDragSnapshot = this.captureFullProjectState();
        } else {
          // Drag released: sync final transform and commit ONE undo entry
          this.finalizeActiveObjectSync();
          if (this._preDragSnapshot) {
            this.pushHistorySnapshot(this._preDragSnapshot);
            this._preDragSnapshot = null;
          }
        }
      });

      this.transformControls.addEventListener('change', () => {
        this.onTransformGizmoChange();
      });

      this.sceneManager.scene.add(this.transformControls);
    } catch (err) {
      console.warn('[Free3DEditor] TransformControls fallback:', err);
    }

    // 2. Camera Mode vs Object Mode & Move Step Size + Transform Tool Buttons
    document.getElementById('btn-mode-camera')?.addEventListener('click', (e) => {
      e.currentTarget?.blur();
      this.setControlMode('camera');
    });
    document.getElementById('btn-mode-object')?.addEventListener('click', (e) => {
      e.currentTarget?.blur();
      this.setControlMode('object');
    });
    document.getElementById('free-move-step-select')?.addEventListener('change', (e) => {
      const val = parseFloat(e.target.value);
      if (Number.isFinite(val) && val > 0) {
        this.moveStep = val;
        this.showToast(`📏 鍵盤微調步距已設定為 ${val.toFixed(2)} m`);
      }
    });

    ['translate', 'rotate', 'scale'].forEach(mode => {
      document.getElementById(`btn-tool-${mode}`)?.addEventListener('click', () => {
        this.setControlMode('object');
        this.setTransformMode(mode);
      });
    });

    // 3. Step 9.4 Keyboard Shortcuts (Camera Pan/Orbit + Object Nudge + W/E/R/Esc/Home + Undo/Redo/Save)
    window.addEventListener('keydown', (e) => {
      if (!this.is3DEditMode) return;

      const t = e.target;
      const isFormInput = t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      const isMod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      // Always allow Save/Undo/Redo unless actively typing inside text input
      if (!isFormInput) {
        if (isMod && key === 'z') {
          e.preventDefault();
          if (e.shiftKey) this.redo();
          else this.undo();
          return;
        }
        if (isMod && key === 'y') {
          e.preventDefault();
          this.redo();
          return;
        }
        if (isMod && key === 's') {
          e.preventDefault();
          this.saveCurrentProject();
          return;
        }
      }

      // Strictly block all navigation / transform hotkeys while typing in inputs/modals!
      if (isFormInput) return;

      if (e.key === 'Home') {
        e.preventDefault();
        this.sceneManager.resetCamera();
        return;
      }

      if (key === 'escape') {
        e.preventDefault();
        this.deselect3DObject();
        this.setControlMode('camera');
        return;
      }

      const isCameraNav = (this.controlMode === 'camera') || !this.selected3DMesh || e.altKey;

      if (isCameraNav) {
        const panStep = e.shiftKey ? 1.4 : 0.65;
        if (e.key === 'ArrowUp') { e.preventDefault(); this.sceneManager.panCameraByArrows(panStep, 0); return; }
        if (e.key === 'ArrowDown') { e.preventDefault(); this.sceneManager.panCameraByArrows(-panStep, 0); return; }
        if (e.key === 'ArrowLeft') { e.preventDefault(); this.sceneManager.panCameraByArrows(0, -panStep); return; }
        if (e.key === 'ArrowRight') { e.preventDefault(); this.sceneManager.panCameraByArrows(0, panStep); return; }
        if (key === 'q') { e.preventDefault(); this.sceneManager.orbitCameraAzimuth(-0.10); return; }
        if (key === 'e') { e.preventDefault(); this.sceneManager.orbitCameraAzimuth(0.10); return; }
        return;
      }

      // Object Mode with an active selected 3D object
      if (key === 'w') { e.preventDefault(); this.setTransformMode('translate'); return; }
      if (key === 'e') { e.preventDefault(); this.setTransformMode('rotate'); return; }
      if (key === 'r') { e.preventDefault(); this.setTransformMode('scale'); return; }
      if ((key === 'delete' || key === 'backspace') && this.selectedObjectId?.startsWith('wall-custom-')) {
        e.preventDefault();
        this.deleteSelectedWall();
        return;
      }

      // Directional Keyboard Object Movement (↑ North -Z, ↓ South +Z, ← West -X, → East +X, PageUp +Y, PageDown -Y)
      const step = e.shiftKey ? 0.20 : (this.moveStep || 0.05);
      let dx = 0, dy = 0, dz = 0;
      if (e.key === 'ArrowUp') dz = -step;
      else if (e.key === 'ArrowDown') dz = step;
      else if (e.key === 'ArrowLeft') dx = -step;
      else if (e.key === 'ArrowRight') dx = step;
      else if (e.key === 'PageUp') dy = step;
      else if (e.key === 'PageDown') dy = -step;

      if (dx !== 0 || dy !== 0 || dz !== 0) {
        e.preventDefault();
        this.nudgeSelectedObject(dx, dy, dz);
      }
    });

    // 4. Undo / Redo Toolbar Buttons
    document.getElementById('btn-free-undo')?.addEventListener('click', () => this.undo());
    document.getElementById('btn-free-redo')?.addEventListener('click', () => this.redo());

    // 5. Wall & Clear Students Buttons
    document.getElementById('btn-free-add-wall')?.addEventListener('click', () => this.addNewWall());
    document.getElementById('btn-free-transparent-walls')?.addEventListener('click', () => {
      this.sceneManager.setTransparentWalls(!this.sceneManager.transparentWallsMode);
    });
    document.getElementById('btn-free-clear-students')?.addEventListener('click', () => {
      if (this.studentManager && this.studentManager.clearAllForEditMode) {
        this.studentManager.clearAllForEditMode();
        this.showToast('🧹 已清空場景內所有人物與桌上餐盤（不計入離場紀錄）');
      }
    });

    // 6. Collapsible Left & Right Editor Docks (Step 9.3)
    const setEditorDockState = (side, collapsed) => {
      const dock = side === 'left' ? this.leftDock : this.rightDock;
      const reopen = side === 'left' ? this.reopenLeftBtn : this.reopenRightBtn;
      if (dock) dock.classList.toggle('collapsed', collapsed);
      if (reopen) reopen.style.display = (this.is3DEditMode && collapsed) ? 'flex' : 'none';
      try {
        const prev = JSON.parse(localStorage.getItem('ntust_editor_panel_state_v93') || '{}');
        prev[side + 'Collapsed'] = collapsed;
        localStorage.setItem('ntust_editor_panel_state_v93', JSON.stringify(prev));
      } catch {}
      this.sceneManager.smoothResizeDuringTransition(280);
    };
    this._setEditorDockState = setEditorDockState;

    document.getElementById('btn-collapse-editor-left')?.addEventListener('click', () => setEditorDockState('left', true));
    this.reopenLeftBtn?.addEventListener('click', () => setEditorDockState('left', false));
    document.getElementById('btn-collapse-editor-right')?.addEventListener('click', () => setEditorDockState('right', true));
    this.reopenRightBtn?.addEventListener('click', () => setEditorDockState('right', false));

    // 7. Project Management Buttons
    document.getElementById('btn-proj-save')?.addEventListener('click', () => this.saveCurrentProject());
    document.getElementById('btn-proj-saveas')?.addEventListener('click', () => this.saveAsNewProject());
    document.getElementById('btn-proj-new')?.addEventListener('click', () => this.openNewProjectModal());
    document.getElementById('btn-proj-open')?.addEventListener('click', () => this.openProjectManagerModal());

    document.getElementById('btn-free-export')?.addEventListener('click', () => this.exportProjectJSON());
    const btnImport = document.getElementById('btn-free-import');
    const fileImport = document.getElementById('file-free-layout-json');
    if (btnImport && fileImport) {
      btnImport.addEventListener('click', () => fileImport.click());
      fileImport.addEventListener('change', (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = (evt) => this.importProjectJSON(evt.target.result);
        reader.readAsText(f);
        e.target.value = '';
      });
    }

    // Scheme Preset Switcher inside 3D Editor
    document.getElementById('free-scheme-select')?.addEventListener('change', (e) => {
      const schemeId = e.target.value;
      const pre = this.captureFullProjectState();
      if (this.layoutManager) {
        this.layoutManager.switchLayout(schemeId);
        // Re-clear students because we are still in Edit Mode!
        if (this.is3DEditMode && this.studentManager?.clearAllForEditMode) {
          this.studentManager.clearAllForEditMode();
        }
      }
      this.activeProject.baseLayout = schemeId;
      this.pushHistorySnapshot(pre);
      this.renderSceneHierarchy();
      this.select3DObject(this.selectedObjectId || 'sink');
    });

    // 2D CAD modal & Exit
    document.getElementById('btn-open-2d-cad')?.addEventListener('click', () => {
      this.layoutEditor.draft = this.layoutEditor.captureCurrentState();
      this.layoutEditor.modal.style.display = 'flex';
      this.layoutEditor.updateFormFields();
      this.layoutEditor.render2DPlan();
    });

    document.getElementById('btn-exit-3d-editor')?.addEventListener('click', () => {
      this.applyAndRestartSimulation();
    });

    // 8. Canvas Raycasting Click
    const dom = this.sceneManager.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      this._mouseDownPos = { x: e.clientX, y: e.clientY };
    });
    dom.addEventListener('pointerup', (e) => {
      if (!this._mouseDownPos) return;
      if (Math.hypot(e.clientX - this._mouseDownPos.x, e.clientY - this._mouseDownPos.y) > 6) return;
      this.onCanvasClick(e);
    });

    // 9. Hierarchy Search
    document.getElementById('free-hierarchy-search')?.addEventListener('input', (e) => {
      this.renderSceneHierarchy(e.target.value.trim());
    });

    // 10. Right Properties Inputs (with single-step Undo batching on focus -> change)
    const bindNumProp = (id, field) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('focus', () => {
        this._preInputSnapshot = this.captureFullProjectState();
      });
      el.addEventListener('input', () => {
        this.onPropertyInputChange(field, parseFloat(el.value));
      });
      el.addEventListener('change', () => {
        if (this._preInputSnapshot) {
          this.pushHistorySnapshot(this._preInputSnapshot);
          this._preInputSnapshot = null;
        }
      });
    };

    bindNumProp('fp-pos-x', 'x');
    bindNumProp('fp-pos-y', 'y');
    bindNumProp('fp-pos-z', 'z');
    bindNumProp('fp-dim-l', 'length');
    bindNumProp('fp-dim-w', 'width');
    bindNumProp('fp-dim-h', 'height');
    bindNumProp('fp-rot-x', 'rotX');
    bindNumProp('fp-rot-y', 'rotY');
    bindNumProp('fp-rot-z', 'rotZ');

    // Name edit (walls)
    const nameInput = document.getElementById('free-prop-obj-name-input');
    if (nameInput) {
      nameInput.addEventListener('focus', () => { this._preInputSnapshot = this.captureFullProjectState(); });
      nameInput.addEventListener('change', (e) => {
        if (this.selectedObjectId?.startsWith('wall-custom-')) {
          this.wallManager.updateWall(this.selectedObjectId, { name: e.target.value.trim() || '自訂牆面' });
          this.renderSceneHierarchy();
          if (this._preInputSnapshot) {
            this.pushHistorySnapshot(this._preInputSnapshot);
            this._preInputSnapshot = null;
          }
        }
      });
    }

    // Wall Color & Opacity
    const colorEl = document.getElementById('fp-wall-color');
    if (colorEl) {
      colorEl.addEventListener('focus', () => { this._preInputSnapshot = this.captureFullProjectState(); });
      colorEl.addEventListener('input', (e) => {
        if (this.selectedObjectId?.startsWith('wall-custom-')) {
          this.wallManager.updateWall(this.selectedObjectId, { color: e.target.value });
        }
      });
      colorEl.addEventListener('change', () => {
        if (this._preInputSnapshot) {
          this.pushHistorySnapshot(this._preInputSnapshot);
          this._preInputSnapshot = null;
        }
      });
    }

    const opacEl = document.getElementById('fp-wall-opacity');
    if (opacEl) {
      opacEl.addEventListener('pointerdown', () => { this._preInputSnapshot = this.captureFullProjectState(); });
      opacEl.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value) || 1.0;
        const lbl = document.getElementById('fp-wall-opacity-val');
        if (lbl) lbl.textContent = `${Math.round(val * 100)}%`;
        if (this.selectedObjectId?.startsWith('wall-custom-')) {
          this.wallManager.updateWall(this.selectedObjectId, { opacity: val });
        }
      });
      opacEl.addEventListener('change', () => {
        if (this._preInputSnapshot) {
          this.pushHistorySnapshot(this._preInputSnapshot);
          this._preInputSnapshot = null;
        }
      });
    }

    // Visibility & Collision checkboxes
    document.getElementById('fp-chk-visible')?.addEventListener('change', (e) => {
      const pre = this.captureFullProjectState();
      if (this.selectedObjectId?.startsWith('wall-custom-')) {
        this.wallManager.updateWall(this.selectedObjectId, { visible: e.target.checked });
      } else if (this.selected3DMesh) {
        this.selected3DMesh.visible = e.target.checked;
      }
      this.syncNavigationAndObstacles(true);
      this.pushHistorySnapshot(pre);
    });

    document.getElementById('fp-chk-collision')?.addEventListener('change', (e) => {
      const pre = this.captureFullProjectState();
      if (this.selectedObjectId?.startsWith('wall-custom-')) {
        this.wallManager.updateWall(this.selectedObjectId, { collisionEnabled: e.target.checked });
      } else if (this.selected3DMesh) {
        this.selected3DMesh.userData.collisionEnabled = e.target.checked;
      }
      this.syncNavigationAndObstacles(true);
      this.pushHistorySnapshot(pre);
    });

    // Duplicate & Delete Wall buttons
    document.getElementById('fp-btn-dup-wall')?.addEventListener('click', () => this.duplicateSelectedWall());
    document.getElementById('fp-btn-del-wall')?.addEventListener('click', () => this.deleteSelectedWall());

    // Focus & Reset Object buttons
    document.getElementById('fp-btn-focus-obj')?.addEventListener('click', () => {
      if (this.selected3DMesh && this.sceneManager.controls) {
        const wp = new THREE.Vector3();
        this.selected3DMesh.getWorldPosition(wp);
        this.sceneManager.controls.target.copy(wp);
      }
    });
    document.getElementById('fp-btn-reset-obj')?.addEventListener('click', () => this.resetSelectedObject());
  }

  // -----------------------------------------------------------------
  // Edit Mode Lifecycle (Auto-Clear Students!)
  // -----------------------------------------------------------------

  enter3DEditMode() {
    this.is3DEditMode = true;

    // Step 9.3 Requirement #3: Auto-pause, stop spawning, clear all students, trays, seats & queues
    if (this.studentManager && this.studentManager.clearAllForEditMode) {
      this.studentManager.clearAllForEditMode();
    } else if (this.studentManager) {
      this.studentManager.pause();
    }

    this.toolbar3D.style.display = 'flex';
    this.leftDock.style.display = 'flex';
    this.rightDock.style.display = 'flex';

    // Restore persisted editor dock collapse states
    try {
      const saved = JSON.parse(localStorage.getItem('ntust_editor_panel_state_v93') || '{}');
      this._setEditorDockState('left', !!saved.leftCollapsed);
      this._setEditorDockState('right', !!saved.rightCollapsed);
    } catch {
      this._setEditorDockState('left', false);
      this._setEditorDockState('right', false);
    }

    const schemeSel = document.getElementById('free-scheme-select');
    if (schemeSel && CONFIG.currentLayoutId) {
      schemeSel.value = CONFIG.currentLayoutId;
    }

    const btnToolbar = document.getElementById('btn-toggle-3d-editor');
    if (btnToolbar) btnToolbar.classList.add('active');

    this.updateProjectBadgeUI();
    this.updateUndoRedoUI();
    this.renderSceneHierarchy();
    this.select3DObject(this.selectedObjectId || 'sink');
    this.sceneManager.smoothResizeDuringTransition(280);
  }

  requestExit3DEditMode() {
    if (this.isDirty) {
      const leave = confirm('目前專案有尚未儲存的修改，確定要直接離開編輯模式並套用嗎？\n(點擊「取消」可留在此處按 Save 儲存專案)');
      if (!leave) return false;
    }
    this.applyAndRestartSimulation();
    return true;
  }

  exit3DEditMode(resumeSim = false) {
    this.is3DEditMode = false;
    this.deselect3DObject();

    this.toolbar3D.style.display = 'none';
    this.leftDock.style.display = 'none';
    this.rightDock.style.display = 'none';
    this.reopenLeftBtn.style.display = 'none';
    this.reopenRightBtn.style.display = 'none';
    this.hideFacilityDetails();

    const btnToolbar = document.getElementById('btn-toggle-3d-editor');
    if (btnToolbar) btnToolbar.classList.remove('active');

    if (resumeSim && this.studentManager) {
      this.studentManager._editModeLock = false;
      this.studentManager.initSimulation();
    }
    this.sceneManager.smoothResizeDuringTransition(280);
  }

  applyAndRestartSimulation() {
    this.syncNavigationAndObstacles();
    this.exit3DEditMode(true);
    const navDropdown = document.getElementById('main-nav-dropdown');
    if (navDropdown) navDropdown.value = 'simulation';
    if (window.app && window.app.navigationManager) {
      window.app.navigationManager.activeTab = 'simulation';
    }
    this.showToast('✔ 已同步所有場景配置與碰撞導航，並重新啟動人流模擬！');
  }

  // -----------------------------------------------------------------
  // Undo / Redo Engine (60 Steps)
  // -----------------------------------------------------------------

  pushHistorySnapshot(snapshotObj) {
    if (!snapshotObj) return;
    const serialized = typeof snapshotObj === 'string' ? snapshotObj : JSON.stringify(snapshotObj);
    const currentSerialized = JSON.stringify(this.captureFullProjectState());
    if (serialized === currentSerialized) return; // No actual change

    this.historyStack.push(serialized);
    if (this.historyStack.length > this.maxHistory) {
      this.historyStack.shift();
    }
    this.redoStack = [];
    this.isDirty = true;
    this.updateUndoRedoUI();
    this.updateProjectBadgeUI();
  }

  undo() {
    if (this.historyStack.length === 0) return false;
    const current = JSON.stringify(this.captureFullProjectState());
    this.redoStack.push(current);
    const prevStr = this.historyStack.pop();
    this.restoreFullProjectState(JSON.parse(prevStr));
    this.isDirty = true;
    this.updateUndoRedoUI();
    this.updateProjectBadgeUI();
    this.showToast('↶ 已復原上一步操作 (Undo)');
    return true;
  }

  redo() {
    if (this.redoStack.length === 0) return false;
    const current = JSON.stringify(this.captureFullProjectState());
    this.historyStack.push(current);
    const nextStr = this.redoStack.pop();
    this.restoreFullProjectState(JSON.parse(nextStr));
    this.isDirty = true;
    this.updateUndoRedoUI();
    this.updateProjectBadgeUI();
    this.showToast('↷ 已重做操作 (Redo)');
    return true;
  }

  updateUndoRedoUI() {
    const btnU = document.getElementById('btn-free-undo');
    const btnR = document.getElementById('btn-free-redo');
    const cntU = document.getElementById('free-undo-count');
    const cntR = document.getElementById('free-redo-count');
    if (btnU) btnU.disabled = this.historyStack.length === 0;
    if (btnR) btnR.disabled = this.redoStack.length === 0;
    if (cntU) cntU.textContent = String(this.historyStack.length);
    if (cntR) cntR.textContent = String(this.redoStack.length);
  }

  updateProjectBadgeUI() {
    const nameEl = document.getElementById('free-active-project-name');
    const dotEl = document.getElementById('free-dirty-indicator');
    if (nameEl) nameEl.textContent = this.activeProject?.name || '未命名專案';
    if (dotEl) dotEl.style.display = this.isDirty ? 'inline' : 'none';
  }

  // -----------------------------------------------------------------
  // Complete Project State Serialization / Restoration
  // -----------------------------------------------------------------

  captureFullProjectState() {
    const captureMesh = (id) => {
      const m = this.get3DObjectMesh(id);
      if (!m) return null;
      return {
        x: Number(m.position.x.toFixed(3)),
        y: Number(m.position.y.toFixed(3)),
        z: Number(m.position.z.toFixed(3)),
        rotX: Number(THREE.MathUtils.radToDeg(m.rotation.x).toFixed(2)),
        rotY: Number(THREE.MathUtils.radToDeg(m.rotation.y).toFixed(2)),
        rotZ: Number(THREE.MathUtils.radToDeg(m.rotation.z).toFixed(2)),
        scaleX: Number(m.scale.x.toFixed(3)),
        scaleY: Number(m.scale.y.toFixed(3)),
        scaleZ: Number(m.scale.z.toFixed(3)),
        visible: m.visible
      };
    };

    const stations = {};
    for (let i = 1; i <= 11; i++) {
      stations[`station-${i}`] = captureMesh(`station-${i}`);
    }

    const tables = {};
    (CONFIG.diningHall.tables || []).forEach(t => {
      tables[`table-${t.id}`] = captureMesh(`table-${t.id}`);
    });

    const pillars = {};
    ['P01', 'P02', 'P03', 'P04'].forEach(pid => {
      pillars[`pillar-${pid}`] = captureMesh(`pillar-${pid}`);
    });

    const partitions = {
      'partition-S01_Left': captureMesh('partition-S01_Left'),
      'partition-S01_Right': captureMesh('partition-S01_Right')
    };

    const archObjects = {};
    this.getEditableArchObjectIds().forEach(aid => {
      archObjects[aid] = captureMesh(aid);
    });

    return {
      version: '9.7',
      baseLayout: CONFIG.currentLayoutId || this.activeProject.baseLayout || 'before',
      oneWayStairs: CONFIG.currentParameters.oneWayStairs ? JSON.parse(JSON.stringify(CONFIG.currentParameters.oneWayStairs)) : null,
      recyclingOrder: CONFIG.currentParameters.recyclingOrder ? [...CONFIG.currentParameters.recyclingOrder] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      stairs: {
        left: {
          centerX: CONFIG.stairs.left.centerX,
          centerZ: CONFIG.stairs.left.centerZ,
          rotationDeg: CONFIG.stairs.left.rotationDeg,
          width: CONFIG.stairs.left.width,
          depth: CONFIG.stairs.left.depth,
          height: CONFIG.stairs.left.height,
          topLandingDepth: CONFIG.stairs.left.topLandingDepth || 1.00,
          flight1Steps: CONFIG.stairs.left.flight1Steps,
          flight2Steps: CONFIG.stairs.left.flight2Steps,
          stepDepth: CONFIG.stairs.left.stepDepth,
          stepRise: CONFIG.stairs.left.stepRise,
          landingLength: CONFIG.stairs.left.landingLength,
          landingHeight: CONFIG.stairs.left.landingHeight
        },
        right: {
          centerX: CONFIG.stairs.right.centerX,
          centerZ: CONFIG.stairs.right.centerZ,
          rotationDeg: CONFIG.stairs.right.rotationDeg,
          width: CONFIG.stairs.right.width,
          depth: CONFIG.stairs.right.depth,
          height: CONFIG.stairs.right.height,
          topLandingDepth: CONFIG.stairs.right.topLandingDepth || 1.00,
          flight1Steps: CONFIG.stairs.right.flight1Steps,
          flight2Steps: CONFIG.stairs.right.flight2Steps,
          stepDepth: CONFIG.stairs.right.stepDepth,
          stepRise: CONFIG.stairs.right.stepRise,
          landingLength: CONFIG.stairs.right.landingLength,
          landingHeight: CONFIG.stairs.right.landingHeight
        }
      },
      sink: captureMesh('sink'),
      entrance: captureMesh('entrance'),
      stations,
      tables,
      pillars,
      partitions,
      archObjects,
      walls: this.wallManager ? this.wallManager.exportWalls() : [],
      labelSettings: window.app?.labelSettingsManager ? window.app.labelSettingsManager.exportState() : null,
      simParams: {
        inflowLeft: CONFIG.currentParameters.inflowLeft,
        inflowRight: CONFIG.currentParameters.inflowRight,
        outflowDining: CONFIG.currentParameters.outflowDining,
        avgWalkSpeed: CONFIG.currentParameters.avgWalkSpeed,
        simDuration: CONFIG.currentParameters.simDuration,
        randomSeed: CONFIG.currentParameters.randomSeed,
        activeScenario: CONFIG.currentParameters.activeScenario
      },
      provenance: document.getElementById('fp-meta-source')?.value || 'Observed'
    };
  }

  restoreFullProjectState(state) {
    if (!state) return;

    const applyMesh = (id, t) => {
      if (!t) return;
      const m = this.get3DObjectMesh(id);
      if (!m) return;
      m.position.set(t.x || 0, t.y || 0, t.z || 0);
      m.rotation.set(
        THREE.MathUtils.degToRad(t.rotX || 0),
        THREE.MathUtils.degToRad(t.rotY || 0),
        THREE.MathUtils.degToRad(t.rotZ || 0)
      );
      m.scale.set(t.scaleX || 1, t.scaleY || 1, t.scaleZ || 1);
      m.visible = t.visible !== undefined ? !!t.visible : true;
    };

    // 1. Restore Stairs Geometry & Rebuilds
    if (state.stairs) {
      ['left', 'right'].forEach(side => {
        if (state.stairs[side]) {
          Object.assign(CONFIG.stairs[side], state.stairs[side]);
          if (this.sceneManager.facilities?.rebuildStair) {
            this.sceneManager.facilities.rebuildStair(side);
          }
        }
      });
    }

    // 2. Restore One-Way Stair Rules & Recycling Order
    CONFIG.currentParameters.oneWayStairs = state.oneWayStairs ? JSON.parse(JSON.stringify(state.oneWayStairs)) : null;
    if (state.recyclingOrder) {
      CONFIG.currentParameters.recyclingOrder = [...state.recyclingOrder];
    }
    if (this.sceneManager.facilities?.setStairDirectionVisuals) {
      this.sceneManager.facilities.setStairDirectionVisuals('left', state.oneWayStairs?.left || 'bidirectional');
      this.sceneManager.facilities.setStairDirectionVisuals('right', state.oneWayStairs?.right || 'bidirectional');
    }

    // 3. Restore Sink, Entrance, Stations, Tables, Pillars, Partitions
    const isAfterBNow = !!(CONFIG.isAfterBLayout && CONFIG.isAfterBLayout());
    if (!isAfterBNow) {
      applyMesh('sink', state.sink);
    } else {
      const bSink = this.get3DObjectMesh('sink');
      if (bSink) bSink.visible = false;
    }
    applyMesh('entrance', state.entrance);
    if (state.stations) Object.entries(state.stations).forEach(([id, t]) => applyMesh(id, t));
    if (state.tables) Object.entries(state.tables).forEach(([id, t]) => applyMesh(id, t));
    if (state.pillars) Object.entries(state.pillars).forEach(([id, t]) => applyMesh(id, t));
    if (state.partitions) Object.entries(state.partitions).forEach(([id, t]) => applyMesh(id, t));
    if (state.archObjects) {
      Object.entries(state.archObjects).forEach(([id, t]) => applyMesh(id, t));
    } else if (this.sceneManager.syncFloorsToStairs) {
      this.sceneManager.syncFloorsToStairs();
    }

    // 4. Restore Custom Walls
    if (this.wallManager) {
      this.wallManager.importWalls(state.walls || []);
    }

    // 5. Restore Label Settings
    if (state.labelSettings && window.app?.labelSettingsManager) {
      window.app.labelSettingsManager.importState(state.labelSettings);
    }

    // 6. Restore Sim Params
    if (state.simParams) {
      Object.assign(CONFIG.currentParameters, state.simParams);
    }

    // 7. Re-sync collisions, seats, queues, and UI
    this.syncNavigationAndObstacles();
    this.renderSceneHierarchy();

    if (this.selectedObjectId && this.get3DObjectMesh(this.selectedObjectId)) {
      this.select3DObject(this.selectedObjectId);
    } else {
      this.deselect3DObject();
    }
  }

  /**
   * Step 9.4: Synchronize ALL edited 3D objects (Partitions, Walls, Pillars, Tables, Sink, Stations)
   * into World Bounding Boxes, Rotated OBBs (CONFIG.dynamicOBBs), Seats, Queues, Flow Diagram, and 2D A* NavGrid!
   * @param {boolean} rebuildNav - Set false during active drag to avoid frame lag; true on release / numeric edit / undo / redo / load
   */
  syncNavigationAndObstacles(rebuildNav = true) {
    // Helper: create a rotated 2D OBB from a Three.js mesh and base local dimensions (length along X, depth along Z)
    const buildOBB = (name, mesh, baseL, baseD) => {
      if (!mesh || !mesh.visible || mesh.userData.collisionEnabled === false) return null;
      mesh.updateMatrixWorld(true);
      const halfL = Math.max(0.05, (baseL * Math.abs(mesh.scale.x || 1)) / 2);
      const halfT = Math.max(0.05, (baseD * Math.abs(mesh.scale.z || 1)) / 2);
      const rotY = mesh.rotation.y || 0;
      const wp = new THREE.Vector3();
      mesh.getWorldPosition(wp);
      return {
        name,
        cx: wp.x,
        cz: wp.z,
        halfL,
        halfT,
        cosR: Math.cos(rotY),
        sinR: Math.sin(rotY),
        enabled: true
      };
    };

    const dynamicOBBs = [];

    // 1. Sync Sink (Step 9.8 Item 4: In After B, ground-floor Before sink NEVER exists or creates a collider!)
    const isAfterB = !!(CONFIG.isAfterBLayout && CONFIG.isAfterBLayout());
    const sinkMesh = this.get3DObjectMesh('sink');
    if (sinkMesh) {
      if (isAfterB) {
        sinkMesh.visible = false;
      } else {
        CONFIG.sink.x = sinkMesh.position.x;
        CONFIG.sink.z = sinkMesh.position.z;
        CONFIG.sink.userStandX = sinkMesh.position.x;
        CONFIG.sink.userStandZ = sinkMesh.position.z - 0.50;
      }
      const sinkObs = CONFIG.obstacles.find(o => o.name === 'SinkCounter');
      if (sinkObs) {
        const hw = ((CONFIG.sink.width || 0.60) * Math.abs(sinkMesh.scale.x || 1)) / 2;
        const hd = ((CONFIG.sink.depth || 0.50) * Math.abs(sinkMesh.scale.z || 1)) / 2;
        if (!isAfterB && sinkMesh.visible && sinkMesh.userData.collisionEnabled !== false) {
          sinkObs.minX = sinkMesh.position.x - hw;
          sinkObs.maxX = sinkMesh.position.x + hw;
          sinkObs.minZ = sinkMesh.position.z - hd;
          sinkObs.maxZ = sinkMesh.position.z + hd;
        } else {
          sinkObs.minX = 999; sinkObs.maxX = 999; sinkObs.minZ = 999; sinkObs.maxZ = 999;
        }
      }
    }

    // 2. Sync Recycling Stations 1..11 & live RecyclingFacilities bounds
    let recMinX = Infinity, recMaxX = -Infinity, recMinZ = Infinity, recMaxZ = -Infinity;
    for (let i = 1; i <= 11; i++) {
      const grp = this.get3DObjectMesh(`station-${i}`);
      const st = CONFIG.recyclingStations.find(s => s.id === i);
      if (grp && st) {
        st.x = grp.position.x;
        st.z = grp.position.z;
        if (grp.visible) {
          const halfW = (st.container === 'wooden_cabinet' ? 0.344 : 0.30) * Math.abs(grp.scale.x || 1);
          const halfD = (st.container === 'wooden_cabinet' ? 0.36 : 0.25) * Math.abs(grp.scale.z || 1);
          recMinX = Math.min(recMinX, grp.position.x - halfW);
          recMaxX = Math.max(recMaxX, grp.position.x + halfW);
          recMinZ = Math.min(recMinZ, grp.position.z - halfD);
          recMaxZ = Math.max(recMaxZ, grp.position.z + halfD);
        }
      }
    }
    const recObs = CONFIG.obstacles.find(o => o.name === 'RecyclingFacilities');
    if (recObs && Number.isFinite(recMinX)) {
      recObs.minX = Math.min(-2.95, recMinX);
      recObs.maxX = Math.max(2.95, recMaxX);
      recObs.minZ = Math.min(-1.40, recMinZ);
      recObs.maxZ = Math.max(-0.48, recMaxZ);
    }

    // 3. Sync Wood Slat Partitions (Step 9.4: ZERO ghost obstacles — replace static AABB with exact live OBB!)
    const partConfigs = CONFIG.diningHall.partitions || [];
    const partDefs = [
      { id: 'partition-S01_Left', obsName: 'Partition_Slat_Left', idx: 0 },
      { id: 'partition-S01_Right', obsName: 'Partition_Slat_Right', idx: 1 }
    ];
    partDefs.forEach(pd => {
      const mesh = this.get3DObjectMesh(pd.id);
      const ptCfg = partConfigs[pd.idx] || { length: 2.30, width: 0.12 };
      // Neutralize static AABB so old position NEVER leaves an invisible wall behind!
      const staticObs = CONFIG.obstacles.find(o => o.name === pd.obsName);
      if (staticObs) {
        staticObs.minX = 999; staticObs.maxX = 999; staticObs.minZ = 999; staticObs.maxZ = 999;
      }
      if (mesh) {
        const obb = buildOBB(pd.obsName, mesh, ptCfg.length || 2.30, ptCfg.width || 0.12);
        if (obb) dynamicOBBs.push(obb);
      }
    });

    // 4. Sync Structural Pillars P01..P04 (live OBB, zero ghost obstacles)
    ['P01', 'P02', 'P03', 'P04'].forEach(pid => {
      const mesh = this.get3DObjectMesh(`pillar-${pid}`);
      const staticObs = CONFIG.obstacles.find(o => o.name === `Pillar_${pid}`);
      if (staticObs) {
        staticObs.minX = 999; staticObs.maxX = 999; staticObs.minZ = 999; staticObs.maxZ = 999;
      }
      if (mesh) {
        const obb = buildOBB(`Pillar_${pid}`, mesh, 0.45, 0.45);
        if (obb) dynamicOBBs.push(obb);
      }
    });

    // 5. Sync Dining Tables, Seat World & Approach Positions, and Tight Table Colliders (OBB if rotated)
    if (this.sceneManager.diningTableManager) {
      this.sceneManager.diningTableManager.updateSeatWorldPositions();
      (this.sceneManager.diningTableManager.tables || []).forEach(tbl => {
        const grp = tbl.group;
        if (!grp) return;
        const obs = CONFIG.obstacles.find(o => o.name === `Table_${tbl.id}`);
        const isActive = grp.visible && grp.userData.collisionEnabled !== false;
        const isRotated = Math.abs(grp.rotation.y || 0) > 0.02;

        if (!isActive) {
          if (obs) { obs.minX = 999; obs.maxX = 999; obs.minZ = 999; obs.maxZ = 999; }
        } else if (isRotated) {
          if (obs) { obs.minX = 999; obs.maxX = 999; obs.minZ = 999; obs.maxZ = 999; }
          const obb = buildOBB(`Table_${tbl.id}`, grp, tbl.length, 1.56);
          if (obb) dynamicOBBs.push(obb);
        } else if (obs) {
          const halfL = (tbl.length * Math.abs(grp.scale.x || 1)) / 2;
          const halfD = 0.78 * Math.abs(grp.scale.z || 1); // Step 9.4 tight tabletop+bench depth
          obs.minX = grp.position.x - halfL;
          obs.maxX = grp.position.x + halfL;
          obs.minZ = grp.position.z - halfD;
          obs.maxZ = grp.position.z + halfD;
        }
      });
    }

    // 5.5 Step 9.7: Sync Editable Architectural Walls, Floors & Top Platforms into Collisions & Walkable Floor Bounds
    const archWallIds = [
      'wall-arch-north', 'wall-arch-south-left', 'wall-arch-south-right',
      'wall-dining-south', 'wall-dining-west', 'wall-dining-east'
    ];
    archWallIds.forEach(wid => {
      const m = this.get3DObjectMesh(wid);
      if (!m) return;
      const bd = m.userData?.baseDims || { length: 2.0, width: 0.15 };
      const init = this.initialObjectTransforms[wid];
      const movedOrScaled = init && (
        m.position.distanceTo(init.pos) > 0.02 ||
        Math.abs(m.rotation.y - init.rot.y) > 0.02 ||
        m.scale.distanceTo(init.scale) > 0.02 ||
        !m.visible || m.userData.collisionEnabled === false
      );
      if (movedOrScaled) {
        // Neutralize legacy static AABB if SouthWallLeft / SouthWallRight was moved or hidden
        if (wid === 'wall-arch-south-left') {
          const sObs = CONFIG.obstacles.find(o => o.name === 'SouthWallLeft');
          if (sObs) { sObs.minX = 999; sObs.maxX = 999; sObs.minZ = 999; sObs.maxZ = 999; }
        } else if (wid === 'wall-arch-south-right') {
          const sObs = CONFIG.obstacles.find(o => o.name === 'SouthWallRight');
          if (sObs) { sObs.minX = 999; sObs.maxX = 999; sObs.minZ = 999; sObs.maxZ = 999; }
        }
        const obb = buildOBB(wid, m, bd.length, bd.width);
        if (obb) dynamicOBBs.push(obb);
      }
    });

    // Sync Walkable Floor Bounds from editable floor-dining & floor-corridor (shrinking floor clamps students inside floor!)
    const diningFloor = this.get3DObjectMesh('floor-dining');
    const corridorFloor = this.get3DObjectMesh('floor-corridor');
    const recFloor = this.get3DObjectMesh('floor-recycling');
    CONFIG.walkableFloorBounds = CONFIG.walkableFloorBounds || {};
    if (diningFloor && diningFloor.visible) {
      const bd = diningFloor.userData?.baseDims || { length: 12.0, width: 10.0 };
      const hw = (bd.length * Math.abs(diningFloor.scale.x || 1)) / 2;
      const hd = (bd.width * Math.abs(diningFloor.scale.z || 1)) / 2;
      CONFIG.walkableFloorBounds.dining = {
        minX: diningFloor.position.x - hw,
        maxX: diningFloor.position.x + hw,
        minZ: diningFloor.position.z - hd,
        maxZ: diningFloor.position.z + hd
      };
    }
    if (corridorFloor && corridorFloor.visible) {
      const bd = corridorFloor.userData?.baseDims || { length: 21.0, width: 14.0 };
      const hw = (bd.length * Math.abs(corridorFloor.scale.x || 1)) / 2;
      const hd = (bd.width * Math.abs(corridorFloor.scale.z || 1)) / 2;
      let cMinX = corridorFloor.position.x - hw;
      let cMaxX = corridorFloor.position.x + hw;
      let cMinZ = corridorFloor.position.z - hd;
      let cMaxZ = corridorFloor.position.z + hd;
      if (recFloor && recFloor.visible && Math.abs((recFloor.scale.x || 1) - 1) > 0.02) {
        const rbd = recFloor.userData?.baseDims || { length: 6.20, width: 2.50 };
        const rhw = (rbd.length * Math.abs(recFloor.scale.x || 1)) / 2;
        cMinX = Math.max(cMinX, recFloor.position.x - rhw);
        cMaxX = Math.min(cMaxX, recFloor.position.x + rhw);
      }
      CONFIG.walkableFloorBounds.corridor = { minX: cMinX, maxX: cMaxX, minZ: cMinZ, maxZ: cMaxZ };
    }

    // Sync edited Stair Top Platforms & After B Top Sinks
    ['left', 'right'].forEach(side => {
      const plat = this.get3DObjectMesh(`platform-${side}-top`);
      if (plat) {
        const bd = plat.userData?.baseDims || { length: 1.00 };
        CONFIG.stairs[side].topLandingDepth = Math.max(0.40, Number((bd.length * Math.abs(plat.scale.z || 1)).toFixed(2)));
      }
      const sinkKey = side === 'left' ? 'sink_left' : 'sink_right';
      const sMesh = this.get3DObjectMesh(sinkKey);
      if (sMesh && CONFIG.afterBConfig?.sinks?.[sinkKey]) {
        const sCfg = CONFIG.afterBConfig.sinks[sinkKey];
        sCfg.x = sMesh.position.x;
        sCfg.y = sMesh.position.y;
        sCfg.z = sMesh.position.z;
        sCfg.userStandX = sMesh.position.x;
        sCfg.userStandY = sMesh.position.y;
        sCfg.userStandZ = sMesh.position.z + 0.53;
      }
    });

    CONFIG.dynamicOBBs = dynamicOBBs;

    // 6. Sync Custom Walls OBBs & Obstruction Warnings
    if (this.wallManager) {
      this.wallManager.syncWallObstacles();
      this.wallManager.checkObstructions();
    }

    // 7. Rebuild StudentManager facility service/queue spots
    if (this.studentManager && this.studentManager.initFacilityQueues) {
      this.studentManager.initFacilityQueues();
    }

    // 8. Step 9.4: Rebuild 2D A* NavGrid (deferred until drag release / edit completion!)
    if (rebuildNav && this.studentManager && this.studentManager.rebuildNavGrid) {
      this.studentManager.rebuildNavGrid();
    }

    // 9. Rebuild FlowDiagram node positions
    if (window.app && window.app.flowDiagramManager && window.app.flowDiagramManager.rebuildVisuals) {
      window.app.flowDiagramManager.rebuildVisuals();
    }
  }

  // -----------------------------------------------------------------
  // Wall Creation / Duplication / Deletion
  // -----------------------------------------------------------------

  addNewWall() {
    const pre = this.captureFullProjectState();
    const count = this.wallManager.getAllWalls().length;
    const wall = this.wallManager.addWall({
      name: `自訂牆面 ${count + 1}`,
      length: 3.00,
      width: 0.15,
      height: 2.80,
      x: 0.0,
      y: 0.0,
      z: 2.20 + (count % 4) * 0.45,
      rotY: 0,
      color: '#e2e8f0',
      opacity: 1.0,
      visible: true,
      collisionEnabled: true
    });
    this.pushHistorySnapshot(pre);
    this.syncNavigationAndObstacles(true);
    this.renderSceneHierarchy();
    this.select3DObject(wall.id);
    this.showToast(`🧱 已新增 ${wall.name} (3.00 × 0.15 × 2.80 m)`);
    return wall;
  }

  duplicateSelectedWall() {
    if (!this.selectedObjectId?.startsWith('wall-custom-')) return;
    const pre = this.captureFullProjectState();
    const dup = this.wallManager.duplicateWall(this.selectedObjectId);
    if (dup) {
      this.pushHistorySnapshot(pre);
      this.syncNavigationAndObstacles(true);
      this.renderSceneHierarchy();
      this.select3DObject(dup.id);
      this.showToast(`📋 已複製牆面：${dup.name}`);
    }
  }

  deleteSelectedWall() {
    if (!this.selectedObjectId?.startsWith('wall-custom-')) return;
    const pre = this.captureFullProjectState();
    const w = this.wallManager.getWall(this.selectedObjectId);
    const wName = w ? w.name : this.selectedObjectId;
    this.deselect3DObject();
    this.wallManager.deleteWall(w ? w.id : this.selectedObjectId);
    this.pushHistorySnapshot(pre);
    this.syncNavigationAndObstacles(true);
    this.renderSceneHierarchy();
    this.showToast(`🗑️ 已刪除牆面：${wName}（已同步移除碰撞範圍）`);
  }

  // -----------------------------------------------------------------
  // Flask Permanent Project Management (Save, Save As, New, Open, Rename, Duplicate, Delete)
  // -----------------------------------------------------------------

  async saveCurrentProject() {
    if (!this.activeProject?.id) {
      return this.saveAsNewProject();
    }
    const payload = {
      name: this.activeProject.name,
      description: this.activeProject.description || '',
      baseLayout: CONFIG.currentLayoutId || this.activeProject.baseLayout || 'before',
      data: this.captureFullProjectState()
    };
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(this.activeProject.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (json.status === 'ok') {
        this.activeProject = json.project;
        this.isDirty = false;
        this.updateProjectBadgeUI();
        this.showToast(`💾 已永久儲存專案「${this.activeProject.name}」`);
        return json.project;
      }
      alert('儲存失敗：' + (json.message || 'Unknown error'));
    } catch (e) {
      alert('無法連線至後端伺服器儲存專案：' + e.message);
    }
    return null;
  }

  async saveAsNewProject(presetName = null) {
    const defaultName = presetName || `${this.activeProject?.name || '自訂配置'} - 新方案`;
    const name = presetName || prompt('請輸入新專案名稱（例如：自訂測試方案 01、After B 改良版）：', defaultName);
    if (!name || !name.trim()) return null;

    const payload = {
      name: name.trim(),
      description: `建立於 ${new Date().toLocaleString()}`,
      baseLayout: CONFIG.currentLayoutId || 'before',
      source: 'User Custom',
      data: this.captureFullProjectState()
    };

    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (json.status === 'ok') {
        this.activeProject = json.project;
        this.isDirty = false;
        this.updateProjectBadgeUI();
        this.showToast(`📑 已另存新專案「${this.activeProject.name}」`);
        return json.project;
      }
      alert('另存失敗：' + (json.message || 'Unknown error'));
    } catch (e) {
      alert('另存失敗：' + e.message);
    }
    return null;
  }

  openNewProjectModal() {
    if (this.isDirty && !confirm('目前專案有未儲存的修改，確定要建立新專案嗎？')) return;

    this.pmModal.innerHTML = `
      <div class="global-settings-dialog" style="width: 520px;">
        <div class="gs-header">
          <div>
            <h2>✨ 新增場景專案 (New Project)</h2>
            <div class="gs-sub">建立獨立的 JSON 專案檔，不會覆蓋其他方案</div>
          </div>
          <button class="btn-page-close" id="btn-close-pm" style="color:#fff;">&times;</button>
        </div>
        <div class="gs-body">
          <div>
            <label style="font-size:0.80rem; font-weight:700; color:#334155;">專案名稱 (Project Name)：</label>
            <input type="text" id="pm-new-name" value="自訂測試方案 01" style="width:100%; margin-top:6px; padding:8px 12px; border:1px solid #cbd5e1; border-radius:8px; font-size:0.86rem;" />
          </div>
          <div>
            <label style="font-size:0.80rem; font-weight:700; color:#334155;">初始配置來源 (Starting Configuration)：</label>
            <div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">
              <label class="gs-toggle-item"><input type="radio" name="pm-new-src" value="current" checked /> <span>📋 從目前畫面配置複製 (Copy Current Configuration)</span></label>
              <label class="gs-toggle-item"><input type="radio" name="pm-new-src" value="default" /> <span>📐 使用原始實測預設配置 (Use Original Default Baseline)</span></label>
            </div>
          </div>
        </div>
        <div class="gs-footer">
          <button class="gs-btn" id="pm-new-cancel">取消</button>
          <button class="btn-primary" id="pm-new-confirm" style="padding:7px 18px; border-radius:8px;">建立並儲存專案</button>
        </div>
      </div>
    `;
    this.pmModal.style.display = 'flex';

    const closePm = () => { this.pmModal.style.display = 'none'; };
    document.getElementById('btn-close-pm')?.addEventListener('click', closePm);
    document.getElementById('pm-new-cancel')?.addEventListener('click', closePm);
    document.getElementById('pm-new-confirm')?.addEventListener('click', async () => {
      const name = document.getElementById('pm-new-name')?.value.trim();
      if (!name) { alert('請輸入專案名稱'); return; }
      const srcMode = document.querySelector('input[name="pm-new-src"]:checked')?.value || 'current';
      if (srcMode === 'default' && this.defaultBaselineSnapshot) {
        this.restoreFullProjectState(JSON.parse(JSON.stringify(this.defaultBaselineSnapshot)));
      }
      this.historyStack = [];
      this.redoStack = [];
      this.updateUndoRedoUI();
      await this.saveAsNewProject(name);
      closePm();
    });
  }

  async openProjectManagerModal() {
    this.pmModal.innerHTML = `
      <div class="global-settings-dialog" style="width: 720px;">
        <div class="gs-header">
          <div>
            <h2>📂 場景專案管理 (Open / Manage Projects)</h2>
            <div class="gs-sub">所有專案皆永久儲存於 Flask 後端獨立 JSON 檔案 (data/projects/*.json)</div>
          </div>
          <button class="btn-page-close" id="btn-close-pm" style="color:#fff;">&times;</button>
        </div>
        <div class="gs-body">
          <div id="pm-list-container" class="pm-project-list">載入專案列表中...</div>
        </div>
        <div class="gs-footer">
          <button class="gs-btn" id="pm-btn-new-from-list">✨ 新增專案 (New Project)</button>
          <button class="gs-btn" id="pm-close-footer">關閉</button>
        </div>
      </div>
    `;
    this.pmModal.style.display = 'flex';

    const closePm = () => { this.pmModal.style.display = 'none'; };
    document.getElementById('btn-close-pm')?.addEventListener('click', closePm);
    document.getElementById('pm-close-footer')?.addEventListener('click', closePm);
    document.getElementById('pm-btn-new-from-list')?.addEventListener('click', () => this.openNewProjectModal());

    await this.refreshProjectListUI();
  }

  async refreshProjectListUI() {
    const container = document.getElementById('pm-list-container');
    if (!container) return;

    try {
      const res = await fetch('/api/projects');
      const json = await res.json();
      const projects = json.projects || [];

      if (projects.length === 0) {
        container.innerHTML = `<div style="padding:24px; text-align:center; color:#64748b; font-size:0.84rem;">尚無已儲存的自訂專案，請點擊下方「✨ 新增專案」或上方「📑 Save As」儲存目前配置！</div>`;
        return;
      }

      container.innerHTML = projects.map(p => `
        <div class="pm-project-row ${this.activeProject?.id === p.id ? 'active' : ''}" data-pid="${p.id}">
          <div class="pm-project-meta">
            <h4>📁 ${p.name} ${this.activeProject?.id === p.id ? '<span style="color:#2563eb; font-size:0.72rem;">(目前開啟)</span>' : ''}</h4>
            <small>基準：${p.baseLayout} ｜ 自訂牆面：${p.wallCount || 0} 面 ｜ 更新：${p.updatedAt || '-'}</small>
          </div>
          <div class="pm-project-actions">
            <button class="gs-btn pm-act-open" data-id="${p.id}">開啟</button>
            <button class="gs-btn pm-act-rename" data-id="${p.id}" data-name="${p.name}">✏️ 改名</button>
            <button class="gs-btn pm-act-dup" data-id="${p.id}" data-name="${p.name}">📋 複製</button>
            <button class="gs-btn gs-btn-danger pm-act-del" data-id="${p.id}" data-name="${p.name}">🗑️ 刪除</button>
          </div>
        </div>
      `).join('');

      container.querySelectorAll('.pm-act-open').forEach(btn => {
        btn.addEventListener('click', async () => {
          if (this.isDirty && !confirm('目前專案有尚未儲存的修改，確定要切換專案嗎？')) return;
          await this.loadProjectById(btn.dataset.id);
          this.pmModal.style.display = 'none';
        });
      });

      container.querySelectorAll('.pm-act-rename').forEach(btn => {
        btn.addEventListener('click', async () => {
          const newName = prompt('請輸入新的專案名稱：', btn.dataset.name);
          if (!newName || !newName.trim()) return;
          const r = await fetch(`/api/projects/${encodeURIComponent(btn.dataset.id)}/rename`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: newName.trim() })
          });
          const j = await r.json();
          if (j.status === 'ok') {
            if (this.activeProject?.id === btn.dataset.id) {
              this.activeProject.name = j.project.name;
              this.updateProjectBadgeUI();
            }
            await this.refreshProjectListUI();
            this.showToast(`✏️ 已重新命名為「${j.project.name}」`);
          }
        });
      });

      container.querySelectorAll('.pm-act-dup').forEach(btn => {
        btn.addEventListener('click', async () => {
          const dupName = prompt('請輸入複製後的專案名稱：', `${btn.dataset.name} (複製)`);
          if (!dupName || !dupName.trim()) return;
          const r = await fetch(`/api/projects/${encodeURIComponent(btn.dataset.id)}/duplicate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: dupName.trim() })
          });
          const j = await r.json();
          if (j.status === 'ok') {
            await this.refreshProjectListUI();
            this.showToast(`📋 已複製為新專案「${j.project.name}」`);
          }
        });
      });

      container.querySelectorAll('.pm-act-del').forEach(btn => {
        btn.addEventListener('click', async () => {
          if (!confirm(`確定要永久刪除專案「${btn.dataset.name}」嗎？此操作無法復原（不會影響歷史研究與實測資料）。`)) return;
          const r = await fetch(`/api/projects/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
          const j = await r.json();
          if (j.status === 'ok') {
            if (this.activeProject?.id === btn.dataset.id) {
              this.activeProject.id = null;
              this.isDirty = true;
              this.updateProjectBadgeUI();
            }
            await this.refreshProjectListUI();
            this.showToast(`🗑️ 已刪除專案「${btn.dataset.name}」`);
          }
        });
      });
    } catch (e) {
      container.innerHTML = `<div style="color:#dc2626; padding:12px;">讀取專案列表失敗：${e.message}</div>`;
    }
  }

  async loadProjectById(projectId) {
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`);
      const json = await res.json();
      if (json.status === 'ok' && json.project) {
        this.activeProject = json.project;
        this.restoreFullProjectState(json.project.data);
        this.historyStack = [];
        this.redoStack = [];
        this.isDirty = false;
        this.updateUndoRedoUI();
        this.updateProjectBadgeUI();
        this.showToast(`📂 已開啟專案「${json.project.name}」`);
        return json.project;
      }
    } catch (e) {
      alert('載入專案失敗：' + e.message);
    }
    return null;
  }

  exportProjectJSON() {
    const doc = {
      id: this.activeProject?.id || `export_${Date.now()}`,
      name: this.activeProject?.name || 'NTUST_Scene_Export',
      createdAt: this.activeProject?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      data: this.captureFullProjectState()
    };
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(doc, null, 2));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = `${(doc.name || 'scene').replace(/\s+/g, '_')}.json`;
    a.click();
  }

  importProjectJSON(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      const state = parsed.data || parsed;
      const pre = this.captureFullProjectState();
      this.restoreFullProjectState(state);
      if (parsed.name) this.activeProject.name = parsed.name;
      this.activeProject.id = null; // Prompt save as new or save
      this.pushHistorySnapshot(pre);
      this.showToast(`📥 已成功匯入場景設定「${this.activeProject.name}」`);
    } catch (e) {
      alert('匯入 JSON 失敗：' + e.message);
    }
  }

  // -----------------------------------------------------------------
  // Object Selection, Hierarchy Tree & Live Properties Sync
  // -----------------------------------------------------------------

  setControlMode(mode) {
    this.controlMode = mode === 'camera' ? 'camera' : 'object';
    document.getElementById('btn-mode-camera')?.classList.toggle('active', this.controlMode === 'camera');
    document.getElementById('btn-mode-object')?.classList.toggle('active', this.controlMode === 'object');
    if (this.controlMode === 'camera') {
      if (this.transformControls) this.transformControls.detach();
    } else if (this.selected3DMesh && this.is3DEditMode && this.transformControls) {
      this.transformControls.attach(this.selected3DMesh);
    }
  }

  /**
   * Step 9.4: Keyboard directional movement for the currently selected 3D object
   * Syncs Right Properties panel, Colliders, NavGrid, Dirty flag, and debounced Undo history!
   */
  nudgeSelectedObject(dx, dy, dz) {
    if (!this.selectedObjectId || !this.selected3DMesh) return;

    if (!this._kbdPreSnapshot) {
      this._kbdPreSnapshot = this.captureFullProjectState();
    }

    if (this.selectedObjectId.startsWith('wall-custom-')) {
      const w = this.wallManager.getWall(this.selectedObjectId);
      if (w) {
        this.wallManager.updateWall(this.selectedObjectId, {
          x: Number((w.x + dx).toFixed(3)),
          y: Number((w.y + dy).toFixed(3)),
          z: Number((w.z + dz).toFixed(3))
        });
      }
    } else if (this.selectedObjectId === 'stairs-left' || this.selectedObjectId === 'stairs-right') {
      const side = this.selectedObjectId === 'stairs-left' ? 'left' : 'right';
      CONFIG.stairs[side].centerX = Number((CONFIG.stairs[side].centerX + dx).toFixed(3));
      CONFIG.stairs[side].centerZ = Number((CONFIG.stairs[side].centerZ + dz).toFixed(3));
      this.selected3DMesh.position.x = CONFIG.stairs[side].centerX;
      this.selected3DMesh.position.y = Number((this.selected3DMesh.position.y + dy).toFixed(3));
      this.selected3DMesh.position.z = CONFIG.stairs[side].centerZ;
      if (this.sceneManager.syncFloorsToStairs) this.sceneManager.syncFloorsToStairs();
      if (this.sceneManager.facilities?.syncAfterBTopSinksToStairs) this.sceneManager.facilities.syncAfterBTopSinksToStairs();
    } else {
      this.selected3DMesh.position.x = Number((this.selected3DMesh.position.x + dx).toFixed(3));
      this.selected3DMesh.position.y = Number((this.selected3DMesh.position.y + dy).toFixed(3));
      this.selected3DMesh.position.z = Number((this.selected3DMesh.position.z + dz).toFixed(3));
    }

    this.updatePropertiesPanel(this.selectedObjectId, this.selected3DMesh);
    this.syncNavigationAndObstacles(true);
    this.isDirty = true;
    this.updateProjectBadgeUI();

    clearTimeout(this._kbdUndoTimer);
    this._kbdUndoTimer = setTimeout(() => {
      if (this._kbdPreSnapshot) {
        this.pushHistorySnapshot(this._kbdPreSnapshot);
        this._kbdPreSnapshot = null;
      }
    }, 400);
  }

  setTransformMode(mode) {
    this.transformMode = mode;
    ['translate', 'rotate', 'scale'].forEach(m => {
      document.getElementById(`btn-tool-${m}`)?.classList.toggle('active', m === mode);
    });
    if (this.transformControls) this.transformControls.setMode(mode);
  }

  get3DObjectMesh(objectId) {
    if (!objectId) return null;
    if (objectId.startsWith('wall-custom-')) {
      return this.wallManager?.getWall(objectId)?.group || null;
    }
    if (objectId === 'stairs-left') return this.sceneManager.facilities?.stairGroups?.left;
    if (objectId === 'stairs-right') return this.sceneManager.facilities?.stairGroups?.right;
    if (objectId === 'sink') return this.sceneManager.facilities?.facilityObjects?.find(f => f.type === 'sink')?.group;
    if (objectId === 'sink_left' || objectId === 'sink_right') return this.sceneManager.facilities?.afterBSinkGroups?.[objectId] || null;
    if (objectId === 'entrance') return this.sceneManager.facilities?.facilityObjects?.find(f => f.type === 'entrance')?.group;

    // Step 9.7: Editable Scene Floors, Walls, Stair Platforms & Stair Side Walls
    if (this.sceneManager.editableArchitecture?.[objectId]) return this.sceneManager.editableArchitecture[objectId];
    if (this.sceneManager.diningTableManager?.editableArchitecture?.[objectId]) return this.sceneManager.diningTableManager.editableArchitecture[objectId];
    if (this.sceneManager.facilities?.editableStairParts?.[objectId]) return this.sceneManager.facilities.editableStairParts[objectId];

    if (objectId.startsWith('station-')) {
      const sNum = parseInt(objectId.replace('station-', ''));
      return this.sceneManager.facilities?.recyclingStationGroups?.[sNum];
    }
    if (objectId.startsWith('table-')) {
      return this.sceneManager.diningTableManager?.tableGroups?.[objectId.replace('table-', '')];
    }
    if (objectId.startsWith('pillar-')) {
      return this.sceneManager.diningTableManager?.pillarGroups?.[objectId.replace('pillar-', '')];
    }
    if (objectId.startsWith('partition-')) {
      const isRight = objectId.includes('Right') || objectId.includes('東');
      return this.sceneManager.diningTableManager?.layerGroups?.partitions?.children[isRight ? 1 : 0];
    }
    return null;
  }

  select3DObject(objectId) {
    this.selectedObjectId = objectId;
    const mesh = this.get3DObjectMesh(objectId);
    this.selected3DMesh = mesh;

    // Automatically activate Object Mode when selecting an object in Edit Mode
    if (mesh && this.is3DEditMode) {
      this.controlMode = 'object';
      document.getElementById('btn-mode-camera')?.classList.remove('active');
      document.getElementById('btn-mode-object')?.classList.add('active');
    }

    // Notify LabelSettingsManager for "Selected Only" label mode
    if (window.app && window.app.labelSettingsManager) {
      window.app.labelSettingsManager.setSelectedObject(objectId);
    }

    // Attach TransformControls
    if (this.transformControls) {
      this.transformControls.detach();
      if (mesh && this.is3DEditMode) {
        this.transformControls.attach(mesh);
      }
    }

    // Attach / Detach 3D Wall Resize Handles
    if (this.wallManager) {
      if (this.is3DEditMode && objectId?.startsWith('wall-custom-')) {
        this.wallManager.attachResizeHandles(objectId);
      } else {
        this.wallManager.detachResizeHandles();
      }
    }

    // Highlight in Scene Hierarchy
    document.querySelectorAll('.free-tree-item').forEach(el => {
      el.classList.toggle('selected', el.dataset.objId === objectId);
    });

    this.updatePropertiesPanel(objectId, mesh);
  }

  deselect3DObject() {
    this.selectedObjectId = null;
    this.selected3DMesh = null;
    if (this.transformControls) this.transformControls.detach();
    if (this.wallManager) this.wallManager.detachResizeHandles();
    if (window.app && window.app.labelSettingsManager) {
      window.app.labelSettingsManager.setSelectedObject(null);
    }
    document.querySelectorAll('.free-tree-item').forEach(el => el.classList.remove('selected'));
  }

  renderSceneHierarchy(filter = '') {
    const treeList = document.getElementById('free-editor-tree-list');
    if (!treeList) return;
    const filterLower = filter.toLowerCase();

    const customWalls = this.wallManager ? this.wallManager.getAllWalls().map(w => ({
      id: w.id,
      name: `🧱 ${w.name} (${w.length.toFixed(2)}×${w.width.toFixed(2)}×${w.height.toFixed(2)}m)`
    })) : [];

    const categories = [
      {
        title: `🧱 自訂牆面系統 (Custom Walls: ${customWalls.length})`,
        items: customWalls
      },
      {
        title: '🪜 階梯立體動線 (Stairs)',
        items: [
          { id: 'stairs-left', name: '左側樓梯 (Left Staircase)' },
          { id: 'stairs-right', name: '右側樓梯 (Right Staircase)' }
        ]
      },
      {
        title: '🚪 餐廳出入口 (Entrance)',
        items: [{ id: 'entrance', name: '餐廳玻璃雙開門 (Entrance)' }]
      },
      {
        title: '🚯 回收設施 (Recycling 1-11)',
        items: CONFIG.recyclingStations.map(st => ({
          id: `station-${st.id}`,
          name: `${st.id}. ${st.name} (${st.enName})`
        }))
      },
      {
        title: '🚰 洗手台設施 (Hygiene)',
        items: [
          { id: 'sink', name: 'Before 南側獨立洗手台 (Sink)' },
          { id: 'sink_left', name: 'After B 左側頂端洗手台 (Left Top Sink)' },
          { id: 'sink_right', name: 'After B 右側頂端洗手台 (Right Top Sink)' }
        ]
      },
      {
        title: '🟫 場景地板與樓梯平台 (Floors & Platforms)',
        items: [
          { id: 'floor-corridor', name: '主場地與走廊地板 (Main Floor)' },
          { id: 'floor-recycling', name: '回收區地板 (Recycling Floor)' },
          { id: 'floor-dining', name: '餐廳內部地板 (Dining Floor)' },
          { id: 'platform-left-mid', name: '左側樓梯休息平台 (Left Mid Landing)' },
          { id: 'platform-right-mid', name: '右側樓梯休息平台 (Right Mid Landing)' },
          { id: 'platform-left-top', name: '左側樓梯頂端平台 (Left 1m Top Platform)' },
          { id: 'platform-right-top', name: '右側樓梯頂端平台 (Right 1m Top Platform)' }
        ]
      },
      {
        title: '🧱 既有場景牆面 (Architectural Walls)',
        items: [
          { id: 'wall-arch-north', name: '回收區北側牆面 (Recycling North Wall)' },
          { id: 'wall-arch-south-left', name: '出入口西側隔牆 (Entrance Left Wall)' },
          { id: 'wall-arch-south-right', name: '出入口東側隔牆 (Entrance Right Wall)' },
          { id: 'wall-dining-south', name: '餐廳南側外牆 (Dining South Wall)' },
          { id: 'wall-dining-west', name: '餐廳西側外牆 (Dining West Wall)' },
          { id: 'wall-dining-east', name: '餐廳東側外牆 (Dining East Wall)' },
          { id: 'wall-stair-left-north', name: '左側樓梯北側牆面 (Left Stair North Wall)' },
          { id: 'wall-stair-left-south', name: '左側樓梯南側牆面 (Left Stair South Wall)' },
          { id: 'wall-stair-right-north', name: '右側樓梯北側牆面 (Right Stair North Wall)' },
          { id: 'wall-stair-right-south', name: '右側樓梯南側牆面 (Right Stair South Wall)' }
        ]
      },
      {
        title: '🪑 用餐區餐桌 (12 Tables)',
        items: (CONFIG.diningHall.tables || []).map(t => ({
          id: `table-${t.id}`,
          name: `${t.name} (${t.id}, ${t.seats} 座位)`
        }))
      },
      {
        title: '🏛️ 建築結構與格柵 (Architecture)',
        items: [
          { id: 'pillar-P01', name: '柱子 P01' },
          { id: 'pillar-P02', name: '柱子 P02' },
          { id: 'pillar-P03', name: '柱子 P03' },
          { id: 'pillar-P04', name: '柱子 P04' },
          { id: 'partition-S01_Left', name: '木質格柵-西側 (Partition Left)' },
          { id: 'partition-S01_Right', name: '木質格柵-東側 (Partition Right)' }
        ]
      }
    ];

    treeList.innerHTML = '';
    categories.forEach(cat => {
      const filteredItems = cat.items.filter(item =>
        !filterLower || item.name.toLowerCase().includes(filterLower) || item.id.toLowerCase().includes(filterLower)
      );
      if (filteredItems.length === 0) return;

      const groupDiv = document.createElement('div');
      groupDiv.className = 'free-tree-group';
      const titleDiv = document.createElement('div');
      titleDiv.className = 'free-tree-group-title';
      titleDiv.textContent = cat.title;
      groupDiv.appendChild(titleDiv);

      filteredItems.forEach(item => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'free-tree-item';
        itemDiv.dataset.objId = item.id;
        if (item.id === this.selectedObjectId) itemDiv.classList.add('selected');
        itemDiv.textContent = item.name;
        itemDiv.addEventListener('click', () => this.select3DObject(item.id));
        groupDiv.appendChild(itemDiv);
      });

      treeList.appendChild(groupDiv);
    });
  }

  getObjectDimensions(objectId) {
    if (objectId?.startsWith('wall-custom-')) {
      const w = this.wallManager.getWall(objectId);
      if (w) return { length: w.length, width: w.width, height: w.height, name: w.name, collisionEnabled: w.collisionEnabled, source: w.source };
    }
    if (objectId === 'stairs-left') {
      const s = CONFIG.stairs.left;
      return { length: s.depth, width: s.width, height: s.height, name: '左側樓梯 (Left Staircase)', collisionEnabled: true, source: 'Observed' };
    }
    if (objectId === 'stairs-right') {
      const s = CONFIG.stairs.right;
      return { length: s.depth, width: s.width, height: s.height, name: '右側樓梯 (Right Staircase)', collisionEnabled: true, source: 'Observed' };
    }
    if (objectId === 'sink') return { length: CONFIG.sink.width, width: CONFIG.sink.depth, height: CONFIG.sink.height, name: '洗手台 (Handwashing Sink)', collisionEnabled: true, source: 'Observed' };
    if (objectId === 'sink_left' || objectId === 'sink_right') {
      const s = CONFIG.afterBConfig?.sinks?.[objectId] || { width: 0.60, depth: 0.50, height: 0.85, name: objectId };
      return { length: s.width, width: s.depth, height: s.height, name: `${s.name} (${s.enName})`, collisionEnabled: true, source: 'User Custom' };
    }
    const archNames = {
      'floor-corridor': '主場地與走廊地板 (Main Floor)',
      'floor-recycling': '回收區地板 (Recycling Floor)',
      'floor-dining': '餐廳內部地板 (Dining Floor)',
      'platform-left-mid': '左側樓梯休息平台 (Left Mid Landing)',
      'platform-right-mid': '右側樓梯休息平台 (Right Mid Landing)',
      'platform-left-top': '左側樓梯頂端平台 (Left 1m Top Platform)',
      'platform-right-top': '右側樓梯頂端平台 (Right 1m Top Platform)',
      'wall-arch-north': '回收區北側牆面 (Recycling North Wall)',
      'wall-arch-south-left': '出入口西側隔牆 (Entrance Left Wall)',
      'wall-arch-south-right': '出入口東側隔牆 (Entrance Right Wall)',
      'wall-dining-south': '餐廳南側外牆 (Dining South Wall)',
      'wall-dining-west': '餐廳西側外牆 (Dining West Wall)',
      'wall-dining-east': '餐廳東側外牆 (Dining East Wall)',
      'wall-stair-left-north': '左側樓梯北側牆面 (Left Stair North Wall)',
      'wall-stair-left-south': '左側樓梯南側牆面 (Left Stair South Wall)',
      'wall-stair-right-north': '右側樓梯北側牆面 (Right Stair North Wall)',
      'wall-stair-right-south': '右側樓梯南側牆面 (Right Stair South Wall)'
    };
    if (archNames[objectId]) {
      const m = this.get3DObjectMesh(objectId);
      const bd = m?.userData?.baseDims || { length: 2.0, width: 1.0, height: 0.5 };
      return { length: bd.length, width: bd.width, height: bd.height, name: archNames[objectId], collisionEnabled: m?.userData?.collisionEnabled !== false, source: 'Observed' };
    }
    if (objectId === 'entrance') return { length: CONFIG.entrance.width, width: 0.15, height: CONFIG.entrance.height, name: '餐廳出入口 (Entrance)', collisionEnabled: true, source: 'Observed' };
    if (objectId?.startsWith('table-')) {
      const t = (CONFIG.diningHall.tables || []).find(tb => tb.id === objectId.replace('table-', ''));
      if (t) return { length: t.length, width: t.width, height: t.height, name: `餐桌 ${t.name}`, collisionEnabled: true, source: 'Observed' };
    }
    if (objectId?.startsWith('station-')) {
      const st = CONFIG.recyclingStations.find(s => s.id === parseInt(objectId.replace('station-', '')));
      if (st) return {
        length: st.container === 'wooden_cabinet' ? 0.6875 : 0.60,
        width: st.container === 'wooden_cabinet' ? 0.72 : 0.40,
        height: st.container === 'wooden_cabinet' ? 0.95 : 0.65,
        name: `${st.id}. ${st.name}`,
        collisionEnabled: true,
        source: 'Observed'
      };
    }
    if (objectId?.startsWith('pillar-')) {
      const pid = objectId.replace('pillar-', '');
      return { length: 0.45, width: 0.45, height: 2.80, name: `建築柱子 ${pid}`, collisionEnabled: true, source: 'Estimated' };
    }
    if (objectId?.startsWith('partition-')) {
      const isRight = objectId.includes('Right') || objectId.includes('東');
      const pt = (CONFIG.diningHall.partitions || [])[isRight ? 1 : 0] || { length: 2.30, width: 0.12, height: 2.80 };
      return {
        length: pt.length || 2.30,
        width: pt.width || 0.12,
        height: pt.height || 2.80,
        name: isRight ? '木質格柵-東側 (Partition Right)' : '木質格柵-西側 (Partition Left)',
        collisionEnabled: true,
        source: 'Estimated'
      };
    }
    return { length: 1.0, width: 1.0, height: 1.0, name: objectId || '', collisionEnabled: true, source: 'Observed' };
  }

  updatePropertiesPanel(objectId, mesh) {
    const info = this.getObjectDimensions(objectId);
    const isWall = objectId?.startsWith('wall-custom-');
    const wall = isWall ? this.wallManager.getWall(objectId) : null;

    const nameInput = document.getElementById('free-prop-obj-name-input');
    const idEl = document.getElementById('free-prop-obj-id');
    if (nameInput) {
      nameInput.value = info.name;
      nameInput.readOnly = !isWall;
    }
    if (idEl) idEl.textContent = `ID: ${objectId || '-'}`;

    const wallSec = document.getElementById('fp-wall-appearance-section');
    if (wallSec) wallSec.style.display = isWall ? 'block' : 'none';

    const setIn = (id, val) => {
      const el = document.getElementById(id);
      if (el && document.activeElement !== el) el.value = Number(val).toFixed(2);
    };

    if (wall) {
      setIn('fp-pos-x', wall.x);
      setIn('fp-pos-y', wall.y);
      setIn('fp-pos-z', wall.z);
      setIn('fp-dim-l', wall.length);
      setIn('fp-dim-w', wall.width);
      setIn('fp-dim-h', wall.height);
      setIn('fp-rot-x', wall.rotX);
      setIn('fp-rot-y', wall.rotY);
      setIn('fp-rot-z', wall.rotZ);
      const colEl = document.getElementById('fp-wall-color');
      if (colEl) colEl.value = wall.color;
      const opEl = document.getElementById('fp-wall-opacity');
      if (opEl) opEl.value = wall.opacity;
      const opLbl = document.getElementById('fp-wall-opacity-val');
      if (opLbl) opLbl.textContent = `${Math.round(wall.opacity * 100)}%`;
      const chkVis = document.getElementById('fp-chk-visible');
      if (chkVis) chkVis.checked = wall.visible;
      const chkCol = document.getElementById('fp-chk-collision');
      if (chkCol) chkCol.checked = wall.collisionEnabled;
      const srcEl = document.getElementById('fp-meta-source');
      if (srcEl) srcEl.value = wall.source || 'User Custom';
      return;
    }

    if (mesh) {
      setIn('fp-pos-x', mesh.position.x);
      setIn('fp-pos-y', mesh.position.y);
      setIn('fp-pos-z', mesh.position.z);
      setIn('fp-rot-x', THREE.MathUtils.radToDeg(mesh.rotation.x));
      setIn('fp-rot-y', THREE.MathUtils.radToDeg(mesh.rotation.y));
      setIn('fp-rot-z', THREE.MathUtils.radToDeg(mesh.rotation.z));
      setIn('fp-dim-l', info.length * mesh.scale.x);
      setIn('fp-dim-w', info.width * mesh.scale.z);
      setIn('fp-dim-h', info.height * mesh.scale.y);
      const chkVis = document.getElementById('fp-chk-visible');
      if (chkVis) chkVis.checked = mesh.visible;
      const chkCol = document.getElementById('fp-chk-collision');
      if (chkCol) chkCol.checked = info.collisionEnabled;
    }
  }

  onTransformGizmoChange() {
    if (!this.selected3DMesh || !this.selectedObjectId) return;
    if (this.selectedObjectId.startsWith('wall-custom-')) {
      this.wallManager.syncFromGroupTransform(this.selectedObjectId);
    } else if (this.selectedObjectId === 'stairs-left' || this.selectedObjectId === 'stairs-right') {
      const side = this.selectedObjectId === 'stairs-left' ? 'left' : 'right';
      const m = this.selected3DMesh;
      CONFIG.stairs[side].centerX = m.position.x;
      CONFIG.stairs[side].centerZ = m.position.z;
      CONFIG.stairs[side].rotationDeg = ((THREE.MathUtils.radToDeg(m.rotation.y) % 360) + 360) % 360;
    }
    this.updatePropertiesPanel(this.selectedObjectId, this.selected3DMesh);
  }

  finalizeActiveObjectSync() {
    if (!this.selectedObjectId || !this.selected3DMesh) return;
    if (this.selectedObjectId === 'stairs-left' || this.selectedObjectId === 'stairs-right') {
      const side = this.selectedObjectId === 'stairs-left' ? 'left' : 'right';
      const m = this.selected3DMesh;
      const cfg = CONFIG.stairs[side];
      cfg.centerX = m.position.x;
      cfg.centerZ = m.position.z;
      cfg.rotationDeg = ((THREE.MathUtils.radToDeg(m.rotation.y) % 360) + 360) % 360;
      if (Math.abs(m.scale.x - 1) > 0.01 || Math.abs(m.scale.y - 1) > 0.01 || Math.abs(m.scale.z - 1) > 0.01) {
        cfg.width = Math.max(1.2, cfg.width * m.scale.x);
        cfg.height = Math.max(1.0, cfg.height * m.scale.y);
        cfg.depth = Math.max(3.0, cfg.depth * m.scale.z);
        this.sceneManager.facilities.rebuildStair(side);
        this.select3DObject(this.selectedObjectId);
      }
      if (this.sceneManager.syncFloorsToStairs) {
        this.sceneManager.syncFloorsToStairs();
      }
    } else if (this.selectedObjectId === 'platform-left-top' || this.selectedObjectId === 'platform-right-top') {
      const side = this.selectedObjectId === 'platform-left-top' ? 'left' : 'right';
      const plat = this.selected3DMesh;
      if (plat && Math.abs((plat.scale.z || 1) - 1) > 0.01) {
        const baseL = plat.userData?.baseDims?.length || 1.00;
        CONFIG.stairs[side].topLandingDepth = Math.max(0.40, Math.min(4.00, Number((baseL * Math.abs(plat.scale.z)).toFixed(2))));
        this.sceneManager.facilities.rebuildStair(side);
        if (this.sceneManager.syncFloorsToStairs) {
          this.sceneManager.syncFloorsToStairs();
        }
        this.select3DObject(this.selectedObjectId);
      }
    }
    this.syncNavigationAndObstacles();
  }

  onPropertyInputChange(field, val) {
    if (!Number.isFinite(val) || !this.selectedObjectId) return;

    // 1. Custom Wall Direct Numeric Edit
    if (this.selectedObjectId.startsWith('wall-custom-')) {
      const patch = {};
      patch[field] = val;
      this.wallManager.updateWall(this.selectedObjectId, patch);
      this.syncNavigationAndObstacles(true);
      this.renderSceneHierarchy();
      return;
    }

    // 2. Staircase Direct Numeric Edit (Rebuilds 3D stair, links all 3 floors & updates 5-node 3D navigation!)
    if (this.selectedObjectId === 'stairs-left' || this.selectedObjectId === 'stairs-right') {
      const side = this.selectedObjectId === 'stairs-left' ? 'left' : 'right';
      const cfg = CONFIG.stairs[side];
      if (field === 'x') cfg.centerX = val;
      else if (field === 'z') cfg.centerZ = val;
      else if (field === 'rotY') cfg.rotationDeg = ((val % 360) + 360) % 360;
      else if (field === 'length') cfg.depth = Math.max(3.0, Math.min(12.0, val));
      else if (field === 'width') cfg.width = Math.max(1.2, Math.min(5.0, val));
      else if (field === 'height') cfg.height = Math.max(1.0, Math.min(6.0, val));

      this.sceneManager.facilities.rebuildStair(side);
      if (this.sceneManager.syncFloorsToStairs) {
        this.sceneManager.syncFloorsToStairs();
      }
      this.selected3DMesh = this.get3DObjectMesh(this.selectedObjectId);
      if (this.transformControls && this.selected3DMesh) {
        this.transformControls.attach(this.selected3DMesh);
      }
      this.syncNavigationAndObstacles();
      return;
    }

    // 2.5 Stair Top Platform Direct Numeric Edit (Keeps railings, side walls & all 3 floors seamlessly synced!)
    if (this.selectedObjectId === 'platform-left-top' || this.selectedObjectId === 'platform-right-top') {
      const side = this.selectedObjectId === 'platform-left-top' ? 'left' : 'right';
      if (field === 'length') {
        CONFIG.stairs[side].topLandingDepth = Math.max(0.40, Math.min(4.00, val));
        this.sceneManager.facilities.rebuildStair(side);
        if (this.sceneManager.syncFloorsToStairs) {
          this.sceneManager.syncFloorsToStairs();
        }
        this.selected3DMesh = this.get3DObjectMesh(this.selectedObjectId);
        if (this.transformControls && this.selected3DMesh) {
          this.transformControls.attach(this.selected3DMesh);
        }
        this.syncNavigationAndObstacles();
        return;
      }
    }

    // 3. All Other Standard Objects
    const mesh = this.selected3DMesh;
    if (!mesh) return;
    const info = this.getObjectDimensions(this.selectedObjectId);

    if (field === 'x') mesh.position.x = val;
    else if (field === 'y') mesh.position.y = val;
    else if (field === 'z') mesh.position.z = val;
    else if (field === 'rotX') mesh.rotation.x = THREE.MathUtils.degToRad(val);
    else if (field === 'rotY') mesh.rotation.y = THREE.MathUtils.degToRad(val);
    else if (field === 'rotZ') mesh.rotation.z = THREE.MathUtils.degToRad(val);
    else if (field === 'length') mesh.scale.x = Math.max(0.1, val / Math.max(0.1, info.length));
    else if (field === 'width') mesh.scale.z = Math.max(0.1, val / Math.max(0.1, info.width));
    else if (field === 'height') mesh.scale.y = Math.max(0.1, val / Math.max(0.1, info.height));

    this.syncNavigationAndObstacles();
  }

  resetSelectedObject() {
    if (!this.selectedObjectId) return;
    const pre = this.captureFullProjectState();
    if (this.selectedObjectId.startsWith('wall-custom-')) {
      this.wallManager.updateWall(this.selectedObjectId, {
        length: 3.00, width: 0.15, height: 2.80, rotX: 0, rotY: 0, rotZ: 0
      });
    } else if (this.initialObjectTransforms[this.selectedObjectId] && this.selected3DMesh) {
      const init = this.initialObjectTransforms[this.selectedObjectId];
      this.selected3DMesh.position.copy(init.pos);
      this.selected3DMesh.rotation.copy(init.rot);
      this.selected3DMesh.scale.copy(init.scale);
      this.finalizeActiveObjectSync();
    }
    this.pushHistorySnapshot(pre);
    this.updatePropertiesPanel(this.selectedObjectId, this.selected3DMesh);
  }

  onCanvasClick(e) {
    const rect = this.sceneManager.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.sceneManager.camera);

    const candidateGroups = [];

    // Custom walls first (highest priority when editing)
    if (this.wallManager) {
      this.wallManager.getAllWalls().forEach(w => {
        candidateGroups.push({
          id: w.id,
          obj: w.group,
          details: {
            name: `${w.name} (Editable Wall)`,
            dims: `${w.length.toFixed(2)}m × ${w.width.toFixed(2)}m × ${w.height.toFixed(2)}m`,
            notes: '自訂可編輯牆面，具備完整物理碰撞範圍（支援透明檢視模式）'
          }
        });
      });
    }

    if (this.sceneManager.facilities) {
      if (this.sceneManager.facilities.stairGroups.left) candidateGroups.push({ id: 'stairs-left', obj: this.sceneManager.facilities.stairGroups.left, details: { name: '左側樓梯 (Left Staircase)', dims: `${CONFIG.stairs.left.width.toFixed(2)}m × ${CONFIG.stairs.left.depth.toFixed(2)}m × ${CONFIG.stairs.left.height.toFixed(2)}m`, notes: '兩段式階梯（5階＋休息平台＋12階），預設 270°' } });
      if (this.sceneManager.facilities.stairGroups.right) candidateGroups.push({ id: 'stairs-right', obj: this.sceneManager.facilities.stairGroups.right, details: { name: '右側樓梯 (Right Staircase)', dims: `${CONFIG.stairs.right.width.toFixed(2)}m × ${CONFIG.stairs.right.depth.toFixed(2)}m × ${CONFIG.stairs.right.height.toFixed(2)}m`, notes: '兩段式階梯（5階＋休息平台＋12階），預設 90°' } });
      const sinkObj = this.sceneManager.facilities.facilityObjects.find(f => f.type === 'sink');
      if (sinkObj?.group && sinkObj.group.visible) candidateGroups.push({ id: 'sink', obj: sinkObj.group, details: { name: '南側獨立洗手台 (Handwashing Sink)', dims: '0.60m × 0.50m × 0.85m', notes: '現場單座洗手台，配有反光鏡面與雙向通行標誌' } });
      const entObj = this.sceneManager.facilities.facilityObjects.find(f => f.type === 'entrance');
      if (entObj?.group) candidateGroups.push({ id: 'entrance', obj: entObj.group, details: { name: '餐廳出入口 (Cafeteria Entrance)', dims: '1.80m × 2.10m', notes: '雙開式玻璃門，常態保持向兩側 90° 開啟' } });

      Object.entries(this.sceneManager.facilities.recyclingStationGroups || {}).forEach(([id, grp]) => {
        const st = CONFIG.recyclingStations.find(s => s.id === parseInt(id));
        candidateGroups.push({
          id: `station-${id}`,
          obj: grp,
          details: {
            name: `${st?.id}. ${st?.name} (${st?.enName})`,
            dims: st?.container === 'wooden_cabinet' ? '0.6875m × 0.72m × 0.95m' : '0.60m × 0.40m × 0.30m',
            notes: st?.id === 7 ? '現場關鍵人流瓶頸站點，平均處理時間 5.0s' : '資源回收站點，依實地照片配置'
          }
        });
      });
    }

    if (this.sceneManager.diningTableManager) {
      Object.entries(this.sceneManager.diningTableManager.tableGroups || {}).forEach(([id, grp]) => {
        candidateGroups.push({
          id: `table-${id}`,
          obj: grp,
          details: { name: `餐桌 ${id} (Dining Table)`, dims: '1.30m/1.95m × 0.80m × 0.80m', notes: '原木桌面搭配雙側長椅，提供 4 或 6 個座位' }
        });
      });
      Object.entries(this.sceneManager.diningTableManager.pillarGroups || {}).forEach(([pid, grp]) => {
        candidateGroups.push({ id: `pillar-${pid}`, obj: grp, details: { name: `柱子 ${pid}`, dims: '0.45m × 0.45m × 2.80m', notes: '外牆建築結構柱' } });
      });
      const partChildren = this.sceneManager.diningTableManager.layerGroups?.partitions?.children || [];
      if (partChildren[0]) {
        candidateGroups.push({ id: 'partition-S01_Left', obj: partChildren[0], details: { name: '木質格柵-西側 (Wood Slat Partition Left)', dims: '2.30m × 0.12m × 2.80m', notes: '可自由移動、旋轉與縮放，碰撞範圍與人流導航即時同步' } });
      }
      if (partChildren[1]) {
        candidateGroups.push({ id: 'partition-S01_Right', obj: partChildren[1], details: { name: '木質格柵-東側 (Wood Slat Partition Right)', dims: '2.30m × 0.12m × 2.80m', notes: '可自由移動、旋轉與縮放，碰撞範圍與人流導航即時同步' } });
      }
    }

    // Step 9.7: Clickable Architectural Walls, Stair Platforms, Top Sinks, and Floors in Edit Mode
    if (this.is3DEditMode) {
      this.getEditableArchObjectIds().forEach(aid => {
        const obj = this.get3DObjectMesh(aid);
        if (obj && obj.visible) {
          const info = this.getObjectDimensions(aid);
          candidateGroups.push({
            id: aid,
            obj,
            details: {
              name: info.name,
              dims: `${info.length.toFixed(2)}m × ${info.width.toFixed(2)}m × ${info.height.toFixed(2)}m`,
              notes: '可獨立編輯長寬高、位置與旋轉，並同步更新碰撞與導航邊界'
            }
          });
        }
      });
    }

    for (let item of candidateGroups) {
      if (!item.obj || !item.obj.visible) continue;
      const intersects = this.raycaster.intersectObject(item.obj, true);
      if (intersects.length > 0) {
        if (this.is3DEditMode) {
          this.select3DObject(item.id);
        } else {
          if (window.app && window.app.labelSettingsManager) {
            window.app.labelSettingsManager.setSelectedObject(item.id);
          }
          if (item.details) this.showFacilityDetails(item.details);
        }
        return;
      }
    }

    if (!this.is3DEditMode) {
      this.hideFacilityDetails();
    }
  }

  showFacilityDetails(fac) {
    if (!this.facilityDetailsCard) return;
    this.facilityDetailsCard.innerHTML = `
      <div class="fac-card-badge">設施測繪資料</div>
      <div class="fac-card-info">
        <h4>${fac.name}</h4>
        <div class="fac-dims">📐 尺寸：${fac.dims}</div>
        <div class="fac-notes">${fac.notes}</div>
      </div>
      <button class="fac-card-close-btn" id="btn-close-fac-card">&times;</button>
    `;
    this.facilityDetailsCard.style.display = 'flex';
    document.getElementById('btn-close-fac-card')?.addEventListener('click', () => this.hideFacilityDetails());
  }

  hideFacilityDetails() {
    if (this.facilityDetailsCard) this.facilityDetailsCard.style.display = 'none';
  }

  showToast(message) {
    if (this.layoutManager && this.layoutManager.showToast) {
      this.layoutManager.showToast(message, 'success');
    } else {
      console.log('[Editor]', message);
    }
  }
}
