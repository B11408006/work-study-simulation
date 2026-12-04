/**
 * PresentationMode.js - Fullscreen Academic Presentation & Projection Mode
 * Step 7: Mode A (Live Sim), Mode B (Bottleneck Heatmap), Mode C (Flow Trajectory), Mode D (Before vs After)
 */

import { CONFIG } from '../config.js';

export class PresentationMode {
  constructor(sceneManager, studentManager, heatmapManager, flowDiagramManager) {
    this.sceneManager = sceneManager;
    this.studentManager = studentManager;
    this.heatmap = heatmapManager;
    this.flowDiagram = flowDiagramManager;

    this.isActive = false;
    this.currentMode = 'A'; // 'A', 'B', 'C', 'D'

    this.initDOM();
    this.bindEvents();
  }

  initDOM() {
    let overlay = document.getElementById('presentation-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'presentation-overlay';
      overlay.className = 'presentation-overlay';
      overlay.style.display = 'none';
      document.body.appendChild(overlay);
    }
    this.overlay = overlay;

    this.overlay.innerHTML = `
      <!-- Top Presentation Navigation Bar -->
      <div class="pres-top-bar">
        <div class="pres-brand">
          <span class="pres-logo">NTUST 臺科大</span>
          <div class="pres-titles">
            <span class="pres-title" id="pres-ui-title">Student Cafeteria No. 1 — Pedestrian Flow Optimization</span>
            <span class="pres-sub" id="pres-ui-sub">Work Study Final Project | Industrial Engineering & Management</span>
          </div>
        </div>

        <!-- Unified Mode Dropdown Selector -->
        <div class="pres-dropdown-group">
          <select id="pres-mode-dropdown" class="pres-header-select" title="選擇簡報模式 / Switch Presentation Mode">
            <option value="A" id="pres-opt-mode-a" selected>Mode A: Live Simulation (即時模擬)</option>
            <option value="B" id="pres-opt-mode-b">Mode B: Bottlenecks & Heatmap (瓶頸熱力圖)</option>
            <option value="C" id="pres-opt-mode-c">Mode C: Flow Trajectories (動線軌跡)</option>
            <option value="D" id="pres-opt-mode-d">Mode D: Before vs. After (前後方案比較)</option>
          </select>
        </div>

        <!-- 2 Layouts & 2 Scenarios in Presentation Bar (Step 9.5) -->
        <div class="pres-selectors-group">
          <div class="pres-select-pill">
            <span class="pill-icon">🏢</span>
            <select id="pres-select-layout" class="pres-header-select-sm" title="切換佈局方案">
              <option value="before" selected>Before — 現況配置 (Current Layout)</option>
              <option value="afterB">After B — 回收動線重組 (Reorganized Return Flow)</option>
            </select>
          </div>
          <div class="pres-select-pill">
            <span class="pill-icon">⏱️</span>
            <select id="pres-select-scenario" class="pres-header-select-sm" title="切換流量情境">
              <option value="offPeak">Scenario A — Off-Peak (離峰)</option>
              <option value="peak1210" selected>Scenario C — 12:10 Peak (尖峰)</option>
            </select>
          </div>
        </div>

        <!-- Right Presentation Controls -->
        <div class="pres-top-right">
          <button id="pres-btn-toggle-hud" class="btn-pres-action" title="收合 / 展開簡報數據面板 (Collapse/Expand HUD)">
            <span id="pres-ui-btn-hud">📊 HUD</span>
          </button>
          <button id="pres-btn-screenshot" class="btn-pres-action" title="Capture 3D Scene Screenshot PNG">
            <span id="pres-ui-btn-export">📸 PNG Export</span>
          </button>
          <button id="pres-btn-fullscreen" class="btn-pres-action" title="Toggle Fullscreen">
            <span id="pres-ui-btn-fs">⛶ Fullscreen</span>
          </button>
          <button id="pres-btn-exit" class="btn-pres-exit" title="Exit Presentation Mode (Esc)">
            <span id="pres-ui-btn-exit">✕ Exit (Esc)</span>
          </button>
        </div>
      </div>

      <!-- Projection-Ready HUD Telemetry Bar (Lightweight & Clean) -->
      <div class="pres-telemetry-hud">
        <div class="pres-hud-card">
          <div class="pres-hud-label" id="pres-ui-lbl-time">SIM TIME</div>
          <div class="pres-hud-value" id="pres-stat-time">00:00</div>
        </div>
        <div class="pres-hud-card">
          <div class="pres-hud-label" id="pres-ui-lbl-active">ACTIVE STUDENTS</div>
          <div class="pres-hud-value text-primary" id="pres-stat-active">0</div>
        </div>
        <div class="pres-hud-card">
          <div class="pres-hud-label" id="pres-ui-lbl-flow">ARRIVALS / EXITS</div>
          <div class="pres-hud-value"><span id="pres-stat-in">0</span> / <span id="pres-stat-out" class="text-success">0</span></div>
        </div>
        <div class="pres-hud-card">
          <div class="pres-hud-label" id="pres-ui-lbl-through">THROUGHPUT</div>
          <div class="pres-hud-value" id="pres-stat-throughput">0.0 <small>/min</small></div>
        </div>
        <div class="pres-hud-card">
          <div class="pres-hud-label" id="pres-ui-lbl-queue">MAX QUEUE (STATION 7 / SINK)</div>
          <div class="pres-hud-value text-danger" id="pres-stat-queue">0</div>
        </div>
        <div class="pres-hud-card">
          <div class="pres-hud-label" id="pres-ui-lbl-return-conflict">RETURN AREA CONFLICTS</div>
          <div class="pres-hud-value text-danger" id="pres-stat-return-conflicts">0</div>
        </div>
        <div class="pres-hud-card">
          <div class="pres-hud-label" id="pres-ui-lbl-sink-conflict">HANDWASHING AREA CONFLICTS</div>
          <div class="pres-hud-value text-danger" id="pres-stat-sink-conflicts">0</div>
        </div>
      </div>

      <!-- Floating Bottom-Left Presentation Toolbar with Collapsible Drawer -->
      <div class="pres-bottom-toolbar" id="pres-bottom-toolbar">
        <button id="pres-toggle-collapse" class="btn-pres-collapse" title="Collapse / Expand Toolbar">◀</button>
        <div class="pres-toolbar-content" id="pres-toolbar-content">
          <button id="pres-sim-start" class="btn-pres-tool btn-pres-start">▶ <span id="pres-ui-start">Start</span></button>
          <button id="pres-sim-pause" class="btn-pres-tool">⏸ <span id="pres-ui-pause">Pause</span></button>
          <button id="pres-sim-reset" class="btn-pres-tool">🔄 <span id="pres-ui-reset">Reset</span></button>

          <div class="pres-tool-divider"></div>

          <div class="pres-speed-group">
            <button class="pres-speed-btn" data-speed="1.0">1x</button>
            <button class="pres-speed-btn" data-speed="2.0">2x</button>
            <button class="pres-speed-btn" data-speed="5.0">5x</button>
            <button class="pres-speed-btn" data-speed="10.0">10x</button>
          </div>

          <div class="pres-tool-divider"></div>

          <button id="pres-cam-overview" class="btn-pres-tool active">📐 <span id="pres-ui-ov">Overview</span></button>
          <button id="pres-cam-top" class="btn-pres-tool">⬇️ <span id="pres-ui-top">Top-Down</span></button>
          <button id="pres-cam-recycle" class="btn-pres-tool">♻️ <span id="pres-ui-rec">Recycle</span></button>
          <button id="pres-cam-sink" class="btn-pres-tool">🚰 <span id="pres-ui-sink">Sink</span></button>

          <div class="pres-tool-divider"></div>

          <button id="pres-toggle-heatmap" class="btn-pres-tool">🔥 <span id="pres-ui-hm">Heatmap</span></button>
          <button id="pres-toggle-flow" class="btn-pres-tool">〰️ <span id="pres-ui-flow">Paths</span></button>
          <button id="pres-toggle-labels" class="btn-pres-tool active">🏷️ <span id="pres-ui-labels">Labels</span></button>
        </div>
      </div>
    `;
  }

  bindEvents() {
    // 1. Exit button, HUD collapse & ESC key
    const btnExit = document.getElementById('pres-btn-exit');
    if (btnExit) btnExit.addEventListener('click', () => this.exit());

    const btnHudToggle = document.getElementById('pres-btn-toggle-hud');
    const hudBar = this.overlay.querySelector('.pres-telemetry-hud');
    if (btnHudToggle && hudBar) {
      btnHudToggle.addEventListener('click', () => {
        hudBar.classList.toggle('collapsed');
        btnHudToggle.classList.toggle('active', !hudBar.classList.contains('collapsed'));
        if (this.sceneManager) this.sceneManager.smoothResizeDuringTransition(280);
      });
    }

    window.addEventListener('keydown', (e) => {
      if (this.isActive && e.key === 'Escape') {
        this.exit();
      }
    });

    // 2. Fullscreen toggle
    const btnFullscreen = document.getElementById('pres-btn-fullscreen');
    if (btnFullscreen) {
      btnFullscreen.addEventListener('click', () => {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        } else {
          document.exitFullscreen().catch(() => {});
        }
      });
    }

    // 3. Presentation Mode Dropdown
    const modeDropdown = document.getElementById('pres-mode-dropdown');
    if (modeDropdown) {
      modeDropdown.addEventListener('change', (e) => {
        this.setPresentationMode(e.target.value);
      });
    }

    // 4. Layout and Scenario Dropdowns in Presentation Bar
    const presLayoutSel = document.getElementById('pres-select-layout');
    if (presLayoutSel) {
      presLayoutSel.addEventListener('change', (e) => {
        const layoutId = e.target.value;
        const mgr = (window.app && window.app.layoutManager) || (this.studentManager && this.studentManager.layoutManager);
        if (mgr) {
          mgr.switchLayout(layoutId);
        } else {
          console.error('[PresentationMode] LayoutManager instance not found!');
        }
      });
    }

    const presScenSel = document.getElementById('pres-select-scenario');
    if (presScenSel) {
      presScenSel.addEventListener('change', (e) => {
        const scenKey = e.target.value;
        const controls = (window.app && window.app.controls) || (window.app && window.app.uiControls);
        if (controls) {
          controls.applyScenario(scenKey);
        }
      });
    }

    // 4. Playback controls
    const btnStart = document.getElementById('pres-sim-start');
    const btnPause = document.getElementById('pres-sim-pause');
    const btnReset = document.getElementById('pres-sim-reset');

    if (btnStart) btnStart.addEventListener('click', () => {
      this.studentManager.resumeSimulation();
      btnStart.classList.add('active');
      btnPause.classList.remove('active');
    });

    if (btnPause) btnPause.addEventListener('click', () => {
      this.studentManager.pauseSimulation();
      btnPause.classList.add('active');
      btnStart.classList.remove('active');
    });

    if (btnReset) btnReset.addEventListener('click', () => {
      this.studentManager.reset();
      btnStart.classList.add('active');
      btnPause.classList.remove('active');
    });

    // 5. Speed multipliers
    const speedBtns = this.overlay.querySelectorAll('.pres-speed-btn');
    speedBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        speedBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const spd = parseFloat(btn.dataset.speed);
        this.studentManager.setSpeedMultiplier(spd);
      });
    });

    // 6. Camera presets
    const bindCam = (id, viewName) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', () => {
        this.overlay.querySelectorAll('.pres-bottom-toolbar .btn-pres-tool').forEach(b => {
          if (b.id.startsWith('pres-cam-')) b.classList.remove('active');
        });
        el.classList.add('active');
        this.sceneManager.setCameraView(viewName);
      });
    };

    bindCam('pres-cam-overview', 'overview');
    bindCam('pres-cam-top', 'top');
    bindCam('pres-cam-recycle', 'recycling');
    bindCam('pres-cam-sink', 'sink');

    // 7. Heatmap & Flow Toggles
    const btnHm = document.getElementById('pres-toggle-heatmap');
    if (btnHm) {
      btnHm.addEventListener('click', () => {
        if (this.heatmap) {
          const vis = this.heatmap.toggleVisible();
          btnHm.classList.toggle('active', vis);
        }
      });
    }

    const btnFlow = document.getElementById('pres-toggle-flow');
    if (btnFlow) {
      btnFlow.addEventListener('click', () => {
        if (this.flowDiagram) {
          const vis = this.flowDiagram.toggleVisible();
          btnFlow.classList.toggle('active', vis);
        }
      });
    }

    // 8. Screenshot PNG Export
    const btnShot = document.getElementById('pres-btn-screenshot');
    if (btnShot) {
      btnShot.addEventListener('click', () => this.exportSceneScreenshotPNG());
    }

    // 9. Drawer Collapse / Expand
    const btnCollapse = document.getElementById('pres-toggle-collapse');
    const toolbar = document.getElementById('pres-bottom-toolbar');
    if (btnCollapse && toolbar) {
      btnCollapse.addEventListener('click', () => {
        toolbar.classList.toggle('collapsed');
        btnCollapse.textContent = toolbar.classList.contains('collapsed') ? '▶' : '◀';
      });
    }

    // 10. Facility Labels Toggle
    const btnLabels = document.getElementById('pres-toggle-labels');
    if (btnLabels) {
      btnLabels.addEventListener('click', () => {
        const vis = this.sceneManager.facilities.toggleLabels();
        btnLabels.classList.toggle('active', vis);
        const normBtn = document.getElementById('btn-toggle-labels');
        if (normBtn) normBtn.classList.toggle('active', vis);
      });
    }
  }

  setLanguage(lang = 'zh') {
    this.currentLang = lang;
    const dict = {
      zh: {
        title: '第一學生餐廳 — 人流動線模擬與最佳化',
        subtitle: '工作研究期末專題 | 工業管理系',
        modeA: '即時模擬',
        modeB: '壅塞與熱圖',
        modeC: '動線軌跡',
        modeD: '改善前後對照',
        exportPng: '📸 匯出 PNG',
        fullscreen: '⛶ 全螢幕',
        exit: '✕ 離開簡報 (Esc)',
        simTime: '模擬時間',
        activeStudents: '現有人數',
        arrivalsExits: '進入 / 離場',
        throughput: '流通量',
        maxQueue: '最高排隊人數',
        returnAreaConflicts: '回收區衝突次數',
        handwashingAreaConflicts: '洗手台衝突次數',
        start: '開始',
        pause: '暫停',
        reset: '重置',
        overview: '等角總覽',
        topDown: '頂部俯視',
        recycle: '回收區特寫',
        sink: '洗手台特寫',
        heatmap: '熱圖',
        paths: '軌跡',
        labels: '設施標籤',
        collapse: '◀ 收合',
        expand: '▶ 展開',
        modeDTitle: '⚖️ 模式 D：改善前後最佳化架構對照',
        modeDPending: '待實地觀測數據校正',
        modeDDesc: '目前展示為<strong>現況基準（Before Layout — Baseline）</strong>之量化模擬成果。依據學術研究規範，改善方案（After Layout）將在實地勘查數據（碼表觀測、動線錄影）校準後建立，本系統嚴格<strong>不使用虛構或預設之改善數據</strong>。',
        baseTime: '基準總時間',
        baseWait: '基準平均等待',
        baseThrough: '基準吞吐量',
        targetImprove: '預期改善幅度'
      },
      en: {
        title: 'Student Cafeteria No. 1 — Pedestrian Flow Optimization',
        subtitle: 'Work Study Final Project | Industrial Engineering & Management',
        modeA: 'Live Simulation',
        modeB: 'Bottlenecks & Heatmap',
        modeC: 'Flow Trajectories',
        modeD: 'Before vs. After',
        exportPng: '📸 PNG Export',
        fullscreen: '⛶ Fullscreen',
        exit: '✕ Exit (Esc)',
        simTime: 'SIM TIME',
        activeStudents: 'ACTIVE STUDENTS',
        arrivalsExits: 'ARRIVALS / EXITS',
        throughput: 'THROUGHPUT',
        maxQueue: 'MAX QUEUE LENGTH',
        returnAreaConflicts: 'RETURN AREA CONFLICTS',
        handwashingAreaConflicts: 'HANDWASHING AREA CONFLICTS',
        start: 'Start',
        pause: 'Pause',
        reset: 'Reset',
        overview: 'Overview',
        topDown: 'Top-Down',
        recycle: 'Recycle',
        sink: 'Sink',
        heatmap: 'Heatmap',
        paths: 'Paths',
        labels: 'Labels',
        collapse: '◀ Collapse',
        expand: '▶ Expand',
        modeDTitle: '⚖️ Mode D: Before vs. After Optimization Architecture',
        modeDPending: 'Pending Field Observation Calibration',
        modeDDesc: 'Currently displaying calibrated quantitative simulation results for the <strong>Before Layout (Baseline)</strong>. Following academic research principles, After Layout models are calibrated using field observation data (stopwatch & video recordings). This system strictly <strong>avoids fabricated or arbitrary improvement percentages</strong>.',
        baseTime: 'Baseline Total Time',
        baseWait: 'Baseline Avg Wait',
        baseThrough: 'Baseline Throughput',
        targetImprove: 'Target Improvement'
      }
    }[lang] || {};

    const setT = (id, text) => {
      const el = document.getElementById(id);
      if (el && text !== undefined) el.textContent = text;
    };
    const setH = (id, html) => {
      const el = document.getElementById(id);
      if (el && html !== undefined) el.innerHTML = html;
    };

    setT('pres-ui-title', dict.title);
    setT('pres-ui-sub', dict.subtitle);
    setT('pres-ui-mode-a', dict.modeA);
    setT('pres-ui-mode-b', dict.modeB);
    setT('pres-ui-mode-c', dict.modeC);
    setT('pres-ui-mode-d', dict.modeD);
    setT('pres-ui-btn-export', dict.exportPng);
    setT('pres-ui-btn-fs', dict.fullscreen);
    setT('pres-ui-btn-exit', dict.exit);

    setT('pres-ui-lbl-time', dict.simTime);
    setT('pres-ui-lbl-active', dict.activeStudents);
    setT('pres-ui-lbl-flow', dict.arrivalsExits);
    setT('pres-ui-lbl-through', dict.throughput);
    setT('pres-ui-lbl-queue', dict.maxQueue);
    setT('pres-ui-lbl-return-conflict', dict.returnAreaConflicts);
    setT('pres-ui-lbl-sink-conflict', dict.handwashingAreaConflicts);

    setT('pres-ui-start', dict.start);
    setT('pres-ui-pause', dict.pause);
    setT('pres-ui-reset', dict.reset);
    setT('pres-ui-ov', dict.overview);
    setT('pres-ui-top', dict.topDown);
    setT('pres-ui-rec', dict.recycle);
    setT('pres-ui-sink', dict.sink);
    setT('pres-ui-hm', dict.heatmap);
    setT('pres-ui-flow', dict.paths);
    setT('pres-ui-labels', dict.labels);

    // Update Mode Dropdown options
    setT('pres-opt-mode-a', dict.modeA);
    setT('pres-opt-mode-b', dict.modeB);
    setT('pres-opt-mode-c', dict.modeC);
    setT('pres-opt-mode-d', dict.modeD);
  }

  setPresentationMode(mode) {
    this.currentMode = mode;
    const modeDropdown = document.getElementById('pres-mode-dropdown');
    if (modeDropdown && modeDropdown.value !== mode) {
      modeDropdown.value = mode;
    }

    if (mode === 'A') {
      // Live Simulation
      if (this.heatmap) this.heatmap.setVisible(false);
      if (this.flowDiagram) this.flowDiagram.setVisible(false);
      document.getElementById('pres-toggle-heatmap')?.classList.remove('active');
      document.getElementById('pres-toggle-flow')?.classList.remove('active');
    } else if (mode === 'B') {
      // Bottleneck & Heatmap
      if (this.flowDiagram) this.flowDiagram.setVisible(false);
      document.getElementById('pres-toggle-flow')?.classList.remove('active');
      if (this.heatmap) {
        this.heatmap.setMode('waiting');
        this.heatmap.setVisible(true);
        document.getElementById('pres-toggle-heatmap')?.classList.add('active');
      }
    } else if (mode === 'C') {
      // Flow Trajectories
      if (this.heatmap) this.heatmap.setVisible(false);
      document.getElementById('pres-toggle-heatmap')?.classList.remove('active');
      if (this.flowDiagram) {
        this.flowDiagram.setFilter('all');
        this.flowDiagram.setVisible(true);
        document.getElementById('pres-toggle-flow')?.classList.add('active');
      }
    } else if (mode === 'D') {
      // Before vs After: switch directly to comprehensive Comparison view
      this.exit();
      if (window.app && window.app.navigationManager) {
        window.app.navigationManager.navigateTo('comparison');
      }
    }
  }

  updateHUD() {
    if (!this.isActive) return;

    const sm = this.studentManager;
    const mc = sm ? sm.metricsCollector : null;
    const kpi = mc ? mc.getKPIs() : {};

    const mins = Math.floor(sm.simTime / 60);
    const secs = Math.floor(sm.simTime % 60);
    const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    const setT = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setT('pres-stat-time', timeStr);
    setT('pres-stat-active', sm.students.length);
    setT('pres-stat-in', sm.metrics.totalEntered);
    setT('pres-stat-out', sm.metrics.totalExited);
    setT('pres-stat-throughput', kpi.throughput || '0.0');
    setT('pres-stat-queue', sm.metrics.maxQueueLength || 0);
    setT('pres-stat-return-conflicts', mc ? (mc.returnAreaConflicts || 0) : (sm.metrics.returnAreaConflicts || 0));
    setT('pres-stat-sink-conflicts', mc ? (mc.handwashingAreaConflicts || 0) : (sm.metrics.handwashingAreaConflicts || 0));
  }

  enter() {
    this.isActive = true;
    this.overlay.style.display = 'flex';
    document.body.classList.add('presentation-mode-active');
    this.setLanguage(CONFIG.currentLang || 'zh');
    this.setPresentationMode('A');

    // Immediate and settle-time camera recentering & resizing
    if (this.sceneManager) {
      this.sceneManager.recenterCamera();
    }
    requestAnimationFrame(() => {
      if (this.sceneManager) this.sceneManager.recenterCamera();
    });
    setTimeout(() => {
      if (this.sceneManager) {
        this.sceneManager.recenterCamera();
      }
      window.dispatchEvent(new Event('resize'));
    }, 100);

    // Request fullscreen automatically for professional projection
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }

  exit() {
    this.isActive = false;
    this.overlay.style.display = 'none';
    document.body.classList.remove('presentation-mode-active');

    const navDropdown = document.getElementById('main-nav-dropdown');
    if (navDropdown) {
      navDropdown.value = 'simulation';
    }
    if (window.app && window.app.navigationManager) {
      window.app.navigationManager.activeTab = 'simulation';
    }

    // Trigger canvas resize back to standard layout
    if (this.sceneManager) {
      this.sceneManager.recenterCamera();
    }
    requestAnimationFrame(() => {
      if (this.sceneManager) this.sceneManager.recenterCamera();
    });
    setTimeout(() => {
      if (this.sceneManager) {
        this.sceneManager.recenterCamera();
      }
      window.dispatchEvent(new Event('resize'));
    }, 100);

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }

  /**
   * Export high-resolution 3D canvas screenshot with academic watermark
   */
  exportSceneScreenshotPNG() {
    const canvas = this.sceneManager.renderer.domElement;
    if (!canvas) return;

    // Trigger one render so backbuffer is fresh
    this.sceneManager.render();

    // Create an offscreen canvas with academic watermark banner
    const outCanvas = document.createElement('canvas');
    outCanvas.width = canvas.width;
    outCanvas.height = canvas.height;
    const ctx = outCanvas.getContext('2d');

    // Draw 3D scene
    ctx.drawImage(canvas, 0, 0);

    // Watermark Header
    ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.fillRect(0, 0, outCanvas.width, 42);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('NTUST Cafeteria Pedestrian Simulation | Work Study Final Project', 16, 26);

    ctx.fillStyle = '#fde68a';
    ctx.font = '12px sans-serif';
    ctx.fillText(`Mode: ${this.currentMode} | Sim Time: ${this.studentManager.metrics.simTimeStr} | Random Seed: ${CONFIG.currentParameters.randomSeed} | Estimated Parameters`, outCanvas.width - 640, 26);

    const dataUrl = outCanvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `ntust_sim_presentation_${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}
