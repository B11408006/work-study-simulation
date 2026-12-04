/**
 * WorkStudyResearch.js - Industrial Engineering Work Study Analysis System
 * Step 8C: Field Observation, Flow Process Chart (FPC), Time Study with Stopwatch, and Flow Diagram
 * 
 * Features:
 * 1. Flow Process Chart (ASME standard symbols: ○ Operation, → Transport, □ Inspection, D Delay, ▽ Storage)
 *    Auto-calculates operation counts, transportation distance/time, delay times, before vs after comparison, CSV export.
 * 2. Time Study Table (15 standard cafeteria activities) with Interactive Live Stopwatch (Lap/Record),
 *    Sample Statistics (Mean, Std Dev, Median, Min, Max, Outliers), and "Apply Observed Parameters" button.
 * 3. Flow Diagram Editor with waypoints, waiting points, conflict points, and path distance computation.
 * 4. Field Observation Headcount Table with interval flow rates and route splits.
 */

import { CONFIG } from '../config.js';

export class WorkStudyResearch {
  constructor(sceneManager, studentManager, layoutManager) {
    this.sceneManager = sceneManager;
    this.studentManager = studentManager;
    this.layoutManager = layoutManager;

    this.activeSubtab = 'fpc'; // 'fpc', 'timestudy', 'flowdiagram', 'fieldobs'

    // Stopwatch State
    this.stopwatch = {
      running: false,
      startTime: 0,
      elapsed: 0,
      intervalId: null,
      laps: []
    };

    // Flow Diagram State
    this.flowDiagram = {
      activeRoute: 'routeC',
      waypoints: [],
      conflictPoints: [
        { x: -0.2, z: 0.2, label: 'CP1: 進入人潮 vs. 離場人潮交會' },
        { x: 1.6, z: 0.6, label: 'CP2: 7號廚餘排隊 vs. 洗手台排隊交錯' },
        { x: -1.8, z: 0.1, label: 'CP3: 左樓梯下行 vs. 回收走動' }
      ]
    };

    this.initDefaultData();
    this.initDOM();
    this.bindEvents();
    this.updateFPCMetrics();
    this.updateTimeStudyStats();
  }

  initDefaultData() {
    // 1. ASME Flow Process Chart (Default: Route C - Food Waste & Bowl Recycling Baseline)
    this.fpcSteps = [
      { id: 1, step: '由學餐用餐區起身手持餐盤碗筷', symbol: '○', time: 3.0, dist: 0.0, notes: '操作：收拾個人隨身物品與餐盤' },
      { id: 2, step: '行走穿越主出入口進入中央走道', symbol: '→', time: 3.5, dist: 4.2, notes: '搬運：步行速度約 1.15 m/s' },
      { id: 3, step: '於 7 號廚餘傾倒桶後方排隊等待', symbol: 'D', time: 8.5, dist: 0.0, notes: '延遲：尖峰時段前客佔用廚餘桶造成回堵' },
      { id: 4, step: '傾倒殘餘廚餘至 7 號桶', symbol: '○', time: 4.5, dist: 0.0, notes: '操作：倒菜渣、湯汁濾網' },
      { id: 5, step: '移步至 8 號與 9 號站點堆疊餐碗', symbol: '→', time: 1.2, dist: 1.1, notes: '搬運：側向橫移' },
      { id: 6, step: '堆疊小碗及大碗至藍色塑膠回收籃', symbol: '○', time: 2.8, dist: 0.0, notes: '操作：分類放置碗體' },
      { id: 7, step: '檢驗是否有未取下之免洗竹筷或衛生紙', symbol: '□', time: 1.5, dist: 0.0, notes: '檢驗：目視確認乾淨' },
      { id: 8, step: '放置筷子與湯匙至 10/11 號籃', symbol: '○', time: 2.0, dist: 0.5, notes: '操作：投入金屬餐具' },
      { id: 9, step: '行走前往南側洗手台', symbol: '→', time: 2.8, dist: 3.2, notes: '搬運：穿越南北主走道' },
      { id: 10, step: '洗手台排隊等待水槽空出', symbol: 'D', time: 6.2, dist: 0.0, notes: '延遲：單座水龍頭等待' },
      { id: 11, step: '開啟水龍頭洗手並擦拭', symbol: '○', time: 5.5, dist: 0.0, notes: '操作：洗手清潔' },
      { id: 12, step: '步向右側戶外階梯並爬階離場', symbol: '→', time: 4.2, dist: 4.8, notes: '搬運：走上 90° 階梯至戶外平台' },
      { id: 13, step: '完成學餐動線離場', symbol: '▽', time: 0.0, dist: 0.0, notes: '儲存：抵達校園戶外安全區域' }
    ];

    // 2. Step 9.5 Time Study Activities Table — Strictly Group 6 Actual Field Measurements (No fabricated samples!)
    // Rating = 100% (Assumption), Allowance = 0% (Assumption), both editable; N/A excluded from mean denominator!
    const g6 = CONFIG.group6FieldObservations;
    this.timeStudyActivities = g6.records.map((rec, idx) => ({
      id: idx + 1,
      obsId: rec.id,
      code: rec.code,
      name: `${rec.zhName} (${rec.enName})`,
      category: rec.category,
      obsA: rec.obsA,
      obsB: rec.obsB,
      observedTimes: [rec.obsA, rec.obsB].filter(v => typeof v === 'number' && Number.isFinite(v)),
      rating: 100,    // Assumption (暫定假設 100%，可修改)
      allowance: 0    // Assumption (暫定假設 0%，可修改)
    }));

    // 3. Field Observation Headcount Table (10-minute intervals during lunch)
    this.fieldIntervals = [
      { time: '11:50 - 12:00', inLeft: 25, inRight: 28, outDining: 18, ratePpm: 7.1, notes: '離峰準備期，動線極為順暢' },
      { time: '12:00 - 12:10', inLeft: 78, inRight: 84, outDining: 65, ratePpm: 22.7, notes: '人潮開始湧入，回收區開始排隊' },
      { time: '12:10 - 12:20', inLeft: 142, inRight: 156, outDining: 185, ratePpm: 48.3, notes: '下課最大尖峰！廚餘桶回堵至中央走道' },
      { time: '12:20 - 12:30', inLeft: 110, inRight: 122, outDining: 160, ratePpm: 39.2, notes: '持續高度壅塞，洗手台常態排隊 3~4 人' },
      { time: '12:30 - 12:40', inLeft: 65, inRight: 72, outDining: 120, ratePpm: 25.7, notes: '離場人潮多於進入人潮，衝突趨緩' },
      { time: '12:40 - 12:50', inLeft: 32, inRight: 35, outDining: 58, ratePpm: 12.5, notes: '人潮逐漸散去，恢復順暢' }
    ];
  }

  initDOM() {
    let container = document.getElementById('work-study-modal');
    if (!container) {
      container = document.createElement('div');
      container.id = 'work-study-modal';
      container.className = 'app-page-modal work-study-modal';
      container.style.display = 'none';
      document.body.appendChild(container);
    }
    this.modal = container;

    this.modal.innerHTML = `
      <div class="app-page-dialog ws-dialog">
        <!-- Header -->
        <div class="app-page-header">
          <div class="page-title-group">
            <span class="ntust-badge-small">Work Study Tool</span>
            <div>
              <h2>📋 工業工程與工作研究實作分析系統 (Work Study Research System)</h2>
              <div class="page-sub">Flow Process Chart (ASME), Time Study Stopwatch, Flow Diagram & Field Observations</div>
            </div>
          </div>
          <button class="btn-page-close" id="btn-close-work-study">&times;</button>
        </div>

        <!-- Subtab Navigation Bar -->
        <div class="ws-subnav-bar">
          <button class="ws-tab-btn active" data-subtab="fpc">
            <span>📊</span> Flow Process Chart (流程程序圖)
          </button>
          <button class="ws-tab-btn" data-subtab="timestudy">
            <span>⏱️</span> Time Study & Stopwatch (測時與碼錶)
          </button>
          <button class="ws-tab-btn" data-subtab="flowdiagram">
            <span>〰️</span> Flow Diagram (動線圖與衝突點)
          </button>
          <button class="ws-tab-btn" data-subtab="fieldobs">
            <span>📝</span> Field Observation (實地人流觀測)
          </button>
        </div>

        <!-- Body Container -->
        <div class="app-page-body ws-body">
          <!-- ================= SUBTAB 1: Flow Process Chart (FPC) ================= -->
          <div class="ws-tab-pane active" id="ws-pane-fpc">
            <div class="ws-pane-header">
              <div class="ws-pane-intro">
                <strong>ASME 國際標準流程程序圖 (Flow Process Chart - Man Type)</strong>
                <p>記錄學生用餐完畢後由餐盤收拾、穿越走道、倒廚餘、分類餐具至洗手離場之全流程工序分析。</p>
              </div>
              <div class="ws-header-actions">
                <button id="ws-btn-add-step" class="btn-subtle font-bold">＋ 新增步驟</button>
                <button id="ws-btn-export-fpc-csv" class="btn-subtle">📥 匯出 FPC CSV</button>
                <button id="ws-btn-print-fpc" class="btn-primary font-bold">🖨️ 列印 / 產生報告</button>
              </div>
            </div>

            <!-- FPC ASME Summary Dashboard -->
            <div class="ws-fpc-summary-grid">
              <div class="fpc-stat-card">
                <span class="asme-sym sym-op">○</span>
                <div class="lbl">操作 (Operation)</div>
                <div class="val" id="fpc-sum-op">6 次 / 18.8s</div>
              </div>
              <div class="fpc-stat-card">
                <span class="asme-sym sym-trans">→</span>
                <div class="lbl">搬運 (Transport)</div>
                <div class="val" id="fpc-sum-trans">4 次 / 11.7s (13.3m)</div>
              </div>
              <div class="fpc-stat-card">
                <span class="asme-sym sym-delay">D</span>
                <div class="lbl">延遲 (Delay)</div>
                <div class="val text-danger" id="fpc-sum-delay">2 次 / 14.7s</div>
              </div>
              <div class="fpc-stat-card">
                <span class="asme-sym sym-insp">□</span>
                <div class="lbl">檢驗 (Inspection)</div>
                <div class="val" id="fpc-sum-insp">1 次 / 1.5s</div>
              </div>
              <div class="fpc-stat-card highlight">
                <span class="asme-sym">⏱️</span>
                <div class="lbl">流程總時間 / 距離</div>
                <div class="val text-primary" id="fpc-sum-total">46.7s / 13.3m</div>
              </div>
            </div>

            <!-- FPC Table -->
            <div class="ws-table-container">
              <table class="ws-table" id="fpc-table">
                <thead>
                  <tr>
                    <th style="width: 50px;">項次</th>
                    <th>工序步驟內容描述 (Process Description)</th>
                    <th style="width: 140px; text-align: center;">ASME 符號</th>
                    <th style="width: 90px;">距離 (m)</th>
                    <th style="width: 90px;">時間 (s)</th>
                    <th>工作研究備註 / 瓶頸說明</th>
                    <th style="width: 60px;">操作</th>
                  </tr>
                </thead>
                <tbody id="fpc-table-body"></tbody>
              </table>
            </div>
          </div>

          <!-- ================= SUBTAB 2: Time Study & Stopwatch ================= -->
          <div class="ws-tab-pane" id="ws-pane-timestudy">
            <div class="ws-timestudy-layout">
              <!-- Left: Interactive Live Stopwatch & Controls -->
              <div class="ws-stopwatch-sidebar">
                <div class="ws-card">
                  <div class="ws-card-title">⏱️ 實地測時數位碼錶 (Live Stopwatch)</div>
                  <div class="stopwatch-display" id="sw-display">00:00.00</div>
                  <div class="sw-btn-grid">
                    <button id="sw-btn-start" class="btn-primary font-bold">▶ 開始 (Start)</button>
                    <button id="sw-btn-lap" class="btn-subtle" disabled>⏱️ 分圈 (Lap)</button>
                    <button id="sw-btn-stop" class="btn-danger" style="display: none;">⏸ 暫停 (Stop)</button>
                    <button id="sw-btn-reset" class="btn-subtle">🔄 歸零 (Reset)</button>
                  </div>

                  <div class="sw-record-box">
                    <label>記錄至目標作業項目：</label>
                    <select id="sw-target-select" class="le-select"></select>
                    <button id="sw-btn-record" class="btn-success font-bold full-width" style="margin-top: 8px;">
                      📥 將當前時間寫入測時表 (Record Sample)
                    </button>
                  </div>

                  <div class="sw-laps-list" id="sw-laps-container">
                    <div class="sw-laps-title">分圈測量記錄 (Recent Laps):</div>
                    <ul id="sw-laps-ul"></ul>
                  </div>
                </div>

                <div class="ws-card" style="margin-top: 12px;">
                  <div class="ws-card-title">🚀 模擬校正整合 (Simulation Sync)</div>
                  <p class="text-secondary" style="font-size: 0.74rem; line-height: 1.4;">
                    將本測時表所得之<strong>實測平均服務時間 (Observed Means)</strong> 與<strong>變異數</strong>，直接更新至 3D 模擬參數中。
                  </p>
                  <button id="btn-apply-observed-times" class="btn-primary font-bold full-width" style="margin-top: 8px;">
                    ⚡ 一鍵套用實測參數至模擬 (Apply Parameters)
                  </button>
                </div>
              </div>

              <!-- Right: 15 Standard Activities Measurement Table -->
              <div class="ws-timestudy-main">
                <div class="ws-pane-header" style="margin-bottom: 8px;">
                  <div>
                    <strong>第六組自行實地觀測 — 時間研究表 (Time Study — Actual Field Measurements)</strong>
                    <small class="text-secondary">Field Observations Conducted by Group 6｜評比 Rating 暫定 100%（假設）、寬放 Allowance 暫定 0%（假設），均可自由修改；N/A 不視為 0 秒亦不計入分母</small>
                  </div>
                  <div class="ws-header-actions">
                    <button id="btn-export-timestudy-csv" class="btn-subtle">📥 匯出測時 CSV</button>
                  </div>
                </div>

                <div class="ws-table-container">
                  <table class="ws-table" id="timestudy-table">
                    <thead>
                      <tr>
                        <th style="width: 64px;">編號</th>
                        <th>作業項目名稱 (Activity)</th>
                        <th style="text-align:right;">Obs A (s)</th>
                        <th style="text-align:right;">Obs B (s)</th>
                        <th style="text-align:right;">平均時間 (s)</th>
                        <th style="text-align:center;">Rating (%)<br><small>假設</small></th>
                        <th style="text-align:center;">Allowance (%)<br><small>假設</small></th>
                        <th style="text-align:right;">標準工時 (s)</th>
                      </tr>
                    </thead>
                    <tbody id="timestudy-table-body"></tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <!-- ================= SUBTAB 3: Flow Diagram ================= -->
          <div class="ws-tab-pane" id="ws-pane-flowdiagram">
            <div class="ws-pane-header">
              <div>
                <strong>動線圖與空間瓶頸衝突分析 (Flow Diagram & Conflict Points)</strong>
                <p>運用二維空間平面圖，繪製學生動線軌跡，並精確標註人流交會衝突點與滯留回堵熱點。</p>
              </div>
              <div class="ws-header-actions">
                <select id="ws-route-select" class="le-select" style="width: 220px;">
                  <option value="routeC">路線 C：廚餘 ➔ 碗筷回收動線</option>
                  <option value="routeB">路線 B：一般垃圾 ➔ 餐盤回收動線</option>
                  <option value="routeD">路線 D：垃圾 ➔ 餐具 ➔ 洗手動線</option>
                  <option value="inflow">進入動線：戶外階梯 ➔ 餐廳入口</option>
                </select>
              </div>
            </div>

            <!-- Flow Diagram Canvas -->
            <div class="ws-flow-canvas-wrapper">
              <svg id="ws-flow-svg" viewBox="-5.0 -2.6 10.0 5.2" preserveAspectRatio="xMidYMid meet">
                <rect x="-5.0" y="-2.6" width="10.0" height="5.2" fill="#f8fafc" />
                <g id="ws-flow-base-layer"></g>
                <g id="ws-flow-routes-layer"></g>
                <g id="ws-flow-conflicts-layer"></g>
              </svg>
            </div>

            <div class="ws-conflict-legend-bar">
              <span class="font-bold">⚠️ 關鍵動線衝突焦點 (Critical Conflict Hotspots):</span>
              <span class="conflict-item"><span class="conflict-dot"></span> CP1: 入口出入對衝 (門口走道交會)</span>
              <span class="conflict-item"><span class="conflict-dot"></span> CP2: 7號廚餘桶回堵 vs. 洗手台排隊交錯</span>
              <span class="conflict-item"><span class="conflict-dot"></span> CP3: 左階梯下行 vs. 餐具回收走動</span>
            </div>
          </div>

          <!-- ================= SUBTAB 4: Field Observation ================= -->
          <div class="ws-tab-pane" id="ws-pane-fieldobs">
            <div class="ws-pane-header">
              <div>
                <strong>實地人流觀測記錄表 (Field Headcount & Arrival Rates)</strong>
                <p>國立臺灣科技大學第一學生餐廳中午 11:50 ~ 12:50 實地人流計數統計數據。</p>
              </div>
              <div class="ws-header-actions">
                <button id="btn-export-fieldobs-csv" class="btn-subtle">📥 匯出觀測 CSV</button>
              </div>
            </div>

            <div class="ws-table-container">
              <table class="ws-table" id="fieldobs-table">
                <thead>
                  <tr>
                    <th>觀測時段 (Time Interval)</th>
                    <th>左階梯進入 (人)</th>
                    <th>右階梯進入 (人)</th>
                    <th>用餐完畢流出 (人)</th>
                    <th>分流率 (人/分鐘)</th>
                    <th>現場實況觀察與動線記錄</th>
                  </tr>
                </thead>
                <tbody id="fieldobs-table-body"></tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  bindEvents() {
    // 1. Close Modal
    const btnClose = document.getElementById('btn-close-work-study');
    if (btnClose) btnClose.addEventListener('click', () => this.close());

    // 2. Subtab Switching
    const tabBtns = this.modal.querySelectorAll('.ws-tab-btn');
    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const target = btn.dataset.subtab;
        this.activeSubtab = target;
        this.modal.querySelectorAll('.ws-tab-pane').forEach(p => {
          p.classList.toggle('active', p.id === `ws-pane-${target}`);
        });

        if (target === 'flowdiagram') {
          this.renderFlowDiagram();
        }
      });
    });

    // 3. FPC Actions
    const btnAddStep = document.getElementById('ws-btn-add-step');
    if (btnAddStep) {
      btnAddStep.addEventListener('click', () => {
        const newId = this.fpcSteps.length + 1;
        this.fpcSteps.push({
          id: newId,
          step: `新工序步驟 ${newId}`,
          symbol: '○',
          time: 2.0,
          dist: 0.0,
          notes: '使用者新增之動作步驟'
        });
        this.renderFPCTable();
        this.updateFPCMetrics();
      });
    }

    const btnExportFpc = document.getElementById('ws-btn-export-fpc-csv');
    if (btnExportFpc) {
      btnExportFpc.addEventListener('click', () => this.exportFPCCSV());
    }

    const btnPrintFpc = document.getElementById('ws-btn-print-fpc');
    if (btnPrintFpc) {
      btnPrintFpc.addEventListener('click', () => window.print());
    }

    // 4. Stopwatch Events
    const btnSwStart = document.getElementById('sw-btn-start');
    const btnSwStop = document.getElementById('sw-btn-stop');
    const btnSwLap = document.getElementById('sw-btn-lap');
    const btnSwReset = document.getElementById('sw-btn-reset');
    const btnSwRecord = document.getElementById('sw-btn-record');

    if (btnSwStart) {
      btnSwStart.addEventListener('click', () => {
        this.startStopwatch();
        btnSwStart.style.display = 'none';
        btnSwStop.style.display = 'inline-block';
        btnSwLap.disabled = false;
      });
    }

    if (btnSwStop) {
      btnSwStop.addEventListener('click', () => {
        this.stopStopwatch();
        btnSwStop.style.display = 'none';
        btnSwStart.style.display = 'inline-block';
        btnSwLap.disabled = true;
      });
    }

    if (btnSwLap) {
      btnSwLap.addEventListener('click', () => this.lapStopwatch());
    }

    if (btnSwReset) {
      btnSwReset.addEventListener('click', () => {
        this.resetStopwatch();
        btnSwStop.style.display = 'none';
        btnSwStart.style.display = 'inline-block';
        btnSwLap.disabled = true;
      });
    }

    if (btnSwRecord) {
      btnSwRecord.addEventListener('click', () => this.recordStopwatchToTable());
    }

    // 5. Apply Observed Parameters to Simulation Button
    const btnApplyTimes = document.getElementById('btn-apply-observed-times');
    if (btnApplyTimes) {
      btnApplyTimes.addEventListener('click', () => this.applyObservedTimesToSim());
    }

    // 6. Time Study CSV Export
    const btnExpTS = document.getElementById('btn-export-timestudy-csv');
    if (btnExpTS) {
      btnExpTS.addEventListener('click', () => this.exportTimeStudyCSV());
    }

    // 7. Route Selector for Flow Diagram
    const routeSelect = document.getElementById('ws-route-select');
    if (routeSelect) {
      routeSelect.addEventListener('change', (e) => {
        this.flowDiagram.activeRoute = e.target.value;
        this.renderFlowDiagram();
      });
    }

    // 8. Field Obs CSV Export
    const btnExpField = document.getElementById('btn-export-fieldobs-csv');
    if (btnExpField) {
      btnExpField.addEventListener('click', () => this.exportFieldObsCSV());
    }

    this.renderFPCTable();
    this.renderTimeStudyTable();
    this.renderFieldObsTable();
    this.populateStopwatchTargetSelect();
  }

  // =================== FPC Methods ===================
  renderFPCTable() {
    const tbody = document.getElementById('fpc-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    const symbols = ['○', '→', '□', 'D', '▽'];

    this.fpcSteps.forEach((st, idx) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="text-align: center; font-weight: bold;">${idx + 1}</td>
        <td>
          <input type="text" class="ws-inline-input" value="${st.step}" data-idx="${idx}" data-field="step" />
        </td>
        <td style="text-align: center;">
          <div class="asme-btn-group">
            ${symbols.map(sym => `
              <button class="asme-sym-btn ${st.symbol === sym ? 'active' : ''}" data-idx="${idx}" data-sym="${sym}">
                ${sym}
              </button>
            `).join('')}
          </div>
        </td>
        <td>
          <input type="number" class="ws-inline-input num" value="${st.dist}" step="0.1" data-idx="${idx}" data-field="dist" />
        </td>
        <td>
          <input type="number" class="ws-inline-input num" value="${st.time}" step="0.1" data-idx="${idx}" data-field="time" />
        </td>
        <td>
          <input type="text" class="ws-inline-input" value="${st.notes}" data-idx="${idx}" data-field="notes" />
        </td>
        <td style="text-align: center;">
          <button class="btn-del-step" data-idx="${idx}" title="刪除步驟">&times;</button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    // Bind inline inputs
    tbody.querySelectorAll('.ws-inline-input').forEach(input => {
      input.addEventListener('change', (e) => {
        const idx = parseInt(e.target.dataset.idx);
        const field = e.target.dataset.field;
        const val = field === 'dist' || field === 'time' ? (parseFloat(e.target.value) || 0) : e.target.value;
        this.fpcSteps[idx][field] = val;
        this.updateFPCMetrics();
      });
    });

    tbody.querySelectorAll('.asme-sym-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idx = parseInt(btn.dataset.idx);
        this.fpcSteps[idx].symbol = btn.dataset.sym;
        this.renderFPCTable();
        this.updateFPCMetrics();
      });
    });

    tbody.querySelectorAll('.btn-del-step').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.idx);
        this.fpcSteps.splice(idx, 1);
        this.renderFPCTable();
        this.updateFPCMetrics();
      });
    });
  }

  updateFPCMetrics() {
    let opCount = 0, opTime = 0;
    let transCount = 0, transTime = 0, transDist = 0;
    let delayCount = 0, delayTime = 0;
    let inspCount = 0, inspTime = 0;
    let totalTime = 0, totalDist = 0;

    this.fpcSteps.forEach(st => {
      const t = parseFloat(st.time) || 0;
      const d = parseFloat(st.dist) || 0;
      totalTime += t;
      totalDist += d;

      if (st.symbol === '○') { opCount++; opTime += t; }
      else if (st.symbol === '→') { transCount++; transTime += t; transDist += d; }
      else if (st.symbol === 'D') { delayCount++; delayTime += t; }
      else if (st.symbol === '□') { inspCount++; inspTime += t; }
    });

    const setT = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setT('fpc-sum-op', `${opCount} 次 / ${opTime.toFixed(1)}s`);
    setT('fpc-sum-trans', `${transCount} 次 / ${transTime.toFixed(1)}s (${transDist.toFixed(1)}m)`);
    setT('fpc-sum-delay', `${delayCount} 次 / ${delayTime.toFixed(1)}s`);
    setT('fpc-sum-insp', `${inspCount} 次 / ${inspTime.toFixed(1)}s`);
    setT('fpc-sum-total', `${totalTime.toFixed(1)}s / ${totalDist.toFixed(1)}m`);
  }

  exportFPCCSV() {
    let csv = '\uFEFF項次,工序步驟內容,ASME符號,距離(m),時間(s),備註說明\n';
    this.fpcSteps.forEach((st, idx) => {
      csv += `"${idx + 1}","${st.step}","${st.symbol}","${st.dist}","${st.time}","${st.notes}"\n`;
    });
    this.downloadFile(csv, `ntust_fpc_flow_process_chart_${Date.now()}.csv`, 'text/csv;charset=utf-8;');
  }

  // =================== Stopwatch Methods ===================
  startStopwatch() {
    if (this.stopwatch.running) return;
    this.stopwatch.running = true;
    this.stopwatch.startTime = performance.now() - this.stopwatch.elapsed;
    this.stopwatch.intervalId = setInterval(() => {
      this.stopwatch.elapsed = performance.now() - this.stopwatch.startTime;
      this.updateStopwatchDisplay();
    }, 20);
  }

  stopStopwatch() {
    if (!this.stopwatch.running) return;
    this.stopwatch.running = false;
    clearInterval(this.stopwatch.intervalId);
  }

  resetStopwatch() {
    this.stopStopwatch();
    this.stopwatch.elapsed = 0;
    this.stopwatch.laps = [];
    this.updateStopwatchDisplay();
    const ul = document.getElementById('sw-laps-ul');
    if (ul) ul.innerHTML = '';
  }

  lapStopwatch() {
    const elapsedSec = (this.stopwatch.elapsed / 1000).toFixed(2);
    const lapNum = this.stopwatch.laps.length + 1;
    this.stopwatch.laps.push(parseFloat(elapsedSec));

    const ul = document.getElementById('sw-laps-ul');
    if (ul) {
      const li = document.createElement('li');
      li.innerHTML = `<span>分圈 #${lapNum}</span> <strong>${elapsedSec}s</strong>`;
      ul.insertBefore(li, ul.firstChild);
    }
  }

  updateStopwatchDisplay() {
    const totalMs = this.stopwatch.elapsed;
    const mins = Math.floor(totalMs / 60000);
    const secs = Math.floor((totalMs % 60000) / 1000);
    const ms = Math.floor((totalMs % 1000) / 10);
    const str = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
    const el = document.getElementById('sw-display');
    if (el) el.textContent = str;
  }

  populateStopwatchTargetSelect() {
    const sel = document.getElementById('sw-target-select');
    if (!sel) return;
    sel.innerHTML = this.timeStudyActivities.map(act => `
      <option value="${act.id}">[${act.code}] ${act.name}</option>
    `).join('');
  }

  recordStopwatchToTable() {
    const sel = document.getElementById('sw-target-select');
    if (!sel) return;
    const actId = parseInt(sel.value);
    const act = this.timeStudyActivities.find(a => a.id === actId);
    if (!act) return;

    const recordedTime = parseFloat((this.stopwatch.elapsed / 1000).toFixed(2));
    if (recordedTime <= 0.2) {
      alert('測時時間過短，請先啟動碼錶！');
      return;
    }

    act.observedTimes.push(recordedTime);
    this.renderTimeStudyTable();
    this.updateTimeStudyStats();
    alert(`成功將 ${recordedTime}s 寫入 [${act.code}] 觀測樣本！`);
  }

  // =================== Time Study Table & Stats ===================
  updateTimeStudyStats() {
    this.timeStudyActivities.forEach(act => {
      const arr = act.observedTimes;
      const n = arr.length;
      if (n === 0) {
        act.mean = 0; act.std = 0; act.median = 0; act.min = 0; act.max = 0; act.standardTime = 0;
        return;
      }
      const sum = arr.reduce((a, b) => a + b, 0);
      const mean = Math.round(((sum / n) + 1e-12) * 10000) / 10000;
      const variance = arr.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n > 1 ? n - 1 : 1);
      const std = Math.sqrt(variance);

      const sorted = [...arr].sort((a, b) => a - b);
      const median = n % 2 === 0 ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2 : sorted[Math.floor(n / 2)];

      // Standard Time = Normal Time * (1 + Allowance)
      const normalTime = mean * (act.rating / 100);
      const standardTime = normalTime * (1 + (act.allowance / 100));

      act.mean = mean;
      act.std = std;
      act.median = median;
      act.min = sorted[0];
      act.max = sorted[n - 1];
      act.standardTime = standardTime;
    });
  }

  renderTimeStudyTable() {
    this.updateTimeStudyStats();
    const tbody = document.getElementById('timestudy-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    this.timeStudyActivities.forEach((act, idx) => {
      const tr = document.createElement('tr');
      const fmtVal = (v) => (v === null || v === undefined) ? '<span style="color:#94a3b8;">N/A</span>' : v.toFixed(2);
      const fmt2 = (v) => (Math.round((v + 1e-9) * 100) / 100).toFixed(2);
      tr.innerHTML = `
        <td style="font-weight: bold; text-align: center;">${act.code}</td>
        <td><strong>${act.name}</strong></td>
        <td style="text-align: right;">${fmtVal(act.obsA)}</td>
        <td style="text-align: right;">${fmtVal(act.obsB)}</td>
        <td style="text-align: right; font-weight: bold; color: #2563eb;" title="精確平均: ${act.mean}s">${fmt2(act.mean)}s</td>
        <td style="text-align: center;">
          <input type="number" class="ws-ts-rating" data-idx="${idx}" value="${act.rating}" min="50" max="150" step="5" style="width:56px; text-align:center; padding:2px 4px; border:1px solid #cbd5e1; border-radius:4px;" />%
        </td>
        <td style="text-align: center;">
          <input type="number" class="ws-ts-allowance" data-idx="${idx}" value="${act.allowance}" min="0" max="50" step="1" style="width:52px; text-align:center; padding:2px 4px; border:1px solid #cbd5e1; border-radius:4px;" />%
        </td>
        <td style="text-align: right; font-weight: bold; color: #16a34a;">${fmt2(act.standardTime)}s</td>
      `;
      tbody.appendChild(tr);
    });

    // Summary Total Row (Exact Group 6 Recorded Totals: 69.15s / 94.73s / Avg 81.94s)
    const g6 = CONFIG.group6FieldObservations;
    const totTr = document.createElement('tr');
    totTr.style.cssText = 'background:#f8fafc; font-weight:800; border-top:2px solid #cbd5e1;';
    totTr.innerHTML = `
      <td style="text-align:center;">合計</td>
      <td>已記錄時間合計（第六組實地觀測總計）</td>
      <td style="text-align:right;">${g6.totalObsA.toFixed(2)}s</td>
      <td style="text-align:right;">${g6.totalObsB.toFixed(2)}s</td>
      <td style="text-align:right; color:#1d4ed8;">${g6.avgRecordedTotal.toFixed(2)}s</td>
      <td colspan="3" style="font-size:0.74rem; color:#475569;">資料來源：第六組自行實地觀測 (Actual Field Measurements)</td>
    `;
    tbody.appendChild(totTr);

    // Editable Rating & Allowance bindings
    tbody.querySelectorAll('.ws-ts-rating').forEach(inp => {
      inp.addEventListener('change', (e) => {
        const i = parseInt(e.target.dataset.idx);
        this.timeStudyActivities[i].rating = Math.max(50, Math.min(150, parseFloat(e.target.value) || 100));
        this.renderTimeStudyTable();
      });
    });
    tbody.querySelectorAll('.ws-ts-allowance').forEach(inp => {
      inp.addEventListener('change', (e) => {
        const i = parseInt(e.target.dataset.idx);
        this.timeStudyActivities[i].allowance = Math.max(0, Math.min(50, parseFloat(e.target.value) || 0));
        this.renderTimeStudyTable();
      });
    });
  }

  applyObservedTimesToSim() {
    // Step 9.5: Apply Group 6 Standard/Observed Operation Times to CONFIG.currentParameters.serviceTimes
    const byObsId = {};
    this.timeStudyActivities.forEach(a => { byObsId[a.obsId] = a; });
    const st = CONFIG.currentParameters.serviceTimes;

    if (byObsId.obs_sorting) {
      const t = parseFloat(byObsId.obs_sorting.standardTime.toFixed(3));
      st.trash.mean = t; st.paper.mean = t; st.plastic.mean = t;
    }
    if (byObsId.obs_food_waste) {
      st.foodWaste.mean = parseFloat(byObsId.obs_food_waste.standardTime.toFixed(3));
    }
    if (byObsId.obs_tableware_bowl) {
      const bowlSet = parseFloat(byObsId.obs_tableware_bowl.standardTime.toFixed(3));
      st.tablewareBowlSet.mean = bowlSet;
      st.smallBowl.mean = parseFloat((bowlSet * 0.62).toFixed(2));
      st.largeBowl.mean = parseFloat((bowlSet * 0.62).toFixed(2));
      st.chopsticks.mean = parseFloat((bowlSet * 0.38).toFixed(2));
      st.spoons.mean = parseFloat((bowlSet * 0.38).toFixed(2));
    }
    if (byObsId.obs_tableware_tray) {
      const traySet = parseFloat(byObsId.obs_tableware_tray.standardTime.toFixed(3));
      st.tablewareTraySet.mean = traySet;
      st.tray.mean = parseFloat(Math.max(1.0, traySet - (st.chopsticks.mean || 2.0)).toFixed(2));
    }
    if (byObsId.obs_handwash) {
      st.sink.mean = parseFloat(byObsId.obs_handwash.standardTime.toFixed(3));
    }

    if (window.app?.controls?.syncUIFromConfig) {
      window.app.controls.syncUIFromConfig();
    }
    if (this.studentManager) {
      this.studentManager.reset();
    }

    alert(`✔ 已套用第六組實地觀測基礎操作時間至模擬系統（分類 ${st.trash.mean}s、廚餘 ${st.foodWaste.mean}s、洗手 ${st.sink.mean}s；餐具兩組分開對應，不相加）！`);
  }

  exportTimeStudyCSV() {
    let csv = '\uFEFF編號,作業項目,樣本數,樣本平均(s),標準差(s),中位數(s),極小值(s),極大值(s),寬放率(%),標準工時(s)\n';
    this.timeStudyActivities.forEach(act => {
      csv += `"${act.code}","${act.name}","${act.observedTimes.length}","${act.mean.toFixed(2)}","${act.std.toFixed(2)}","${act.median.toFixed(2)}","${act.min.toFixed(2)}","${act.max.toFixed(2)}","${act.allowance}","${act.standardTime.toFixed(2)}"\n`;
    });
    this.downloadFile(csv, `ntust_timestudy_15_activities_${Date.now()}.csv`, 'text/csv;charset=utf-8;');
  }

  // =================== Flow Diagram Methods ===================
  renderFlowDiagram() {
    const baseLayer = document.getElementById('ws-flow-base-layer');
    const routesLayer = document.getElementById('ws-flow-routes-layer');
    const conflictsLayer = document.getElementById('ws-flow-conflicts-layer');
    if (!baseLayer || !routesLayer || !conflictsLayer) return;

    baseLayer.innerHTML = '';
    routesLayer.innerHTML = '';
    conflictsLayer.innerHTML = '';

    // Draw cafeteria layout background
    baseLayer.innerHTML += `<rect x="-4.5" y="-1.85" width="9.0" height="3.65" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="0.04" />`;
    // North wall
    baseLayer.innerHTML += `<rect x="-3.1" y="-1.55" width="6.2" height="0.12" fill="#475569" />`;
    // Entrance (South)
    baseLayer.innerHTML += `<rect x="-1.2" y="1.05" width="2.4" height="0.4" fill="#e0e7ff" stroke="#6366f1" stroke-width="0.04" />`;
    baseLayer.innerHTML += `<text x="0" y="1.30" font-size="0.21" font-weight="bold" fill="#3730a3" text-anchor="middle">學餐主出入口 (南側)</text>`;

    const isAfterB = CONFIG.isAfterBLayout && CONFIG.isAfterBLayout();

    if (isAfterB) {
      // Step 9.7 After B Top-View Flow Diagram:
      // Outer Left/Right: 1m Top Platform + Top Sinks (左側頂端洗手台 / 右側頂端洗手台)
      // Stairs: Lower-flight central divider (South Entry / North Exit)
      // Ground North Line: 3碗 4盤 5筷 6匙 | 7塑膠 8一般垃圾 9廚餘 10紙類 | 11筷 12匙 13碗 14盤
      baseLayer.innerHTML += `<rect x="-4.15" y="-1.0" width="0.90" height="2.0" fill="#e2e8f0" stroke="#94a3b8" stroke-width="0.03" />`;
      baseLayer.innerHTML += `<rect x="3.25" y="-1.0" width="0.90" height="2.0" fill="#e2e8f0" stroke="#94a3b8" stroke-width="0.03" />`;
      // 1m Top Landing Platforms at outer ends of stairs
      baseLayer.innerHTML += `<rect x="-4.55" y="-1.0" width="0.40" height="2.0" fill="#cbd5e1" stroke="#64748b" stroke-width="0.03" />`;
      baseLayer.innerHTML += `<rect x="4.15" y="-1.0" width="0.40" height="2.0" fill="#cbd5e1" stroke="#64748b" stroke-width="0.03" />`;
      // Lower-flight ONLY central divider line (inner half of stairs closest to corridor)
      baseLayer.innerHTML += `<line x1="-3.70" y1="0" x2="-3.25" y2="0" stroke="#0284c7" stroke-width="0.08" />`;
      baseLayer.innerHTML += `<line x1="3.25" y1="0" x2="3.70" y2="0" stroke="#0284c7" stroke-width="0.08" />`;
      baseLayer.innerHTML += `<text x="-3.72" y="-0.45" font-size="0.13" font-weight="bold" fill="#0369a1" text-anchor="middle">左梯出口(北)</text>`;
      baseLayer.innerHTML += `<text x="-3.72" y="0.55" font-size="0.13" font-weight="bold" fill="#15803d" text-anchor="middle">左梯進入(南)</text>`;
      baseLayer.innerHTML += `<text x="3.72" y="-0.45" font-size="0.13" font-weight="bold" fill="#0369a1" text-anchor="middle">右梯出口(北)</text>`;
      baseLayer.innerHTML += `<text x="3.72" y="0.55" font-size="0.13" font-weight="bold" fill="#15803d" text-anchor="middle">右梯進入(南)</text>`;

      // Left & Right Sinks beside Stair Top Platforms!
      baseLayer.innerHTML += `<rect x="-4.65" y="-1.58" width="0.98" height="0.46" fill="#dcfce7" stroke="#0284c7" stroke-width="0.04" />`;
      baseLayer.innerHTML += `<text x="-4.16" y="-1.30" font-size="0.13" font-weight="bold" fill="#0369a1" text-anchor="middle">頂端左洗手台</text>`;
      baseLayer.innerHTML += `<rect x="3.67" y="-1.58" width="0.98" height="0.46" fill="#dcfce7" stroke="#0284c7" stroke-width="0.04" />`;
      baseLayer.innerHTML += `<text x="4.16" y="-1.30" font-size="0.13" font-weight="bold" fill="#0369a1" text-anchor="middle">頂端右洗手台</text>`;

      // 12 North-Side Recycling & Tableware Stations (Slots 3..14)
      const abItems = [
        { slot: 3, lbl: '碗', isCab: false },
        { slot: 4, lbl: '餐盤', isCab: false },
        { slot: 5, lbl: '筷子', isCab: false },
        { slot: 6, lbl: '湯匙', isCab: false },
        { slot: 7, lbl: '塑膠', isCab: true, fill: '#dbeafe', stroke: '#2563eb' },
        { slot: 8, lbl: '垃圾', isCab: true, fill: '#fef3c7', stroke: '#d97706' },
        { slot: 9, lbl: '廚餘', isCab: true, fill: '#fee2e2', stroke: '#dc2626' },
        { slot: 10, lbl: '紙類', isCab: true, fill: '#dcfce7', stroke: '#16a34a' },
        { slot: 11, lbl: '筷子', isCab: false },
        { slot: 12, lbl: '湯匙', isCab: false },
        { slot: 13, lbl: '碗', isCab: false },
        { slot: 14, lbl: '餐盤', isCab: false }
      ];
      const slotX = {};
      abItems.forEach((it, idx) => {
        const sx = -2.75 + idx * 0.50;
        slotX[it.slot] = sx;
        const fill = it.fill || '#ffffff';
        const stroke = it.stroke || '#94a3b8';
        baseLayer.innerHTML += `
          <rect x="${sx - 0.22}" y="-1.38" width="0.44" height="0.42" fill="${fill}" stroke="${stroke}" stroke-width="0.025" />
          <text x="${sx}" y="-1.20" font-size="0.12" font-weight="bold" fill="#334155" text-anchor="middle">${it.slot}</text>
          <text x="${sx}" y="-1.03" font-size="0.11" font-weight="bold" fill="${it.slot === 9 ? '#b91c1c' : '#334155'}" text-anchor="middle">${it.lbl}</text>
        `;
      });

      const route = this.flowDiagram.activeRoute;
      let pathD = '';
      let routeColor = '#e11d48';
      if (route === 'routeC') {
        // Door (Center) -> 廚餘 -> 右餐具 -> 右梯上樓 -> 頂端平台 -> 頂端右洗手台 -> 離場
        pathD = `M 0.00 1.05 L ${slotX[9].toFixed(2)} -0.75 L ${slotX[11].toFixed(2)} -0.75 L ${slotX[13].toFixed(2)} -0.75 L 3.30 -0.45 L 4.30 -0.45 L 4.30 -1.05 L 4.55 -0.45`;
        routeColor = '#eab308';
      } else if (route === 'routeB') {
        // Door (Center) -> 垃圾 -> 左餐具 -> 左梯上樓 -> 頂端平台離場 (不洗手)
        pathD = `M 0.00 1.05 L ${slotX[8].toFixed(2)} -0.75 L ${slotX[5].toFixed(2)} -0.75 L ${slotX[4].toFixed(2)} -0.75 L -3.30 -0.45 L -4.55 -0.45`;
        routeColor = '#10b981';
      } else if (route === 'routeD') {
        // Door (Center) -> 塑膠 -> 左餐具 -> 左梯上樓 -> 頂端平台 -> 頂端左洗手台 -> 離場
        pathD = `M 0.00 1.05 L ${slotX[7].toFixed(2)} -0.75 L ${slotX[6].toFixed(2)} -0.75 L ${slotX[4].toFixed(2)} -0.75 L -3.30 -0.45 L -4.30 -0.45 L -4.30 -1.05 L -4.55 -0.45`;
        routeColor = '#8b5cf6';
      } else {
        // Entry: Top Platform -> South Lane Down Stairs -> Left(-0.60) / Right(+0.60) Door Entry
        pathD = 'M -4.50 0.55 L -0.60 0.55 L -0.60 1.05 M 4.50 0.55 L 0.60 0.55 L 0.60 1.05';
        routeColor = '#3b82f6';
      }

      routesLayer.innerHTML = `
        <path d="${pathD}" fill="none" stroke="${routeColor}" stroke-width="0.08" stroke-linecap="round" stroke-linejoin="round" />
      `;
      return;
    }

    // Before Layout Flow Diagram (100% Preserved!)
    baseLayer.innerHTML += `<rect x="-4.5" y="-1.0" width="1.1" height="2.0" fill="#e2e8f0" stroke="#94a3b8" stroke-width="0.03" />`;
    baseLayer.innerHTML += `<rect x="3.4" y="-1.0" width="1.1" height="2.0" fill="#e2e8f0" stroke="#94a3b8" stroke-width="0.03" />`;
    baseLayer.innerHTML += `<text x="-3.95" y="-0.35" font-size="0.18" font-weight="bold" fill="#334155" text-anchor="middle">左階梯</text>`;
    baseLayer.innerHTML += `<text x="3.95" y="-0.35" font-size="0.18" font-weight="bold" fill="#334155" text-anchor="middle">右階梯</text>`;
    // Sink (South-East)
    baseLayer.innerHTML += `<rect x="2.1" y="0.9" width="0.9" height="0.45" fill="#dcfce7" stroke="#16a34a" stroke-width="0.04" />`;
    baseLayer.innerHTML += `<text x="2.55" y="1.2" font-size="0.20" font-weight="bold" fill="#15803d" text-anchor="middle">洗手台</text>`;

    // Draw 11 Before stations
    const liveOrder = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    const stationPosMap = {};
    const shortLabels = { 1: '匙', 2: '筷', 3: '盤', 4: '垃圾', 5: '紙', 6: '回收', 7: '廚餘', 8: '小碗', 9: '大碗', 10: '筷', 11: '匙' };
    liveOrder.forEach((stId, slotIdx) => {
      const sx = -2.35 + slotIdx * 0.47;
      stationPosMap[stId] = sx;
      const isCab = (stId >= 4 && stId <= 7);
      const fill = stId === 7 ? '#fee2e2' : (isCab ? '#fef3c7' : '#ffffff');
      const stroke = stId === 7 ? '#dc2626' : (isCab ? '#d97706' : '#94a3b8');
      baseLayer.innerHTML += `
        <rect x="${sx - 0.20}" y="-1.35" width="0.40" height="0.40" fill="${fill}" stroke="${stroke}" stroke-width="0.025" />
        <text x="${sx}" y="-1.18" font-size="0.14" font-weight="bold" fill="${stId === 7 ? '#b91c1c' : '#334155'}" text-anchor="middle">${stId}</text>
        <text x="${sx}" y="-1.02" font-size="0.11" fill="#475569" text-anchor="middle">${shortLabels[stId] || ''}</text>
      `;
    });

    // Draw active trajectory path using live station positions
    const route = this.flowDiagram.activeRoute;
    let pathD = '';
    let routeColor = '#e11d48';
    const xOf = (id) => stationPosMap[id] !== undefined ? stationPosMap[id] : 0;

    if (route === 'routeC') {
      pathD = `M 0.4 1.0 L ${xOf(7).toFixed(2)} -0.8 L ${xOf(9).toFixed(2)} -0.8 L ${xOf(10).toFixed(2)} -0.8 L 2.55 0.7 L 3.4 0.4`;
      routeColor = '#eab308';
    } else if (route === 'routeB') {
      pathD = `M 0.4 1.0 L ${xOf(4).toFixed(2)} -0.8 L ${xOf(3).toFixed(2)} -0.8 L -3.4 -0.4`;
      routeColor = '#10b981';
    } else if (route === 'routeD') {
      pathD = `M 0.4 1.0 L ${xOf(5).toFixed(2)} -0.8 L ${xOf(4).toFixed(2)} -0.8 L ${xOf(3).toFixed(2)} -0.8 L 2.55 0.7 L 3.4 0.4`;
      routeColor = '#8b5cf6';
    } else {
      pathD = 'M -4.0 0.4 L -2.5 0.4 L -0.4 0.9';
      routeColor = '#3b82f6';
    }

    routesLayer.innerHTML = `
      <path d="${pathD}" fill="none" stroke="${routeColor}" stroke-width="0.08" stroke-linecap="round" stroke-linejoin="round" />
    `;

    // Draw conflict points (Before bottlenecks)
    this.flowDiagram.conflictPoints.forEach(cp => {
      conflictsLayer.innerHTML += `
        <circle cx="${cp.x}" cy="${cp.z}" r="0.18" fill="#ef4444" opacity="0.35" />
        <circle cx="${cp.x}" cy="${cp.z}" r="0.08" fill="#dc2626" />
        <rect x="${cp.x - 1.2}" y="${cp.z - 0.38}" width="2.4" height="0.26" fill="rgba(15, 23, 42, 0.85)" rx="0.05" />
        <text x="${cp.x}" y="${cp.z - 0.20}" font-size="0.14" font-weight="bold" fill="#ffffff" text-anchor="middle">${cp.label}</text>
      `;
    });
  }

  // =================== Field Observation Methods ===================
  renderFieldObsTable() {
    const tbody = document.getElementById('fieldobs-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    this.fieldIntervals.forEach(item => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight: bold;">${item.time}</td>
        <td style="text-align: center;">${item.inLeft}</td>
        <td style="text-align: center;">${item.inRight}</td>
        <td style="text-align: center;">${item.outDining}</td>
        <td style="font-weight: bold; color: #2563eb; text-align: center;">${item.ratePpm} /min</td>
        <td>${item.notes}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  exportFieldObsCSV() {
    let csv = '\uFEFF時段,左階梯進入(人),右階梯進入(人),用餐完畢流出(人),總流率(人/分),現場觀察備註\n';
    this.fieldIntervals.forEach(it => {
      csv += `"${it.time}","${it.inLeft}","${it.inRight}","${it.outDining}","${it.ratePpm}","${it.notes}"\n`;
    });
    this.downloadFile(csv, `ntust_field_headcount_observation_${Date.now()}.csv`, 'text/csv;charset=utf-8;');
  }

  downloadFile(content, fileName, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  open(subtab = 'fpc') {
    this.modal.style.display = 'flex';
    const tabBtn = this.modal.querySelector(`.ws-tab-btn[data-subtab="${subtab}"]`);
    if (tabBtn) tabBtn.click();
  }

  close() {
    this.modal.style.display = 'none';
    const navDropdown = document.getElementById('main-nav-dropdown');
    if (navDropdown) {
      navDropdown.value = 'simulation';
    }
    if (window.app && window.app.navigationManager) {
      window.app.navigationManager.activeTab = 'simulation';
    }
  }
}
