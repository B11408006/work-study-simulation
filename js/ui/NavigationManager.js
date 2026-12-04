/**
 * NavigationManager.js - 5-Page Main Application Navigation System
 * Step 7: Overview, Simulation, Analytics, Comparison, Settings & Non-disruptive State Preservation
 * 
 * Invariant: Switching pages must NOT reset or disrupt the running 3D simulation!
 */

import { CONFIG } from '../config.js';

export class NavigationManager {
  constructor(app, layoutManager, comparisonManager, batchSimulation, fieldObservation, analyticsDashboard, presentationMode, layoutEditor = null, workStudyResearch = null) {
    this.app = app;
    this.layoutManager = layoutManager;
    this.comparisonManager = comparisonManager;
    this.batchSimulation = batchSimulation;
    this.fieldObservation = fieldObservation;
    this.analyticsDashboard = analyticsDashboard;
    this.presentationMode = presentationMode;
    this.layoutEditor = layoutEditor;
    this.workStudyResearch = workStudyResearch;

    this.activeTab = 'simulation'; // 'overview', 'simulation', 'layout', 'workstudy', 'analytics', 'beforeAfter', 'comparison', 'settings'
    this.baCharts = {};
    this.lastBeforeAfterData = null;

    this.initDOM();
    this.bindEvents();
  }

  initDOM() {
    // 1. Build Overview Page Modal
    this.createOverviewModal();

    // 2. Build Comparison Page Modal
    this.createComparisonModal();

    // 2.5 Step 9.10 Item 3: Build Dedicated Before & After Comparison Page Modal
    this.createBeforeAfterModal();

    // 3. Build Settings & Field Observation Page Modal
    this.createSettingsModal();
  }

  createOverviewModal() {
    let modal = document.getElementById('overview-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'overview-modal';
      modal.className = 'app-page-modal';
      modal.style.display = 'none';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="app-page-dialog">
        <div class="app-page-header">
          <div class="page-title-group">
            <span class="ntust-badge-small">NTUST 臺科大</span>
            <div>
              <h2>國立臺灣科技大學第一學生餐廳 — 人流動線模擬與最佳化研究</h2>
              <div class="page-sub">NTUST Student Cafeteria No. 1 — Pedestrian Flow Simulation & Optimization</div>
            </div>
          </div>
          <button class="btn-page-close" id="btn-close-overview">&times;</button>
        </div>

        <div class="app-page-body">
          <div class="academic-paper-card">
            <div class="paper-section-title">1. 研究背景 (Research Background)</div>
            <p>
              國立臺灣科技大學第一學生餐廳為校內重要之餐飲核心樞紐。每逢中午 12:10 下課尖峰時段，由左右兩側戶外階梯湧入之用餐人潮，與用餐完畢欲前往回收餐盤、倒廚餘、洗手及離場之學生動線在中央狹窄走道（淨寬僅約 1.80 公尺）產生高度交會。
            </p>
            <p>
              其中，<strong>7 號廚餘傾倒桶</strong>與<strong>單座洗手台</strong>因平均作業時間較長（估計 4.5s 與 5.5s），極易產生排隊回堵（Queue Spillback），進而阻斷南北向主走道，造成顯著之步行遲滯與對向碰撞衝突。
            </p>

            <div class="paper-section-title" style="margin-top: 18px;">2. 研究目的 (Research Objectives)</div>
            <ul class="academic-bullet-list">
              <li><strong>建立微觀人流動線模擬模型：</strong>基於連續性微觀行人動態力學與非穿透硬碰撞求解器，真實重現第一學生餐廳回收動線與階梯出入口之人流行為。</li>
              <li><strong>工作研究量化分析（Work Study Approach）：</strong>運用時間研究（Time Study）與動作研究（Motion Study）精神，將學生總停留時間互斥拆解為行走、作業、排隊、受阻與其他時間。</li>
              <li><strong>瓶頸識別與改善驗證：</strong>透過 0.25m 空間網格熱力圖與服務台佇列分析，找出動線死角與關鍵瓶頸，提供客觀數據支援未來空間改善提案。</li>
            </ul>

            <div class="paper-section-title" style="margin-top: 18px;">3. 研究區域範圍 (Study Area & Boundaries)</div>
            <div class="study-area-grid">
              <div class="area-card">
                <strong>左右雙向通行階梯</strong>
                <p>左側階梯朝西（270°）、右側階梯朝東（90°），為連接戶外校園之唯一雙向立體出入口。</p>
              </div>
              <div class="area-card">
                <strong>中央狹窄走道</strong>
                <p>南北長約 4.4 公尺、東西寬約 9.0 公尺，淨寬受限於兩側設施櫃位。</p>
              </div>
              <div class="area-card">
                <strong>11 處依序排列之回收籃</strong>
                <p>筷子、湯匙、餐盤、垃圾、紙類、塑膠、廚餘、小碗、大碗，依手繪平面圖配置。</p>
              </div>
              <div class="area-card">
                <strong>南側獨立洗手台</strong>
                <p>位於右下方（X=2.05m, Z=1.15m），提供學生餐後洗手，常為排隊回堵熱區。</p>
              </div>
            </div>

            <div class="paper-section-title" style="margin-top: 18px;">4. 系統核心功能與工作研究方法論 (Methodology)</div>
            <div class="methodology-flow">
              <div class="method-step">
                <span class="m-num">A</span>
                <strong>微觀行人動力學</strong>
                <small>連續速度向量、圓形碰撞半徑 (0.26m)、禮讓避讓機制</small>
              </div>
              <div class="method-step">
                <span class="m-num">B</span>
                <strong>時間互斥拆解</strong>
                <small>行走 + 作業 + 排隊 + 受阻 + 其他 ≡ 100% 總時間</small>
              </div>
              <div class="method-step">
                <span class="m-num">C</span>
                <strong>0.25m 空間熱圖</strong>
                <small>密度 (ped/m²)、滯留秒數、通行頻次、衝突焦點</small>
              </div>
              <div class="method-step">
                <span class="m-num">D</span>
                <strong>改善前後成效檢定</strong>
                <small>配對隨機種子、批次模擬 (1/5/10 Runs)、統計顯著性驗證</small>
              </div>
            </div>

            <div class="an-note-box" style="margin-top: 20px;">
              <strong>學術聲明 (Academic Integrity Notice)：</strong><br>
              本系統目前呈現之數據均基於工程估計參數與文獻基準值。改善方案（After Layout）嚴格留待實地碼表記錄與動線錄影校正後建立，不採用虛構數據。
            </div>
          </div>
        </div>

        <div class="app-page-footer">
          <button class="btn-an-action" id="btn-overview-to-sim">🎮 進入 3D 即時人流模擬 (Go to Simulation)</button>
        </div>
      </div>
    `;
  }

  createComparisonModal() {
    let modal = document.getElementById('comparison-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'comparison-modal';
      modal.className = 'app-page-modal';
      modal.style.display = 'none';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="app-page-dialog">
        <div class="app-page-header">
          <div class="page-title-group">
            <span class="ntust-badge-small">NTUST 臺科大</span>
            <div>
              <h2>Before vs. After Optimization & Batch Simulation</h2>
              <div class="page-sub">改善前後量化比較、方案配置管理與批次模擬統計</div>
            </div>
          </div>
          <button class="btn-page-close" id="btn-close-comparison">&times;</button>
        </div>

        <!-- Sub Tabs within Comparison (Step 9.5: Before vs After B only) -->
        <div class="analytics-tabs-bar">
          <button class="comp-tab-btn active" data-subtab="subtab-diff">⚖️ Dual-Run KPI Comparison</button>
          <button class="comp-tab-btn" data-subtab="subtab-4schemes">🏆 Before vs. After B Benchmark (改善前後對照)</button>
          <button class="comp-tab-btn" data-subtab="subtab-batch">🎲 Batch Simulation (批次模擬)</button>
          <button class="comp-tab-btn" data-subtab="subtab-layouts">🏢 Layout Scheme Manager (方案管理)</button>
        </div>

        <div class="app-page-body">
          <!-- SUBTAB 1: DUAL-RUN COMPARISON -->
          <div id="subtab-diff" class="comp-subtab-content active">
            <div class="comp-run-selectors">
              <div class="selector-box">
                <label>Baseline Run (Before):</label>
                <select id="sel-compare-run-1" class="app-select"></select>
              </div>
              <div class="selector-box">
                <label>Comparison Run (After):</label>
                <select id="sel-compare-run-2" class="app-select"></select>
              </div>
              <button id="btn-trigger-compare" class="btn-an-action">Execute Comparison</button>
              <button id="btn-export-compare-csv" class="btn-download-csv">Export Comparison CSV</button>
            </div>

            <div id="comp-warnings-banner" class="comp-warning-box" style="display: none;"></div>

            <div class="an-table-wrapper" style="margin-top: 14px;">
              <table class="an-data-table" id="table-comp-diff">
                <thead>
                  <tr>
                    <th>Performance Metric (工作研究評估指標)</th>
                    <th>Before Layout (現況 Baseline)</th>
                    <th>After Layout (改善方案)</th>
                    <th>Absolute Difference (絕對差值)</th>
                    <th>Improvement Rate (%) (改善率)</th>
                    <th>Evaluation (評估結果)</th>
                  </tr>
                </thead>
                <tbody id="table-comp-diff-body">
                  <tr><td colspan="6" class="text-center text-muted" style="padding: 30px;">尚未執行模擬（請先啟動並運行模擬或由歷史紀錄選取兩筆模擬進行比對）。</td></tr>
                </tbody>
              </table>
            </div>

            <div class="an-note-box" style="margin-top: 14px;">
              <strong>改善率計算公式規範：</strong><br>
              • 越小越好指標 (時間、排隊、阻擋、行走距離、衝突)：Improvement Rate = (Before - After) / Before × 100%<br>
              • 越大越好指標 (離場輸送量 Throughput、完成率)：Improvement Rate = (After - Before) / Before × 100%<br>
              • 當 Before 為 0 時顯示 N/A，杜絕除以零異常。
            </div>
          </div>

          <!-- SUBTAB 2: BATCH SIMULATION -->
          <div id="subtab-batch" class="comp-subtab-content">
            <div class="batch-controls-card">
              <div class="batch-inputs-grid">
                <div>
                  <label class="form-label">Batch Runs Count:</label>
                  <div class="btn-group-segmented">
                    <button class="batch-n-btn active" data-n="1">1 Run</button>
                    <button class="batch-n-btn" data-n="5">5 Runs</button>
                    <button class="batch-n-btn" data-n="10">10 Runs</button>
                  </div>
                </div>
                <div>
                  <label class="form-label">Duration Per Run:</label>
                  <input type="number" id="batch-input-duration" value="60" min="60" max="600" step="30" class="app-slider-input"> seconds
                </div>
                <div>
                  <label class="form-label">Base Random Seed:</label>
                  <input type="number" id="batch-input-seed" value="101" class="app-slider-input">
                </div>
                <div style="display: flex; align-items: flex-end;">
                  <button id="btn-start-batch" class="btn-an-action" style="width: 100%;">🚀 Execute Batch Simulation</button>
                </div>
              </div>

              <!-- Batch Progress Bar -->
              <div id="batch-progress-container" style="display: none; margin-top: 14px;">
                <div style="display: flex; justify-content: space-between; font-size: 0.74rem; font-weight: 700; margin-bottom: 4px;">
                  <span id="batch-progress-text">Simulating Run 1 of 5...</span>
                  <span id="batch-progress-percent">0%</span>
                </div>
                <div class="batch-progress-bar-bg">
                  <div id="batch-progress-fill" class="batch-progress-fill" style="width: 0%;"></div>
                </div>
              </div>
            </div>

            <!-- Batch Statistics Results -->
            <div id="batch-results-section" style="display: none; margin-top: 16px;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                <div class="an-section-heading" style="margin: 0;">Aggregated Statistical Metrics (批次模擬統計彙整)</div>
                <button id="btn-download-batch-csv" class="btn-download-csv">Download Batch Results CSV</button>
              </div>

              <div class="an-table-wrapper">
                <table class="an-data-table">
                  <thead>
                    <tr>
                      <th>Metric</th>
                      <th>Sample Size (N)</th>
                      <th>Mean (平均值 μ)</th>
                      <th>Std Dev (標準差 σ)</th>
                      <th>Minimum (最小值)</th>
                      <th>Maximum (最大值)</th>
                    </tr>
                  </thead>
                  <tbody id="table-batch-stats-body"></tbody>
                </table>
              </div>
            </div>
          </div>

          <!-- SUBTAB 3: LAYOUT SCHEME MANAGER -->
          <div id="subtab-layouts" class="comp-subtab-content">
            <div class="an-section-heading">Spatial Layout & Architectural Configurations</div>
            <p class="an-desc">
              本系統嚴格保留<strong>Before Layout（現況基準）</strong>為唯讀保護狀態，並提供定案改善方案 <strong>After B（回收動線重組＋樓梯中央分流欄杆）</strong>供切換與對照：
            </p>

            <div class="layout-cards-grid" id="layout-cards-container">
              <!-- Dynamically populated from LayoutManager -->
            </div>
          </div>

          <!-- SUBTAB 4: BEFORE VS AFTER B FAIR COMPARISON & BENCHMARK (Step 9.5) -->
          <div id="subtab-4schemes" class="comp-subtab-content">
            <div class="batch-controls-card">
              <div class="an-section-heading">
                Before vs. After B Fair Comparison Benchmark (改善前後量化對照)
                <span class="heading-tag" style="background:#eff6ff; color:#1d4ed8;">Simulation Results（模擬結果，非實地觀測數據）</span>
              </div>
              <p class="an-desc">
                嚴格遵循<strong>公平比較規範</strong>：Before（現況配置）與 After B（回收動線重組＋樓梯中央分流欄杆）使用完全相同之基礎操作時間、人流需求、行走速度、模擬時長與隨機種子，所有改善前後數據皆由模擬器實際運算產出（<strong>Simulation Results</strong>）。
              </p>

              <div class="batch-inputs-grid" style="margin-top: 10px;">
                <div>
                  <label class="form-label">Simulation Duration Per Scheme:</label>
                  <input type="number" id="batch-4s-duration" value="60" min="60" max="600" step="30" class="app-slider-input"> seconds
                </div>
                <div>
                  <label class="form-label">Paired Random Seed:</label>
                  <input type="number" id="batch-4s-seed" value="1210" class="app-slider-input">
                </div>
                <div style="display: flex; gap: 8px; align-items: flex-end;">
                  <button id="btn-run-4s-batch" class="btn-an-action" style="flex: 1;">🚀 執行 Before vs. After B 批次模擬</button>
                  <button id="btn-export-4s-csv" class="btn-download-csv">📥 匯出比較 CSV</button>
                </div>
              </div>

              <!-- Progress Bar -->
              <div id="batch-4s-progress-container" style="display: none; margin-top: 14px;">
                <div style="display: flex; justify-content: space-between; font-size: 0.74rem; font-weight: 700; margin-bottom: 4px;">
                  <span id="batch-4s-progress-text">Simulating Scheme 1 of 2 (Before Baseline)...</span>
                  <span id="batch-4s-progress-percent">0%</span>
                </div>
                <div class="batch-progress-bar-bg">
                  <div id="batch-4s-progress-fill" class="batch-progress-fill" style="width: 0%;"></div>
                </div>
              </div>
            </div>

            <!-- Before vs After B Comparative Table -->
            <div class="an-table-wrapper" style="margin-top: 16px;">
              <table class="an-data-table" id="table-4schemes">
                <thead>
                  <tr>
                    <th>評估指標 (Performance Metric)</th>
                    <th>Before — 現況配置 (Simulation Results)</th>
                    <th>After B — 回收動線重組 (Simulation Results)</th>
                    <th>改善幅度 (After B vs. Before)</th>
                  </tr>
                </thead>
                <tbody id="table-4schemes-body">
                  <tr><td colspan="4" class="text-center text-muted" style="padding: 30px;">尚未執行模擬（請點擊上方「🚀 執行 Before vs. After B 批次模擬」產生改善前後模擬比較數據）。</td></tr>
                </tbody>
              </table>
            </div>

            <!-- 4-Scheme Key Highlight Cards -->
            <div class="pres-baseline-metrics-grid" id="cards-4s-grid" style="margin-top: 16px; display: none;">
              <div class="pres-base-card">
                <div class="lbl">平均總停留時間 (Avg Total Time)</div>
                <div class="val text-primary" id="kpi-4s-time">-- s</div>
                <small class="text-success" id="kpi-4s-time-imp">--</small>
              </div>
              <div class="pres-base-card">
                <div class="lbl">平均等待秒數 (Avg Wait Time)</div>
                <div class="val text-danger" id="kpi-4s-wait">-- s</div>
                <small class="text-success" id="kpi-4s-wait-imp">--</small>
              </div>
              <div class="pres-base-card">
                <div class="lbl">走道對衝衝突 (Traffic Conflicts)</div>
                <div class="val text-danger" id="kpi-4s-conflicts">-- 次</div>
                <small class="text-success" id="kpi-4s-conflicts-imp">--</small>
              </div>
              <div class="pres-base-card">
                <div class="lbl">離場輸送量 (Throughput)</div>
                <div class="val text-success" id="kpi-4s-through">-- /min</div>
                <small class="text-success" id="kpi-4s-through-imp">--</small>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  createSettingsModal() {
    let modal = document.getElementById('settings-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'settings-modal';
      modal.className = 'app-page-modal';
      modal.style.display = 'none';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="app-page-dialog">
        <div class="app-page-header">
          <div class="page-title-group">
            <span class="ntust-badge-small">NTUST 臺科大</span>
            <div>
              <h2>Research Parameters & Field Observation Calibration</h2>
              <div class="page-sub">研究參數設定與實地觀測數據來源標註</div>
            </div>
          </div>
          <button class="btn-page-close" id="btn-close-settings">&times;</button>
        </div>

        <div class="app-page-body">
          <!-- SECTION 1: Two-Way Synced Simulation Parameters (Item 9) -->
          <div class="an-section-heading">
            1. 模擬參數設定 (Simulation Parameters — 與左側功能表雙向同步)
            <span class="heading-tag" style="background:#eff6ff; color:#1d4ed8;">Two-Way Sync</span>
          </div>
          <p class="an-desc">
            修改此區任何模擬參數會立即同步至左側功能表（反之亦然），且<strong>不會覆蓋下方第六組實地觀測原始紀錄</strong>。模擬播放倍率僅影響動畫速度，不改變模擬時間計算。
          </p>
          <div class="batch-controls-card" style="margin-bottom: 18px;">
            <div class="batch-inputs-grid" style="grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px;">
              <div>
                <label class="form-label">左側樓梯進入人數 (ped/min):</label>
                <input type="number" id="set-inflow-left" min="0" max="60" step="1" class="app-slider-input" style="width:100%;">
              </div>
              <div>
                <label class="form-label">右側樓梯進入人數 (ped/min):</label>
                <input type="number" id="set-inflow-right" min="0" max="60" step="1" class="app-slider-input" style="width:100%;">
              </div>
              <div>
                <label class="form-label">餐廳離開人數 (ped/min):</label>
                <input type="number" id="set-outflow-dining" min="0" max="80" step="1" class="app-slider-input" style="width:100%;">
              </div>
              <div>
                <label class="form-label">左側樓梯離場比例 (% / 右側自動互補):</label>
                <input type="number" id="set-exit-left" min="0" max="100" step="5" class="app-slider-input" style="width:100%;">
              </div>
              <div>
                <label class="form-label">行走速度 (m/s):</label>
                <input type="number" id="set-walk-speed" min="0.6" max="2.0" step="0.05" class="app-slider-input" style="width:100%;">
              </div>
              <div>
                <label class="form-label">行走速度變異 (±%):</label>
                <input type="number" id="set-speed-var" min="0" max="40" step="1" class="app-slider-input" style="width:100%;">
              </div>
              <div>
                <label class="form-label">模擬時間 (mins):</label>
                <input type="number" id="set-sim-duration" min="1" max="30" step="1" class="app-slider-input" style="width:100%;">
              </div>
              <div>
                <label class="form-label">Random Seed:</label>
                <input type="number" id="set-random-seed" step="1" class="app-slider-input" style="width:100%;">
              </div>
              <div>
                <label class="form-label">初始座位占用率 (%) <small style="color:#15803d;">[實地觀測 · 5天]</small>:</label>
                <input type="number" id="set-initial-occupancy" min="0" max="100" step="5" class="app-slider-input" style="width:100%;">
              </div>
            </div>
          </div>

          <!-- SECTION 2: Group 6 Actual Field Measurements (Item 8, 11 & Step 9.10 Item 2 Export) -->
          <div class="an-section-heading" style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px;">
            <div>
              2. 小組實地觀測數據 (Group 6 Field Observations — 樣本量：20人 / 人流：5天)
              <span class="heading-tag" style="background:#dcfce7; color:#15803d; border:1px solid #bbf7d0;">Field Observations</span>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button id="btn-export-field-obs-xlsx" class="btn-an-action" style="background:#15803d; padding:5px 11px; font-size:0.74rem;">📊 匯出實地觀測 Excel (.xlsx)</button>
              <button id="btn-export-field-obs-csv" class="btn-download-csv" style="padding:5px 11px; font-size:0.74rem;">📄 匯出實地觀測 CSV (.csv)</button>
            </div>
          </div>
          <div class="an-note-box" style="margin-bottom: 12px; background:#f0fdf4; border-color:#86efac; color:#14532d;">
            <strong>資料來源：</strong>第六組實地觀測數據（Group 6 Field Observations）｜<strong>研究整體樣本數：</strong>20人（20 Participants）；人流與座位占用率為 5天（5 Days）實地觀測<br>
            <span style="font-size:0.78rem; color:#334155;">
              ⚠️ 註：下表保留已登錄之原始細項觀測 A、B（未虛構其餘 18 筆紀錄）；表內平均值係依目前已登錄之有效筆數計算，<code>N/A</code> 不視為 0 秒且不納入平均分母。匯出檔案僅包含實際實地觀測數據，不含估計值或模擬結果。
            </span>
          </div>

          <div class="an-table-wrapper" style="margin-bottom: 18px;">
            <table class="an-data-table" id="table-group6-field-obs">
              <thead>
                <tr>
                  <th>測量項目 (Measured Activity)</th>
                  <th style="text-align:right;">Observation A (s)</th>
                  <th style="text-align:right;">Observation B (s)</th>
                  <th style="text-align:right;">平均時間 (s)</th>
                  <th>模擬用途標示</th>
                </tr>
              </thead>
              <tbody id="table-group6-obs-body"></tbody>
              <tfoot id="table-group6-obs-foot"></tfoot>
            </table>
          </div>

          <!-- SECTION 3: Group 6 Research Data Parameter Provenance Registry & Export All Data (Step 9.7) -->
          <div class="an-section-heading">
            3. 第六組研究數據 — 參數來源與樣本量追蹤表 (Group 6 Research Data)
            <span class="heading-tag" style="background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe;">Group 6 Research Data</span>
          </div>
          <p class="an-desc">
            所有參數統一整理於<strong>「第六組研究數據 (Group 6 Research Data)」</strong>之下，明確區分
            <strong>Field Observations（小組實地觀測數據）</strong>、<strong>Simulation Parameters（模擬設定參數）</strong>與<strong>Simulation Results（模擬運算結果）</strong>：
          </p>

          <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; align-items: center;">
            <button id="btn-export-all-xlsx" class="btn-an-action" style="background:#15803d;">📊 匯出全部數據 (Export All — Excel .xlsx)</button>
            <button id="btn-export-all-csv-zip" class="btn-an-action" style="background:#0369a1;">📦 匯出全部數據 (Export All — CSV ZIP)</button>
            <button id="btn-export-field-json" class="btn-download-csv">Export Observation JSON</button>
            <button id="btn-import-field-json" class="btn-download-csv">Import Observation JSON</button>
            <input type="file" id="file-field-json" accept=".json" style="display: none;">
          </div>

          <div class="an-table-wrapper provenance-table-wrapper">
            <table class="an-data-table provenance-table">
              <thead>
                <tr>
                  <th style="min-width:118px;">Parameter ID</th>
                  <th style="min-width:170px;">Parameter Name</th>
                  <th style="min-width:175px;">Current Value (離峰 / 尖峰)</th>
                  <th style="min-width:142px;">Data Category</th>
                  <th style="min-width:130px;">Data Source</th>
                  <th style="min-width:84px; text-align:center;">Sample Size</th>
                  <th style="min-width:210px;">Provenance Notes</th>
                  <th class="col-actions" style="min-width:74px; text-align:center;">Actions</th>
                </tr>
              </thead>
              <tbody id="table-field-meta-body">
                <!-- Dynamically populated from FieldObservationManager -->
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  bindEvents() {
    // 1. Unified Main Navigation Dropdown
    const dropdown = document.getElementById('main-nav-dropdown');
    if (dropdown) {
      dropdown.addEventListener('change', (e) => {
        const page = e.target.value;
        if (page === 'presentation') {
          if (this.presentationMode) {
            this.presentationMode.enter();
          }
          this.activeTab = 'simulation';
          dropdown.value = 'simulation';
        } else {
          this.navigateTo(page);
        }
      });
    }

    // 2. Header Fullscreen Button
    const btnHeaderFs = document.getElementById('btn-header-fullscreen');
    if (btnHeaderFs) {
      btnHeaderFs.addEventListener('click', () => {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        } else {
          document.exitFullscreen().catch(() => {});
        }
      });
    }

    // 3. Floating Toolbar Collapse / Expand Drawer
    const btnCollapse = document.getElementById('btn-toggle-toolbar-collapse');
    const toolbar = document.getElementById('floating-toolbar');
    if (btnCollapse && toolbar) {
      btnCollapse.addEventListener('click', () => {
        toolbar.classList.toggle('collapsed');
        btnCollapse.textContent = toolbar.classList.contains('collapsed') ? '▶' : '◀';
      });
    }

    // Fallback presentation button if present
    const btnPres = document.getElementById('btn-enter-presentation');
    if (btnPres) {
      btnPres.addEventListener('click', () => {
        if (this.presentationMode) {
          this.presentationMode.enter();
        }
      });
    }

    // 3. Modal close buttons
    const bindClose = (btnId, modalId) => {
      const btn = document.getElementById(btnId);
      if (btn) {
        btn.addEventListener('click', () => {
          document.getElementById(modalId).style.display = 'none';
          this.highlightNav('simulation');
        });
      }
    };

    bindClose('btn-close-overview', 'overview-modal');
    bindClose('btn-close-comparison', 'comparison-modal');
    bindClose('btn-close-before-after', 'before-after-modal');
    bindClose('btn-close-settings', 'settings-modal');

    // 4. Overview "Go to Simulation" button
    const btnOverviewSim = document.getElementById('btn-overview-to-sim');
    if (btnOverviewSim) {
      btnOverviewSim.addEventListener('click', () => {
        document.getElementById('overview-modal').style.display = 'none';
        this.navigateTo('simulation');
      });
    }

    // 5. Comparison Subtabs
    const compTabs = document.querySelectorAll('.comp-tab-btn');
    compTabs.forEach(btn => {
      btn.addEventListener('click', () => {
        compTabs.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const target = btn.dataset.subtab;
        document.querySelectorAll('.comp-subtab-content').forEach(c => {
          c.classList.toggle('active', c.id === target);
        });

        if (target === 'subtab-layouts') {
          this.renderLayoutCards();
        }
      });
    });

    // 6. Comparison execution
    const btnComp = document.getElementById('btn-trigger-compare');
    if (btnComp) {
      btnComp.addEventListener('click', () => this.executeComparison());
    }

    const btnCompCSV = document.getElementById('btn-export-compare-csv');
    if (btnCompCSV) {
      btnCompCSV.addEventListener('click', () => {
        if (this.lastComparisonData) {
          const csv = this.comparisonManager.generateComparisonCSV(this.lastComparisonData);
          this.downloadFile(csv, `ntust_comparison_${Date.now()}.csv`, 'text/csv;charset=utf-8;');
        } else {
          alert('Please execute comparison first!');
        }
      });
    }

    // 7. Batch Simulation Controls
    let batchCount = 5;
    const batchNBtns = document.querySelectorAll('.batch-n-btn');
    batchNBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        batchNBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        batchCount = parseInt(btn.dataset.n);
      });
    });

    const btnStartBatch = document.getElementById('btn-start-batch');
    if (btnStartBatch) {
      btnStartBatch.addEventListener('click', async () => {
        const duration = parseInt(document.getElementById('batch-input-duration')?.value) || 60;
        const seed = parseInt(document.getElementById('batch-input-seed')?.value) || 101;

        const progressContainer = document.getElementById('batch-progress-container');
        const progressFill = document.getElementById('batch-progress-fill');
        const progressText = document.getElementById('batch-progress-text');
        const progressPercent = document.getElementById('batch-progress-percent');
        const resultsSection = document.getElementById('batch-results-section');

        if (progressContainer) progressContainer.style.display = 'block';
        if (resultsSection) resultsSection.style.display = 'none';
        btnStartBatch.disabled = true;

        const res = await this.batchSimulation.runBatch(batchCount, duration, seed, (percent, cur, total) => {
          if (progressFill) progressFill.style.width = `${percent}%`;
          if (progressPercent) progressPercent.textContent = `${percent}%`;
          if (progressText) progressText.textContent = `Simulating Run ${cur} of ${total} (Seed ${seed + cur - 1})...`;
        });

        btnStartBatch.disabled = false;
        if (progressContainer) progressContainer.style.display = 'none';

        if (res) {
          this.lastBatchData = res;
          this.renderBatchResults(res);
          if (resultsSection) resultsSection.style.display = 'block';
        }
      });
    }

    const btnBatchCSV = document.getElementById('btn-download-batch-csv');
    if (btnBatchCSV) {
      btnBatchCSV.addEventListener('click', () => {
        if (this.lastBatchData) {
          const csv = this.batchSimulation.generateBatchCSV(this.lastBatchData);
          this.downloadFile(csv, `ntust_batch_simulation_${Date.now()}.csv`, 'text/csv;charset=utf-8;');
        }
      });
    }

    // 8. Export All Data (.xlsx & CSV .zip), Step 9.10 Field Observations Export, & Before/After Comparison
    const btnExpFieldObsXlsx = document.getElementById('btn-export-field-obs-xlsx');
    if (btnExpFieldObsXlsx) {
      btnExpFieldObsXlsx.addEventListener('click', () => this.exportFieldObservationsExcel());
    }
    const btnExpFieldObsCsv = document.getElementById('btn-export-field-obs-csv');
    if (btnExpFieldObsCsv) {
      btnExpFieldObsCsv.addEventListener('click', () => this.exportFieldObservationsCSV());
    }
    this.bindBeforeAfterEvents();

    const btnExpXlsx = document.getElementById('btn-export-all-xlsx');
    if (btnExpXlsx) {
      btnExpXlsx.addEventListener('click', () => this.exportAllData('xlsx'));
    }
    const btnExpCsvZip = document.getElementById('btn-export-all-csv-zip');
    if (btnExpCsvZip) {
      btnExpCsvZip.addEventListener('click', () => this.exportAllData('csv-zip'));
    }

    const btnExpField = document.getElementById('btn-export-field-json');
    if (btnExpField) {
      btnExpField.addEventListener('click', () => {
        const json = this.fieldObservation.exportJSON();
        this.downloadFile(json, 'field_observation_meta.json', 'application/json');
      });
    }

    const btnImpField = document.getElementById('btn-import-field-json');
    const fileField = document.getElementById('file-field-json');
    if (btnImpField && fileField) {
      btnImpField.addEventListener('click', () => fileField.click());
      fileField.addEventListener('change', (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = (evt) => {
          try {
            this.fieldObservation.importJSON(evt.target.result);
            this.renderFieldObservationTable();
            alert('Field observation metadata imported successfully!');
          } catch (err) {
            alert('Import error: ' + err.message);
          }
        };
        r.readAsText(f);
      });
    }

    // 9. 4-Scheme Automated Batch Comparison (Step 8E)
    const btnRun4S = document.getElementById('btn-run-4s-batch');
    if (btnRun4S) {
      btnRun4S.addEventListener('click', async () => {
        const duration = parseInt(document.getElementById('batch-4s-duration')?.value) || 60;
        const seed = parseInt(document.getElementById('batch-4s-seed')?.value) || 101;

        const progressContainer = document.getElementById('batch-4s-progress-container');
        const progressFill = document.getElementById('batch-4s-progress-fill');
        const progressText = document.getElementById('batch-4s-progress-text');
        const progressPercent = document.getElementById('batch-4s-progress-percent');

        if (progressContainer) progressContainer.style.display = 'block';
        btnRun4S.disabled = true;

        const schemeNames = {
          before: 'Before — 現況配置 (Current Layout)',
          afterB: 'After B — 回收動線重組 (Reorganized Return Flow)'
        };

        const res = await this.batchSimulation.run4SchemeBatchComparison(duration, seed, this.layoutManager, (pct, cur, total, schemeId) => {
          if (progressFill) progressFill.style.width = `${pct}%`;
          if (progressPercent) progressPercent.textContent = `${pct}%`;
          if (progressText) progressText.textContent = `Simulating Scheme ${cur} of ${total}: ${schemeNames[schemeId] || schemeId}...`;
        });

        btnRun4S.disabled = false;
        if (progressContainer) progressContainer.style.display = 'none';

        if (res && res.schemes) {
          this.last4SchemeData = res;
          this.render4SchemeResults(res);
        }
      });
    }

    const btnExport4SCSV = document.getElementById('btn-export-4s-csv');
    if (btnExport4SCSV) {
      btnExport4SCSV.addEventListener('click', () => {
        if (this.last4SchemeData) {
          const csv = this.generate4SchemeCSV(this.last4SchemeData);
          this.downloadFile(csv, `ntust_before_vs_afterB_${Date.now()}.csv`, 'text/csv;charset=utf-8;');
        } else {
          alert('請先點擊「執行 Before vs. After B 批次模擬」產生數據！');
        }
      });
    }

    // 10. Step 9.5: Two-Way Parameter Sync (Settings Modal <-> Left Sidebar)
    this.bindSettingsParamSync();
  }

  bindSettingsParamSync() {
    const bindSyncInput = (id, onUpdate) => {
      const el = document.getElementById(id);
      if (!el) return;
      const handler = () => {
        const val = parseFloat(el.value);
        if (!Number.isFinite(val)) return;
        onUpdate(val);
        if (this.app && this.app.controls && this.app.controls.syncUIFromConfig) {
          this.app.controls.syncUIFromConfig({ skipSettingsModal: true });
        }
        this.renderFieldObservationTable();
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    };

    bindSyncInput('set-inflow-left', (v) => { CONFIG.currentParameters.inflowLeft = Math.max(0, Math.min(60, Math.round(v))); });
    bindSyncInput('set-inflow-right', (v) => { CONFIG.currentParameters.inflowRight = Math.max(0, Math.min(60, Math.round(v))); });
    bindSyncInput('set-outflow-dining', (v) => { CONFIG.currentParameters.outflowDining = Math.max(0, Math.min(80, Math.round(v))); });
    bindSyncInput('set-exit-left', (v) => {
      const left = Math.max(0, Math.min(100, Math.round(v)));
      CONFIG.currentParameters.exitStairRatioLeft = left;
      CONFIG.currentParameters.exitStairRatioRight = 100 - left;
    });
    bindSyncInput('set-walk-speed', (v) => { CONFIG.currentParameters.avgWalkSpeed = Math.max(0.6, Math.min(2.0, v)); });
    bindSyncInput('set-speed-var', (v) => { CONFIG.currentParameters.speedVariance = Math.max(0, Math.min(40, v)) / 100; });
    bindSyncInput('set-sim-duration', (v) => { CONFIG.currentParameters.simDuration = Math.max(1, Math.min(30, Math.round(v))); });
    bindSyncInput('set-random-seed', (v) => {
      const seed = Math.round(v);
      CONFIG.currentParameters.randomSeed = seed;
      if (this.app?.studentManager?.rng) this.app.studentManager.rng.setSeed(seed);
    });
    bindSyncInput('set-initial-occupancy', (v) => {
      CONFIG.currentParameters.initialOccupancy = Math.max(0, Math.min(100, v)) / 100;
    });
  }

  syncSettingsInputsFromConfig() {
    const cp = CONFIG.currentParameters;
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && document.activeElement !== el) el.value = val;
    };
    setVal('set-inflow-left', cp.inflowLeft);
    setVal('set-inflow-right', cp.inflowRight);
    setVal('set-outflow-dining', cp.outflowDining);
    setVal('set-exit-left', cp.exitStairRatioLeft);
    setVal('set-walk-speed', Number(cp.avgWalkSpeed).toFixed(2));
    setVal('set-speed-var', Math.round((cp.speedVariance || 0.2) * 100));
    setVal('set-sim-duration', cp.simDuration);
    setVal('set-random-seed', cp.randomSeed);
    setVal('set-initial-occupancy', Math.round((cp.initialOccupancy !== undefined ? cp.initialOccupancy : 0.85) * 100));
    const settingsModal = document.getElementById('settings-modal');
    if (settingsModal && settingsModal.style.display === 'flex') {
      this.renderFieldObservationTable();
    }
  }

  renderGroup6FieldTable() {
    const tbody = document.getElementById('table-group6-obs-body');
    const tfoot = document.getElementById('table-group6-obs-foot');
    if (!tbody || !tfoot) return;

    const data = this.fieldObservation?.getFieldMeasurements ? this.fieldObservation.getFieldMeasurements() : CONFIG.group6FieldObservations;
    if (!data || !data.records) return;

    const fmtObs = (v) => (v === null || v === undefined) ? '<span class="text-muted">N/A</span>' : v.toFixed(2);
    const fmtHalfUp2 = (v) => (Math.round((v + 1e-9) * 100) / 100).toFixed(2);
    const fmtAvg = (rec) => {
      // Exact precision retained (e.g., 7.565, 6.835, 12.635), displayed cleanly to 2 decimals with half-up rounding
      const valid = [rec.obsA, rec.obsB].filter(x => typeof x === 'number' && Number.isFinite(x));
      const rawMean = valid.length > 0 ? valid.reduce((a, b) => a + b, 0) / valid.length : rec.mean;
      const exactMean = Math.round((rawMean + 1e-12) * 1000) / 1000;
      return `<strong title="精確值: ${exactMean} 秒">${fmtHalfUp2(exactMean)}</strong> <small class="text-muted">(${exactMean})</small>`;
    };

    tbody.innerHTML = data.records.map(rec => {
      const roleBadge = rec.category === 'walking_ref'
        ? '<span style="font-size:0.70rem; padding:2px 7px; border-radius:10px; background:#e0f2fe; color:#0369a1; font-weight:700;">行走模擬校正參考</span>'
        : '<span style="font-size:0.70rem; padding:2px 7px; border-radius:10px; background:#dcfce7; color:#15803d; font-weight:700;">基礎操作時間（初步校正）</span>';
      return `
        <tr>
          <td><strong>${rec.zhName}</strong><br><small class="text-muted">${rec.enName}</small></td>
          <td style="text-align:right; font-variant-numeric:tabular-nums;">${fmtObs(rec.obsA)}</td>
          <td style="text-align:right; font-variant-numeric:tabular-nums;">${fmtObs(rec.obsB)}</td>
          <td style="text-align:right; font-variant-numeric:tabular-nums;">${fmtAvg(rec)}</td>
          <td>${roleBadge}</td>
        </tr>
      `;
    }).join('');

    tfoot.innerHTML = `
      <tr style="background:#f8fafc; font-weight:800; border-top:2px solid #cbd5e1;">
        <td>已記錄時間合計 (Total Recorded Time)</td>
        <td style="text-align:right;">${data.totalObsA.toFixed(2)} s</td>
        <td style="text-align:right;">${data.totalObsB.toFixed(2)} s</td>
        <td style="text-align:right; color:#1d4ed8;">${data.avgRecordedTotal.toFixed(2)} s</td>
        <td><small style="color:#475569;">兩次合計平均：${data.avgRecordedTotal.toFixed(2)} 秒</small></td>
      </tr>
    `;
  }

  navigateTo(page) {
    this.activeTab = page;
    this.highlightNav(page);

    // Hide all full-page modals first
    document.getElementById('overview-modal').style.display = 'none';
    document.getElementById('comparison-modal').style.display = 'none';
    const baModal = document.getElementById('before-after-modal');
    if (baModal) baModal.style.display = 'none';
    document.getElementById('settings-modal').style.display = 'none';
    if (this.layoutEditor) this.layoutEditor.close();
    if (this.workStudyResearch) this.workStudyResearch.close();

    if (page === 'simulation') {
      // Clean viewport, simulation running uninterrupted
      if (this.analyticsDashboard && this.analyticsDashboard.isOpen) {
        this.analyticsDashboard.close();
      }
    } else if (page === 'overview') {
      document.getElementById('overview-modal').style.display = 'flex';
    } else if (page === 'layout') {
      if (this.layoutEditor) this.layoutEditor.open();
    } else if (page === 'workstudy') {
      if (this.workStudyResearch) this.workStudyResearch.open();
    } else if (page === 'analytics') {
      if (this.analyticsDashboard) {
        this.analyticsDashboard.open();
      }
    } else if (page === 'beforeAfter') {
      this.syncBeforeAfterDefaults();
      if (baModal) baModal.style.display = 'flex';
    } else if (page === 'comparison') {
      this.populateComparisonRunSelectors();
      document.getElementById('comparison-modal').style.display = 'flex';
    } else if (page === 'settings') {
      this.syncSettingsInputsFromConfig();
      this.renderGroup6FieldTable();
      this.renderFieldObservationTable();
      document.getElementById('settings-modal').style.display = 'flex';
    }
  }

  render4SchemeResults(data) {
    const tbody = document.getElementById('table-4schemes-body');
    const cardsGrid = document.getElementById('cards-4s-grid');
    if (!tbody || !data || !data.schemes) return;

    const s = data.schemes;
    const b = s.before || {};
    const aB = s.afterB || {};

    const metrics = [
      { key: 'avgTotalTime', label: '平均總停留時間 (Avg Total Time)', unit: 's', isHigherBetter: false },
      { key: 'avgWaitTime', label: '平均等待延遲時間 (Avg Wait Time)', unit: 's', isHigherBetter: false },
      { key: 'avgQueueTime', label: '平均設施排隊時間 (Avg Queue Time)', unit: 's', isHigherBetter: false },
      { key: 'avgBlockTime', label: '平均受阻遲滯時間 (Avg Blocking Time)', unit: 's', isHigherBetter: false },
      { key: 'avgDistance', label: '平均行走距離 (Avg Walking Distance)', unit: 'm', isHigherBetter: false },
      { key: 'conflicts', label: '動線交會衝突次數 (Traffic Conflicts)', unit: '次', isHigherBetter: false },
      { key: 'maxQueue', label: '尖峰最長排隊人次 (Max Queue Length)', unit: '人', isHigherBetter: false },
      { key: 'throughput', label: '離場輸送量 (Throughput)', unit: '/min', isHigherBetter: true },
      { key: 'departures', label: '總離場完成人次 (Completed Departures)', unit: '人', isHigherBetter: true }
    ];

    tbody.innerHTML = '';
    metrics.forEach(m => {
      const vBefore = b[m.key] !== undefined ? b[m.key] : 0;
      const vAfterB = aB[m.key] !== undefined ? aB[m.key] : 0;

      let impB = 0;
      if (Math.abs(vBefore) > 0.001) {
        impB = m.isHigherBetter ? ((vAfterB - vBefore) / vBefore) * 100 : ((vBefore - vAfterB) / vBefore) * 100;
      }
      const impText = (impB >= 0 ? '+' : '') + impB.toFixed(1) + '%';
      const impClass = impB > 0 ? 'text-success font-bold' : (impB < 0 ? 'text-danger font-bold' : 'text-muted');

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${m.label}</strong></td>
        <td>${vBefore.toFixed(2)} ${m.unit}</td>
        <td class="font-bold text-primary">${vAfterB.toFixed(2)} ${m.unit}</td>
        <td class="${impClass}">${impText} (Simulation Results)</td>
      `;
      tbody.appendChild(tr);
    });

    if (cardsGrid) {
      cardsGrid.style.display = 'grid';
      const setCard = (id, val, imp) => {
        const elV = document.getElementById(id);
        const elI = document.getElementById(`${id}-imp`);
        if (elV) elV.textContent = val;
        if (elI) elI.textContent = imp;
      };

      const calcImp = (key, higher) => {
        const vb = b[key] || 0;
        const vab = aB[key] || 0;
        if (Math.abs(vb) < 0.001) return '0%';
        const rate = higher ? ((vab - vb) / vb) * 100 : ((vb - vab) / vb) * 100;
        return `After B ${rate >= 0 ? '改善 +' : '變化 '}${rate.toFixed(1)}% (Simulation Results)`;
      };

      setCard('kpi-4s-time', `${(aB.avgTotalTime || 0).toFixed(1)}s`, calcImp('avgTotalTime', false));
      setCard('kpi-4s-wait', `${(aB.avgWaitTime || 0).toFixed(1)}s`, calcImp('avgWaitTime', false));
      setCard('kpi-4s-conflicts', `${aB.conflicts || 0}次`, calcImp('conflicts', false));
      setCard('kpi-4s-through', `${(aB.throughput || 0).toFixed(1)}/min`, calcImp('throughput', true));
    }
  }

  generate4SchemeCSV(data) {
    if (!data || !data.schemes) return '';
    const BOM = '\ufeff';
    let csv = BOM;
    csv += '國立臺灣科技大學第一學生餐廳人流模擬 — Before vs. After B 改善前後模擬比較報告\n';
    csv += 'NTUST Cafeteria Pedestrian Simulation - Before vs. After B Comparison (Simulation Results)\n';
    csv += `模擬時長,${data.durationSeconds}s,配對隨機種子,${data.baseSeed},產生時間,${data.completedAt}\n\n`;

    csv += '評估指標,Before — 現況配置 (Simulation Results),After B — 回收動線重組 (Simulation Results),After B 改善率 (%)\n';
    const s = data.schemes;
    const b = s.before || {};
    const aB = s.afterB || {};

    const metrics = [
      { key: 'avgTotalTime', label: '平均總停留時間(秒)', isHigher: false },
      { key: 'avgWaitTime', label: '平均等待延遲時間(秒)', isHigher: false },
      { key: 'avgQueueTime', label: '平均設施排隊時間(秒)', isHigher: false },
      { key: 'avgBlockTime', label: '平均受阻遲滯時間(秒)', isHigher: false },
      { key: 'avgDistance', label: '平均行走距離(公尺)', isHigher: false },
      { key: 'conflicts', label: '動線交會衝突次數(次)', isHigher: false },
      { key: 'maxQueue', label: '尖峰最長排隊人次(人)', isHigher: false },
      { key: 'throughput', label: '離場輸送量(人/分)', isHigher: true },
      { key: 'departures', label: '總離場完成人次(人)', isHigher: true }
    ];

    metrics.forEach(m => {
      const vb = b[m.key] || 0;
      const vab = aB[m.key] || 0;
      let imp = 0;
      if (Math.abs(vb) > 0.001) {
        imp = m.isHigher ? ((vab - vb) / vb) * 100 : ((vb - vab) / vb) * 100;
      }
      csv += `"${m.label}",${vb.toFixed(2)},${vab.toFixed(2)},${imp.toFixed(1)}%\n`;
    });

    return csv;
  }

  highlightNav(page) {
    const dropdown = document.getElementById('main-nav-dropdown');
    if (dropdown && dropdown.value !== page && page !== 'presentation') {
      dropdown.value = page;
    }
    document.querySelectorAll('.main-nav-bar .nav-tab-btn:not(.nav-presentation-btn)').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.page === page);
    });
  }

  populateComparisonRunSelectors() {
    const sel1 = document.getElementById('sel-compare-run-1');
    const sel2 = document.getElementById('sel-compare-run-2');
    if (!sel1 || !sel2) return;

    const history = this.app.studentManager.metricsCollector.runHistory || [];
    const currentKPI = this.app.studentManager.metricsCollector.getKPIs();

    // Current run as live option
    const optionsHtml = [
      `<option value="current">Current Run (Live Simulation - ${CONFIG.currentParameters.scenario || 'Default'})</option>`,
      ...history.map(r => {
        const exits = r.departures ?? r.totalExited ?? (r.kpi ? r.kpi.totalDepartures : 0);
        return `<option value="${r.runId}">Run ${r.runId} (${r.scenario || 'Default'}, Seed ${r.randomSeed}, Exits: ${exits})</option>`;
      })
    ].join('');

    sel1.innerHTML = optionsHtml;
    sel2.innerHTML = optionsHtml;

    // Default select current vs previous
    if (history.length > 0) {
      sel1.value = history[history.length - 1].runId;
      sel2.value = 'current';
    }
  }

  executeComparison() {
    const sel1 = document.getElementById('sel-compare-run-1');
    const sel2 = document.getElementById('sel-compare-run-2');
    const tbody = document.getElementById('table-comp-diff-body');
    const warnBox = document.getElementById('comp-warnings-banner');
    if (!sel1 || !sel2 || !tbody) return;

    const history = this.app.studentManager.metricsCollector.runHistory || [];
    const getRunData = (val) => {
      if (val === 'current') {
        const kpi = this.app.studentManager.metricsCollector.getKPIs();
        return {
          runId: 'Current Live Run',
          scenario: CONFIG.currentParameters.scenario || 'Default',
          randomSeed: CONFIG.currentParameters.randomSeed,
          simDuration: Math.round(this.app.studentManager.simTime),
          ...kpi
        };
      }
      return history.find(r => r.runId === val);
    };

    const run1 = getRunData(sel1.value);
    const run2 = getRunData(sel2.value);

    if (!run1 || !run2) {
      alert('Selected run data could not be found.');
      return;
    }

    const comp = this.comparisonManager.compareRuns(run1, run2);
    this.lastComparisonData = comp;

    // Render Warnings
    if (warnBox) {
      if (comp.warnings.length > 0) {
        warnBox.style.display = 'block';
        warnBox.innerHTML = `<strong>⚠️ Inconsistent Comparison Conditions Notice:</strong><ul>${comp.warnings.map(w => `<li>${w}</li>`).join('')}</ul>`;
      } else {
        warnBox.style.display = 'none';
      }
    }

    // Render Table
    tbody.innerHTML = '';
    comp.metrics.forEach(m => {
      const tr = document.createElement('tr');
      const evalClass = m.isPositiveImprovement ? 'text-success font-bold' : (m.isNegativeRegression ? 'text-danger font-bold' : 'text-muted');
      const evalText = m.isPositiveImprovement ? '✓ Improved (改善)' : (m.isNegativeRegression ? '✗ Regressed (退步)' : '— Neutral (持平)');

      tr.innerHTML = `
        <td><strong>${m.label}</strong></td>
        <td>${m.before.toFixed(2)} ${m.unit}</td>
        <td>${m.after.toFixed(2)} ${m.unit}</td>
        <td>${m.absDiff > 0 ? '+' : ''}${m.absDiff.toFixed(2)} ${m.unit}</td>
        <td class="${evalClass}">${m.improvementPercent}</td>
        <td class="${evalClass}">${evalText}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  renderLayoutCards() {
    const container = document.getElementById('layout-cards-container');
    if (!container) return;

    const layouts = this.layoutManager.getAllLayouts();
    const active = this.layoutManager.getActiveLayout();

    container.innerHTML = '';
    layouts.forEach(l => {
      const card = document.createElement('div');
      card.className = `layout-card ${l.id === active.id ? 'active-layout' : ''}`;

      card.innerHTML = `
        <div class="layout-card-header">
          <div>
            <div class="layout-card-title">${l.name}</div>
            <div class="layout-card-id">ID: <code>${l.id}</code> ${l.isReadOnly ? '<span class="badge-readonly">Protected Baseline</span>' : ''}</div>
          </div>
          ${l.id === active.id ? '<span class="badge-active-layout">Active Layout</span>' : ''}
        </div>
        <p class="layout-card-desc">${l.description}</p>
        <div class="layout-meta-grid">
          <div>Stairs: L ${l.stairRotations?.left ?? 270}° / R ${l.stairRotations?.right ?? 90}° ${l.stairCenterDivider ? '(中央分流欄杆)' : '(無中央欄杆)'}</div>
          <div>Sink: X ${(l.sinkPosition?.x ?? CONFIG.sink.x).toFixed(2)}m / Z ${(l.sinkPosition?.z ?? CONFIG.sink.z).toFixed(2)}m</div>
        </div>
        <div class="layout-card-actions">
          ${l.id !== active.id ? `<button class="btn-layout-switch btn-an-action" data-id="${l.id}">Switch to this Layout</button>` : '<button class="btn-layout-switch btn-an-subtle" disabled>Currently Active</button>'}
          ${!l.isReadOnly ? `<button class="btn-layout-save btn-an-subtle" data-id="${l.id}">Save Scene to this Layout</button>` : ''}
        </div>
      `;

      container.appendChild(card);
    });

    // Bind layout card buttons
    container.querySelectorAll('.btn-layout-switch:not([disabled])').forEach(b => {
      b.addEventListener('click', () => {
        this.layoutManager.switchLayout(b.dataset.id);
        this.renderLayoutCards();
        alert(`Switched to ${b.dataset.id}!`);
      });
    });

    container.querySelectorAll('.btn-layout-save').forEach(b => {
      b.addEventListener('click', () => {
        try {
          this.layoutManager.saveCurrentToLayout(b.dataset.id);
          this.renderLayoutCards();
          alert('Current scene parameters saved to layout successfully!');
        } catch (err) {
          alert('Error: ' + err.message);
        }
      });
    });
  }

  renderBatchResults(batchRes) {
    const tbody = document.getElementById('table-batch-stats-body');
    if (!tbody || !batchRes || !batchRes.statistics) return;

    tbody.innerHTML = '';
    const labels = {
      arrivals: 'Total Arrivals (進入人次)',
      departures: 'Total Departures (離場人次)',
      throughput: 'Throughput (人/分鐘)',
      avgTotalTime: 'Average Total Time (秒)',
      avgWalkTime: 'Average Walking Time (秒)',
      avgServiceTime: 'Average Service Time (秒)',
      avgQueueTime: 'Average Queueing Time (秒)',
      avgBlockTime: 'Average Blocking Time (秒)',
      avgWaitTime: 'Average Waiting Time (秒)',
      avgDistance: 'Average Walking Distance (公尺)',
      conflicts: 'Cross-Traffic Conflicts (次數)',
      maxQueue: 'Maximum Queue Length (人)'
    };

    Object.keys(batchRes.statistics).forEach(k => {
      const s = batchRes.statistics[k];
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${labels[k] || k}</strong></td>
        <td>${s.sampleSize}</td>
        <td><strong>${s.mean}</strong></td>
        <td>± ${s.stdDev}</td>
        <td>${s.min}</td>
        <td>${s.max}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  renderFieldObservationTable() {
    const tbody = document.getElementById('table-field-meta-body');
    if (!tbody) return;

    const all = this.fieldObservation.getAllMetadata();
    tbody.innerHTML = '';

    Object.values(all).forEach(meta => {
      const tr = document.createElement('tr');
      const tagColors = {
        'Field Observations': 'background:#dcfce7; color:#15803d; border:1px solid #bbf7d0;',
        'Simulation Parameters': 'background:#fef3c7; color:#b45309; border:1px solid #fde68a;',
        'Simulation Results': 'background:#e0f2fe; color:#0369a1; border:1px solid #bae6fd;',
        Observed: 'background:#dcfce7; color:#15803d; border:1px solid #bbf7d0;',
        Estimated: 'background:#fef3c7; color:#b45309; border:1px solid #fde68a;'
      };
      const liveVal = this.fieldObservation.getLiveParameterValueDisplay
        ? this.fieldObservation.getLiveParameterValueDisplay(meta.id, 'html')
        : '—';
      const sampleText = this.fieldObservation.formatSampleSize
        ? this.fieldObservation.formatSampleSize(meta, 'html')
        : ((meta.sampleSize > 0) ? String(meta.sampleSize) : '<span class="text-muted">N/A</span>');
      const sourceLabel = meta.dataSourceGroup || '第六組研究數據 (Group 6 Research Data)';
      const categoryZh = meta.zhCategory || (meta.tag === 'Field Observations' ? '小組實地觀測數據' : '');
      const sourceTagBadge = meta.sourceTag
        ? `<div style="margin-top:3px;"><span style="display:inline-block; font-size:0.64rem; font-weight:700; padding:1px 6px; border-radius:10px; background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe;">${meta.sourceTag}</span></div>`
        : '';

      tr.innerHTML = `
        <td><code>${meta.id}</code></td>
        <td class="cell-wrap"><strong>${meta.name}</strong></td>
        <td class="cell-wrap" style="font-size:0.71rem; color:#0f172a; font-weight:600; line-height:1.4;">${liveVal}</td>
        <td>
          <span style="display:inline-block; font-size:0.68rem; font-weight:700; padding:2px 8px; border-radius:12px; white-space:nowrap; ${tagColors[meta.tag] || tagColors['Simulation Parameters']}">
            ${meta.tag}
          </span>
          ${categoryZh ? `<div style="font-size:0.66rem; color:#15803d; font-weight:600; margin-top:2px;">${categoryZh}</div>` : ''}
          ${sourceTagBadge}
        </td>
        <td class="cell-wrap" style="font-size:0.70rem;">
          <div><strong>${sourceLabel}</strong></div>
          <div style="color:#64748b;">${meta.date || ''}</div>
        </td>
        <td style="text-align:center; font-weight:700; line-height:1.35;">${sampleText}</td>
        <td class="cell-wrap" style="font-size:0.69rem; color:#475569;">${meta.notes || ''}</td>
        <td class="col-actions" style="text-align:center;">
          <button class="btn-edit-meta btn-an-subtle" data-id="${meta.id}">Edit</button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('.btn-edit-meta').forEach(btn => {
      btn.addEventListener('click', () => {
        const pId = btn.dataset.id;
        const current = this.fieldObservation.getParameterMeta(pId);
        const isDays = current.sampleUnit === 'days';
        const unitLabel = isDays ? '天 (Days)' : '人 (Participants)';
        const defaultPlanned = current.plannedSampleSize || (isDays ? 5 : 20);

        const newTag = prompt(
          `設定 ${current.name} 的分類\n請輸入: Field Observations / Simulation Parameters / Simulation Results`,
          current.tag || 'Simulation Parameters'
        );
        if (newTag === null) return;
        const defaultSourceText = (newTag.trim() === 'Field Observations' && isDays)
          ? '第六組自行實地觀測 (Field Observations Conducted by Group 6)'
          : (current.date || '第六組自行實地觀測');
        const newDate = prompt('觀測日期或來源說明 (Observation Date / Source):', defaultSourceText);
        if (newDate === null) return;
        const rawSize = prompt(
          `樣本量 Sample Size — 單位：${unitLabel}\n（請輸入數字，例如 ${defaultPlanned}；留空或 N/A 表示尚未實測確認）:`,
          current.sampleSize > 0 ? String(current.sampleSize) : ''
        );
        if (rawSize === null) return;
        const trimmedSize = rawSize.trim();
        const parsedSize = (trimmedSize === '' || trimmedSize.toUpperCase() === 'N/A') ? null : (parseInt(trimmedSize, 10) || null);
        const newNotes = prompt('備註說明 (Provenance Notes):', current.notes || '');
        if (newNotes === null) return;

        this.fieldObservation.updateParameterMeta(pId, {
          tag: newTag.trim() || current.tag,
          date: newDate.trim(),
          sampleSize: parsedSize,
          sampleUnit: current.sampleUnit || (isDays ? 'days' : 'participants'),
          notes: newNotes.trim()
        });
        this.renderFieldObservationTable();
      });
    });
  }

  /**
   * Step 9.7 Item 6.5: Collect all 8 live datasets cleanly for Excel (.xlsx) & CSV ZIP export
   * Leaves missing simulation runs blank / N/A — NEVER fabricates data!
   */
  collectAllExportData() {
    const cp = CONFIG.currentParameters || {};
    const activeLayout = CONFIG.currentLayoutId || 'before';
    const activeScenario = cp.activeScenario || 'peak1210';
    const sOff = CONFIG.scenarios?.offPeak || {};
    const sPeak = CONFIG.scenarios?.peak1210 || {};
    const allMeta = this.fieldObservation.getAllMetadata();

    // 1. Parameters Sheet
    const parametersRows = Object.values(allMeta).map(m => ({
      parameterId: m.id,
      parameterName: m.name,
      currentValue: this.fieldObservation.getLiveParameterValueDisplay(m.id, 'text'),
      unit: m.unit || '',
      category: m.tag || 'Field Observations',
      zhCategory: m.zhCategory || (m.tag === 'Field Observations' ? '小組實地觀測數據' : ''),
      sourceTag: m.sourceTag || (m.tag === 'Field Observations' ? 'Observed' : ''),
      dataSource: m.dataSourceGroup || 'Group 6 Field Observations',
      observationDate: m.date || '',
      sampleSize: this.fieldObservation.formatSampleSize
        ? this.fieldObservation.formatSampleSize(m, 'text')
        : ((m.sampleSize > 0) ? m.sampleSize : 'N/A'),
      sampleUnit: m.sampleUnit === 'days' ? '天 (Days)' : '人 (Participants)',
      activeScenario,
      activeLayout,
      notes: m.notes || ''
    }));
    // Append core global simulator settings
    parametersRows.push(
      { parameterId: 'avgWalkSpeed', parameterName: '步行速度 (Walking Speed)', currentValue: `${cp.avgWalkSpeed} m/s (±${Math.round((cp.speedVariance || 0.2) * 100)}%)`, unit: 'm/s', category: 'Simulation Parameters', dataSource: 'Group 6 Research Data', observationDate: '', sampleSize: 'N/A', activeScenario, activeLayout, notes: `Off-Peak=${sOff.avgWalkSpeed}, Peak=${sPeak.avgWalkSpeed}` },
      { parameterId: 'exitStairRatio', parameterName: '離場階梯比例 (Exit Stair Ratio)', currentValue: `L ${cp.exitStairRatioLeft}% / R ${cp.exitStairRatioRight}%`, unit: '%', category: 'Simulation Parameters', dataSource: 'Group 6 Research Data', observationDate: '', sampleSize: 'N/A', activeScenario, activeLayout, notes: '' },
      { parameterId: 'simDuration', parameterName: '模擬時間 (Simulation Duration)', currentValue: `${cp.simDuration}`, unit: 'mins', category: 'Simulation Parameters', dataSource: 'Group 6 Research Data', observationDate: '', sampleSize: 'N/A', activeScenario, activeLayout, notes: '' },
      { parameterId: 'randomSeed', parameterName: '隨機種子 (Random Seed)', currentValue: `${cp.randomSeed}`, unit: 'seed', category: 'Simulation Parameters', dataSource: 'Group 6 Research Data', observationDate: '', sampleSize: 'N/A', activeScenario, activeLayout, notes: '' }
    );

    // 2. Field Observations Sheet
    const g6 = this.fieldObservation.getFieldMeasurements() || CONFIG.group6FieldObservations;
    const fieldObsRows = (g6.records || []).map(rec => {
      const valid = [rec.obsA, rec.obsB].filter(v => typeof v === 'number' && Number.isFinite(v));
      return {
        id: rec.id,
        zhName: rec.zhName,
        enName: rec.enName,
        obsA: rec.obsA !== null && rec.obsA !== undefined ? rec.obsA : 'N/A',
        obsB: rec.obsB !== null && rec.obsB !== undefined ? rec.obsB : 'N/A',
        exactMean: rec.mean,
        unit: 's',
        sampleSize: valid.length,
        category: 'Field Observations',
        dataSource: 'Group 6 Research Data — Field Observations Conducted by Group 6',
        role: rec.category === 'walking_ref' ? '行走模擬校正參考' : '基礎操作時間（初步校正）'
      };
    });
    fieldObsRows.push({
      id: 'TOTAL',
      zhName: '已記錄時間合計',
      enName: 'Total Recorded Time',
      obsA: g6.totalObsA,
      obsB: g6.totalObsB,
      exactMean: g6.avgRecordedTotal,
      unit: 's',
      sampleSize: 2,
      category: 'Field Observations',
      dataSource: 'Group 6 Research Data — Field Observations Conducted by Group 6',
      role: '兩次合計平均'
    });

    // 3. Time Study Sheet
    const tsActivities = this.workStudyResearch?.timeStudyActivities || [];
    const timeStudyRows = tsActivities.map(act => ({
      code: act.code,
      name: act.name,
      obsA: act.obsA !== null && act.obsA !== undefined ? act.obsA : 'N/A',
      obsB: act.obsB !== null && act.obsB !== undefined ? act.obsB : 'N/A',
      mean: Number((act.mean || 0).toFixed(3)),
      ratingPct: act.rating ?? 100,
      allowancePct: act.allowance ?? 0,
      standardTime: Number((act.standardTime || 0).toFixed(3)),
      unit: 's',
      sampleSize: (act.observedTimes || []).length,
      category: 'Field Observations',
      dataSource: 'Group 6 Research Data'
    }));

    // 4. Flow Process Chart Sheet
    const fpcRows = (this.workStudyResearch?.fpcSteps || []).map((st, i) => ({
      stepNo: i + 1,
      stepName: st.step,
      asmeSymbol: st.symbol,
      distanceM: st.dist,
      timeS: st.time,
      notes: st.notes || '',
      dataSource: 'Group 6 Research Data'
    }));

    // 5. Flow Diagram Sheet
    const activeStations = CONFIG.getActiveRecyclingStations ? CONFIG.getActiveRecyclingStations() : CONFIG.recyclingStations;
    const flowDiagramRows = activeStations.map((st, idx) => ({
      layout: activeLayout,
      orderIndex: idx + 1,
      stationId: st.id,
      name: st.name,
      enName: st.enName,
      xMeters: Number((st.x || 0).toFixed(3)),
      zMeters: Number((st.z || 0).toFixed(3)),
      category: st.category || '',
      dataSource: 'Group 6 Research Data'
    }));
    if (activeLayout === 'afterB' && CONFIG.afterBConfig?.sinks) {
      Object.values(CONFIG.afterBConfig.sinks).forEach((sk, idx) => {
        flowDiagramRows.push({
          layout: activeLayout,
          orderIndex: activeStations.length + idx + 1,
          stationId: sk.id,
          name: sk.name,
          enName: sk.enName,
          xMeters: sk.x,
          zMeters: sk.z,
          category: 'sink_top_platform',
          dataSource: 'Group 6 Research Data'
        });
      });
    } else {
      flowDiagramRows.push({
        layout: activeLayout,
        orderIndex: activeStations.length + 1,
        stationId: 'sink',
        name: CONFIG.sink.name,
        enName: 'Handwashing Sink',
        xMeters: CONFIG.sink.x,
        zMeters: CONFIG.sink.z,
        category: 'sink',
        dataSource: 'Group 6 Research Data'
      });
    }

    // 6 & 7 & 8. Before Results, After B Results, Comparison (ONLY real results; blank/N/A if not run!)
    const liveKpi = this.app?.studentManager?.metricsCollector ? this.app.studentManager.metricsCollector.getKPIs() : null;
    const liveAsScheme = liveKpi ? {
      seed: cp.randomSeed,
      duration: Math.round(this.app.studentManager.simTime || 0),
      arrivals: liveKpi.totalArrivals,
      departures: liveKpi.totalDepartures,
      throughput: parseFloat(liveKpi.throughput) || 0,
      avgTotalTime: parseFloat(liveKpi.avgTotalTime) || 0,
      avgWalkTime: parseFloat(liveKpi.avgWalkTime) || 0,
      avgWaitTime: parseFloat(liveKpi.avgWaitTime) || 0,
      avgQueueTime: parseFloat(liveKpi.avgQueueTime) || 0,
      avgBlockTime: parseFloat(liveKpi.avgBlockTime) || 0,
      avgDistance: parseFloat(liveKpi.avgWalkDistance) || 0,
      returnAreaConflicts: parseInt(liveKpi.returnAreaConflicts) || 0,
      handwashingAreaConflicts: parseInt(liveKpi.handwashingAreaConflicts) || 0,
      conflicts: parseInt(liveKpi.conflictEvents) || 0,
      maxQueue: parseInt(this.app.studentManager.metrics?.maxQueueLength) || 0
    } : null;

    const batchSchemes = this.last4SchemeResults?.schemes || {};
    const beforeRes = batchSchemes.before || (activeLayout === 'before' && liveAsScheme && liveAsScheme.duration > 0 ? liveAsScheme : null);
    const afterBRes = batchSchemes.afterB || (activeLayout === 'afterB' && liveAsScheme && liveAsScheme.duration > 0 ? liveAsScheme : null);

    const formatSchemeRows = (layoutName, resObj) => {
      const defs = [
        ['duration', '模擬時間 (Duration)', 's'],
        ['seed', '隨機種子 (Random Seed)', ''],
        ['arrivals', '累計進入人次 (Arrivals)', '人'],
        ['departures', '累計離場人次 (Departures)', '人'],
        ['throughput', '離場輸送量 (Throughput)', '人/分'],
        ['avgTotalTime', '平均總停留時間 (Avg Total Time)', 's'],
        ['avgWalkTime', '平均行走時間 (Avg Walk Time)', 's'],
        ['avgWaitTime', '平均等待時間 (Avg Wait Time)', 's'],
        ['avgQueueTime', '平均排隊時間 (Avg Queue Time)', 's'],
        ['avgBlockTime', '平均受阻時間 (Avg Blocking Time)', 's'],
        ['avgDistance', '平均行走距離 (Avg Walk Distance)', 'm'],
        ['returnAreaConflicts', '回收區衝突次數 (Return Area Conflicts)', '次'],
        ['handwashingAreaConflicts', '洗手台衝突次數 (Handwashing Area Conflicts)', '次'],
        ['maxQueue', '尖峰最長排隊 (Max Queue Length)', '人']
      ];
      return defs.map(([k, label, unit]) => ({
        metric: label,
        value: (resObj && resObj[k] !== undefined && resObj[k] !== null) ? resObj[k] : 'N/A',
        unit,
        layout: layoutName,
        scenario: activeScenario,
        category: 'Simulation Results',
        dataSource: 'Group 6 Research Data'
      }));
    };

    const comparisonDefs = [
      ['avgTotalTime', '平均總停留時間 (Avg Total Time)', 's', false],
      ['avgWaitTime', '平均等待延遲時間 (Avg Wait Time)', 's', false],
      ['avgQueueTime', '平均設施排隊時間 (Avg Queue Time)', 's', false],
      ['avgBlockTime', '平均受阻遲滯時間 (Avg Blocking Time)', 's', false],
      ['avgDistance', '平均行走距離 (Avg Walking Distance)', 'm', false],
      ['returnAreaConflicts', '回收區衝突次數 (Return Area Conflicts)', '次', false],
      ['handwashingAreaConflicts', '洗手台衝突次數 (Handwashing Area Conflicts)', '次', false],
      ['maxQueue', '尖峰最長排隊人次 (Max Queue Length)', '人', false],
      ['throughput', '離場輸送量 (Throughput)', '/min', true],
      ['departures', '總離場完成人次 (Completed Departures)', '人', true]
    ];
    const comparisonRows = comparisonDefs.map(([k, label, unit, isHigher]) => {
      const vb = beforeRes && beforeRes[k] !== undefined ? Number(beforeRes[k]) : null;
      const vab = afterBRes && afterBRes[k] !== undefined ? Number(afterBRes[k]) : null;
      let imp = 'N/A';
      if (vb !== null && vab !== null && Math.abs(vb) > 0.001) {
        const pct = isHigher ? ((vab - vb) / vb) * 100 : ((vb - vab) / vb) * 100;
        imp = `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
      }
      return {
        metric: label,
        beforeValue: vb !== null ? vb : 'N/A',
        afterBValue: vab !== null ? vab : 'N/A',
        improvement: imp,
        unit,
        scenario: activeScenario,
        category: 'Simulation Results',
        dataSource: 'Group 6 Research Data'
      };
    });

    return {
      exportedAt: new Date().toISOString(),
      scenario: activeScenario,
      layout: activeLayout,
      sheets: {
        Parameters: parametersRows,
        'Field Observations': fieldObsRows,
        'Time Study': timeStudyRows,
        'Flow Process Chart': fpcRows,
        'Flow Diagram': flowDiagramRows,
        'Before Results': formatSchemeRows('Before — 現況配置', beforeRes),
        'After B Results': formatSchemeRows('After B — 回收動線重組', afterBRes),
        Comparison: comparisonRows
      }
    };
  }

  async exportAllData(format = 'xlsx') {
    const endpoint = format === 'csv-zip' ? '/api/export/all-csv-zip' : '/api/export/all-xlsx';
    const fallbackName = format === 'csv-zip' ? `NTUST_Group6_AllData_CSV_${Date.now()}.zip` : `NTUST_Group6_AllData_${Date.now()}.xlsx`;
    try {
      const payload = this.collectAllExportData();
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fallbackName;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 250);
    } catch (err) {
      console.error('[Export All Data] Failed:', err);
      alert(`匯出失敗：${err.message}`);
    }
  }

  downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 200);
  }

  // =========================================================================
  // Step 9.10 Item 2: Group 6 Field Observations Export (Excel 4-Sheet & CSV)
  // Strictly exports ONLY genuine field-observed data (NO estimates or sim results!)
  // =========================================================================

  collectFieldObservationExportData() {
    const isZh = (CONFIG.currentLang || 'zh') === 'zh';
    const sOff = CONFIG.scenarios?.offPeak || { initialOccupancy: 0.30, inflowLeft: 6, inflowRight: 6, outflowDining: 8 };
    const sPeak = CONFIG.scenarios?.peak1210 || { initialOccupancy: 0.85, inflowLeft: 24, inflowRight: 24, outflowDining: 30 };
    const allMeta = this.fieldObservation.getAllMetadata();

    const makeRow = ({ id, name, observedVal, unit, obsA, obsB, avg, sampleSize, validObs, category, source, notes }) => {
      if (isZh) {
        return {
          '參數編號': id,
          '參數名稱': name,
          '觀測數值': observedVal,
          '單位': unit,
          '觀測數據A': obsA,
          '觀測數據B': obsB,
          '平均值': avg,
          '樣本量': sampleSize,
          '有效觀測筆數': validObs,
          '資料類別': category,
          '資料來源': source,
          '備註': notes
        };
      }
      return {
        'Parameter ID': id,
        'Parameter Name': name,
        'Observed Value': observedVal,
        'Unit': unit,
        'Observation A': obsA,
        'Observation B': obsB,
        'Average': avg,
        'Sample Size': sampleSize,
        'Valid Observations': validObs,
        'Data Category': category,
        'Data Source': source,
        'Provenance Notes': notes
      };
    };

    // 1. Pedestrian Flow Data (4 confirmed 5-Day Field Observations — Sample Size = 5 Days!)
    const flowIds = ['initialOccupancy', 'inflowLeft', 'inflowRight', 'outflowDining'];
    const flowValMap = {
      initialOccupancy: isZh
        ? `離峰 ${Math.round(sOff.initialOccupancy * 100)}% (17/56) ｜ 12:10尖峰 ${Math.round(sPeak.initialOccupancy * 100)}% (48/56)`
        : `Off-Peak ${Math.round(sOff.initialOccupancy * 100)}% (17/56) | 12:10 Peak ${Math.round(sPeak.initialOccupancy * 100)}% (48/56)`,
      inflowLeft: isZh ? `離峰 ${sOff.inflowLeft} ｜ 12:10尖峰 ${sPeak.inflowLeft}` : `Off-Peak ${sOff.inflowLeft} | 12:10 Peak ${sPeak.inflowLeft}`,
      inflowRight: isZh ? `離峰 ${sOff.inflowRight} ｜ 12:10尖峰 ${sPeak.inflowRight}` : `Off-Peak ${sOff.inflowRight} | 12:10 Peak ${sPeak.inflowRight}`,
      outflowDining: isZh ? `離峰 ${sOff.outflowDining} ｜ 12:10尖峰 ${sPeak.outflowDining}` : `Off-Peak ${sOff.outflowDining} | 12:10 Peak ${sPeak.outflowDining}`
    };
    const pedestrianFlowRows = flowIds.map(id => {
      const m = allMeta[id];
      return makeRow({
        id,
        name: isZh ? (m.zhName || m.name) : (m.enName || m.name),
        observedVal: flowValMap[id],
        unit: id === 'initialOccupancy' ? (isZh ? '% (座位數/56)' : '% (seats/56)') : (isZh ? '人/分鐘' : 'persons/min'),
        obsA: 'N/A',
        obsB: 'N/A',
        avg: flowValMap[id],
        sampleSize: isZh ? `${m.sampleSize || 5}天` : `${m.sampleSize || 5} Days`,
        validObs: m.validObservations || 5,
        category: isZh ? '小組實地觀測數據' : 'Field Observations',
        source: isZh ? '第六組實地觀測' : 'Group 6 Field Observations',
        notes: isZh ? (m.zhNotes || m.notes) : (m.enNotes || m.notes)
      });
    });

    // 2. Time Study Data (8 student-based items — Sample Size = 20 Participants; preserves A/B & validObservations honestly!)
    const tsIds = ['obsSeatToDoor', 'obsDoorToRecycle', 'obsStairAscend', 'srvSorting', 'srvFoodWaste', 'srvTablewareBowl', 'srvTablewareTray', 'srvSink'];
    const timeStudyRows = tsIds.map(id => {
      const m = allMeta[id];
      const obsA = (m.obsA !== null && m.obsA !== undefined) ? m.obsA : 'N/A';
      const obsB = (m.obsB !== null && m.obsB !== undefined) ? m.obsB : 'N/A';
      const valid = [m.obsA, m.obsB].filter(v => typeof v === 'number' && Number.isFinite(v));
      const meanVal = m.recordedMean !== undefined ? m.recordedMean : (valid.length > 0 ? Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(3)) : 'N/A');
      return makeRow({
        id,
        name: isZh ? (m.zhName || m.name) : (m.enName || m.name),
        observedVal: meanVal,
        unit: isZh ? '秒 (s)' : 's',
        obsA,
        obsB,
        avg: meanVal,
        sampleSize: isZh ? `${m.sampleSize || 20}人` : `${m.sampleSize || 20} Participants`,
        validObs: m.validObservations ?? valid.length,
        category: isZh ? '小組實地觀測數據' : 'Field Observations',
        source: isZh ? '第六組實地觀測數據' : 'Group 6 Field Observations',
        notes: isZh ? (m.zhNotes || m.notes) : (m.enNotes || m.notes)
      });
    });

    // 3. Facility Dimensions — STRICTLY Measured (實測) items ONLY! Zero Estimated dimensions mixed in!
    const dimLabels = {
      trashCabinet: { zh: '四分類垃圾回收櫃', en: '4-Unit Wooden Sorting Cabinet' },
      leftTablewareZone: { zh: '左側餐具回收區', en: 'Left Tableware Return Zone' },
      rightTablewareZone: { zh: '右側餐具回收區', en: 'Right Tableware Return Zone' },
      blueCrate: { zh: '藍色塑膠籃（單個）', en: 'Blue Plastic Crate (Single)' },
      greenCrate: { zh: '綠色塑膠籃（單個）', en: 'Green Plastic Crate (Single)' },
      smallTable: { zh: '4人小餐桌', en: 'Small Dining Table (4 Seats)' },
      largeTable: { zh: '6人大餐桌', en: 'Large Dining Table (6 Seats)' },
      smallBench: { zh: '4人餐桌長椅', en: 'Small Dining Bench' },
      largeBench: { zh: '6人餐桌長椅', en: 'Large Dining Bench' }
    };
    const facilityDimRows = [];
    Object.entries(CONFIG.dimensionSources || {}).forEach(([key, d]) => {
      const srcStr = String(d.source || '');
      // Strictly include ONLY Measured (實測) physical dimensions; exclude Estimated & Calculated!
      if (!srcStr.includes('Measured') && !srcStr.includes('實測')) return;
      const lbl = dimLabels[key] || { zh: key, en: key };
      const dimVal = `${d.length} × ${d.width} × ${d.height}`;
      facilityDimRows.push(makeRow({
        id: `dim_${key}`,
        name: isZh ? lbl.zh : lbl.en,
        observedVal: dimVal,
        unit: isZh ? '公尺 (L×W×H m)' : 'm (L×W×H)',
        obsA: dimVal,
        obsB: 'N/A',
        avg: dimVal,
        sampleSize: isZh ? '實地捲尺測繪' : 'On-site Physical Measurement',
        validObs: 1,
        category: isZh ? '小組實地觀測數據' : 'Field Observations',
        source: isZh ? '第六組實地觀測數據' : 'Group 6 Field Observations',
        notes: d.source
      }));
    });

    // 4. Unified "Field Observations" master sheet (all genuine observed data only)
    const allFieldRows = [
      ...pedestrianFlowRows,
      ...timeStudyRows,
      ...facilityDimRows
    ];

    return {
      lang: isZh ? 'zh' : 'en',
      sheets: {
        'Field Observations': allFieldRows,
        'Time Study Data': timeStudyRows,
        'Pedestrian Flow Data': pedestrianFlowRows,
        'Facility Dimensions': facilityDimRows
      }
    };
  }

  async exportFieldObservationsExcel() {
    try {
      const payload = this.collectFieldObservationExportData();
      const res = await fetch('/api/export/field-observations-xlsx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Group6_Field_Observations.xlsx';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 250);
    } catch (err) {
      console.error('[Export Field Observations XLSX] Failed:', err);
      alert(`匯出實地觀測 Excel 失敗：${err.message}`);
    }
  }

  exportFieldObservationsCSV() {
    const payload = this.collectFieldObservationExportData();
    const rows = payload.sheets['Field Observations'] || [];
    if (rows.length === 0) return;

    const escapeCsv = (val) => {
      const s = (val === null || val === undefined) ? '' : String(val);
      return (s.includes(',') || s.includes('"') || s.includes('\n')) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const headers = Object.keys(rows[0]);
    const lines = [headers.map(escapeCsv).join(',')];
    rows.forEach(r => {
      lines.push(headers.map(h => escapeCsv(r[h])).join(','));
    });

    const csvContent = '\ufeff' + lines.join('\r\n');
    this.downloadFile(csvContent, 'Group6_Field_Observations.csv', 'text/csv;charset=utf-8;');
  }

  // =========================================================================
  // Step 9.10 Item 3: Dedicated Before & After Comparison Modal, 7 Charts & Exports
  // =========================================================================

  createBeforeAfterModal() {
    let modal = document.getElementById('before-after-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'before-after-modal';
      modal.className = 'app-page-modal';
      modal.style.display = 'none';
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="app-page-dialog" style="max-width: 1180px;">
        <div class="app-page-header">
          <div class="page-title-group">
            <span class="ntust-badge-small">NTUST 臺科大</span>
            <div>
              <h2 id="ba-modal-title">改善前後數據比較 (Before & After Comparison)</h2>
              <div class="page-sub" id="ba-modal-sub">Before 現況配置 vs. After B 回收動線重組（新方案1）｜以實地觀測數據為基礎的模擬結果</div>
            </div>
          </div>
          <button class="btn-page-close" id="btn-close-before-after">&times;</button>
        </div>

        <div class="app-page-body">
          <!-- Provenance Notice -->
          <div class="an-note-box" style="margin-bottom: 14px; background:#f8fafc; border-color:#cbd5e1; color:#1e293b;">
            <strong id="ba-source-lbl">資料來源標示 (Data Source)：</strong>
            <span style="display:inline-block; padding:2px 8px; border-radius:10px; background:#e0f2fe; color:#0369a1; font-weight:700; font-size:0.74rem;">
              Simulation Results Based on Field Observations — 以實地觀測數據為基礎的模擬結果
            </span>
            <div style="font-size:0.76rem; color:#475569; margin-top:4px;">
              Before 與 After B 嚴格採用相同初始座位占用率、人流需求、行走速度、服務時間、模擬時長、隨機種子與相同區域統計範圍（餐廳門口：X∈[-1.60, 1.60], Z∈[0.45, 2.35]；回收區：X∈[-3.05, 3.05], Z∈[-1.25, 0.45]）。After B 數據為模擬運算結果，非實際施工改善後之實測。
            </div>
          </div>

          <!-- Controls Card -->
          <div class="batch-controls-card" style="margin-bottom: 16px;">
            <div class="batch-inputs-grid" style="grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 12px; align-items: end;">
              <div>
                <label class="form-label" id="ba-lbl-scenario">模擬情境 (Scenario):</label>
                <select id="ba-scenario-select" class="app-slider-input" style="width:100%;">
                  <option value="peak1210" selected>12:10 Peak — 尖峰時段 (85%, 24/24/30)</option>
                  <option value="offPeak">Off-Peak — 離峰時段 (30%, 6/6/8)</option>
                </select>
              </div>
              <div>
                <label class="form-label" id="ba-lbl-duration">模擬時間 (分鐘 / mins):</label>
                <input type="number" id="ba-duration-mins" value="1" min="1" max="30" step="1" class="app-slider-input" style="width:100%;">
                <label style="display:flex; align-items:center; gap:5px; font-size:0.72rem; color:#475569; margin-top:4px; cursor:pointer;">
                  <input type="checkbox" id="ba-use-current-duration"> 使用目前設定模擬時間
                </label>
              </div>
              <div>
                <label class="form-label" id="ba-lbl-seed">配對隨機種子 (Random Seed):</label>
                <input type="number" id="ba-seed-input" value="1210" step="1" class="app-slider-input" style="width:100%;">
              </div>
              <div>
                <button id="btn-ba-run" class="btn-an-action" style="width:100%; padding:9px 12px;">🚀 一鍵執行改善前後比較</button>
              </div>
            </div>

            <!-- Export Row -->
            <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; padding-top:10px; border-top:1px solid #e2e8f0; align-items:center; justify-content:space-between;">
              <div id="ba-status-summary" style="font-size:0.76rem; color:#64748b; font-weight:600;">狀態：尚未模擬 (Not Simulated Yet)</div>
              <div style="display:flex; flex-wrap:wrap; gap:8px;">
                <button id="btn-ba-export-xlsx" class="btn-an-action" style="background:#15803d; padding:6px 12px; font-size:0.74rem;" disabled>📊 Export Excel (.xlsx)</button>
                <button id="btn-ba-export-csv" class="btn-download-csv" style="padding:6px 12px; font-size:0.74rem;" disabled>📄 Export CSV (.csv)</button>
                <button id="btn-ba-export-png" class="btn-download-csv" style="padding:6px 12px; font-size:0.74rem;" disabled>🖼️ Export Chart PNG</button>
              </div>
            </div>

            <!-- Progress Bar -->
            <div id="ba-progress-container" style="display:none; margin-top:12px;">
              <div style="display:flex; justify-content:space-between; font-size:0.74rem; font-weight:700; margin-bottom:4px;">
                <span id="ba-progress-text">正在執行改善前後模擬...</span>
                <span id="ba-progress-percent">0%</span>
              </div>
              <div class="batch-progress-bar-bg">
                <div id="ba-progress-fill" class="batch-progress-fill" style="width:0%;"></div>
              </div>
            </div>
          </div>

          <!-- 14-Indicator Comparison Table -->
          <div class="an-section-heading">
            1. 改善前後量化指標比較表 (14 Core Indicators)
            <span class="heading-tag" style="background:#eff6ff; color:#1d4ed8;">Before vs. After B</span>
          </div>
          <div class="an-table-wrapper" style="margin-bottom: 18px;">
            <table class="an-data-table" id="table-before-after">
              <thead>
                <tr>
                  <th id="ba-th-indicator">評估指標 (Indicator)</th>
                  <th style="text-align:right;">Before（現況配置）</th>
                  <th style="text-align:right;">After B（回收動線重組）</th>
                  <th style="text-align:right;">差異 (Difference)</th>
                  <th style="text-align:right;">改善率 (Improvement %)</th>
                </tr>
              </thead>
              <tbody id="table-before-after-body">
                <tr><td colspan="5" class="text-center text-muted" style="padding: 28px; font-weight:600;">尚未模擬 — 請點擊上方「🚀 一鍵執行改善前後比較」開始運算（不預先填入假設數據）。</td></tr>
              </tbody>
            </table>
          </div>

          <!-- 7 Clean Visualizations -->
          <div class="an-section-heading">
            2. 改善前後數據視覺化圖表 (7 Comparison Charts)
            <span class="heading-tag" style="background:#f1f5f9; color:#475569;">Before: 灰藍色 ｜ After B: 柔和綠色</span>
          </div>
          <div id="ba-charts-empty" class="text-center text-muted" style="padding:26px; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:8px; font-weight:600;">
            尚未模擬 — 完成比較運算後將自動產生 7 張改善前後比較圖表。
          </div>
          <div id="ba-charts-grid" style="display:none; grid-template-columns: repeat(auto-fit, minmax(330px, 1fr)); gap: 14px;">
            <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; padding:12px;"><canvas id="ba-chart-flowtime" height="200"></canvas></div>
            <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; padding:12px;"><canvas id="ba-chart-waittime" height="200"></canvas></div>
            <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; padding:12px;"><canvas id="ba-chart-return-conflicts" height="200"></canvas></div>
            <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; padding:12px;"><canvas id="ba-chart-sink-conflicts" height="200"></canvas></div>
            <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; padding:12px;"><canvas id="ba-chart-maxqueue" height="200"></canvas></div>
            <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; padding:12px;"><canvas id="ba-chart-entrance-ts" height="200"></canvas></div>
            <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; padding:12px;"><canvas id="ba-chart-recycling-ts" height="200"></canvas></div>
            <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:8px; padding:12px;"><canvas id="ba-chart-throughput" height="200"></canvas></div>
          </div>
        </div>
      </div>
    `;
  }

  syncBeforeAfterDefaults() {
    const scenSel = document.getElementById('ba-scenario-select');
    const durInput = document.getElementById('ba-duration-mins');
    const seedInput = document.getElementById('ba-seed-input');
    const useCurChk = document.getElementById('ba-use-current-duration');
    const activeScen = CONFIG.currentParameters.activeScenario === 'offPeak' ? 'offPeak' : 'peak1210';
    if (scenSel) scenSel.value = activeScen;
    if (useCurChk?.checked && durInput) {
      durInput.value = CONFIG.currentParameters.simDuration || 1;
    }
    if (seedInput) {
      seedInput.value = CONFIG.scenarios?.[activeScen]?.randomSeed || CONFIG.currentParameters.randomSeed || 1210;
    }
  }

  bindBeforeAfterEvents() {
    const scenSel = document.getElementById('ba-scenario-select');
    const durInput = document.getElementById('ba-duration-mins');
    const useCurChk = document.getElementById('ba-use-current-duration');
    const seedInput = document.getElementById('ba-seed-input');
    const btnRun = document.getElementById('btn-ba-run');

    if (scenSel) {
      scenSel.addEventListener('change', () => {
        const sc = CONFIG.scenarios?.[scenSel.value];
        if (sc && seedInput) seedInput.value = sc.randomSeed;
      });
    }
    if (useCurChk && durInput) {
      useCurChk.addEventListener('change', () => {
        if (useCurChk.checked) {
          durInput.value = CONFIG.currentParameters.simDuration || 1;
          durInput.disabled = true;
        } else {
          durInput.disabled = false;
        }
      });
    }
    if (btnRun) {
      btnRun.addEventListener('click', async () => {
        const scenarioId = scenSel?.value || 'peak1210';
        const mins = useCurChk?.checked
          ? (CONFIG.currentParameters.simDuration || 1)
          : Math.max(1, Math.min(30, parseInt(durInput?.value, 10) || 1));
        const durationSeconds = mins * 60;
        const seed = parseInt(seedInput?.value, 10) || 1210;

        const progBox = document.getElementById('ba-progress-container');
        const progFill = document.getElementById('ba-progress-fill');
        const progText = document.getElementById('ba-progress-text');
        const progPct = document.getElementById('ba-progress-percent');
        if (progBox) progBox.style.display = 'block';
        btnRun.disabled = true;

        try {
          const res = await this.batchSimulation.runBeforeAfterComparison({
            scenarioId,
            durationSeconds,
            seed,
            layoutManager: this.layoutManager,
            onProgress: (pct, cur, total, schemeId) => {
              if (progFill) progFill.style.width = `${pct}%`;
              if (progPct) progPct.textContent = `${pct}%`;
              if (progText) {
                const lbl = schemeId === 'before' ? 'Before（現況配置）' : (schemeId === 'afterB' ? 'After B（回收動線重組 — 新方案1）' : '完成');
                progText.textContent = `模擬進度 (${cur}/${total})：${lbl}...`;
              }
            }
          });
          if (res) {
            this.lastBeforeAfterData = res;
            this.renderBeforeAfterResults(res);
          }
        } finally {
          btnRun.disabled = false;
          if (progBox) progBox.style.display = 'none';
        }
      });
    }

    document.getElementById('btn-ba-export-xlsx')?.addEventListener('click', () => this.exportBeforeAfterExcel());
    document.getElementById('btn-ba-export-csv')?.addEventListener('click', () => this.exportBeforeAfterCSV());
    document.getElementById('btn-ba-export-png')?.addEventListener('click', () => this.exportBeforeAfterChartsPNG());
  }

  getBeforeAfterIndicatorDefs() {
    return [
      { key: 'avgFlowTime', zh: '平均總通過時間', en: 'Average Total Flow Time', unit: 's', higherBetter: false },
      { key: 'avgWaitTime', zh: '平均等待時間', en: 'Average Waiting Time', unit: 's', higherBetter: false },
      { key: 'avgDistance', zh: '平均移動距離', en: 'Average Walking Distance', unit: 'm', higherBetter: false },
      { key: 'returnAreaConflicts', zh: '回收區衝突次數', en: 'Return Area Conflicts', unit: '次', enUnit: 'events', higherBetter: false, isInt: true },
      { key: 'handwashingAreaConflicts', zh: '洗手台衝突次數', en: 'Handwashing Area Conflicts', unit: '次', enUnit: 'events', higherBetter: false, isInt: true },
      { key: 'maxQueue', zh: '最大排隊人數', en: 'Maximum Queue Length', unit: '人', enUnit: 'peds', higherBetter: false, isInt: true },
      { key: 'avgActive', zh: '平均場內人數', en: 'Average Active Students', unit: '人', enUnit: 'peds', higherBetter: false },
      { key: 'maxActive', zh: '最大場內人數', en: 'Maximum Active Students', unit: '人', enUnit: 'peds', higherBetter: false, isInt: true },
      { key: 'avgEntranceCount', zh: '餐廳門口平均人數', en: 'Avg Entrance Zone Crowd', unit: '人', enUnit: 'peds', higherBetter: false },
      { key: 'avgRecyclingCount', zh: '回收區平均人數', en: 'Avg Recycling Zone Crowd', unit: '人', enUnit: 'peds', higherBetter: false },
      { key: 'maxEntranceCount', zh: '餐廳門口最大人數', en: 'Max Entrance Zone Crowd', unit: '人', enUnit: 'peds', higherBetter: false, isInt: true },
      { key: 'maxRecyclingCount', zh: '回收區最大人數', en: 'Max Recycling Zone Crowd', unit: '人', enUnit: 'peds', higherBetter: false, isInt: true },
      { key: 'throughput', zh: '每分鐘通過人數', en: 'Throughput', unit: '人/分', enUnit: 'peds/min', higherBetter: true },
      { key: 'departures', zh: '完成離場人數', en: 'Completed Departures', unit: '人', enUnit: 'peds', higherBetter: true, isInt: true },
      { key: 'totalBlockingTime', zh: '阻塞累計時間', en: 'Cumulative Blocking Time', unit: 's', higherBetter: false }
    ];
  }

  computeBeforeAfterRow(def, bObj, aObj) {
    const vb = Number(bObj?.[def.key] ?? 0);
    const va = Number(aObj?.[def.key] ?? 0);
    const diff = va - vb;
    let impPct = null;
    if (Math.abs(vb) > 1e-9) {
      impPct = def.higherBetter ? ((va - vb) / vb) * 100 : ((vb - va) / vb) * 100;
    }
    return { vb, va, diff, impPct };
  }

  renderBeforeAfterResults(data) {
    const tbody = document.getElementById('table-before-after-body');
    if (!tbody || !data || !data.schemes) return;
    const isZh = (CONFIG.currentLang || 'zh') === 'zh';
    const b = data.schemes.before || {};
    const a = data.schemes.afterB || {};
    const defs = this.getBeforeAfterIndicatorDefs();

    tbody.innerHTML = defs.map(def => {
      const { vb, va, diff, impPct } = this.computeBeforeAfterRow(def, b, a);
      const u = isZh ? def.unit : (def.enUnit || def.unit);
      const fmt = (v) => def.isInt ? String(Math.round(v)) : v.toFixed(2);
      const diffStr = `${diff > 0 ? '+' : ''}${fmt(diff)} ${u}`;
      const impStr = impPct === null ? 'N/A' : `${impPct >= 0 ? '+' : ''}${impPct.toFixed(1)}%`;
      const impCls = impPct === null ? 'text-muted' : (impPct > 0.05 ? 'text-success font-bold' : (impPct < -0.05 ? 'text-danger font-bold' : 'text-muted'));
      const label = isZh ? `${def.zh} <small class="text-muted">(${def.en})</small>` : `${def.en} <small class="text-muted">(${def.zh})</small>`;

      return `
        <tr>
          <td><strong>${label}</strong></td>
          <td style="text-align:right; font-variant-numeric:tabular-nums;">${fmt(vb)} ${u}</td>
          <td style="text-align:right; font-variant-numeric:tabular-nums; font-weight:700; color:#15803d;">${fmt(va)} ${u}</td>
          <td style="text-align:right; font-variant-numeric:tabular-nums;">${diffStr}</td>
          <td style="text-align:right; font-variant-numeric:tabular-nums;" class="${impCls}">${impStr}</td>
        </tr>
      `;
    }).join('');

    const statusEl = document.getElementById('ba-status-summary');
    if (statusEl) {
      const scenName = data.scenarioId === 'offPeak' ? 'Off-Peak (離峰)' : '12:10 Peak (尖峰)';
      statusEl.innerHTML = `✓ 已完成模擬：<strong>${scenName}</strong>｜時長 ${Math.round(data.durationSeconds / 60)} 分鐘 (${data.durationSeconds}s)｜Seed ${data.baseSeed}｜Deadlocks: Before=${b.deadlockEvents || 0}, After B=${a.deadlockEvents || 0}`;
    }

    ['btn-ba-export-xlsx', 'btn-ba-export-csv', 'btn-ba-export-png'].forEach(id => {
      const btn = document.getElementById(id);
      if (btn) btn.disabled = false;
    });

    this.renderBeforeAfterCharts(data);
  }

  renderBeforeAfterCharts(data) {
    if (typeof Chart === 'undefined' || !data) return;
    const emptyEl = document.getElementById('ba-charts-empty');
    const gridEl = document.getElementById('ba-charts-grid');
    if (emptyEl) emptyEl.style.display = 'none';
    if (gridEl) gridEl.style.display = 'grid';

    // Destroy prior chart instances cleanly
    Object.values(this.baCharts || {}).forEach(ch => { try { ch.destroy(); } catch (_) {} });
    this.baCharts = {};

    const isZh = (CONFIG.currentLang || 'zh') === 'zh';
    const b = data.schemes.before || {};
    const a = data.schemes.afterB || {};
    const COLOR_BEFORE = '#64748b'; // Slate blue-grey (灰藍色)
    const COLOR_AFTER = '#5ea882';  // Soft green (柔和綠色)
    const lblBefore = isZh ? 'Before (現況)' : 'Before (Baseline)';
    const lblAfter = isZh ? 'After B (新方案1)' : 'After B (Reorganized)';

    const makeBar = (canvasId, title, bVal, aVal, unit) => {
      const ctx = document.getElementById(canvasId)?.getContext('2d');
      if (!ctx) return;
      this.baCharts[canvasId] = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: [lblBefore, lblAfter],
          datasets: [{
            label: unit,
            data: [bVal, aVal],
            backgroundColor: [COLOR_BEFORE, COLOR_AFTER],
            borderRadius: 5,
            barPercentage: 0.55
          }]
        },
        options: {
          responsive: true,
          animation: false,
          plugins: {
            legend: { display: false },
            title: { display: true, text: title, font: { size: 13, weight: '700' }, color: '#1e293b', padding: { bottom: 10 } }
          },
          scales: {
            y: { beginAtZero: true, grid: { color: '#f1f5f9' }, ticks: { color: '#475569' } },
            x: { grid: { display: false }, ticks: { color: '#334155', font: { weight: '600' } } }
          }
        }
      });
    };

    const makeLine = (canvasId, title, key, yTitle) => {
      const ctx = document.getElementById(canvasId)?.getContext('2d');
      if (!ctx) return;
      const tsB = data.timeSeries?.before || [];
      const tsA = data.timeSeries?.afterB || [];
      const step = Math.max(1, Math.floor(tsB.length / 60)); // ~60 clean points across 5 min
      const labels = [];
      const valsB = [];
      const valsA = [];
      for (let i = 0; i < tsB.length; i += step) {
        const sec = tsB[i].timeSec;
        const mm = String(Math.floor(sec / 60)).padStart(2, '0');
        const ss = String(sec % 60).padStart(2, '0');
        labels.push(`${mm}:${ss}`);
        valsB.push(tsB[i]?.[key] ?? 0);
        valsA.push(tsA[i]?.[key] ?? 0);
      }
      this.baCharts[canvasId] = new Chart(ctx, {
        type: 'line',
        data: {
          labels,
          datasets: [
            { label: lblBefore, data: valsB, borderColor: COLOR_BEFORE, backgroundColor: 'rgba(100,116,139,0.12)', borderWidth: 2, pointRadius: 0, tension: 0.25, fill: false },
            { label: lblAfter, data: valsA, borderColor: COLOR_AFTER, backgroundColor: 'rgba(94,168,130,0.16)', borderWidth: 2.2, pointRadius: 0, tension: 0.25, fill: false }
          ]
        },
        options: {
          responsive: true,
          animation: false,
          plugins: {
            legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11 } } },
            title: { display: true, text: title, font: { size: 13, weight: '700' }, color: '#1e293b', padding: { bottom: 6 } }
          },
          scales: {
            y: { beginAtZero: true, title: { display: true, text: yTitle, font: { size: 11 } }, grid: { color: '#f1f5f9' } },
            x: { ticks: { maxTicksLimit: 7, color: '#64748b' }, grid: { display: false } }
          }
        }
      });
    };

    makeBar('ba-chart-flowtime', isZh ? '平均總通過時間 (s)' : 'Avg Total Flow Time (s)', b.avgFlowTime, a.avgFlowTime, 's');
    makeBar('ba-chart-waittime', isZh ? '平均等待時間 (s)' : 'Avg Waiting Time (s)', b.avgWaitTime, a.avgWaitTime, 's');
    makeBar('ba-chart-return-conflicts', isZh ? '回收區衝突次數 (次)' : 'Return Area Conflicts (events)', b.returnAreaConflicts || 0, a.returnAreaConflicts || 0, isZh ? '次' : 'events');
    makeBar('ba-chart-sink-conflicts', isZh ? '洗手台衝突次數 (次)' : 'Handwashing Area Conflicts (events)', b.handwashingAreaConflicts || 0, a.handwashingAreaConflicts || 0, isZh ? '次' : 'events');
    makeBar('ba-chart-maxqueue', isZh ? '最大排隊人數 (人)' : 'Max Queue Length (peds)', b.maxQueue, a.maxQueue, isZh ? '人' : 'peds');
    makeLine('ba-chart-entrance-ts', isZh ? '餐廳門口人數隨時間變化' : 'Entrance Zone Crowd Over Time', 'entranceCount', isZh ? '人數 (人)' : 'Pedestrians');
    makeLine('ba-chart-recycling-ts', isZh ? '回收區人數隨時間變化' : 'Recycling Zone Crowd Over Time', 'recyclingCount', isZh ? '人數 (人)' : 'Pedestrians');
    makeBar('ba-chart-throughput', isZh ? '每分鐘輸送量 (人/分)' : 'Throughput (peds/min)', b.throughput, a.throughput, isZh ? '人/分' : 'peds/min');
  }

  onLanguageChange() {
    if (this.lastBeforeAfterData) {
      this.renderBeforeAfterResults(this.lastBeforeAfterData);
    }
  }

  buildBeforeAfterExportPayload() {
    const data = this.lastBeforeAfterData;
    if (!data) return null;
    const isZh = (CONFIG.currentLang || 'zh') === 'zh';
    const b = data.schemes.before || {};
    const a = data.schemes.afterB || {};
    const defs = this.getBeforeAfterIndicatorDefs();
    const srcText = isZh
      ? '以實地觀測數據為基礎的模擬結果 (Simulation Results Based on Field Observations)'
      : 'Simulation Results Based on Field Observations';

    // Sheet 1: Comparison Summary
    const summaryRows = defs.map(def => {
      const { vb, va, diff, impPct } = this.computeBeforeAfterRow(def, b, a);
      const u = isZh ? def.unit : (def.enUnit || def.unit);
      const fmt = (v) => def.isInt ? Math.round(v) : Number(v.toFixed(2));
      return {
        Indicator: isZh ? `${def.zh} (${def.en})` : `${def.en} (${def.zh})`,
        Unit: u,
        Before: fmt(vb),
        'After B': fmt(va),
        Difference: fmt(diff),
        'Improvement (%)': impPct === null ? 'N/A' : `${impPct >= 0 ? '+' : ''}${impPct.toFixed(1)}%`,
        'Data Source': srcText
      };
    });

    // Sheet 2 & 3: Before Results & After B Results
    const makeSingleSheet = (layoutLabel, obj) => defs.map(def => ({
      Layout: layoutLabel,
      Indicator: isZh ? `${def.zh} (${def.en})` : def.en,
      Value: def.isInt ? Math.round(obj[def.key] || 0) : Number((obj[def.key] || 0).toFixed(2)),
      Unit: isZh ? def.unit : (def.enUnit || def.unit),
      Scenario: data.params.scenarioName,
      'Duration (s)': data.durationSeconds,
      'Random Seed': data.baseSeed,
      'Data Source': srcText
    }));

    // Sheet 4: Time Series (1Hz zone & active crowd)
    const tsB = data.timeSeries?.before || [];
    const tsA = data.timeSeries?.afterB || [];
    const timeSeriesRows = tsB.map((pt, idx) => ({
      'Time (s)': pt.timeSec,
      'Before Active': pt.activeCount,
      'After B Active': tsA[idx]?.activeCount ?? '',
      'Before Entrance Crowd': pt.entranceCount,
      'After B Entrance Crowd': tsA[idx]?.entranceCount ?? '',
      'Before Recycling Crowd': pt.recyclingCount,
      'After B Recycling Crowd': tsA[idx]?.recyclingCount ?? '',
      'Data Source': srcText
    }));

    // Sheet 5: Simulation Parameters
    const p = data.params || {};
    const paramRows = [
      { Parameter: 'Scenario', Value: p.scenarioName, Unit: '', Notes: p.scenarioId },
      { Parameter: 'Simulation Duration', Value: data.durationSeconds, Unit: 's', Notes: `${Math.round(data.durationSeconds / 60)} mins` },
      { Parameter: 'Random Seed', Value: data.baseSeed, Unit: 'seed', Notes: 'Identical for Before & After B' },
      { Parameter: 'Initial Seat Occupancy', Value: `${Math.round((p.initialOccupancy || 0.85) * 100)}%`, Unit: '% (of 56 seats)', Notes: 'Group 6 5-Day Field Observations' },
      { Parameter: 'Left Stair Inflow', Value: p.inflowLeft, Unit: 'persons/min', Notes: 'Group 6 5-Day Field Observations' },
      { Parameter: 'Right Stair Inflow', Value: p.inflowRight, Unit: 'persons/min', Notes: 'Group 6 5-Day Field Observations' },
      { Parameter: 'Dining Area Outflow', Value: p.outflowDining, Unit: 'persons/min', Notes: 'Group 6 5-Day Field Observations' },
      { Parameter: 'Average Walking Speed', Value: p.avgWalkSpeed, Unit: 'm/s', Notes: `±${Math.round((p.speedVariance || 0.2) * 100)}%` },
      { Parameter: 'Entrance Zone Definition', Value: 'X ∈ [-1.60, 1.60], Z ∈ [0.45, 2.35]', Unit: 'm', Notes: 'Identical for Before & After B' },
      { Parameter: 'Recycling Zone Definition', Value: 'X ∈ [-3.05, 3.05], Z ∈ [-1.25, 0.45]', Unit: 'm', Notes: 'Identical for Before & After B' },
      { Parameter: 'Data Source Tag', Value: srcText, Unit: '', Notes: 'Not post-construction field observation' }
    ];

    return {
      sheets: {
        'Comparison Summary': summaryRows,
        'Before Results': makeSingleSheet('Before — 現況配置', b),
        'After B Results': makeSingleSheet('After B — 回收動線重組（新方案1）', a),
        'Time Series': timeSeriesRows,
        'Simulation Parameters': paramRows
      }
    };
  }

  async exportBeforeAfterExcel() {
    const payload = this.buildBeforeAfterExportPayload();
    if (!payload) { alert('尚未模擬，請先執行改善前後比較。'); return; }
    try {
      const res = await fetch('/api/export/before-after-xlsx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Group6_Before_After_Comparison.xlsx';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 250);
    } catch (err) {
      console.error('[Export Before/After XLSX] Failed:', err);
      alert(`匯出改善前後比較 Excel 失敗：${err.message}`);
    }
  }

  exportBeforeAfterCSV() {
    const payload = this.buildBeforeAfterExportPayload();
    if (!payload) { alert('尚未模擬，請先執行改善前後比較。'); return; }
    const rows = payload.sheets['Comparison Summary'] || [];
    const escapeCsv = (val) => {
      const s = (val === null || val === undefined) ? '' : String(val);
      return (s.includes(',') || s.includes('"') || s.includes('\n')) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const headers = Object.keys(rows[0]);
    const lines = [headers.map(escapeCsv).join(',')];
    rows.forEach(r => lines.push(headers.map(h => escapeCsv(r[h])).join(',')));
    this.downloadFile('\ufeff' + lines.join('\r\n'), 'Group6_Before_After_Comparison.csv', 'text/csv;charset=utf-8;');
  }

  exportBeforeAfterChartsPNG() {
    if (!this.lastBeforeAfterData) { alert('尚未模擬，請先執行改善前後比較。'); return; }
    const ids = [
      'ba-chart-flowtime', 'ba-chart-waittime',
      'ba-chart-return-conflicts', 'ba-chart-sink-conflicts', 'ba-chart-maxqueue',
      'ba-chart-entrance-ts', 'ba-chart-recycling-ts',
      'ba-chart-throughput'
    ];
    const canvases = ids.map(id => document.getElementById(id)).filter(Boolean);
    if (canvases.length === 0) return;

    const cols = 2;
    const rows = Math.ceil(canvases.length / cols);
    const cellW = 540;
    const cellH = 300;
    const pad = 24;
    const headerH = 72;
    const footerH = 36;

    const out = document.createElement('canvas');
    out.width = cols * cellW + (cols + 1) * pad;
    out.height = headerH + rows * cellH + (rows + 1) * pad + footerH;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 22px "Noto Sans TC", "Segoe UI", sans-serif';
    ctx.fillText('NTUST 第一學生餐廳 — 改善前後數據比較圖表 (Before vs. After B)', pad, 34);
    ctx.fillStyle = '#475569';
    ctx.font = '13px "Noto Sans TC", "Segoe UI", sans-serif';
    ctx.fillText(`Scenario: ${this.lastBeforeAfterData.params.scenarioName} | Duration: ${this.lastBeforeAfterData.durationSeconds}s | Seed: ${this.lastBeforeAfterData.baseSeed}`, pad, 58);

    canvases.forEach((c, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = pad + col * (cellW + pad);
      const y = headerH + pad + row * (cellH + pad);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, cellW, cellH);
      ctx.drawImage(c, x + 8, y + 8, cellW - 16, cellH - 16);
    });

    ctx.fillStyle = '#64748b';
    ctx.font = '12px "Noto Sans TC", "Segoe UI", sans-serif';
    ctx.fillText('Data Source: Simulation Results Based on Field Observations（以實地觀測數據為基礎的模擬結果）', pad, out.height - 14);

    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = 'Group6_Before_After_Charts.png';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => document.body.removeChild(a), 200);
  }
}
