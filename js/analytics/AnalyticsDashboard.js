/**
 * AnalyticsDashboard.js - Work Study Analytics & Visualization Dashboard
 * Step 6: Charts A..E, Quantitative KPIs, Facility Utilization, CSV Exporter & Run History
 */

import { CONFIG } from '../config.js';

export class AnalyticsDashboard {
  constructor(metricsCollector, heatmapManager, flowDiagramManager) {
    this.metrics = metricsCollector;
    this.heatmap = heatmapManager;
    this.flowDiagram = flowDiagramManager;

    this.isOpen = false;
    this.charts = {};
    this.initDOM();
  }

  initDOM() {
    // If modal already exists, remove or reuse
    let modal = document.getElementById('analytics-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'analytics-modal';
      modal.className = 'analytics-modal-backdrop';
      modal.style.display = 'none';
      document.body.appendChild(modal);
    }
    this.modal = modal;
    this.renderModalStructure();
    this.bindEvents();
  }

  renderModalStructure() {
    this.modal.innerHTML = `
      <div class="analytics-modal-dialog">
        <!-- Header -->
        <div class="analytics-modal-header">
          <div class="analytics-title-group">
            <div class="ntust-badge-small">NTUST 臺科大</div>
            <div>
              <h2 id="an-title">Work Study Analytics & KPI Dashboard</h2>
              <div class="an-subtitle" id="an-subtitle">
                國立臺灣科技大學第一學生餐廳 — 人流動線模擬量化分析儀表板
              </div>
            </div>
          </div>
          <div class="analytics-header-actions">
            <span class="an-disclaimer-pill">⚠️ Simulation Results Based on Estimated Parameters</span>
            <button id="an-btn-refresh" class="btn-an-action" title="Refresh Live Data">🔄 Refresh</button>
            <button id="an-btn-close" class="btn-an-close" title="Close Dashboard">&times;</button>
          </div>
        </div>

        <!-- Navigation Tabs -->
        <div class="analytics-tabs-bar">
          <button class="an-tab-btn active" data-tab="tab-overview">📊 KPI Overview</button>
          <button class="an-tab-btn" data-tab="tab-charts">📈 Real-time Charts (A-E)</button>
          <button class="an-tab-btn" data-tab="tab-facilities">🏢 Facility Utilization</button>
          <button class="an-tab-btn" data-tab="tab-zones">📍 11-Zone Bottlenecks</button>
          <button class="an-tab-btn" data-tab="tab-export">💾 CSV Data Export</button>
          <button class="an-tab-btn" data-tab="tab-history">📜 Run History</button>
          <button class="an-tab-btn" data-tab="tab-comparison">⚖️ Before vs After</button>
        </div>

        <!-- Scrollable Tab Content Container -->
        <div class="analytics-modal-body">

          <!-- TAB 1: KPI OVERVIEW -->
          <div id="tab-overview" class="an-tab-content active">
            <!-- 2.1 Flow KPIs -->
            <div class="an-section-heading">2.1 Pedestrian Flow Volume (人流量分析)</div>
            <div class="an-kpi-grid">
              <div class="an-kpi-card">
                <div class="an-kpi-label">Total Arrivals (進入總人數)</div>
                <div class="an-kpi-value text-primary" id="kpi-arrivals">0</div>
                <div class="an-kpi-sub">進入研究區域累計人次</div>
              </div>
              <div class="an-kpi-card">
                <div class="an-kpi-label">Total Departures (離場總人數)</div>
                <div class="an-kpi-value text-success" id="kpi-departures">0</div>
                <div class="an-kpi-sub">成功完成動線並離場人次</div>
              </div>
              <div class="an-kpi-card">
                <div class="an-kpi-label">Active Students (目前在場人數)</div>
                <div class="an-kpi-value" id="kpi-active">0</div>
                <div class="an-kpi-sub">當前在走道、回收區或階梯</div>
              </div>
              <div class="an-kpi-card">
                <div class="an-kpi-label">Throughput (離場輸送量)</div>
                <div class="an-kpi-value text-primary" id="kpi-throughput">0.0</div>
                <div class="an-kpi-sub">人 / 分鐘 (persons / min)</div>
              </div>
              <div class="an-kpi-card">
                <div class="an-kpi-label">Peak Occupancy (最高在場人數)</div>
                <div class="an-kpi-value text-danger" id="kpi-peak">0</div>
                <div class="an-kpi-sub">模擬期間最高同時在場人數</div>
              </div>
              <div class="an-kpi-card">
                <div class="an-kpi-label">External Queue (場外緩衝人數)</div>
                <div class="an-kpi-value text-warning" id="kpi-ext-q">0</div>
                <div class="an-kpi-sub">入口受阻尚未進入之佇列</div>
              </div>
            </div>

            <!-- 2.2 Time Analysis -->
            <div class="an-section-heading" style="margin-top: 18px;">
              2.2 Time Decomposition Analysis (停留時間互斥拆解分析)
              <span class="heading-tag">Non-overlapping (互不重複計算)</span>
            </div>
            <div class="an-kpi-grid">
              <div class="an-kpi-card card-highlight">
                <div class="an-kpi-label">Average Total Time (平均總停留時間)</div>
                <div class="an-kpi-value" id="kpi-avg-total">0.0s</div>
                <div class="an-kpi-sub">由進入至離場完整停留時間</div>
              </div>
              <div class="an-kpi-card">
                <div class="an-kpi-label">Average Walking Time (平均行走時間)</div>
                <div class="an-kpi-value text-primary" id="kpi-avg-walk">0.0s</div>
                <div class="an-kpi-sub">實際前進位移時間</div>
              </div>
              <div class="an-kpi-card">
                <div class="an-kpi-label">Average Service Time (平均作業時間)</div>
                <div class="an-kpi-value text-success" id="kpi-avg-service">0.0s</div>
                <div class="an-kpi-sub">於回收籃或水槽作業時間</div>
              </div>
              <div class="an-kpi-card">
                <div class="an-kpi-label">Average Queueing Time (平均排隊時間)</div>
                <div class="an-kpi-value text-warning" id="kpi-avg-queue">0.0s</div>
                <div class="an-kpi-sub">等待設施可用排隊時間</div>
              </div>
              <div class="an-kpi-card">
                <div class="an-kpi-label">Average Blocking Time (平均受阻時間)</div>
                <div class="an-kpi-value text-danger" id="kpi-avg-block">0.0s</div>
                <div class="an-kpi-sub">走道交會對向互讓與壅塞阻擋</div>
              </div>
              <div class="an-kpi-card">
                <div class="an-kpi-label">Average Waiting Time (平均等待時間)</div>
                <div class="an-kpi-value text-danger" id="kpi-avg-wait">0.0s</div>
                <div class="an-kpi-sub">排隊時間 + 受阻時間 (Queue + Block)</div>
              </div>
              <div class="an-kpi-card">
                <div class="an-kpi-label">Max Waiting Time (最長等待時間)</div>
                <div class="an-kpi-value text-danger" id="kpi-max-wait">0.0s</div>
                <div class="an-kpi-sub">單一學生最大延誤紀錄</div>
              </div>
              <div class="an-kpi-card">
                <div class="an-kpi-label">95th Percentile Wait (P95 等待時間)</div>
                <div class="an-kpi-value" id="kpi-p95-wait">0.0s</div>
                <div class="an-kpi-sub">95% 學生等待時間小於此值</div>
              </div>
            </div>

            <!-- 2.3 Route & Conflict Analysis -->
            <div class="an-section-heading" style="margin-top: 18px;">2.3 Pedestrian Flow & Conflict Analysis (動線與衝突分析)</div>
            <div class="an-kpi-grid">
              <div class="an-kpi-card">
                <div class="an-kpi-label">Average Walking Distance (平均行走距離)</div>
                <div class="an-kpi-value text-primary" id="kpi-avg-dist">0.00 m</div>
                <div class="an-kpi-sub">根據實際軌跡累加，非直線距離</div>
              </div>
              <div class="an-kpi-card">
                <div class="an-kpi-label">Total Walking Distance (累計行走距離)</div>
                <div class="an-kpi-value" id="kpi-total-dist">0.0 m</div>
                <div class="an-kpi-sub">全體學生總位移公尺數</div>
              </div>
              <div class="an-kpi-card">
                <div class="an-kpi-label">Return Area Conflicts (回收區衝突次數)</div>
                <div class="an-kpi-value text-danger" id="kpi-return-conflicts">0</div>
                <div class="an-kpi-sub">僅統計回收區與其排隊範圍內受阻衝突</div>
              </div>
              <div class="an-kpi-card">
                <div class="an-kpi-label">Handwashing Area Conflicts (洗手台衝突次數)</div>
                <div class="an-kpi-value text-danger" id="kpi-sink-conflicts">0</div>
                <div class="an-kpi-sub">僅統計洗手台與其排隊範圍內受阻衝突</div>
              </div>
              <div class="an-kpi-card">
                <div class="an-kpi-label">Average Realized Speed (實際行走速度)</div>
                <div class="an-kpi-value text-success" id="kpi-avg-speed">0.00 m/s</div>
                <div class="an-kpi-sub">實際前進位移除以行走時間</div>
              </div>
            </div>
          </div>

          <!-- TAB 2: REAL-TIME CHARTS (A - E) -->
          <div id="tab-charts" class="an-tab-content">
            <div class="an-charts-grid">
              <!-- Chart A -->
              <div class="an-chart-card full-width">
                <div class="an-chart-title">Chart A — Pedestrian Flow Over Time (人數隨時間變化)</div>
                <div class="an-chart-container"><canvas id="chart-flow-time"></canvas></div>
              </div>

              <!-- Chart B -->
              <div class="an-chart-card">
                <div class="an-chart-title">Chart B — Time Distribution (總停留時間組成)</div>
                <div class="an-chart-container"><canvas id="chart-time-dist"></canvas></div>
              </div>

              <!-- Chart C -->
              <div class="an-chart-card">
                <div class="an-chart-title">Chart C — Average Waiting Time by Facility (各設施平均排隊等待時間)</div>
                <div class="an-chart-container"><canvas id="chart-facility-wait"></canvas></div>
              </div>

              <!-- Chart D -->
              <div class="an-chart-card">
                <div class="an-chart-title">Chart D — Queue Length Over Time (設施排隊長度隨時間變化)</div>
                <div class="an-chart-container"><canvas id="chart-queue-time"></canvas></div>
              </div>

              <!-- Chart E -->
              <div class="an-chart-card">
                <div class="an-chart-title">Chart E — Bottleneck Ranking (動態瓶頸排行榜)</div>
                <div class="an-chart-container" id="container-bottleneck-ranking">
                  <div id="bottleneck-list" class="bottleneck-ranking-list"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- TAB 3: FACILITY UTILIZATION TABLE -->
          <div id="tab-facilities" class="an-tab-content">
            <div class="an-section-heading">Facility Operational Performance & Capacity Analysis (設施營運效能分析)</div>
            <div class="an-table-wrapper">
              <table class="an-data-table" id="table-facilities">
                <thead>
                  <tr>
                    <th>Facility ID</th>
                    <th>Facility Name</th>
                    <th>Category</th>
                    <th>Total Users</th>
                    <th>Avg Service Time (s)</th>
                    <th>Avg Queueing Time (s)</th>
                    <th>Max Queue Length</th>
                    <th>Total Busy Time (s)</th>
                    <th>Capacity</th>
                    <th>Utilization Rate (%)</th>
                  </tr>
                </thead>
                <tbody id="table-facilities-body">
                  <!-- Dynamically populated -->
                </tbody>
              </table>
            </div>
          </div>

          <!-- TAB 3.5: 11-ZONE BOTTLENECK ANALYSIS -->
          <div id="tab-zones" class="an-tab-content">
            <div class="an-section-heading">Step 9.1 11-Zone Quantitative Bottleneck Analysis (11 區域瓶頸監控與嚴重度排名)</div>
            <p class="an-desc">動態評估 11 個物理區域的人流密度、平均與最高停滯時間、排隊長度、衝突事件及通過輸送量，綜合排序瓶頸嚴重度：</p>
            <div class="an-table-wrapper">
              <table class="an-data-table" id="table-zones">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Zone Name (區域名稱)</th>
                    <th>Area (m²)</th>
                    <th>Active (人)</th>
                    <th>Avg Count</th>
                    <th>Max Count</th>
                    <th>Avg Wait (s)</th>
                    <th>Max Wait (s)</th>
                    <th>Max Queue</th>
                    <th>Conflicts</th>
                    <th>Throughput (/min)</th>
                    <th>Density (人/m²)</th>
                    <th>Severity Score</th>
                  </tr>
                </thead>
                <tbody id="table-zones-body">
                  <!-- Dynamically populated -->
                </tbody>
              </table>
            </div>
          </div>

          <!-- TAB 4: CSV EXPORT -->
          <div id="tab-export" class="an-tab-content">
            <div class="an-section-heading">Quantitative Data Export (數據匯出 — 支援 Excel UTF-8 BOM)</div>
            <p class="an-desc">以下檔案提供研究完整細部數據，支援微軟 Excel 及統計軟體直接讀取，無中文亂碼問題：</p>
            
            <div class="export-card-grid">
              <div class="export-card">
                <div class="export-icon">📄</div>
                <div class="export-info">
                  <div class="export-name">7.1 student_records.csv</div>
                  <div class="export-detail">每位學生的進出地點、時間點、非重疊時間拆解、實際行走距離與衝突次數。</div>
                </div>
                <button id="btn-export-students" class="btn-download-csv">Download CSV</button>
              </div>

              <div class="export-card">
                <div class="export-icon">🏢</div>
                <div class="export-info">
                  <div class="export-name">7.2 facility_records.csv</div>
                  <div class="export-detail">11個回收桶、洗手台及左右樓梯的使用人次、作業時間、排隊時間與利用率。</div>
                </div>
                <button id="btn-export-facilities" class="btn-download-csv">Download CSV</button>
              </div>

              <div class="export-card">
                <div class="export-icon">📈</div>
                <div class="export-info">
                  <div class="export-name">7.3 time_series.csv</div>
                  <div class="export-detail">每秒固定間隔記錄之進入、離場、在場、行走中、排隊中與受阻人數時序數據。</div>
                </div>
                <button id="btn-export-timeseries" class="btn-download-csv">Download CSV</button>
              </div>

              <div class="export-card">
                <div class="export-icon">🗺️</div>
                <div class="export-info">
                  <div class="export-name">7.4 heatmap_data.csv</div>
                  <div class="export-detail">0.25m 空間網格之各網格座標、平均人流密度、通行人次、等待秒數與衝突次數。</div>
                </div>
                <button id="btn-export-heatmap" class="btn-download-csv">Download CSV</button>
              </div>

              <div class="export-card">
                <div class="export-icon">📋</div>
                <div class="export-info">
                  <div class="export-name">7.5 summary.csv</div>
                  <div class="export-detail">全體核心 KPI 指標摘要、情境設定、隨機種子、模擬持續時間與資料聲明。</div>
                </div>
                <button id="btn-export-summary" class="btn-download-csv">Download CSV</button>
              </div>

              <div class="export-card">
                <div class="export-icon">⚙️</div>
                <div class="export-info">
                  <div class="export-name">simulation_config.json</div>
                  <div class="export-detail">該次模擬使用之完整參數設定檔、設施座標與空間尺寸，保證學術重現性。</div>
                </div>
                <button id="btn-export-config-json" class="btn-download-csv">Download JSON</button>
              </div>

              <!-- Step 7 Report Image Exports -->
              <div class="export-card">
                <div class="export-icon">📸</div>
                <div class="export-info">
                  <div class="export-name">3D Scene Screenshot PNG</div>
                  <div class="export-detail">全場景高解析度視角截圖，含時間戳記、隨機種子與學術浮水印，適合簡報展示。</div>
                </div>
                <button id="btn-export-screenshot-png" class="btn-download-csv">Download PNG</button>
              </div>

              <div class="export-card">
                <div class="export-icon">🔥</div>
                <div class="export-info">
                  <div class="export-name">Heatmap Overlay PNG</div>
                  <div class="export-detail">空間網格熱力圖紋理獨立高畫質圖片，適合放入期末論文與研究報表。</div>
                </div>
                <button id="btn-export-heatmap-png" class="btn-download-csv">Download PNG</button>
              </div>
            </div>

            <div style="margin-top: 20px; display: flex; justify-content: flex-end;">
              <button id="btn-export-all-bundle" class="btn-download-all">📦 Download All 5 CSVs + JSON Config</button>
            </div>
          </div>

          <!-- TAB 5: RUN HISTORY -->
          <div id="tab-history" class="an-tab-content">
            <div class="an-section-heading">Simulation Run History (歷史模擬紀錄管理)</div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
              <button id="btn-save-current-run" class="btn-an-action">💾 Save Current Simulation Run</button>
              <button id="btn-clear-history" class="btn-an-subtle text-danger">Clear History</button>
            </div>
            <div class="an-table-wrapper">
              <table class="an-data-table">
                <thead>
                  <tr>
                    <th>Run ID</th>
                    <th>Scenario</th>
                    <th>Random Seed</th>
                    <th>Sim Duration</th>
                    <th>Arrivals / Exits</th>
                    <th>Avg Total Time</th>
                    <th>Avg Wait Time</th>
                    <th>Date</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody id="table-history-body">
                  <!-- Dynamically populated -->
                </tbody>
              </table>
            </div>
          </div>

          <!-- TAB 6: BEFORE VS AFTER COMPARISON ARCHITECTURE -->
          <div id="tab-comparison" class="an-tab-content">
            <div class="an-section-heading">Before vs. After Optimization Architecture (改善前與改善後比較架構)</div>
            <div class="an-desc">
              本架構預留未來改善動線之量化對比。在相同需求人流與隨機種子條件下，驗證改善方案之成效：
            </div>
            <div class="an-table-wrapper">
              <table class="an-data-table">
                <thead>
                  <tr>
                    <th>Performance Metric</th>
                    <th>Before Layout (現況 Baseline)</th>
                    <th>After Layout A (改善案A)</th>
                    <th>After Layout B (改善案B)</th>
                    <th>Target Improvement (%)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>平均總停留時間 (Avg Total Time)</strong></td>
                    <td id="comp-before-total">0.0s</td>
                    <td class="text-muted">Pending Phase 2</td>
                    <td class="text-muted">Pending Phase 2</td>
                    <td class="text-success">-25.0%</td>
                  </tr>
                  <tr>
                    <td><strong>平均等待時間 (Avg Waiting Time)</strong></td>
                    <td id="comp-before-wait">0.0s</td>
                    <td class="text-muted">Pending Phase 2</td>
                    <td class="text-muted">Pending Phase 2</td>
                    <td class="text-success">-40.0%</td>
                  </tr>
                  <tr>
                    <td><strong>平均行走距離 (Avg Walking Distance)</strong></td>
                    <td id="comp-before-dist">0.00 m</td>
                    <td class="text-muted">Pending Phase 2</td>
                    <td class="text-muted">Pending Phase 2</td>
                    <td class="text-success">-15.0%</td>
                  </tr>
                  <tr>
                    <td><strong>每分鐘離場人數 (Throughput)</strong></td>
                    <td id="comp-before-through">0.0 /min</td>
                    <td class="text-muted">Pending Phase 2</td>
                    <td class="text-muted">Pending Phase 2</td>
                    <td class="text-success">+30.0%</td>
                  </tr>
                  <tr>
                    <td><strong>最大排隊長度 (Peak Queue Length)</strong></td>
                    <td id="comp-before-maxq">0 persons</td>
                    <td class="text-muted">Pending Phase 2</td>
                    <td class="text-muted">Pending Phase 2</td>
                    <td class="text-success">-50.0%</td>
                  </tr>
                  <tr>
                    <td><strong>動線衝突次數 (Conflict Events)</strong></td>
                    <td id="comp-before-conflicts">0</td>
                    <td class="text-muted">Pending Phase 2</td>
                    <td class="text-muted">Pending Phase 2</td>
                    <td class="text-success">-60.0%</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="an-note-box">
              <strong>學術嚴謹性備忘：</strong> 目前僅展示「現況 Before Layout」之實際模擬數據，不生成虛假改善數據。未來提出動線改善方案（如平行回收流、單向循環動線或雙洗手台）時，將載入相同隨機種子進行可重複的嚴格假設檢定。
            </div>
          </div>

        </div>
      </div>
    `;
  }

  bindEvents() {
    // 1. Close button
    const btnClose = document.getElementById('an-btn-close');
    if (btnClose) btnClose.addEventListener('click', () => this.close());

    // 2. Refresh button
    const btnRefresh = document.getElementById('an-btn-refresh');
    if (btnRefresh) btnRefresh.addEventListener('click', () => this.updateDashboard());

    // 3. Tab switching
    const tabButtons = this.modal.querySelectorAll('.an-tab-btn');
    tabButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        tabButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        const targetId = btn.dataset.tab;
        this.modal.querySelectorAll('.an-tab-content').forEach(c => {
          c.classList.toggle('active', c.id === targetId);
        });

        if (targetId === 'tab-charts') {
          this.updateCharts();
        } else if (targetId === 'tab-facilities') {
          this.updateFacilityTable();
        } else if (targetId === 'tab-zones') {
          this.update11ZoneTable();
        } else if (targetId === 'tab-history') {
          this.updateHistoryTable();
        } else if (targetId === 'tab-comparison') {
          this.updateComparisonTab();
        }
      });
    });

    // 4. CSV Downloads
    this.bindCSVDownload('btn-export-students', () => this.metrics.generateStudentCSV(), 'student_records.csv');
    this.bindCSVDownload('btn-export-facilities', () => this.metrics.generateFacilityCSV(), 'facility_records.csv');
    this.bindCSVDownload('btn-export-timeseries', () => this.metrics.generateTimeSeriesCSV(), 'time_series.csv');
    this.bindCSVDownload('btn-export-heatmap', () => this.metrics.generateHeatmapCSV(this.heatmap ? this.heatmap.getGridData() : null), 'heatmap_data.csv');
    this.bindCSVDownload('btn-export-summary', () => this.metrics.generateSummaryCSV(), 'summary.csv');

    const btnJson = document.getElementById('btn-export-config-json');
    if (btnJson) {
      btnJson.addEventListener('click', () => {
        this.downloadFile(this.metrics.generateConfigJSON(), 'simulation_config.json', 'application/json');
      });
    }

    const btnBundle = document.getElementById('btn-export-all-bundle');
    if (btnBundle) {
      btnBundle.addEventListener('click', () => {
        this.downloadFile(this.metrics.generateStudentCSV(), 'student_records.csv', 'text/csv;charset=utf-8;');
        setTimeout(() => this.downloadFile(this.metrics.generateFacilityCSV(), 'facility_records.csv', 'text/csv;charset=utf-8;'), 300);
        setTimeout(() => this.downloadFile(this.metrics.generateTimeSeriesCSV(), 'time_series.csv', 'text/csv;charset=utf-8;'), 600);
        setTimeout(() => this.downloadFile(this.metrics.generateHeatmapCSV(this.heatmap ? this.heatmap.getGridData() : null), 'heatmap_data.csv', 'text/csv;charset=utf-8;'), 900);
        setTimeout(() => this.downloadFile(this.metrics.generateSummaryCSV(), 'summary.csv', 'text/csv;charset=utf-8;'), 1200);
        setTimeout(() => this.downloadFile(this.metrics.generateConfigJSON(), 'simulation_config.json', 'application/json'), 1500);
      });
    }

    // Step 7 PNG Image Exports
    const btnShot = document.getElementById('btn-export-screenshot-png');
    if (btnShot) {
      btnShot.addEventListener('click', () => {
        const canvas = document.querySelector('#canvas-container canvas');
        if (canvas) {
          const a = document.createElement('a');
          a.href = canvas.toDataURL('image/png');
          a.download = `ntust_sim_screenshot_${Date.now()}.png`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }
      });
    }

    const btnHmPng = document.getElementById('btn-export-heatmap-png');
    if (btnHmPng) {
      btnHmPng.addEventListener('click', () => {
        if (this.heatmap && this.heatmap.canvas) {
          const a = document.createElement('a');
          a.href = this.heatmap.canvas.toDataURL('image/png');
          a.download = `ntust_heatmap_grid_${Date.now()}.png`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }
      });
    }

    // 5. History Save / Clear
    const btnSaveRun = document.getElementById('btn-save-current-run');
    if (btnSaveRun) {
      btnSaveRun.addEventListener('click', () => {
        this.metrics.saveRunToHistory();
        this.updateHistoryTable();
        alert('Simulation run recorded to history!');
      });
    }

    const btnClearHistory = document.getElementById('btn-clear-history');
    if (btnClearHistory) {
      btnClearHistory.addEventListener('click', () => {
        if (confirm('Clear all simulation history?')) {
          this.metrics.clearRunHistory();
          this.updateHistoryTable();
        }
      });
    }
  }

  bindCSVDownload(btnId, csvGenerator, filename) {
    const btn = document.getElementById(btnId);
    if (btn) {
      btn.addEventListener('click', () => {
        const csvContent = csvGenerator();
        this.downloadFile(csvContent, filename, 'text/csv;charset=utf-8;');
      });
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

  open() {
    this.isOpen = true;
    this.modal.style.display = 'flex';
    this.updateDashboard();
  }

  close() {
    this.isOpen = false;
    this.modal.style.display = 'none';
    const navDropdown = document.getElementById('main-nav-dropdown');
    if (navDropdown) {
      navDropdown.value = 'simulation';
    }
    if (window.app && window.app.navigationManager) {
      window.app.navigationManager.activeTab = 'simulation';
    }
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  updateDashboard() {
    const kpi = this.metrics.getKPIs();

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setText('kpi-arrivals', kpi.totalArrivals);
    setText('kpi-departures', kpi.totalDepartures);
    setText('kpi-active', kpi.activeStudents);
    setText('kpi-throughput', kpi.throughput);
    setText('kpi-peak', kpi.peakOccupancy);
    setText('kpi-ext-q', kpi.externalQueue);

    setText('kpi-avg-total', kpi.avgTotalTime + 's');
    setText('kpi-avg-walk', kpi.avgWalkTime + 's');
    setText('kpi-avg-service', kpi.avgServiceTime + 's');
    setText('kpi-avg-queue', kpi.avgQueueTime + 's');
    setText('kpi-avg-block', kpi.avgBlockTime + 's');
    setText('kpi-avg-wait', kpi.avgWaitTime + 's');
    setText('kpi-max-wait', kpi.maxWaitTime + 's');
    setText('kpi-p95-wait', kpi.p95WaitTime + 's');

    setText('kpi-avg-dist', kpi.avgWalkDistance + ' m');
    setText('kpi-total-dist', kpi.totalWalkDistance + ' m');
    setText('kpi-return-conflicts', kpi.returnAreaConflicts ?? 0);
    setText('kpi-sink-conflicts', kpi.handwashingAreaConflicts ?? 0);
    setText('kpi-conflicts', kpi.conflictEvents);
    setText('kpi-avg-speed', kpi.avgWalkSpeed + ' m/s');

    this.updateFacilityTable();
    this.update11ZoneTable();
    this.updateHistoryTable();
    this.updateComparisonTab();

    // If charts tab active, refresh charts
    const chartsTab = document.getElementById('tab-charts');
    if (chartsTab && chartsTab.classList.contains('active')) {
      this.updateCharts();
    }
  }

  updateFacilityTable() {
    const tbody = document.getElementById('table-facilities-body');
    if (!tbody) return;

    tbody.innerHTML = '';
    const simTime = Math.max(0.1, this.metrics.studentManager.simTime);

    Object.values(this.metrics.facilityStats).forEach(f => {
      const avgService = f.totalUsers > 0 ? (f.totalServiceTime / f.totalUsers) : 0;
      const avgQueue = f.totalUsers > 0 ? (f.totalQueueingTime / f.totalUsers) : 0;
      const util = Math.min(100, (f.busyTime / (f.capacity * simTime)) * 100);

      const tr = document.createElement('tr');
      if (f.id === 7) tr.className = 'row-highlight';
      if (f.id === 'sink') tr.className = 'row-highlight-blue';

      tr.innerHTML = `
        <td><strong>#${f.id}</strong></td>
        <td>${f.name} <small class="text-muted">(${f.enName})</small></td>
        <td>${f.type}</td>
        <td>${f.totalUsers}</td>
        <td>${avgService.toFixed(2)}s</td>
        <td><strong>${avgQueue.toFixed(2)}s</strong></td>
        <td>${f.maxQueueLength}</td>
        <td>${f.busyTime.toFixed(1)}s</td>
        <td>${f.capacity}</td>
        <td><strong>${util.toFixed(1)}%</strong></td>
      `;
      tbody.appendChild(tr);
    });
  }

  /**
   * Step 9.1 Populate 11-Zone Bottleneck Table
   */
  update11ZoneTable() {
    const tbody = document.getElementById('table-zones-body');
    if (!tbody || !this.metrics.get11ZoneBottleneckRankings) return;

    tbody.innerHTML = '';
    const rankings = this.metrics.get11ZoneBottleneckRankings();

    rankings.forEach((z, idx) => {
      const tr = document.createElement('tr');
      const rankBadgeColor = idx === 0 ? '#ef4444' : (idx === 1 ? '#f59e0b' : (idx === 2 ? '#eab308' : '#3b82f6'));
      if (idx === 0) tr.className = 'row-highlight';
      else if (z.id === 'sink') tr.className = 'row-highlight-blue';

      tr.innerHTML = `
        <td><span style="display:inline-block; padding:2px 8px; border-radius:12px; background:${rankBadgeColor}; color:#fff; font-weight:bold; font-size:0.75rem;">#${idx + 1}</span></td>
        <td><strong>${z.name}</strong> <small class="text-muted">(${z.enName})</small></td>
        <td>${z.area.toFixed(2)}</td>
        <td><strong class="${z.activeCount > 3 ? 'text-danger' : ''}">${z.activeCount}</strong></td>
        <td>${z.avgCount}</td>
        <td>${z.maxCount}</td>
        <td><strong>${z.avgWaitTime}s</strong></td>
        <td>${z.maxWaitTime}s</td>
        <td><strong class="${z.maxQueue > 2 ? 'text-danger' : ''}">${z.maxQueue}</strong></td>
        <td>${z.conflictCount}</td>
        <td>${z.throughput}</td>
        <td><strong class="${parseFloat(z.avgDensity) > 0.8 ? 'text-danger' : ''}">${z.avgDensity}</strong></td>
        <td><strong>${z.severity.toFixed(1)}</strong></td>
      `;
      tbody.appendChild(tr);
    });
  }

  updateHistoryTable() {
    const tbody = document.getElementById('table-history-body');
    if (!tbody) return;

    tbody.innerHTML = '';
    const history = this.metrics.runHistory;

    if (history.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; color: #94a3b8; padding: 20px;">No historical simulation runs saved yet.</td></tr>';
      return;
    }

    history.forEach((run, idx) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><code>${run.runId}</code></td>
        <td>${run.scenarioName}</td>
        <td>${run.randomSeed}</td>
        <td>${parseFloat(run.duration).toFixed(1)}s</td>
        <td>${run.kpi.totalArrivals} / ${run.kpi.totalDepartures}</td>
        <td>${run.kpi.avgTotalTime}s</td>
        <td>${run.kpi.avgWaitTime}s</td>
        <td>${run.date}</td>
        <td><button class="btn-an-subtle btn-history-download" data-idx="${idx}">Export Summary</button></td>
      `;
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('.btn-history-download').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idx = parseInt(e.target.dataset.idx);
        const item = history[idx];
        if (item) {
          const content = `\ufeffRun ID,Scenario,Random Seed,Duration,Arrivals,Departures,Throughput,Avg Total Time,Avg Wait Time,Avg Walk Dist,Conflicts\n"${item.runId}","${item.scenarioName}",${item.randomSeed},${item.duration},${item.kpi.totalArrivals},${item.kpi.totalDepartures},${item.kpi.throughput},${item.kpi.avgTotalTime},${item.kpi.avgWaitTime},${item.kpi.avgWalkDistance},${item.kpi.conflictEvents}\n`;
          this.downloadFile(content, `${item.runId}_summary.csv`, 'text/csv;charset=utf-8;');
        }
      });
    });
  }

  updateComparisonTab() {
    const kpi = this.metrics.getKPIs();
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setText('comp-before-total', kpi.avgTotalTime + 's');
    setText('comp-before-wait', kpi.avgWaitTime + 's');
    setText('comp-before-dist', kpi.avgWalkDistance + ' m');
    setText('comp-before-through', kpi.throughput + ' /min');
    setText('comp-before-maxq', kpi.peakOccupancy + ' persons');
    setText('comp-before-conflicts', kpi.conflictEvents);
  }

  // =========================================================================
  // CHARTS A .. E (Using Chart.js if loaded, with robust fallbacks)
  // =========================================================================

  updateCharts() {
    if (typeof Chart === 'undefined') {
      console.warn('[AnalyticsDashboard] Chart.js not loaded, skipping chart rendering.');
      return;
    }

    this.renderChartFlowOverTime();
    this.renderChartTimeDistribution();
    this.renderChartFacilityWait();
    this.renderChartQueueOverTime();
    this.renderChartBottleneckRanking();
  }

  renderChartFlowOverTime() {
    const canvas = document.getElementById('chart-flow-time');
    if (!canvas) return;

    const ts = this.metrics.timeSeries;
    const labels = ts.map(s => `${s.simTime}s`);
    const arrivals = ts.map(s => s.totalArrivals);
    const departures = ts.map(s => s.totalDepartures);
    const active = ts.map(s => s.activeStudents);

    if (this.charts.flow) {
      this.charts.flow.data.labels = labels;
      this.charts.flow.data.datasets[0].data = arrivals;
      this.charts.flow.data.datasets[1].data = departures;
      this.charts.flow.data.datasets[2].data = active;
      this.charts.flow.update('none');
      return;
    }

    this.charts.flow = new Chart(canvas, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          { label: 'Total Arrivals (進入)', data: arrivals, borderColor: '#2563eb', backgroundColor: 'rgba(37,99,235,0.1)', tension: 0.2 },
          { label: 'Total Departures (離場)', data: departures, borderColor: '#16a34a', backgroundColor: 'rgba(22,163,74,0.1)', tension: 0.2 },
          { label: 'Active Students (在場)', data: active, borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.1)', tension: 0.2, fill: true }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { title: { display: true, text: 'Simulation Time (s)' } },
          y: { title: { display: true, text: 'Pedestrians (人)' }, beginAtZero: true }
        }
      }
    });
  }

  renderChartTimeDistribution() {
    const canvas = document.getElementById('chart-time-dist');
    if (!canvas) return;

    const kpi = this.metrics.getKPIs();
    const dataVals = [
      parseFloat(kpi.avgWalkTime),
      parseFloat(kpi.avgServiceTime),
      parseFloat(kpi.avgQueueTime),
      parseFloat(kpi.avgBlockTime),
      parseFloat(kpi.avgOtherTime)
    ];

    if (this.charts.timeDist) {
      this.charts.timeDist.data.datasets[0].data = dataVals;
      this.charts.timeDist.update('none');
      return;
    }

    this.charts.timeDist = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: ['Walking (行走)', 'Service (作業)', 'Queueing (排隊)', 'Blocking (受阻)', 'Other (其他)'],
        datasets: [{
          data: dataVals,
          backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#94a3b8']
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom' }
        }
      }
    });
  }

  renderChartFacilityWait() {
    const canvas = document.getElementById('chart-facility-wait');
    if (!canvas) return;

    const facilities = Object.values(this.metrics.facilityStats);
    const labels = facilities.map(f => `#${f.id} ${f.name.substring(0, 4)}`);
    const waitTimes = facilities.map(f => f.totalUsers > 0 ? (f.totalQueueingTime / f.totalUsers).toFixed(2) : 0);

    if (this.charts.facilityWait) {
      this.charts.facilityWait.data.labels = labels;
      this.charts.facilityWait.data.datasets[0].data = waitTimes;
      this.charts.facilityWait.update('none');
      return;
    }

    this.charts.facilityWait = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Avg Queueing Time (s)',
          data: waitTimes,
          backgroundColor: facilities.map(f => f.id === 7 ? '#ef4444' : (f.id === 'sink' ? '#0284c7' : '#93c5fd'))
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, title: { display: true, text: 'Average Queue Time (s)' } }
        }
      }
    });
  }

  renderChartQueueOverTime() {
    const canvas = document.getElementById('chart-queue-time');
    if (!canvas) return;

    const ts = this.metrics.timeSeries;
    const labels = ts.map(s => `${s.simTime}s`);
    const fwQ = ts.map(s => s.fwQueue);
    const sinkQ = ts.map(s => s.sinkQueue);

    if (this.charts.queueTime) {
      this.charts.queueTime.data.labels = labels;
      this.charts.queueTime.data.datasets[0].data = fwQ;
      this.charts.queueTime.data.datasets[1].data = sinkQ;
      this.charts.queueTime.update('none');
      return;
    }

    this.charts.queueTime = new Chart(canvas, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          { label: 'Station 7 (Food Waste) Queue', data: fwQ, borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,0.1)', tension: 0.2 },
          { label: 'Handwashing Sink Queue', data: sinkQ, borderColor: '#0284c7', backgroundColor: 'rgba(2,132,199,0.1)', tension: 0.2 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { title: { display: true, text: 'Simulation Time (s)' } },
          y: { beginAtZero: true, title: { display: true, text: 'Queue Length (persons)' } }
        }
      }
    });
  }

  renderChartBottleneckRanking() {
    const listEl = document.getElementById('bottleneck-list');
    if (!listEl) return;

    // Use Step 9.1 11-Zone rankings if available
    const zoneRankings = this.metrics.get11ZoneBottleneckRankings ? this.metrics.get11ZoneBottleneckRankings() : null;
    listEl.innerHTML = '';

    if (zoneRankings && zoneRankings.length > 0) {
      zoneRankings.forEach((item, idx) => {
        const row = document.createElement('div');
        row.className = 'bottleneck-item';
        const rankColor = idx === 0 ? '#ef4444' : (idx === 1 ? '#f59e0b' : (idx === 2 ? '#eab308' : '#3b82f6'));

        row.innerHTML = `
          <div class="bottleneck-rank" style="background:${rankColor};">#${idx + 1}</div>
          <div class="bottleneck-info">
            <div class="bottleneck-name">${item.name} (${item.enName})</div>
            <div class="bottleneck-meta">Max Q: ${item.maxQueue} | Density: ${item.avgDensity} ped/m² | Conflicts: ${item.conflictCount} | Throughput: ${item.throughput}/min</div>
          </div>
          <div class="bottleneck-metric">
            <strong>${item.avgWaitTime}s</strong>
            <small>Avg Wait</small>
          </div>
        `;
        listEl.appendChild(row);
      });
      return;
    }

    const ranking = this.metrics.getBottleneckRanking();

    ranking.slice(0, 6).forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'bottleneck-item';
      const rankColor = idx === 0 ? '#ef4444' : (idx === 1 ? '#f59e0b' : '#3b82f6');

      row.innerHTML = `
        <div class="bottleneck-rank" style="background:${rankColor};">#${idx + 1}</div>
        <div class="bottleneck-info">
          <div class="bottleneck-name">${item.name} (${item.enName})</div>
          <div class="bottleneck-meta">Users: ${item.totalUsers} | Max Queue: ${item.maxQueueLength} | Utilization: ${item.utilization.toFixed(1)}%</div>
        </div>
        <div class="bottleneck-metric">
          <strong>${item.avgQueueTime.toFixed(2)}s</strong>
          <small>Avg Wait</small>
        </div>
      `;
      listEl.appendChild(row);
    });
  }
}
