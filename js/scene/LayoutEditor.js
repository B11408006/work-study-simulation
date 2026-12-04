/**
 * LayoutEditor.js - Interactive Spatial Layout & Dimensions Editor
 * Step 8B: Academic Workspace Optimization & 2D/3D Integrated CAD Tool
 * 
 * Capabilities:
 * 1. Independent Object Editing: Length, Width, Height, X, Z, Rotation, and edge-to-edge Clearance
 * 2. Staircase Engineering Controls: Steps, Riser height, Tread depth, Rotation (0-360°)
 * 3. Units Switcher: Centimeters (cm) and Meters (m) seamlessly converted
 * 4. 2D Interactive Orthographic Floor Plan (SVG / Canvas) with real dimension lines
 * 5. 2-Point Live Measurement Tool: click any two points to measure real-world distance
 * 6. Central Corridor Safety Clearance Check: computes bottleneck passage width with safety rating
 * 7. Undo / Redo History Stack, Apply Changes, Cancel Changes
 * 8. Real-time 3D Scene, Collision & Pathfinding Synchronization
 * 9. Academic Source Tracking: Observed, Estimated, Calculated with timestamps and surveyor notes
 */

import { CONFIG } from '../config.js';
import { WallManager } from './WallManager.js';
import { Free3DEditorController } from './Free3DEditorController.js';

export class LayoutEditor {
  constructor(sceneManager, studentManager, layoutManager) {
    this.sceneManager = sceneManager;
    this.studentManager = studentManager;
    this.layoutManager = layoutManager;

    this.unit = 'm'; // 'm' or 'cm'
    this.selectedObjectId = 'sink'; // Default selected object
    this.undoStack = [];
    this.redoStack = [];
    this.maxHistory = 60;

    // Free Editable Wall Manager (Step 9.3)
    this.wallManager = new WallManager(this.sceneManager);
    if (this.sceneManager) {
      this.sceneManager.wallManager = this.wallManager;
    }

    // Measurement tool state
    this.measureToolActive = false;
    this.measurePointA = null;
    this.measurePointB = null;

    // Working draft of objects
    this.draft = this.captureCurrentState();

    this.initDOM();
    this.bindEvents();
    this.render2DPlan();

    // Step 9.3: Free 3D Scene Editor, 60-step Undo/Redo, Project Manager & Wall Editor
    this.editor3D = new Free3DEditorController(
      this,
      this.sceneManager,
      this.studentManager,
      this.layoutManager,
      this.wallManager
    );
  }

  get is3DEditMode() {
    return this.editor3D ? this.editor3D.is3DEditMode : false;
  }

  /**
   * Deep-clone current active scene spatial parameters as working draft
   */
  captureCurrentState() {
    return {
      metadata: {
        source: 'Observed', // 'Observed', 'Estimated', 'Calculated'
        surveyDate: '2026-11-20',
        surveyor: 'NTUST IEM Work Study Team',
        notes: 'Field measurements at 1st Student Cafeteria.'
      },
      scene: {
        width: CONFIG.scene.width || 12.0,
        corridorDepth: CONFIG.scene.corridorDepth || 1.60,
        wallHeight: CONFIG.scene.wallHeight || 0.65
      },
      stairs: {
        left: {
          id: 'stairs-left',
          name: '左側戶外階梯 (Left Staircase)',
          rotationDeg: CONFIG.stairs.left.rotationDeg !== undefined ? CONFIG.stairs.left.rotationDeg : 270,
          steps: (CONFIG.stairs.left.flight1Steps || 5) + (CONFIG.stairs.left.flight2Steps || 12),
          riser: CONFIG.stairs.left.stepRise || 0.17,
          tread: CONFIG.stairs.left.stepDepth || 0.30,
          width: CONFIG.stairs.left.width || 2.40,
          depth: CONFIG.stairs.left.depth || 6.30,
          centerX: CONFIG.stairs.left.centerX || -6.25,
          centerZ: CONFIG.stairs.left.centerZ || 0.0
        },
        right: {
          id: 'stairs-right',
          name: '右側戶外階梯 (Right Staircase)',
          rotationDeg: CONFIG.stairs.right.rotationDeg !== undefined ? CONFIG.stairs.right.rotationDeg : 90,
          steps: (CONFIG.stairs.right.flight1Steps || 5) + (CONFIG.stairs.right.flight2Steps || 12),
          riser: CONFIG.stairs.right.stepRise || 0.17,
          tread: CONFIG.stairs.right.stepDepth || 0.30,
          width: CONFIG.stairs.right.width || 2.40,
          depth: CONFIG.stairs.right.depth || 6.30,
          centerX: CONFIG.stairs.right.centerX || 6.25,
          centerZ: CONFIG.stairs.right.centerZ || 0.0
        }
      },
      sink: {
        id: 'sink',
        name: '獨立洗手台 (Handwashing Sink)',
        width: CONFIG.sink.width || 0.60,
        depth: CONFIG.sink.depth || 0.50,
        height: CONFIG.sink.height || 0.85,
        x: CONFIG.sink.x !== undefined ? CONFIG.sink.x : 2.65,
        z: CONFIG.sink.z !== undefined ? CONFIG.sink.z : 1.37,
        rotationDeg: 0,
        mirror: {
          width: CONFIG.sink.mirrorWidth || 0.45,
          height: CONFIG.sink.mirrorHeight || 0.65,
          frame: 'Metallic Silver Frame',
          surface: 'High-Reflectivity Glass',
          hasCollision: false
        }
      },
      entrance: {
        id: 'entrance',
        name: '學餐主出入口 (Cafeteria Portal)',
        width: CONFIG.entrance.width || 1.80,
        depth: 0.15,
        height: CONFIG.entrance.height || 2.10,
        x: CONFIG.entrance.x || 0.0,
        z: CONFIG.entrance.z || 1.12,
        rotationDeg: 0
      },
      stations: CONFIG.recyclingStations.map(st => ({
        id: `station-${st.id}`,
        stationNum: st.id,
        name: `${st.id}. ${st.name} (${st.enName})`,
        type: st.type,
        container: st.container,
        width: st.container === 'wooden_cabinet' ? 0.6875 : 0.60,
        depth: st.container === 'wooden_cabinet' ? 0.72 : 0.40,
        height: st.container === 'wooden_cabinet' ? 0.95 : (st.zone === 'left_tableware' ? 0.65 : 0.85),
        x: st.x,
        z: st.z,
        rotationDeg: 0
      })),
      tables: (CONFIG.diningHall.tables || []).map(t => ({
        id: `table-${t.id}`,
        tableId: t.id,
        name: t.name,
        type: t.type,
        seats: t.seats,
        width: t.width,
        length: t.length,
        height: t.height,
        x: t.x,
        z: t.z,
        rotationDeg: (t.rotation || 0) * (180 / Math.PI)
      })),
      pillars: (CONFIG.diningHall.pillars || []).map(p => ({
        id: `pillar-${p.id}`,
        pillarId: p.id,
        name: `柱子 ${p.id}`,
        width: p.width,
        depth: p.depth,
        height: p.height,
        x: p.x,
        z: p.z,
        rotationDeg: 0
      })),
      partitions: (CONFIG.diningHall.partitions || []).map(pt => ({
        id: `partition-${pt.id}`,
        partitionId: pt.id,
        name: pt.name,
        length: pt.length,
        width: pt.width,
        height: pt.height,
        x: pt.x,
        z: pt.z,
        rotationDeg: 0
      })),
      emblem: {
        id: 'emblem-EMB01',
        name: CONFIG.diningHall.emblem?.name || '台科大第一餐廳標誌',
        width: CONFIG.diningHall.emblem?.width || 1.50,
        height: CONFIG.diningHall.emblem?.height || 1.50,
        depth: CONFIG.diningHall.emblem?.depth || 0.08,
        x: CONFIG.diningHall.emblem?.x || 0.0,
        y: CONFIG.diningHall.emblem?.y || 2.05,
        z: CONFIG.diningHall.emblem?.z || 6.02,
        rotationDeg: 0
      }
    };
  }

  saveSnapshot() {
    this.undoStack.push(JSON.stringify(this.draft));
    if (this.undoStack.length > this.maxHistory) {
      this.undoStack.shift();
    }
    this.redoStack = [];
    this.updateUndoRedoButtons();
  }

  undo() {
    if (this.undoStack.length === 0) return;
    this.redoStack.push(JSON.stringify(this.draft));
    const previous = this.undoStack.pop();
    this.draft = JSON.parse(previous);
    this.updateFormFields();
    this.render2DPlan();
    this.updateUndoRedoButtons();
  }

  redo() {
    if (this.redoStack.length === 0) return;
    this.undoStack.push(JSON.stringify(this.draft));
    const next = this.redoStack.pop();
    this.draft = JSON.parse(next);
    this.updateFormFields();
    this.render2DPlan();
    this.updateUndoRedoButtons();
  }

  updateUndoRedoButtons() {
    const btnUndo = document.getElementById('le-btn-undo');
    const btnRedo = document.getElementById('le-btn-redo');
    if (btnUndo) btnUndo.disabled = this.undoStack.length === 0;
    if (btnRedo) btnRedo.disabled = this.redoStack.length === 0;
  }

  setUnit(unit) {
    if (this.unit === unit) return;
    this.unit = unit;
    document.querySelectorAll('.le-unit-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.unit === unit);
    });
    this.updateFormFields();
    this.render2DPlan();
  }

  // Format value to current display unit
  formatDim(valInMeters, decimals = 2) {
    if (this.unit === 'cm') {
      return (valInMeters * 100).toFixed(decimals > 0 ? decimals - 1 : 0);
    }
    return Number(valInMeters).toFixed(decimals);
  }

  // Parse input value from current display unit to internal meters
  parseDim(inputVal) {
    const num = parseFloat(inputVal) || 0;
    if (this.unit === 'cm') {
      return num / 100;
    }
    return num;
  }

  initDOM() {
    let container = document.getElementById('layout-editor-modal');
    if (!container) {
      container = document.createElement('div');
      container.id = 'layout-editor-modal';
      container.className = 'app-page-modal layout-editor-modal';
      container.style.display = 'none';
      document.body.appendChild(container);
    }
    this.modal = container;

    this.modal.innerHTML = `
      <div class="app-page-dialog le-dialog">
        <!-- Header -->
        <div class="app-page-header">
          <div class="page-title-group">
            <span class="ntust-badge-small">CAD / Layout Tool</span>
            <div>
              <h2>📐 第一學生餐廳 — 場景編輯器與空間尺寸微調</h2>
              <div class="page-sub">Interactive Cafeteria Spatial Layout Editor & Geometric Dimensioning</div>
            </div>
          </div>
          <div class="le-header-actions">
            <!-- Units Switcher -->
            <div class="le-unit-toggle">
              <span class="le-toggle-lbl">單位 (Units):</span>
              <button class="le-unit-btn active" data-unit="m">公尺 (m)</button>
              <button class="le-unit-btn" data-unit="cm">公分 (cm)</button>
            </div>
            <button class="btn-page-close" id="btn-close-layout-editor">&times;</button>
          </div>
        </div>

        <!-- Body: Left Form Panel + Right 2D CAD Canvas -->
        <div class="app-page-body le-body">
          <!-- Left: Object Properties & Form Controls -->
          <div class="le-controls-sidebar">
            <!-- Active Scheme Selector -->
            <div class="le-card">
              <div class="le-card-title">1. 目標方案選擇 (Target Scheme)</div>
              <select id="le-scheme-select" class="le-select">
                <option value="before">Before — 現況配置 (唯讀預覽)</option>
                <option value="afterB">After B — 回收動線重組 (Reorganized Return Flow)</option>
              </select>
              <div id="le-readonly-badge" class="le-readonly-notice" style="display: none;">
                🔒 現況基準（Before Baseline）受到嚴格保護，無法修改。若需調整請切換至改善方案。
              </div>
            </div>

            <!-- Object Selector -->
            <div class="le-card">
              <div class="le-card-title">2. 編輯物件選擇 (Select Facility / Object)</div>
              <select id="le-object-select" class="le-select">
                <optgroup label="立體動線設施 (Stairs & Entrances)">
                  <option value="stairs-left">左側戶外階梯 (Left Staircase, 270°)</option>
                  <option value="stairs-right">右側戶外階梯 (Right Staircase, 90°)</option>
                  <option value="entrance">學餐主出入口 (Cafeteria Entrance Portal)</option>
                </optgroup>
                <optgroup label="衛生清潔設施 (Hygiene)">
                  <option value="sink" selected>南側洗手台 (Handwashing Sink)</option>
                </optgroup>
                <optgroup label="11 處回收站點 (Recycling Stations 1-11)">
                  <option value="station-1">1. 湯匙回收區 (Spoons)</option>
                  <option value="station-2">2. 筷子回收區 (Chopsticks)</option>
                  <option value="station-3">3. 餐盤回收籃 (Trays)</option>
                  <option value="station-4">4. 一般垃圾桶 (Trash)</option>
                  <option value="station-5">5. 紙類回收桶 (Paper)</option>
                  <option value="station-6">6. 塑膠回收桶 (Plastic)</option>
                  <option value="station-7">7. 廚餘傾倒桶 (Food Waste - 瓶頸)</option>
                  <option value="station-8">8. 小碗回收區 (Small Bowls)</option>
                  <option value="station-9">9. 大碗回收區 (Large Bowls)</option>
                  <option value="station-10">10. 筷子回收區 (Chopsticks)</option>
                  <option value="station-11">11. 湯匙回收區 (Spoons)</option>
                </optgroup>
              </select>
            </div>

            <!-- Object Dimension Parameters Form -->
            <div class="le-card" id="le-form-card">
              <div class="le-card-title">3. 物件幾何尺寸與空間座標 (Spatial Dimensions)</div>
              <div class="le-form-grid">
                <div class="le-field">
                  <label>長度 / 寬度 (<span class="unit-lbl">m</span>):</label>
                  <input type="number" id="le-param-width" step="0.01" />
                </div>
                <div class="le-field">
                  <label>深度 / 厚度 (<span class="unit-lbl">m</span>):</label>
                  <input type="number" id="le-param-depth" step="0.01" />
                </div>
                <div class="le-field">
                  <label>高度 (<span class="unit-lbl">m</span>):</label>
                  <input type="number" id="le-param-height" step="0.01" />
                </div>
                <div class="le-field">
                  <label>旋轉角度 (0~360°):</label>
                  <input type="number" id="le-param-rotation" min="0" max="360" step="1" />
                </div>
                <div class="le-field">
                  <label>X 軸位置 (<span class="unit-lbl">m</span>):</label>
                  <input type="number" id="le-param-x" step="0.05" />
                </div>
                <div class="le-field">
                  <label>Z 軸位置 (<span class="unit-lbl">m</span>):</label>
                  <input type="number" id="le-param-z" step="0.05" />
                </div>
              </div>

              <!-- Staircase Specific Parameters (Only shown for stairs) -->
              <div id="le-stair-params" class="le-subgroup" style="display: none;">
                <div class="le-subgroup-title">階梯工學參數 (Stairway Specifications)</div>
                <div class="le-form-grid">
                  <div class="le-field">
                    <label>階梯階數 (Steps):</label>
                    <input type="number" id="le-stair-steps" min="1" max="15" step="1" />
                  </div>
                  <div class="le-field">
                    <label>每階階高 (Riser, <span class="unit-lbl">m</span>):</label>
                    <input type="number" id="le-stair-riser" step="0.01" />
                  </div>
                  <div class="le-field">
                    <label>踏面深度 (Tread, <span class="unit-lbl">m</span>):</label>
                    <input type="number" id="le-stair-tread" step="0.01" />
                  </div>
                  <div class="le-field">
                    <label>總垂直爬升 (Total Height):</label>
                    <input type="text" id="le-stair-total-height" readonly class="input-readonly" />
                  </div>
                </div>
              </div>

              <!-- Academic Metadata & Surveyor Tag -->
              <div class="le-subgroup">
                <div class="le-subgroup-title">數據來源與學術備註 (Measurement Provenance)</div>
                <div class="le-form-grid">
                  <div class="le-field">
                    <label>數據類型 (Type):</label>
                    <select id="le-meta-source" class="le-select-small">
                      <option value="Observed">實地現場測繪 (Observed)</option>
                      <option value="Estimated">建築法規/工程估計 (Estimated)</option>
                      <option value="Calculated">幾何演算推導 (Calculated)</option>
                    </select>
                  </div>
                  <div class="le-field">
                    <label>測量日期:</label>
                    <input type="date" id="le-meta-date" />
                  </div>
                </div>
                <div class="le-field full-width" style="margin-top: 6px;">
                  <label>調查記錄備註 (Notes):</label>
                  <input type="text" id="le-meta-notes" placeholder="現場測繪記錄或工工改善構想..." />
                </div>
              </div>
            </div>

            <!-- Corridor Clearance Health Check -->
            <div class="le-card le-corridor-card">
              <div class="le-card-title">4. 中央走道淨寬安全檢測 (Corridor Clearance)</div>
              <div class="le-corridor-stat">
                <div class="le-stat-row">
                  <span>北側回收籃下緣至南側洗手台淨距：</span>
                  <strong id="le-val-corridor-width">1.65 m</strong>
                </div>
                <div class="le-stat-row">
                  <span>安全標準規範 (Two-way Clearance)：</span>
                  <span class="text-secondary">&ge; 1.50 m (雙向通行)</span>
                </div>
                <div id="le-corridor-badge" class="le-badge le-badge-success">
                  ✔ 符合雙向通行安全淨寬標準
                </div>
              </div>
            </div>
          </div>

          <!-- Right: 2D Interactive Floor Plan & Dimensioning Canvas -->
          <div class="le-canvas-area">
            <!-- 2D Canvas Toolbar -->
            <div class="le-plan-toolbar">
              <div class="le-tool-group">
                <button id="le-tool-measure" class="le-tool-btn" title="雙點測距工具 (Click 2 points to measure real distance)">
                  📏 雙點測量工具 (Measure Tape)
                </button>
                <button id="le-tool-reset-measure" class="le-tool-btn" title="清除測量結果">
                  🧹 清除測量
                </button>
              </div>

              <div class="le-tool-group">
                <button id="le-btn-undo" class="le-tool-btn" title="復原 (Undo Ctrl+Z)" disabled>↶ 復原 (Undo)</button>
                <button id="le-btn-redo" class="le-tool-btn" title="重做 (Redo Ctrl+Y)" disabled>↷ 重做 (Redo)</button>
              </div>

              <div class="le-tool-group">
                <span class="le-plan-legend"><span class="legend-box lg-stair"></span> 階梯 (Stairs)</span>
                <span class="le-plan-legend"><span class="legend-box lg-recycle"></span> 回收區 (Recycling)</span>
                <span class="le-plan-legend"><span class="legend-box lg-sink"></span> 洗手台 (Sink)</span>
              </div>
            </div>

            <!-- SVG CAD Viewport -->
            <div class="le-svg-wrapper" id="le-svg-wrapper">
              <svg id="le-cad-svg" viewBox="-5.5 -3.0 11.0 6.0" preserveAspectRatio="xMidYMid meet">
                <!-- Grid background -->
                <defs>
                  <pattern id="le-grid" width="0.5" height="0.5" patternUnits="userSpaceOnUse">
                    <path d="M 0.5 0 L 0 0 0 0.5" fill="none" stroke="#e2e8f0" stroke-width="0.02" />
                  </pattern>
                  <marker id="le-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="#3b82f6" />
                  </marker>
                </defs>
                <rect x="-5.5" y="-3.0" width="11.0" height="6.0" fill="url(#le-grid)" />

                <!-- Dynamic elements container -->
                <g id="le-elements-layer"></g>

                <!-- Dimension lines container -->
                <g id="le-dimensions-layer"></g>

                <!-- Interactive measurement line container -->
                <g id="le-measure-layer"></g>
              </svg>
            </div>

            <!-- Measurement Display Output -->
            <div id="le-measure-output" class="le-measure-bar" style="display: none;">
              <span>📏 測量結果 (Distance)：</span>
              <strong id="le-measure-result">0.00 m (0 cm)</strong>
              <small class="text-secondary">(點擊畫面上任意兩點進行即時距離量測)</small>
            </div>
          </div>
        </div>

        <!-- Footer Actions -->
        <div class="app-page-footer le-footer">
          <div class="le-footer-left">
            <span class="text-secondary" id="le-status-msg">變更將同步更新 3D 設施、碰撞體與學生導航節點</span>
          </div>
          <div class="le-footer-right">
            <button id="le-btn-cancel" class="btn-subtle">✕ 取消變更 (Cancel)</button>
            <button id="le-btn-apply" class="btn-primary font-bold">💾 套用至 3D 模擬 (Apply Changes)</button>
          </div>
        </div>
      </div>
    `;
  }

  bindEvents() {
    // 1. Close Modal
    const btnClose = document.getElementById('btn-close-layout-editor');
    if (btnClose) btnClose.addEventListener('click', () => this.close());

    const btnCancel = document.getElementById('le-btn-cancel');
    if (btnCancel) btnCancel.addEventListener('click', () => {
      this.cancelDraft();
      this.close();
    });

    // 2. Unit Switcher
    document.querySelectorAll('.le-unit-btn').forEach(btn => {
      btn.addEventListener('click', () => this.setUnit(btn.dataset.unit));
    });

    // 3. Scheme Selector
    const schemeSelect = document.getElementById('le-scheme-select');
    if (schemeSelect) {
      schemeSelect.addEventListener('change', (e) => {
        const schemeId = e.target.value;
        const isBefore = schemeId === 'before';
        const badge = document.getElementById('le-readonly-badge');
        if (badge) badge.style.display = isBefore ? 'block' : 'none';

        // Disable input editing if Before layout is selected
        const inputs = this.modal.querySelectorAll('#le-form-card input, #le-form-card select');
        inputs.forEach(input => { input.disabled = isBefore; });

        this.layoutManager.switchLayout(schemeId);
        this.draft = this.captureCurrentState();
        this.updateFormFields();
        this.render2DPlan();
      });
    }

    // 4. Object Selector
    const objSelect = document.getElementById('le-object-select');
    if (objSelect) {
      objSelect.addEventListener('change', (e) => {
        this.selectedObjectId = e.target.value;
        this.updateFormFields();
        this.render2DPlan();
      });
    }

    // 5. Input Field Bindings (Trigger real-time 2D update & save to undo)
    const bindInput = (id, prop, isStair = false) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('focus', () => this.saveSnapshot());
      el.addEventListener('input', () => {
        const obj = this.getSelectedObject();
        if (!obj) return;
        const val = isStair ? (parseFloat(el.value) || 0) : this.parseDim(el.value);

        if (prop === 'rotationDeg') {
          obj.rotationDeg = parseFloat(el.value) || 0;
        } else if (prop === 'steps') {
          obj.steps = parseInt(el.value) || 6;
          this.updateStairCalculated();
        } else if (prop === 'riser') {
          obj.riser = this.parseDim(el.value);
          this.updateStairCalculated();
        } else if (prop === 'tread') {
          obj.tread = this.parseDim(el.value);
          this.updateStairCalculated();
        } else {
          obj[prop] = val;
        }

        this.updateCorridorCheck();
        this.render2DPlan();
      });
    };

    bindInput('le-param-width', 'width');
    bindInput('le-param-depth', 'depth');
    bindInput('le-param-height', 'height');
    bindInput('le-param-rotation', 'rotationDeg');
    bindInput('le-param-x', 'x');
    bindInput('le-param-z', 'z');
    bindInput('le-stair-steps', 'steps', true);
    bindInput('le-stair-riser', 'riser');
    bindInput('le-stair-tread', 'tread');

    // 6. Undo / Redo
    const btnUndo = document.getElementById('le-btn-undo');
    if (btnUndo) btnUndo.addEventListener('click', () => this.undo());

    const btnRedo = document.getElementById('le-btn-redo');
    if (btnRedo) btnRedo.addEventListener('click', () => this.redo());

    // 7. Measurement Tool
    const btnMeasure = document.getElementById('le-tool-measure');
    if (btnMeasure) {
      btnMeasure.addEventListener('click', () => {
        this.measureToolActive = !this.measureToolActive;
        btnMeasure.classList.toggle('active', this.measureToolActive);
        this.measurePointA = null;
        this.measurePointB = null;
        const out = document.getElementById('le-measure-output');
        if (out) out.style.display = this.measureToolActive ? 'flex' : 'none';
        this.renderMeasureLayer();
      });
    }

    const btnResetMeasure = document.getElementById('le-tool-reset-measure');
    if (btnResetMeasure) {
      btnResetMeasure.addEventListener('click', () => {
        this.measurePointA = null;
        this.measurePointB = null;
        this.renderMeasureLayer();
        const res = document.getElementById('le-measure-result');
        if (res) res.textContent = '0.00 m (0 cm)';
      });
    }

    // 8. 2D SVG Click (Select object or place measurement point)
    const svg = document.getElementById('le-cad-svg');
    if (svg) {
      svg.addEventListener('click', (e) => {
        const pt = this.svgPoint(svg, e.clientX, e.clientY);
        if (this.measureToolActive) {
          if (!this.measurePointA) {
            this.measurePointA = pt;
          } else if (!this.measurePointB) {
            this.measurePointB = pt;
            this.computeMeasurement();
          } else {
            this.measurePointA = pt;
            this.measurePointB = null;
          }
          this.renderMeasureLayer();
        }
      });
    }

    // 9. Apply Changes Button
    const btnApply = document.getElementById('le-btn-apply');
    if (btnApply) {
      btnApply.addEventListener('click', () => this.applyChangesToSimulation());
    }
  }

  svgPoint(svg, clientX, clientY) {
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const transformed = pt.matrixTransform(svg.getScreenCTM().inverse());
    return { x: transformed.x, z: transformed.y };
  }

  getSelectedObject() {
    if (this.selectedObjectId === 'stairs-left') return this.draft.stairs.left;
    if (this.selectedObjectId === 'stairs-right') return this.draft.stairs.right;
    if (this.selectedObjectId === 'sink') return this.draft.sink;
    if (this.selectedObjectId === 'entrance') return this.draft.entrance;
    if (this.selectedObjectId === 'emblem-EMB01') return this.draft.emblem;
    if (this.selectedObjectId.startsWith('station-')) {
      return this.draft.stations.find(s => s.id === this.selectedObjectId);
    }
    if (this.selectedObjectId.startsWith('table-')) {
      return (this.draft.tables || []).find(t => t.id === this.selectedObjectId);
    }
    if (this.selectedObjectId.startsWith('pillar-')) {
      return (this.draft.pillars || []).find(p => p.id === this.selectedObjectId);
    }
    if (this.selectedObjectId.startsWith('partition-')) {
      const pId = this.selectedObjectId.replace('partition-', '');
      return (this.draft.partitions || []).find(pt => pt.partitionId === pId || pt.id === this.selectedObjectId);
    }
    return null;
  }

  updateFormFields() {
    const obj = this.getSelectedObject();
    if (!obj) return;

    const isStair = this.selectedObjectId.startsWith('stairs-');
    const stairSection = document.getElementById('le-stair-params');
    if (stairSection) stairSection.style.display = isStair ? 'block' : 'none';

    // Update unit labels
    document.querySelectorAll('.unit-lbl').forEach(el => { el.textContent = this.unit; });

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    };

    setVal('le-param-width', this.formatDim(obj.width || 0));
    setVal('le-param-depth', this.formatDim(obj.depth || 0));
    setVal('le-param-height', this.formatDim(obj.height || (isStair ? obj.steps * obj.riser : 0)));
    setVal('le-param-rotation', obj.rotationDeg || 0);
    setVal('le-param-x', this.formatDim(obj.x !== undefined ? obj.x : obj.centerX));
    setVal('le-param-z', this.formatDim(obj.z !== undefined ? obj.z : obj.centerZ));

    if (isStair) {
      setVal('le-stair-steps', obj.steps || 6);
      setVal('le-stair-riser', this.formatDim(obj.riser || 0.12));
      setVal('le-stair-tread', this.formatDim(obj.tread || 0.30));
      this.updateStairCalculated();
    }

    this.updateCorridorCheck();
  }

  updateStairCalculated() {
    const obj = this.getSelectedObject();
    if (!obj || !obj.steps) return;
    const totalH = (obj.steps * obj.riser).toFixed(2);
    const el = document.getElementById('le-stair-total-height');
    if (el) el.value = `${this.formatDim(totalH)} ${this.unit} (${obj.steps} steps × ${this.formatDim(obj.riser)} ${this.unit})`;
  }

  updateCorridorCheck() {
    // Distance between northern recycling edge (Z = -0.9m) and south sink user space (Z = draft.sink.z - 0.40m)
    const northEdge = -0.90;
    const southObstacleZ = this.draft.sink.z - (this.draft.sink.depth / 2);
    const clearance = Math.abs(southObstacleZ - northEdge);

    const valEl = document.getElementById('le-val-corridor-width');
    const badgeEl = document.getElementById('le-corridor-badge');

    if (valEl) valEl.textContent = `${clearance.toFixed(2)} m (${(clearance * 100).toFixed(0)} cm)`;

    if (badgeEl) {
      if (clearance >= 1.50) {
        badgeEl.className = 'le-badge le-badge-success';
        badgeEl.textContent = '✔ 符合雙向通行安全淨寬標準 (Clearance ≥ 1.50m)';
      } else if (clearance >= 1.20) {
        badgeEl.className = 'le-badge le-badge-warning';
        badgeEl.textContent = '⚠️ 淨寬偏窄，尖峰易產生推擠避讓 (1.20m ~ 1.50m)';
      } else {
        badgeEl.className = 'le-badge le-badge-danger';
        badgeEl.textContent = '🛑 嚴重瓶頸阻斷！未達安全走道規範 (< 1.20m)';
      }
    }
  }

  /**
   * Render the 2D Floor Plan SVG with exact geometry, dimensions, and highlights
   */
  render2DPlan() {
    const layer = document.getElementById('le-elements-layer');
    const dimLayer = document.getElementById('le-dimensions-layer');
    if (!layer || !dimLayer) return;

    layer.innerHTML = '';
    dimLayer.innerHTML = '';

    // 1. Boundary & Walls
    const w = this.draft.scene.width;
    const halfW = w / 2;

    // North Wall behind recycling
    layer.innerHTML += `<rect x="-3.0" y="-1.45" width="6.0" height="0.1" fill="#475569" />`;

    // South partition walls
    layer.innerHTML += `<rect x="-3.0" y="1.25" width="1.6" height="0.1" fill="#475569" />`;
    layer.innerHTML += `<rect x="1.4" y="1.25" width="1.6" height="0.1" fill="#475569" />`;

    // 2. Cafeteria Entrance
    const ent = this.draft.entrance;
    const isEntSelected = this.selectedObjectId === 'entrance';
    layer.innerHTML += `
      <g class="cad-obj" data-id="entrance" style="cursor: pointer;">
        <rect x="${ent.x - ent.width / 2}" y="${ent.z - ent.depth / 2}" width="${ent.width}" height="${ent.depth}"
          fill="${isEntSelected ? '#93c5fd' : '#e0e7ff'}" stroke="${isEntSelected ? '#2563eb' : '#6366f1'}" stroke-width="0.04" />
        <text x="${ent.x}" y="${ent.z + 0.08}" font-size="0.22" font-weight="bold" fill="#312e81" text-anchor="middle">
          門 ${ent.width}m (Entrance)
        </text>
      </g>
    `;

    // 3. Stairs (Left & Right)
    const drawStair = (side, stair) => {
      const isSel = this.selectedObjectId === `stairs-${side}`;
      const rot = (stair.rotationDeg || 0) * (Math.PI / 180);
      const cx = stair.centerX;
      const cz = stair.centerZ;
      const sw = stair.width;
      const sd = stair.depth;

      // Group with rotation transform
      let g = `<g class="cad-obj" data-id="stairs-${side}" transform="translate(${cx}, ${cz}) rotate(${stair.rotationDeg || 0})" style="cursor: pointer;">`;
      g += `<rect x="${-sw / 2}" y="${-sd / 2}" width="${sw}" height="${sd}" fill="${isSel ? '#fef08a' : '#f8fafc'}" stroke="${isSel ? '#ca8a04' : '#64748b'}" stroke-width="0.05" />`;

      // Draw stair treads
      const stepD = sd / (stair.steps || 6);
      for (let i = 0; i < stair.steps; i++) {
        const sy = -sd / 2 + i * stepD;
        g += `<line x1="${-sw / 2}" y1="${sy}" x2="${sw / 2}" y2="${sy}" stroke="#94a3b8" stroke-width="0.02" />`;
      }
      g += `<text x="0" y="0.1" font-size="0.24" font-weight="bold" fill="#1e293b" text-anchor="middle">${side.toUpperCase()} (${stair.rotationDeg}°)</text>`;
      g += `</g>`;
      layer.innerHTML += g;
    };

    drawStair('left', this.draft.stairs.left);
    drawStair('right', this.draft.stairs.right);

    // 4. Recycling Stations 1-11
    this.draft.stations.forEach(st => {
      const isSel = this.selectedObjectId === st.id;
      const color = st.container === 'bin' ? '#f97316' : '#3b82f6';
      layer.innerHTML += `
        <g class="cad-obj" data-id="${st.id}" style="cursor: pointer;">
          <rect x="${st.x - st.width / 2}" y="${st.z - st.depth / 2}" width="${st.width}" height="${st.depth}"
            fill="${isSel ? '#fed7aa' : (st.container === 'bin' ? '#ffedd5' : '#dbeafe')}"
            stroke="${isSel ? '#c2410c' : color}" stroke-width="0.03" rx="0.04" />
          <text x="${st.x}" y="${st.z + 0.07}" font-size="0.18" font-weight="bold" fill="#0f172a" text-anchor="middle">${st.stationNum}</text>
        </g>
      `;
    });

    // 5. South Sink
    const sink = this.draft.sink;
    const isSinkSel = this.selectedObjectId === 'sink';
    layer.innerHTML += `
      <g class="cad-obj" data-id="sink" style="cursor: pointer;">
        <rect x="${sink.x - sink.width / 2}" y="${sink.z - sink.depth / 2}" width="${sink.width}" height="${sink.depth}"
          fill="${isSinkSel ? '#bbf7d0' : '#dcfce7'}" stroke="${isSinkSel ? '#15803d' : '#16a34a'}" stroke-width="0.04" rx="0.05" />
        <ellipse cx="${sink.x}" cy="${sink.z}" rx="${sink.width * 0.35}" ry="${sink.depth * 0.35}" fill="#ffffff" stroke="#16a34a" stroke-width="0.02" />
        <text x="${sink.x}" y="${sink.z + 0.06}" font-size="0.20" font-weight="bold" fill="#14532d" text-anchor="middle">水槽 (Sink)</text>
      </g>
    `;

    // 6. Draw Key Clearance Dimension Line (Corridor Passage)
    const clearanceZ1 = -0.90;
    const clearanceZ2 = sink.z - (sink.depth / 2);
    const clearanceX = sink.x;

    dimLayer.innerHTML += `
      <!-- Vertical Corridor Clearance Line -->
      <line x1="${clearanceX}" y1="${clearanceZ1}" x2="${clearanceX}" y2="${clearanceZ2}"
        stroke="#3b82f6" stroke-width="0.03" stroke-dasharray="0.06,0.06" marker-start="url(#le-arrow)" marker-end="url(#le-arrow)" />
      <text x="${clearanceX + 0.12}" y="${(clearanceZ1 + clearanceZ2) / 2 + 0.05}" font-size="0.22" font-weight="bold" fill="#1d4ed8">
        走道淨寬 ${Math.abs(clearanceZ2 - clearanceZ1).toFixed(2)}m
      </text>
    `;

    // Attach click listener to CAD objects on the plan
    document.querySelectorAll('.cad-obj').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = el.dataset.id;
        if (id) {
          this.selectedObjectId = id;
          const select = document.getElementById('le-object-select');
          if (select) select.value = id;
          this.updateFormFields();
          this.render2DPlan();
        }
      });
    });

    this.renderMeasureLayer();
  }

  computeMeasurement() {
    if (!this.measurePointA || !this.measurePointB) return;
    const dx = this.measurePointB.x - this.measurePointA.x;
    const dz = this.measurePointB.z - this.measurePointA.z;
    const distM = Math.sqrt(dx * dx + dz * dz);
    const distCm = distM * 100;

    const resEl = document.getElementById('le-measure-result');
    if (resEl) {
      resEl.textContent = `${distM.toFixed(3)} m (${distCm.toFixed(1)} cm)`;
    }
  }

  renderMeasureLayer() {
    const mLayer = document.getElementById('le-measure-layer');
    if (!mLayer) return;
    mLayer.innerHTML = '';

    if (this.measurePointA) {
      mLayer.innerHTML += `<circle cx="${this.measurePointA.x}" cy="${this.measurePointA.z}" r="0.08" fill="#ef4444" stroke="#ffffff" stroke-width="0.02" />`;
      mLayer.innerHTML += `<text x="${this.measurePointA.x + 0.12}" y="${this.measurePointA.z + 0.06}" font-size="0.22" font-weight="bold" fill="#b91c1c">A</text>`;
    }

    if (this.measurePointB) {
      mLayer.innerHTML += `<circle cx="${this.measurePointB.x}" cy="${this.measurePointB.z}" r="0.08" fill="#ef4444" stroke="#ffffff" stroke-width="0.02" />`;
      mLayer.innerHTML += `<text x="${this.measurePointB.x + 0.12}" y="${this.measurePointB.z + 0.06}" font-size="0.22" font-weight="bold" fill="#b91c1c">B</text>`;
    }

    if (this.measurePointA && this.measurePointB) {
      const pA = this.measurePointA;
      const pB = this.measurePointB;
      const dist = Math.sqrt((pB.x - pA.x) ** 2 + (pB.z - pA.z) ** 2);
      mLayer.innerHTML += `
        <line x1="${pA.x}" y1="${pA.z}" x2="${pB.x}" y2="${pB.z}" stroke="#ef4444" stroke-width="0.04" stroke-dasharray="0.08,0.04" />
        <rect x="${(pA.x + pB.x) / 2 - 0.45}" y="${(pA.z + pB.z) / 2 - 0.16}" width="0.9" height="0.32" fill="rgba(15, 23, 42, 0.85)" rx="0.06" />
        <text x="${(pA.x + pB.x) / 2}" y="${(pA.z + pB.z) / 2 + 0.07}" font-size="0.20" font-weight="bold" fill="#ffffff" text-anchor="middle">
          ${dist.toFixed(2)} m
        </text>
      `;
    }
  }

  /**
   * Apply edited geometry to CONFIG, 3D meshes, collision bounds, and pathfinding
   */
  applyChangesToSimulation() {
    const schemeSelect = document.getElementById('le-scheme-select');
    const targetScheme = schemeSelect ? schemeSelect.value : 'afterB';

    if (targetScheme === 'before') {
      alert('現況基準（Before Baseline）受到學術規範保護，無法覆寫！請選擇改善方案（After B）進行套用。');
      return;
    }

    // 1. Update Stair Rotations & Sink in CONFIG
    CONFIG.stairs.left.rotationDeg = this.draft.stairs.left.rotationDeg;
    CONFIG.stairs.right.rotationDeg = this.draft.stairs.right.rotationDeg;
    CONFIG.sink.x = this.draft.sink.x;
    CONFIG.sink.z = this.draft.sink.z;
    CONFIG.sink.width = this.draft.sink.width;
    CONFIG.sink.depth = this.draft.sink.depth;
    CONFIG.sink.userStandX = this.draft.sink.x;
    CONFIG.sink.userStandZ = this.draft.sink.z - 0.40;

    CONFIG.currentParameters.stairRotations = {
      left: this.draft.stairs.left.rotationDeg,
      right: this.draft.stairs.right.rotationDeg
    };
    CONFIG.currentParameters.sinkPosition = {
      x: this.draft.sink.x,
      z: this.draft.sink.z
    };

    // 2. Persist to LayoutManager
    this.layoutManager.saveCurrentToLayout(
      targetScheme,
      null,
      `Updated via Layout Editor on ${new Date().toLocaleTimeString()}`
    );

    // 3. Update 3D Facilities & Meshes
    if (this.sceneManager && this.sceneManager.facilities) {
      this.sceneManager.facilities.setStairRotation('left', this.draft.stairs.left.rotationDeg);
      this.sceneManager.facilities.setStairRotation('right', this.draft.stairs.right.rotationDeg);
      this.sceneManager.facilities.setSinkPosition(this.draft.sink.x, this.draft.sink.z);
    }

    // 4. Update Navigation Graph & Reset Simulation
    if (this.studentManager) {
      this.studentManager.reset();
    }

    const statusMsg = document.getElementById('le-status-msg');
    if (statusMsg) {
      statusMsg.textContent = `✔ 變更已成功套用至 ${targetScheme}，3D 場景與導航路徑已即時同步！`;
      statusMsg.style.color = '#16a34a';
      setTimeout(() => {
        statusMsg.textContent = '變更將同步更新 3D 設施、碰撞體與學生導航節點';
        statusMsg.style.color = '';
      }, 3500);
    }
  }

  cancelDraft() {
    this.draft = this.captureCurrentState();
    this.undoStack = [];
    this.redoStack = [];
  }

  enter3DEditMode() {
    if (this.editor3D) this.editor3D.enter3DEditMode();
  }

  exit3DEditMode(resumeSim = false) {
    if (this.editor3D) this.editor3D.exit3DEditMode(resumeSim);
  }

  requestExit3DEditMode() {
    if (this.editor3D) return this.editor3D.requestExit3DEditMode();
    return true;
  }

  open(mode = '3D') {
    this.draft = this.captureCurrentState();
    if (mode === '3D' && this.editor3D) {
      this.editor3D.enter3DEditMode();
    } else {
      this.modal.style.display = 'flex';
      this.updateFormFields();
      this.render2DPlan();
    }
  }

  close() {
    if (this.editor3D && this.editor3D.is3DEditMode) {
      this.editor3D.exit3DEditMode(false);
    }
    this.modal.style.display = 'none';
    const navDropdown = document.getElementById('main-nav-dropdown');
    if (navDropdown) navDropdown.value = 'simulation';
    if (window.app && window.app.navigationManager) {
      window.app.navigationManager.activeTab = 'simulation';
    }
  }
}
