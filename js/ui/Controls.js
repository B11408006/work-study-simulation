/**
 * Controls.js - UI interaction handlers, scenario management, bilingual switcher & parameter binding
 * Phase 1: Step 5 Control Panel & Simulation Scenarios
 */

import { CONFIG } from '../config.js';

export class UIControls {
  constructor(sceneManager, studentManager, heatmapManager = null, flowDiagramManager = null, analyticsDashboard = null, presentationMode = null, layoutManager = null) {
    this.sceneManager = sceneManager;
    this.studentManager = studentManager;
    this.heatmapManager = heatmapManager;
    this.flowDiagramManager = flowDiagramManager;
    this.analyticsDashboard = analyticsDashboard;
    this.presentationMode = presentationMode;
    this.layoutManager = layoutManager;
    this.currentLang = 'en'; // Default course presentation language: English

    this.initBilingualDictionary();
    this.initEventListeners();
    this.syncUIFromConfig();
  }

  /**
   * Complete Bilingual Dictionary (English & Traditional Chinese)
   */
  initBilingualDictionary() {
    this.translations = {
      en: {
        title: 'NTUST Student Cafeteria No. 1 — Pedestrian Flow Simulation & Optimization',
        subtitle: 'A Work Study Approach to Campus Congestion',
        phaseBadge: 'Phase 2: Step 7 Presentation Mode & Final Validation',
        courseBadge: 'Work Study Final Project',
        langBtn: '繁體中文',
        disclaimer: 'Group 6 Field Measurements Imported — Preliminary Calibration',
        simTimeLabel: '⏱️ Sim Time:',
        secScenarios: '1. Simulation Scenarios',
        tagPresets: 'Presets',
        scenATitle: 'Scenario A — Off-Peak',
        scenADesc: 'Low volume (30% occupancy, Group 6 5-Day Field Observations), minimal queues, smooth circulation.',
        scenCTitle: 'Scenario C — 12:10 Peak',
        scenCDesc: 'High volume surge (85% occupancy, Group 6 5-Day Field Observations), heavy cross-traffic bottlenecks.',
        secFlow: '2. Pedestrian Flow Settings',
        paramOccupancy: 'Initial Seat Occupancy (Observed):',
        paramInflowLeft: 'Left Stair Inflow:',
        paramInflowRight: 'Right Stair Inflow:',
        paramOutflowDining: 'Dining Area Outflow:',
        paramExitRatio: 'Exit Stair Ratio:',
        paramWalkSpeed: 'Walking Speed:',
        paramSpeedVar: 'Speed Variance:',
        paramDuration: 'Simulation Duration:',
        paramSeed: 'Random Seed:',
        unitPpm: 'persons/min',
        unitMins: 'mins',
        secRoutes: '3. Route Behaviors (Outflow)',
        routeADesc: 'Direct Stair Exit',
        routeBDesc: 'Trash (#4) ➔ Tray Return (#3)',
        routeCDesc: 'Food Waste (#7) ➔ Bowls ➔ Utensils',
        routeDDesc: 'Trash ➔ Tableware ➔ Handwashing',
        routeEDesc: 'Cross-Station Recycling ➔ Sink',
        secServices: '4. Service Times & Capacity',
        thFacility: 'Facility',
        thMean: 'Mean',
        thVar: '± Var',
        thCap: 'Cap',
        stTrash: 'Trash (#4)',
        stPaper: 'Paper (#5)',
        stPlastic: 'Plastic (#6)',
        stFoodwaste: 'Food Waste (#7)',
        stTray: 'Trays (#3)',
        stSmallbowl: 'Small Bowls (#8)',
        stLargebowl: 'Large Bowls (#9)',
        stChopsticks: 'Chopsticks (#2, #10)',
        stSpoons: 'Spoons (#1, #11)',
        stSink: 'Sink (Handwashing)',
        secLayout: '5. Spatial & Layout Settings',
        paramStairL: 'Left Stair Rotation:',
        paramStairR: 'Right Stair Rotation:',
        btnResetStairs: '🔄 Reset Stair Rotations (270° / 90°)',
        paramSinkX: 'Sink Position X:',
        paramSinkZ: 'Sink Position Z:',
        secStorage: '6. Settings Management',
        btnSave: 'Save',
        btnLoad: 'Load',
        btnExport: 'Export JSON',
        btnImport: 'Import JSON',
        btnRestore: 'Restore Defaults',
        btnStart: 'Start',
        btnPause: 'Pause',
        btnResume: 'Resume',
        btnReset: 'Reset',
        btnStopSpawn: 'Stop Spawning',
        btnResumeSpawn: 'Resume Spawning',
        camOverview: 'Overview',
        camTop: 'Top',
        camLeft: 'L-Stair',
        camRight: 'R-Stair',
        camRecycling: 'Recycle',
        camSink: 'Sink',
        camDining: 'Dining Hall',
        btnDebug: 'Debug',
        hintControls: '<strong>Controls:</strong> Left click to rotate | Right click to pan | Scroll to zoom',
        hintStep: '<strong>Step 5:</strong> Control Panel, Pre-defined Scenarios & Deterministic Seed Reproducibility',
        secTelemetry: 'Live Research Metrics',
        statusRunning: 'Running',
        statusPaused: 'Paused',
        metricActive: 'Active Pedestrians in Study Area',
        metricEnteredLbl: 'Arrivals:',
        metricExitedLbl: 'Departures:',
        mAvgWait: 'Average Waiting Time (Total System)',
        secSpillback: 'Queue Spillback Monitor',
        qFoodwaste: 'Station 7 (Food Waste) Queue:',
        qSink: 'Handwashing Sink Queue:',
        qReturnConflicts: 'Return Area Conflicts:',
        qSinkConflicts: 'Handwashing Area Conflicts:',
        subReturnConflicts: '💥 Return Conflicts:',
        subSinkConflicts: '🚰 Sink Conflicts:',
        secStates: 'Student State Breakdown',
        stNormWalking: 'Normal Walking',
        stAvoiding: 'Detour & Courtesy Yielding',
        stStateBlocked: 'Blocked by Congestion',
        stStateQueueing: 'In Station Queue',
        stStateServing: 'Serving / Washing',
        secProgress: 'Project Milestones',
        btnAnalytics: 'Analytics Dashboard',
        btnQuickExport: 'Export Data',
        secHeatmap: '7. Heatmap & Flow Visualizer',
        lblEnableHeatmap: '3D Pedestrian Heatmap',
        paramHmMode: 'Heatmap Mode:',
        optHmDensity: 'Pedestrian Density (人流密度)',
        optHmWaiting: 'Waiting & Queue Delay (滯留時間)',
        optHmTraffic: 'Traffic Frequency (通行頻率)',
        optHmConflict: 'Conflict Hotspots (衝突焦點)',
        paramHmOpacity: 'Opacity:',
        lblEnableFlow: '3D Walking Trajectories',
        paramFlowFilter: 'Filter Route Type:',
        optFlowAll: 'All Student Paths (所有軌跡)',
        optFlowEntering: 'Entering Inflow (進入動線)',
        optFlowRa: 'Route A: Direct Exit (直接離場)',
        optFlowRb: 'Route B: Trash ➔ Trays (垃圾餐盤)',
        optFlowRc: 'Route C: Food Waste (廚餘碗筷)',
        optFlowSink: 'Routes D/E: Handwashing (洗手動線)',
        paramFlowStudent: 'Select Single Student:',
        optFlowAllStudents: '-- View All Filtered Students --',
        btnClearPaths: '🧹 Clear Recorded Paths',
        btnHeatmap: 'Heatmap',
        btnFlow: 'Paths',
        btnToolbarDashboard: 'Analytics',
        navOverview: 'Overview',
        navSimulation: 'Simulation',
        navLayout: 'Layout Editor',
        navWorkStudy: 'Work Study',
        navAnalytics: 'Analytics',
        navBeforeAfter: 'Before & After Comparison',
        navComparison: 'Comparison',
        navSettings: 'Settings',
        navPres: 'Presentation',
        btnResetCam: 'Reset View',
        btnToggleLabels: 'Labels',
        paramStairMode: 'Stair Selection Mode:',
        optStairFixed: 'Fixed Ratio (50/50)',
        optStairDynamic: 'Dynamic Routing (Distance + Congestion)',
        stairUsageLbl: 'Stair Usage (L / R):',
        sec11ZoneTitle: '11-Zone Bottleneck Ranking',
        stNormWalking: 'Normal Walking',
        stServing: 'Serving',
        stQueueing: 'Queueing',
        stYielding: 'Yielding',
        stCongestion: 'Congestion Delay',
        stNavError: 'Navigation Error',
        stCompleted: 'Completed'
      },
      zh: {
        title: '國立臺灣科技大學第一學生餐廳 — 人流動線模擬與最佳化',
        subtitle: '工作研究 (Work Study) 課程期末專題 — 校園尖峰壅塞人流分析',
        phaseBadge: 'Phase 2: Step 7 簡報模式與系統完整驗證',
        courseBadge: '工作研究期末專題',
        langBtn: 'English',
        disclaimer: '已導入第六組實地觀測數據 — 初步校正參數',
        simTimeLabel: '⏱️ 模擬時間:',
        secScenarios: '1. 模擬情境切換',
        tagPresets: '預設情境',
        scenATitle: '情境 A — 離峰時段',
        scenADesc: '進出人數較少（30% 座位使用率，第六組5天實地觀測），回收與洗手動線順暢。',
        scenCTitle: '情境 C — 12:10 尖峰時段',
        scenCDesc: '下課人潮湧入（85% 座位使用率，第六組5天實地觀測），廚餘與洗手台排隊回堵顯著。',
        secFlow: '2. 人流速率與參數設定',
        paramOccupancy: '初始座位使用率 (實地觀測):',
        paramInflowLeft: '左側階梯流入量:',
        paramInflowRight: '右側階梯流入量:',
        paramOutflowDining: '用餐完畢流出量:',
        paramExitRatio: '離場階梯分配比率:',
        paramWalkSpeed: '學生步行速度:',
        paramSpeedVar: '步行速度變異程度:',
        paramDuration: '模擬持續時間:',
        paramSeed: '隨機種子碼:',
        unitPpm: '人/分鐘',
        unitMins: '分鐘',
        secRoutes: '3. 離場動線行為比率',
        routeADesc: '直接前往階梯離場',
        routeBDesc: '一般垃圾 (#4) ➔ 餐盤回收 (#3)',
        routeCDesc: '倒廚餘 (#7) ➔ 小大碗 ➔ 筷子湯匙',
        routeDDesc: '垃圾 ➔ 餐具回收 ➔ 洗手台洗手',
        routeEDesc: '跨站回收 ➔ 倒廚餘 ➔ 洗手台洗手',
        secServices: '4. 各設施服務時間與容量',
        thFacility: '設施項目',
        thMean: '平均時間',
        thVar: '± 變異',
        thCap: '容量',
        stTrash: '一般垃圾桶 (#4)',
        stPaper: '紙類回收桶 (#5)',
        stPlastic: '塑膠回收桶 (#6)',
        stFoodwaste: '廚餘桶 (#7)',
        stTray: '餐盤回收籃 (#3)',
        stSmallbowl: '小碗回收籃 (#8)',
        stLargebowl: '大碗回收籃 (#9)',
        stChopsticks: '筷子回收籃 (#2, #10)',
        stSpoons: '湯匙回收籃 (#1, #11)',
        stSink: '洗手台 (水槽)',
        secLayout: '5. 空間尺寸與階梯角度',
        paramStairL: '左側階梯旋轉角度:',
        paramStairR: '右側階梯旋轉角度:',
        btnResetStairs: '🔄 重設階梯預設角度 (左270° / 右90°)',
        paramSinkX: '洗手台 X 軸座標:',
        paramSinkZ: '洗手台 Z 軸座標:',
        secStorage: '6. 參數儲存與管理',
        btnSave: '儲存設定',
        btnLoad: '讀取設定',
        btnExport: '匯出 JSON',
        btnImport: '匯入 JSON',
        btnRestore: '恢復預設值',
        btnStart: '開始模擬',
        btnPause: '暫停模擬',
        btnResume: '繼續模擬',
        btnReset: '重置模擬',
        btnStopSpawn: '停止生成學生',
        btnResumeSpawn: '恢復生成學生',
        camOverview: '等角總覽',
        camTop: '頂部俯視',
        camLeft: '左側階梯',
        camRight: '右側階梯',
        camRecycling: '上方回收區',
        camSink: '洗手台特寫',
        camDining: '餐廳座位區',
        btnDebug: '除錯範圍',
        hintControls: '<strong>操作提示：</strong> 滑鼠左鍵旋轉視角 | 右鍵平移 | 滾輪縮放',
        hintStep: '<strong>Step 5：</strong> 控制面板、三種預設情境與隨機種子確定性重現',
        secTelemetry: '即時人流研究指標',
        statusRunning: '模擬運行中',
        statusPaused: '已暫停',
        metricActive: '研究區域內現有人數',
        metricEnteredLbl: '累計進入:',
        metricExitedLbl: '累計離場:',
        mAvgWait: '全系統平均等待時間',
        secSpillback: '瓶頸排隊回堵即時監控',
        qFoodwaste: '7號廚餘桶排隊長度:',
        qSink: '洗手台排隊長度:',
        qReturnConflicts: '回收區衝突次數:',
        qSinkConflicts: '洗手台衝突次數:',
        subReturnConflicts: '💥 回收區衝突:',
        subSinkConflicts: '🚰 洗手台衝突:',
        secStates: '學生行為狀態即時分佈',
        stNormWalking: '正常行走中',
        stAvoiding: '避讓與減速互讓',
        stStateBlocked: '受到壅塞阻擋',
        stStateQueueing: '於設施排隊中',
        stStateServing: '回收與洗手作業中',
        secProgress: '期末專題階段進度',
        btnAnalytics: '量化分析儀表板',
        btnQuickExport: '匯出數據',
        secHeatmap: '7. 人流熱圖與動線軌跡',
        lblEnableHeatmap: '3D 行人人流熱圖',
        paramHmMode: '熱圖分析模式:',
        optHmDensity: '人流空間密度 (ped/m²)',
        optHmWaiting: '滯留與排隊等待秒數',
        optHmTraffic: '走道通行次數頻率',
        optHmConflict: '動線交會衝突熱區',
        paramHmOpacity: '透明度:',
        lblEnableFlow: '3D 行走軌跡動線',
        paramFlowFilter: '動線類型篩選:',
        optFlowAll: '全體學生軌跡',
        optFlowEntering: '進入餐廳動線 (藍色)',
        optFlowRa: '路線A：直接離場 (灰色)',
        optFlowRb: '路線B：回收餐盤 (綠色)',
        optFlowRc: '路線C：倒廚餘碗筷 (黃色)',
        optFlowSink: '路線D/E：洗手動線 (紫色)',
        paramFlowStudent: '選擇特定學生軌跡:',
        optFlowAllStudents: '-- 檢視所有篩選學生 --',
        btnClearPaths: '🧹 清除已記錄軌跡',
        btnHeatmap: '熱圖',
        btnFlow: '軌跡',
        btnToolbarDashboard: '分析',
        navOverview: '研究總覽',
        navSimulation: '即時模擬',
        navLayout: '場景編輯',
        navWorkStudy: '工作研究',
        navAnalytics: '量化分析',
        navBeforeAfter: '改善前後數據比較',
        navComparison: '方案比較',
        navSettings: '參數設定',
        navPres: '簡報展示',
        btnResetCam: '重設視角',
        btnToggleLabels: '設施標籤',
        paramStairMode: '樓梯選擇機制:',
        optStairFixed: '固定比例 (50/50)',
        optStairDynamic: '動態路徑與壅塞避讓 (考慮排隊與遲滯)',
        stairUsageLbl: '樓梯使用率 (左 / 右):',
        sec11ZoneTitle: '11 區域瓶頸監控排行',
        stNormWalking: '正常步行',
        stServing: '正在服務',
        stQueueing: '排隊中',
        stYielding: '禮讓避讓與繞道',
        stCongestion: '壅塞延誤 (人潮阻擋)',
        stNavError: '導航錯誤 (靜止待解)',
        stCompleted: '已離場完成'
      }
    };
  }

  /**
   * Switch Language (EN <-> ZH)
   */
  setLanguage(lang) {
    this.currentLang = lang;
    CONFIG.currentLang = lang;
    const dict = this.translations[lang] || this.translations.en;

    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    const setHtml = (id, html) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = html;
    };

    setText('ui-title', dict.title);
    setText('ui-subtitle', dict.subtitle);
    setText('ui-phase-badge', dict.phaseBadge);
    setText('ui-course-badge', dict.courseBadge);
    setText('lang-btn-text', dict.langBtn);
    setText('ui-disclaimer', dict.disclaimer);
    setText('ui-sim-time-label', dict.simTimeLabel);

    setText('ui-sec-scenarios', dict.secScenarios);
    setText('ui-tag-presets', dict.tagPresets);
    setText('ui-scen-a-title', dict.scenATitle);
    setText('ui-scen-a-desc', dict.scenADesc);
    setText('ui-scen-c-title', dict.scenCTitle);
    setText('ui-scen-c-desc', dict.scenCDesc);

    setText('ui-sec-flow', dict.secFlow);
    setText('ui-param-occupancy', dict.paramOccupancy);
    setText('ui-param-inflow-left', dict.paramInflowLeft);
    setText('ui-param-inflow-right', dict.paramInflowRight);
    setText('ui-param-outflow-dining', dict.paramOutflowDining);
    setText('ui-param-exit-ratio', dict.paramExitRatio);
    setText('ui-param-stair-mode', dict.paramStairMode);
    setText('ui-opt-stair-fixed', dict.optStairFixed);
    setText('ui-opt-stair-dynamic', dict.optStairDynamic);
    setText('ui-param-walk-speed', dict.paramWalkSpeed);
    setText('ui-param-speed-var', dict.paramSpeedVar);
    setText('ui-param-duration', dict.paramDuration);
    setText('ui-param-seed', dict.paramSeed);
    setText('ui-unit-ppm-1', dict.unitPpm);
    setText('ui-unit-ppm-2', dict.unitPpm);
    setText('ui-unit-ppm-3', dict.unitPpm);
    setText('ui-unit-mins', dict.unitMins);
    setText('ui-stair-usage-lbl', dict.stairUsageLbl);
    setText('ui-sec-11zone-title', dict.sec11ZoneTitle);
    setText('ui-st-norm-walking', dict.stNormWalking);
    setText('ui-st-serving', dict.stServing);
    setText('ui-st-queueing', dict.stQueueing);
    setText('ui-st-yielding', dict.stYielding);
    setText('ui-st-congestion', dict.stCongestion);
    setText('ui-st-nav-error', dict.stNavError);
    setText('ui-st-completed', dict.stCompleted);

    setText('ui-sec-routes', dict.secRoutes);
    setText('ui-route-a-desc', dict.routeADesc);
    setText('ui-route-b-desc', dict.routeBDesc);
    setText('ui-route-c-desc', dict.routeCDesc);
    setText('ui-route-d-desc', dict.routeDDesc);
    setText('ui-route-e-desc', dict.routeEDesc);

    setText('ui-sec-services', dict.secServices);
    setText('ui-th-facility', dict.thFacility);
    setText('ui-th-mean', dict.thMean);
    setText('ui-th-var', dict.thVar);
    setText('ui-th-cap', dict.thCap);
    setText('ui-st-trash', dict.stTrash);
    setText('ui-st-paper', dict.stPaper);
    setText('ui-st-plastic', dict.stPlastic);
    setText('ui-st-foodwaste', dict.stFoodwaste);
    setText('ui-st-tray', dict.stTray);
    setText('ui-st-smallbowl', dict.stSmallbowl);
    setText('ui-st-largebowl', dict.stLargebowl);
    setText('ui-st-chopsticks', dict.stChopsticks);
    setText('ui-st-spoons', dict.stSpoons);
    setText('ui-st-sink', dict.stSink);

    setText('ui-sec-layout', dict.secLayout);
    setText('ui-param-stair-l', dict.paramStairL);
    setText('ui-param-stair-r', dict.paramStairR);
    setText('ui-btn-reset-stairs', dict.btnResetStairs);
    setText('ui-param-sink-x', dict.paramSinkX);
    setText('ui-param-sink-z', dict.paramSinkZ);

    setText('ui-sec-storage', dict.secStorage);
    setText('ui-btn-save', dict.btnSave);
    setText('ui-btn-load', dict.btnLoad);
    setText('ui-btn-export', dict.btnExport);
    setText('ui-btn-import', dict.btnImport);
    setText('ui-btn-restore', dict.btnRestore);

    setText('ui-btn-start', dict.btnStart);
    setText('ui-btn-pause', dict.btnPause);
    setText('ui-btn-resume', dict.btnResume);
    setText('ui-btn-reset', dict.btnReset);

    const btnStop = document.getElementById('ui-btn-stop-spawn');
    if (btnStop) {
      btnStop.textContent = CONFIG.currentParameters.stopSpawning ? dict.btnResumeSpawn : dict.btnStopSpawn;
    }

    setText('ui-cam-overview', dict.camOverview);
    setText('ui-cam-top', dict.camTop);
    setText('ui-cam-left', dict.camLeft);
    setText('ui-cam-right', dict.camRight);
    setText('ui-cam-recycling', dict.camRecycling);
    setText('ui-cam-sink', dict.camSink);
    setText('ui-cam-dining', dict.camDining);
    setText('ui-btn-debug', dict.btnDebug);

    setHtml('ui-hint-controls', dict.hintControls);
    setHtml('ui-hint-step', dict.hintStep);

    setText('ui-sec-telemetry', dict.secTelemetry);
    setText('ui-metric-active', dict.metricActive);
    setText('ui-metric-entered-lbl', dict.metricEnteredLbl);
    setText('ui-metric-exited-lbl', dict.metricExitedLbl);
    setText('ui-m-avgwait', dict.mAvgWait);

    setText('ui-sec-spillback', dict.secSpillback);
    setText('ui-q-foodwaste', dict.qFoodwaste);
    setText('ui-q-sink', dict.qSink);
    setText('ui-q-return-conflicts', dict.qReturnConflicts);
    setText('ui-q-sink-conflicts', dict.qSinkConflicts);
    setText('ui-sub-return-conflicts-lbl', dict.subReturnConflicts);
    setText('ui-sub-sink-conflicts-lbl', dict.subSinkConflicts);

    setText('ui-sec-states', dict.secStates);
    setText('ui-st-norm-walking', dict.stNormWalking);
    setText('ui-st-avoiding', dict.stAvoiding);
    setText('ui-st-state-blocked', dict.stStateBlocked);
    setText('ui-st-state-queueing', dict.stStateQueueing);
    setText('ui-st-state-serving', dict.stStateServing);
    setText('ui-sec-progress', dict.secProgress);

    // Step 6 Heatmap & Flow Translations
    setText('ui-btn-analytics', dict.btnAnalytics);
    setText('ui-btn-quick-export', dict.btnQuickExport);
    setText('ui-sec-heatmap', dict.secHeatmap);
    setText('ui-lbl-enable-heatmap', dict.lblEnableHeatmap);
    setText('ui-param-hm-mode', dict.paramHmMode);
    setText('ui-opt-hm-density', dict.optHmDensity);
    setText('ui-opt-hm-waiting', dict.optHmWaiting);
    setText('ui-opt-hm-traffic', dict.optHmTraffic);
    setText('ui-opt-hm-conflict', dict.optHmConflict);
    setText('ui-param-hm-opacity', dict.paramHmOpacity);
    setText('ui-lbl-enable-flow', dict.lblEnableFlow);
    setText('ui-param-flow-filter', dict.paramFlowFilter);
    setText('ui-opt-flow-all', dict.optFlowAll);
    setText('ui-opt-flow-entering', dict.optFlowEntering);
    setText('ui-opt-flow-ra', dict.optFlowRa);
    setText('ui-opt-flow-rb', dict.optFlowRb);
    setText('ui-opt-flow-rc', dict.optFlowRc);
    setText('ui-opt-flow-sink', dict.optFlowSink);
    setText('ui-param-flow-student', dict.paramFlowStudent);
    setText('ui-opt-flow-all-students', dict.optFlowAllStudents);
    setText('ui-btn-clear-paths', dict.btnClearPaths);
    setText('ui-btn-heatmap', dict.btnHeatmap);
    setText('ui-btn-flow', dict.btnFlow);
    setText('ui-btn-toolbar-dashboard', dict.btnToolbarDashboard);

    // Step 7 Top Navigation Bar Translations
    setText('nav-btn-overview', dict.navOverview);
    setText('nav-btn-simulation', dict.navSimulation);
    setText('nav-btn-layout', dict.navLayout);
    setText('nav-btn-workstudy', dict.navWorkStudy);
    setText('nav-btn-analytics', dict.navAnalytics);
    setText('nav-opt-before-after', lang === 'zh' ? '📈 改善前後數據比較' : '📈 Before & After Comparison');
    setText('nav-btn-comparison', dict.navComparison);
    setText('nav-btn-settings', dict.navSettings);
    setText('nav-btn-pres', dict.navPres);
    if (window.app?.navigationManager?.onLanguageChange) {
      window.app.navigationManager.onLanguageChange(lang);
    }

    // Step 8 Toolbar Camera Reset & Labels
    setText('ui-btn-reset-cam', dict.btnResetCam);
    setText('ui-btn-toggle-labels', dict.btnToggleLabels);

    // Synchronize Presentation Mode Language
    if (this.presentationMode) {
      this.presentationMode.setLanguage(lang);
    }
  }

  /**
   * Initialize all Control Panel Event Listeners
   */
  initEventListeners() {
    // 1. Bilingual Switcher
    const btnLang = document.getElementById('btn-toggle-lang');
    if (btnLang) {
      btnLang.addEventListener('click', () => {
        const nextLang = this.currentLang === 'en' ? 'zh' : 'en';
        this.setLanguage(nextLang);
        if (window.app && window.app.labelSettingsManager) {
          window.app.labelSettingsManager.setLanguage(nextLang);
        }
      });
    }

    // 2. Step 9.3: Independent Collapsible Left & Right Sidebars with State Persistence & Smooth 3D Resize
    const PANEL_STATE_KEY = 'ntust_panel_state_v93';
    const sidebarLeft = document.getElementById('sidebar-left');
    const sidebarRight = document.getElementById('sidebar-right');
    const btnToggleLeft = document.getElementById('btn-toggle-left-panel');
    const btnToggleRight = document.getElementById('btn-toggle-right-panel');
    const leftArrow = document.getElementById('left-collapse-arrow');
    const rightArrow = document.getElementById('right-collapse-arrow');

    const savePanelState = () => {
      try {
        const prev = JSON.parse(localStorage.getItem(PANEL_STATE_KEY) || '{}');
        localStorage.setItem(PANEL_STATE_KEY, JSON.stringify({
          ...prev,
          leftCollapsed: sidebarLeft ? sidebarLeft.classList.contains('collapsed') : false,
          rightCollapsed: sidebarRight ? sidebarRight.classList.contains('collapsed') : false
        }));
      } catch {}
    };

    const syncPanelArrows = () => {
      if (leftArrow && sidebarLeft) {
        leftArrow.textContent = sidebarLeft.classList.contains('collapsed') ? '▶' : '◀';
      }
      if (rightArrow && sidebarRight) {
        rightArrow.textContent = sidebarRight.classList.contains('collapsed') ? '◀' : '▶';
      }
    };

    // Restore persisted panel state on load
    try {
      const saved = JSON.parse(localStorage.getItem(PANEL_STATE_KEY) || '{}');
      if (saved.leftCollapsed && sidebarLeft) sidebarLeft.classList.add('collapsed');
      if (saved.rightCollapsed && sidebarRight) sidebarRight.classList.add('collapsed');
      syncPanelArrows();
      if (saved.leftCollapsed || saved.rightCollapsed) {
        setTimeout(() => this.sceneManager && this.sceneManager.onResize(), 50);
      }
    } catch {}

    if (btnToggleLeft && sidebarLeft) {
      btnToggleLeft.addEventListener('click', () => {
        sidebarLeft.classList.toggle('collapsed');
        syncPanelArrows();
        savePanelState();
        if (this.sceneManager) this.sceneManager.smoothResizeDuringTransition(320);
      });
    }

    if (btnToggleRight && sidebarRight) {
      btnToggleRight.addEventListener('click', () => {
        sidebarRight.classList.toggle('collapsed');
        syncPanelArrows();
        savePanelState();
        if (this.sceneManager) this.sceneManager.smoothResizeDuringTransition(320);
      });
    }

    // 3. Scenario Switching Buttons (Step 9.5: ONLY Scenario A Off-Peak & Scenario C 12:10 Peak)
    const scenButtons = [
      { id: 'btn-scenario-offpeak', scenId: 'offPeak' },
      { id: 'btn-scenario-peak', scenId: 'peak1210' }
    ];

    scenButtons.forEach(({ id, scenId }) => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener('click', () => {
          if (this.studentManager.isRunning && this.studentManager.simTime > 5) {
            const confirmMsg = this.currentLang === 'zh'
              ? '切換情境將會重設目前的模擬並清空數據指標，是否繼續？'
              : 'Switching scenario will reset the current simulation and clear active metrics. Proceed?';
            if (!confirm(confirmMsg)) return;
          }

          this.applyScenario(scenId);
        });
      }
    });

    // 3.1 Sub-header Bar Layout Selector (Step 9.5: Top duplicate scenario dropdown removed)
    const selLayout = document.getElementById('select-active-layout');
    if (selLayout) {
      selLayout.addEventListener('change', (e) => {
        const layoutId = e.target.value;
        const mgr = this.layoutManager || (window.app && window.app.layoutManager);
        if (mgr) {
          mgr.switchLayout(layoutId);
        } else {
          console.error('[UIControls] LayoutManager instance not found!');
        }
      });
    }

    // Helper: Sync changes immediately to Settings Modal (Item 9 Two-Way Sync)
    const syncToSettings = () => {
      if (window.app && window.app.navigationManager && window.app.navigationManager.syncSettingsInputsFromConfig) {
        window.app.navigationManager.syncSettingsInputsFromConfig();
      }
    };

    // 4. Initial Seat Occupancy (Step 9.5 Editable Simulation Assumption) & Inflow/Outflow Sliders
    this.bindSlider('slider-initial-occupancy', 'val-initial-occupancy', (val) => {
      CONFIG.currentParameters.initialOccupancy = val / 100;
      const dinersEl = document.getElementById('val-initial-diners');
      if (dinersEl) dinersEl.textContent = Math.round(56 * (val / 100));
      syncToSettings();
    });

    this.bindSlider('slider-inflow-left', 'val-inflow-left', (val) => {
      CONFIG.currentParameters.inflowLeft = val;
      syncToSettings();
    });

    this.bindSlider('slider-inflow-right', 'val-inflow-right', (val) => {
      CONFIG.currentParameters.inflowRight = val;
      syncToSettings();
    });

    this.bindSlider('slider-outflow-dining', 'val-outflow-dining', (val) => {
      CONFIG.currentParameters.outflowDining = val;
      syncToSettings();
    });

    // Exit Stair Ratio Slider (Left vs Right)
    const sliderExit = document.getElementById('slider-exit-left');
    if (sliderExit) {
      sliderExit.addEventListener('input', (e) => {
        const leftVal = parseInt(e.target.value);
        const rightVal = 100 - leftVal;
        CONFIG.currentParameters.exitStairRatioLeft = leftVal;
        CONFIG.currentParameters.exitStairRatioRight = rightVal;
        const elL = document.getElementById('val-exit-left');
        const elR = document.getElementById('val-exit-right');
        if (elL) elL.textContent = leftVal;
        if (elR) elR.textContent = rightVal;
        syncToSettings();
      });
    }

    // Step 9.1 Stair Selection Mode Selector
    const selStairMode = document.getElementById('select-stair-mode');
    if (selStairMode) {
      selStairMode.value = CONFIG.currentParameters.stairSelectionMode || 'fixed';
      selStairMode.addEventListener('change', (e) => {
        CONFIG.currentParameters.stairSelectionMode = e.target.value;
      });
    }

    // Walking speed & speed variance
    this.bindSlider('slider-walk-speed', 'val-walk-speed', (val) => {
      CONFIG.currentParameters.avgWalkSpeed = val;
      syncToSettings();
    }, true);

    this.bindSlider('slider-speed-var', 'val-speed-var', (val) => {
      CONFIG.currentParameters.speedVariance = val / 100;
      syncToSettings();
    });

    this.bindSlider('slider-sim-duration', 'val-sim-duration', (val) => {
      CONFIG.currentParameters.simDuration = val;
      syncToSettings();
    });

    const selEndMode = document.getElementById('select-sim-end-mode');
    if (selEndMode) {
      selEndMode.addEventListener('change', (e) => {
        CONFIG.currentParameters.simulationEndMode = e.target.value;
      });
    }

    // Random Seed
    const numSeed = document.getElementById('num-random-seed');
    if (numSeed) {
      numSeed.addEventListener('change', (e) => {
        const val = parseInt(e.target.value) || 1210;
        CONFIG.currentParameters.randomSeed = val;
        this.studentManager.rng.setSeed(val);
        syncToSettings();
      });
    }

    const btnRandomize = document.getElementById('btn-randomize-seed');
    if (btnRandomize && numSeed) {
      btnRandomize.addEventListener('click', () => {
        const newSeed = Math.floor(Math.random() * 90000) + 1000;
        numSeed.value = newSeed;
        CONFIG.currentParameters.randomSeed = newSeed;
        this.studentManager.rng.setSeed(newSeed);
        syncToSettings();
      });
    }

    // 5. Route Weights Sliders
    ['a', 'b', 'c', 'd', 'e'].forEach(key => {
      const sliderId = `slider-weight-${key}`;
      const badgeId = `val-weight-${key}`;
      const routeKey = `route${key.toUpperCase()}`;
      this.bindSlider(sliderId, badgeId, (val) => {
        if (!CONFIG.currentParameters.routeWeights) CONFIG.currentParameters.routeWeights = {};
        CONFIG.currentParameters.routeWeights[routeKey] = val;
        this.updateRouteTotalBadge();
      });
    });

    // 6. Service Table Inputs
    const serviceKeys = ['trash', 'paper', 'plastic', 'foodWaste', 'tray', 'smallBowl', 'largeBowl', 'chopsticks', 'spoons', 'sink'];
    serviceKeys.forEach(k => {
      const meanInput = document.getElementById(`srv-mean-${k}`);
      if (meanInput) {
        meanInput.addEventListener('change', (e) => {
          if (!CONFIG.currentParameters.serviceTimes[k]) CONFIG.currentParameters.serviceTimes[k] = {};
          CONFIG.currentParameters.serviceTimes[k].mean = parseFloat(e.target.value) || 2.5;
        });
      }
      const varInput = document.getElementById(`srv-var-${k}`);
      if (varInput) {
        varInput.addEventListener('change', (e) => {
          if (!CONFIG.currentParameters.serviceTimes[k]) CONFIG.currentParameters.serviceTimes[k] = {};
          CONFIG.currentParameters.serviceTimes[k].variance = parseFloat(e.target.value) || 0.5;
        });
      }
    });

    // 7. Staircase Rotation Sliders (Left: 270°, Right: 90°)
    const sliderStairL = document.getElementById('slider-stair-left');
    if (sliderStairL) {
      sliderStairL.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        CONFIG.updateStairRotation('left', val);
        if (this.sceneManager.facilities) this.sceneManager.facilities.setStairRotation('left', val);
        const badge = document.getElementById('val-stair-left');
        if (badge) badge.textContent = val;
      });
    }

    const sliderStairR = document.getElementById('slider-stair-right');
    if (sliderStairR) {
      sliderStairR.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        CONFIG.updateStairRotation('right', val);
        if (this.sceneManager.facilities) this.sceneManager.facilities.setStairRotation('right', val);
        const badge = document.getElementById('val-stair-right');
        if (badge) badge.textContent = val;
      });
    }

    const btnResetStairs = document.getElementById('btn-reset-stairs');
    if (btnResetStairs) {
      btnResetStairs.addEventListener('click', () => {
        CONFIG.resetStairRotations();
        if (this.sceneManager.facilities) {
          this.sceneManager.facilities.setStairRotation('left', 270);
          this.sceneManager.facilities.setStairRotation('right', 90);
        }
        if (sliderStairL) sliderStairL.value = 270;
        if (sliderStairR) sliderStairR.value = 90;
        const bL = document.getElementById('val-stair-left');
        const bR = document.getElementById('val-stair-right');
        if (bL) bL.textContent = 270;
        if (bR) bR.textContent = 90;
      });
    }

    // Sink Position Sliders
    this.bindSlider('slider-sink-x', 'val-sink-x', (val) => {
      this.sceneManager.updateSinkPosition(val, CONFIG.sink.z);
    }, true);

    this.bindSlider('slider-sink-z', 'val-sink-z', (val) => {
      this.sceneManager.updateSinkPosition(CONFIG.sink.x, val);
    }, true);

    // 8. Simulation Playback Controls
    const btnStart = document.getElementById('btn-start-sim');
    if (btnStart) {
      btnStart.addEventListener('click', () => {
        this.studentManager.start();
        this.highlightActiveBtn(btnStart, '.sim-ctrl-btn');
      });
    }

    const btnPause = document.getElementById('btn-pause-sim');
    if (btnPause) {
      btnPause.addEventListener('click', () => {
        this.studentManager.pause();
        this.highlightActiveBtn(btnPause, '.sim-ctrl-btn');
      });
    }

    const btnResume = document.getElementById('btn-resume-sim');
    if (btnResume) {
      btnResume.addEventListener('click', () => {
        this.studentManager.resume();
        this.highlightActiveBtn(btnResume, '.sim-ctrl-btn');
      });
    }

    const btnReset = document.getElementById('btn-reset-sim');
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        this.studentManager.reset();
        if (btnStart) this.highlightActiveBtn(btnStart, '.sim-ctrl-btn');
      });
    }

    // Stop Spawning Toggle
    const btnStopSpawn = document.getElementById('btn-stop-spawning');
    if (btnStopSpawn) {
      btnStopSpawn.addEventListener('click', () => {
        CONFIG.currentParameters.stopSpawning = !CONFIG.currentParameters.stopSpawning;
        const stopped = CONFIG.currentParameters.stopSpawning;
        btnStopSpawn.classList.toggle('stopped', stopped);
        const label = document.getElementById('ui-btn-stop-spawn');
        if (label) {
          if (this.currentLang === 'zh') {
            label.textContent = stopped ? '恢復生成學生' : '停止生成學生';
          } else {
            label.textContent = stopped ? 'Resume Spawning' : 'Stop Spawning';
          }
        }
      });
    }

    // Speed Multiplier Buttons (0.5x, 1x, 2x, 5x, 10x)
    const speedButtons = document.querySelectorAll('.speed-btn');
    speedButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const speed = parseFloat(btn.dataset.speed) || 1.0;
        CONFIG.currentParameters.simSpeedMultiplier = speed;
        speedButtons.forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    // 9. Camera View Buttons
    const camViews = [
      { id: 'btn-view-overview', action: () => this.sceneManager.set3DOverview() },
      { id: 'btn-view-top', action: () => this.sceneManager.setTopView() },
      { id: 'btn-view-left-stair', action: () => this.sceneManager.setLeftStairView() },
      { id: 'btn-view-right-stair', action: () => this.sceneManager.setRightStairView() },
      { id: 'btn-view-recycling', action: () => this.sceneManager.setRecyclingView() },
      { id: 'btn-view-sink', action: () => this.sceneManager.setSinkView() },
      { id: 'btn-view-dining', action: () => this.sceneManager.setDiningView() }
    ];

    camViews.forEach(({ id, action }) => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener('click', () => {
          action();
          camViews.forEach(v => {
            const el = document.getElementById(v.id);
            if (el) el.classList.toggle('active', v.id === id);
          });
        });
      }
    });

    // Camera Reset Button (Centers strictly at (0, 0.2, 0))
    const btnResetCam = document.getElementById('btn-reset-cam');
    if (btnResetCam) {
      btnResetCam.addEventListener('click', () => {
        this.sceneManager.resetCamera();
        camViews.forEach(v => {
          const el = document.getElementById(v.id);
          if (el) el.classList.toggle('active', v.id === 'btn-view-overview');
        });
      });
    }

    // Facility Labels Toggle (delegates to Step 9.3 LabelSettingsManager if available)
    const btnToggleLabels = document.getElementById('btn-toggle-labels');
    if (btnToggleLabels) {
      btnToggleLabels.addEventListener('click', () => {
        let vis;
        if (window.app && window.app.labelSettingsManager) {
          vis = window.app.labelSettingsManager.toggleMasterVisible();
        } else {
          vis = this.sceneManager.facilities.toggleLabels();
        }
        btnToggleLabels.classList.toggle('active', vis);
        const presBtn = document.getElementById('pres-toggle-labels');
        if (presBtn) presBtn.classList.toggle('active', vis);
      });
    }

    // Transparent Walls Mode Toggle (Step 9.3)
    const btnTransparentWalls = document.getElementById('btn-toggle-transparent-walls');
    if (btnTransparentWalls) {
      btnTransparentWalls.addEventListener('click', () => {
        if (this.sceneManager) {
          this.sceneManager.setTransparentWalls(!this.sceneManager.transparentWallsMode);
        }
      });
    }

    // Free 3D Modeling Scene Editor Toggle (Step 9.2 / 9.3)
    const btnToggle3DEditor = document.getElementById('btn-toggle-3d-editor');
    if (btnToggle3DEditor) {
      btnToggle3DEditor.addEventListener('click', () => {
        if (window.app && window.app.layoutEditor) {
          if (window.app.layoutEditor.is3DEditMode) {
            window.app.layoutEditor.requestExit3DEditMode();
          } else {
            window.app.layoutEditor.enter3DEditMode();
            btnToggle3DEditor.classList.add('active');
          }
        }
      });
    }

    // Debug Mode Toggle
    const btnDebug = document.getElementById('btn-toggle-debug');
    if (btnDebug) {
      btnDebug.addEventListener('click', () => {
        const isDebug = this.studentManager.toggleDebugMode();
        btnDebug.classList.toggle('active', isDebug);
      });
    }

    // Fullscreen Toggle
    const btnFullscreen = document.getElementById('btn-fullscreen');
    if (btnFullscreen) {
      btnFullscreen.addEventListener('click', () => {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        } else if (document.exitFullscreen) {
          document.exitFullscreen();
        }
      });
    }

    // 10. LocalStorage and JSON File Management
    const btnSave = document.getElementById('btn-save-settings');
    if (btnSave) {
      btnSave.addEventListener('click', () => {
        try {
          localStorage.setItem('ntust_sim_parameters', JSON.stringify(CONFIG.currentParameters));
          alert(this.currentLang === 'zh' ? '設定已成功儲存至瀏覽器！' : 'Settings successfully saved to LocalStorage!');
        } catch (e) {
          alert('Save failed: ' + e.message);
        }
      });
    }

    const btnLoad = document.getElementById('btn-load-settings');
    if (btnLoad) {
      btnLoad.addEventListener('click', () => {
        try {
          const raw = localStorage.getItem('ntust_sim_parameters');
          if (!raw) {
            alert(this.currentLang === 'zh' ? '尚無儲存的設定檔！' : 'No saved settings found in LocalStorage!');
            return;
          }
          const loaded = JSON.parse(raw);
          Object.assign(CONFIG.currentParameters, loaded);
          this.syncUIFromConfig();
          this.studentManager.reset();
          alert(this.currentLang === 'zh' ? '已成功讀取設定！' : 'Settings successfully loaded from LocalStorage!');
        } catch (e) {
          alert('Load failed: ' + e.message);
        }
      });
    }

    const btnRestore = document.getElementById('btn-restore-defaults');
    if (btnRestore) {
      btnRestore.addEventListener('click', () => {
        CONFIG.applyScenario('peak1210');
        CONFIG.resetStairRotations();
        if (this.sceneManager.facilities) {
          this.sceneManager.facilities.setStairRotation('left', 270);
          this.sceneManager.facilities.setStairRotation('right', 90);
        }
        this.syncUIFromConfig();
        this.studentManager.reset();
        alert(this.currentLang === 'zh' ? '已恢復為預設參數！' : 'Restored to default scenario parameters!');
      });
    }

    const btnExport = document.getElementById('btn-export-json');
    if (btnExport) {
      btnExport.addEventListener('click', () => {
        const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(CONFIG.currentParameters, null, 2));
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute('href', dataStr);
        downloadAnchor.setAttribute('download', `ntust_pedestrian_config_${Date.now()}.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
      });
    }

    const btnTriggerImport = document.getElementById('btn-trigger-import');
    const fileImport = document.getElementById('file-import-json');
    if (btnTriggerImport && fileImport) {
      btnTriggerImport.addEventListener('click', () => fileImport.click());
      fileImport.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const imported = JSON.parse(event.target.result);
            Object.assign(CONFIG.currentParameters, imported);
            this.syncUIFromConfig();
            this.studentManager.reset();
            alert(this.currentLang === 'zh' ? 'JSON 設定檔已成功匯入！' : 'JSON settings file successfully imported!');
          } catch (err) {
            alert('JSON Parse Error: ' + err.message);
          }
        };
        reader.readAsText(file);
      });
    }

    // 11. Step 6 Analytics Dashboard Triggers
    const openAnalytics = () => {
      if (this.analyticsDashboard) {
        this.analyticsDashboard.open();
      }
    };
    const btnOpenAnalytics = document.getElementById('btn-open-analytics');
    if (btnOpenAnalytics) btnOpenAnalytics.addEventListener('click', openAnalytics);

    const btnToolbarAnalytics = document.getElementById('btn-toolbar-analytics');
    if (btnToolbarAnalytics) btnToolbarAnalytics.addEventListener('click', openAnalytics);

    const btnQuickExport = document.getElementById('btn-quick-export');
    if (btnQuickExport) {
      btnQuickExport.addEventListener('click', () => {
        if (this.analyticsDashboard) {
          this.analyticsDashboard.open();
          const tabBtn = document.querySelector('.an-tab-btn[data-tab="tab-export"]');
          if (tabBtn) tabBtn.click();
        }
      });
    }

    // 12. Step 6 Heatmap Controls
    const switchHm = document.getElementById('switch-heatmap');
    const btnToolHm = document.getElementById('btn-toggle-heatmap');
    if (switchHm) {
      switchHm.addEventListener('change', (e) => {
        if (this.heatmapManager) {
          this.heatmapManager.setVisible(e.target.checked);
          if (btnToolHm) btnToolHm.classList.toggle('active', e.target.checked);
        }
      });
    }
    if (btnToolHm) {
      btnToolHm.addEventListener('click', () => {
        if (this.heatmapManager) {
          const vis = this.heatmapManager.toggleVisible();
          btnToolHm.classList.toggle('active', vis);
          if (switchHm) switchHm.checked = vis;
        }
      });
    }

    const selHmMode = document.getElementById('select-heatmap-mode');
    if (selHmMode) {
      selHmMode.addEventListener('change', (e) => {
        if (this.heatmapManager) {
          this.heatmapManager.setMode(e.target.value);
        }
      });
    }

    this.bindSlider('slider-heatmap-opacity', 'val-hm-opacity', (val) => {
      if (this.heatmapManager) {
        this.heatmapManager.setOpacity(val / 100);
      }
    });

    // 13. Step 6 Flow Trajectory Controls
    const switchFlow = document.getElementById('switch-flow');
    const btnToolFlow = document.getElementById('btn-toggle-flow');
    if (switchFlow) {
      switchFlow.addEventListener('change', (e) => {
        if (this.flowDiagramManager) {
          this.flowDiagramManager.setVisible(e.target.checked);
          if (btnToolFlow) btnToolFlow.classList.toggle('active', e.target.checked);
          if (e.target.checked) this.updateStudentDropdown();
        }
      });
    }
    if (btnToolFlow) {
      btnToolFlow.addEventListener('click', () => {
        if (this.flowDiagramManager) {
          const vis = this.flowDiagramManager.toggleVisible();
          btnToolFlow.classList.toggle('active', vis);
          if (switchFlow) switchFlow.checked = vis;
          if (vis) this.updateStudentDropdown();
        }
      });
    }

    const selFlowFilter = document.getElementById('select-flow-filter');
    if (selFlowFilter) {
      selFlowFilter.addEventListener('change', (e) => {
        if (this.flowDiagramManager) {
          this.flowDiagramManager.setFilter(e.target.value);
        }
      });
    }

    const selFlowStudent = document.getElementById('select-flow-student');
    if (selFlowStudent) {
      selFlowStudent.addEventListener('focus', () => this.updateStudentDropdown());
      selFlowStudent.addEventListener('change', (e) => {
        if (this.flowDiagramManager) {
          this.flowDiagramManager.selectStudent(e.target.value ? parseInt(e.target.value) : null);
        }
      });
    }

    const btnClearPaths = document.getElementById('btn-clear-paths');
    if (btnClearPaths) {
      btnClearPaths.addEventListener('click', () => {
        if (this.flowDiagramManager) {
          this.flowDiagramManager.clear();
          this.updateStudentDropdown();
        }
      });
    }
  }

  updateStudentDropdown() {
    const sel = document.getElementById('select-flow-student');
    if (!sel || !this.studentManager || !this.studentManager.metricsCollector) return;
    const completed = this.studentManager.metricsCollector.completedStudents || [];
    const active = this.studentManager.students || [];
    const currentVal = sel.value;
    
    sel.innerHTML = '<option value="">-- View All Filtered Students --</option>';
    
    const allIds = new Set();
    completed.forEach(s => allIds.add(s.id));
    active.forEach(s => allIds.add(s.id));
    
    Array.from(allIds).sort((a,b) => a - b).forEach(id => {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = `Student #${id}`;
      if (currentVal && String(id) === currentVal) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  /**
   * Helper to bind slider input to value display badge and callback
   */
  bindSlider(sliderId, badgeId, callback, isFloat = false) {
    const slider = document.getElementById(sliderId);
    const badge = document.getElementById(badgeId);
    if (slider) {
      slider.addEventListener('input', (e) => {
        const val = isFloat ? parseFloat(e.target.value) : parseInt(e.target.value);
        if (badge) badge.textContent = val;
        if (callback) callback(val);
      });
    }
  }

  highlightActiveBtn(targetBtn, selector) {
    document.querySelectorAll(selector).forEach(btn => {
      btn.classList.toggle('active', btn === targetBtn);
    });
  }

  updateRouteTotalBadge() {
    const w = CONFIG.currentParameters.routeWeights || {};
    const sum = (w.routeA || 0) + (w.routeB || 0) + (w.routeC || 0) + (w.routeD || 0) + (w.routeE || 0);
    const badge = document.getElementById('ui-tag-total-routes');
    if (badge) {
      badge.textContent = `Total: ${sum}%`;
      badge.style.color = (sum === 100) ? '#166534' : '#b45309';
      badge.style.background = (sum === 100) ? '#dcfce7' : '#fef3c7';
    }
  }

  /**
   * Synchronize DOM input elements and badges with CONFIG.currentParameters (Two-Way Sync with Settings Modal)
   */
  syncUIFromConfig(opts = {}) {
    const cp = CONFIG.currentParameters;

    const setSlider = (id, val, badgeId) => {
      const slider = document.getElementById(id);
      if (slider) slider.value = val;
      const badge = document.getElementById(badgeId);
      if (badge) badge.textContent = val;
    };

    const occPct = Math.round((cp.initialOccupancy !== undefined ? cp.initialOccupancy : 0.85) * 100);
    setSlider('slider-initial-occupancy', occPct, 'val-initial-occupancy');
    const dinersEl = document.getElementById('val-initial-diners');
    if (dinersEl) dinersEl.textContent = Math.round(56 * (occPct / 100));

    setSlider('slider-inflow-left', cp.inflowLeft, 'val-inflow-left');
    setSlider('slider-inflow-right', cp.inflowRight, 'val-inflow-right');
    setSlider('slider-outflow-dining', cp.outflowDining, 'val-outflow-dining');

    const exitSlider = document.getElementById('slider-exit-left');
    if (exitSlider) exitSlider.value = cp.exitStairRatioLeft;
    const bL = document.getElementById('val-exit-left');
    const bR = document.getElementById('val-exit-right');
    if (bL) bL.textContent = cp.exitStairRatioLeft;
    if (bR) bR.textContent = cp.exitStairRatioRight;

    setSlider('slider-walk-speed', cp.avgWalkSpeed, 'val-walk-speed');
    setSlider('slider-speed-var', Math.round(cp.speedVariance * 100), 'val-speed-var');
    setSlider('slider-sim-duration', cp.simDuration, 'val-sim-duration');

    const selEndMode = document.getElementById('select-sim-end-mode');
    if (selEndMode) selEndMode.value = cp.simulationEndMode || 'fixed';

    const selStairMode = document.getElementById('select-stair-mode');
    if (selStairMode) selStairMode.value = cp.stairSelectionMode || 'fixed';

    const numSeed = document.getElementById('num-random-seed');
    if (numSeed) numSeed.value = cp.randomSeed;

    // Routes
    const rw = cp.routeWeights || {};
    setSlider('slider-weight-a', rw.routeA || 15, 'val-weight-a');
    setSlider('slider-weight-b', rw.routeB || 20, 'val-weight-b');
    setSlider('slider-weight-c', rw.routeC || 30, 'val-weight-c');
    setSlider('slider-weight-d', rw.routeD || 20, 'val-weight-d');
    setSlider('slider-weight-e', rw.routeE || 15, 'val-weight-e');
    this.updateRouteTotalBadge();

    // Service times
    const st = cp.serviceTimes || {};
    Object.keys(st).forEach(k => {
      const meanEl = document.getElementById(`srv-mean-${k}`);
      if (meanEl && st[k].mean !== undefined) meanEl.value = st[k].mean;
      const varEl = document.getElementById(`srv-var-${k}`);
      if (varEl && st[k].variance !== undefined) varEl.value = st[k].variance;
    });

    // Layout & Stairs
    const stairL = cp.layout && cp.layout.leftStairRotation !== undefined ? cp.layout.leftStairRotation : 270;
    const stairR = cp.layout && cp.layout.rightStairRotation !== undefined ? cp.layout.rightStairRotation : 90;
    setSlider('slider-stair-left', stairL, 'val-stair-left');
    setSlider('slider-stair-right', stairR, 'val-stair-right');

    const sinkX = cp.layout && cp.layout.sinkX !== undefined ? cp.layout.sinkX : CONFIG.sink.x;
    const sinkZ = cp.layout && cp.layout.sinkZ !== undefined ? cp.layout.sinkZ : CONFIG.sink.z;
    setSlider('slider-sink-x', sinkX, 'val-sink-x');
    setSlider('slider-sink-z', sinkZ, 'val-sink-z');

    // Scenarios buttons active state (Only A & C)
    ['offPeak', 'peak1210'].forEach(sid => {
      const btn = document.querySelector(`[data-scenario="${sid}"]`);
      if (btn) btn.classList.toggle('active', cp.activeScenario === sid);
    });

    // Two-Way Sync to Settings & Field Measurements Modal
    if (!opts.skipSettingsModal && window.app?.navigationManager?.syncSettingsInputsFromConfig) {
      window.app.navigationManager.syncSettingsInputsFromConfig();
    }
  }

  applyScenario(scenId) {
    CONFIG.applyScenario(scenId);
    this.syncUIFromConfig();
    this.studentManager.reset();
    if (this.studentManager.metricsCollector) {
      this.studentManager.metricsCollector.startNewRun(CONFIG.currentLayoutId || 'before', scenId);
    }
    const presScenSel = document.getElementById('pres-select-scenario');
    if (presScenSel && presScenSel.value !== scenId) presScenSel.value = scenId;

    ['btn-scenario-offpeak', 'btn-scenario-peak'].forEach(bid => {
      const el = document.getElementById(bid);
      if (el) el.classList.toggle('active', el.dataset.scenario === scenId);
    });
  }
}
