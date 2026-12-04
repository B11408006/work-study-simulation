/**
 * main.js - Application entry point
 * Orchestrates SceneManager, StudentManager, and UIControls
 */

import * as THREE from 'three';
import { SceneManager } from './scene/SceneManager.js';
import { StudentManager } from './characters/StudentManager.js';
import { UIControls } from './ui/Controls.js';
import { CONFIG } from './config.js';
import { HeatmapManager } from './analytics/HeatmapManager.js';
import { FlowDiagramManager } from './analytics/FlowDiagramManager.js';
import { AnalyticsDashboard } from './analytics/AnalyticsDashboard.js';
import { LayoutManager } from './scene/LayoutManager.js';
import { ComparisonManager } from './analytics/ComparisonManager.js';
import { BatchSimulationEngine } from './analytics/BatchSimulation.js';
import { FieldObservationManager } from './analytics/FieldObservationManager.js';
import { PresentationMode } from './ui/PresentationMode.js';
import { NavigationManager } from './ui/NavigationManager.js';
import { LayoutEditor } from './scene/LayoutEditor.js';
import { WorkStudyResearch } from './analytics/WorkStudyResearch.js';
import { LabelSettingsManager } from './ui/LabelSettingsManager.js';

class App {
  constructor() {
    window.app = this;
    this.container = document.getElementById('canvas-container');
    this.clock = new THREE.Clock();
    this.sceneManager = null;
    this.studentManager = null;
    this.uiControls = null;
    this.heatmapManager = null;
    this.flowDiagramManager = null;
    this.analyticsDashboard = null;
    this.layoutManager = null;
    this.comparisonManager = null;
    this.batchSimulation = null;
    this.fieldObservation = null;
    this.presentationMode = null;
    this.navigationManager = null;
    this.lastDashboardUpdate = 0;

    this.init();
  }

  async init() {
    console.log('Initializing NTUST Cafeteria Pedestrian Simulation...');
    console.log('Project:', CONFIG.meta.title);

    try {
      // 1. Setup Three.js scene & facilities
      this.sceneManager = new SceneManager(this.container);

      // 1.5 Step 9.3: Setup Global Per-Object Label Settings Manager
      this.labelSettingsManager = new LabelSettingsManager(this.sceneManager);
      this.sceneManager.labelSettingsManager = this.labelSettingsManager;

      // 2. Setup Student Manager & load 3D character assets
      this.studentManager = new StudentManager(this.sceneManager.scene);
      this.studentManager.diningTableManager = this.sceneManager.diningTableManager;
      await this.studentManager.loadAssets();
      this.studentManager.initSimulation();

      // 3. Setup Step 6 Heatmap, Flow Diagram & Analytics Engines
      this.heatmapManager = new HeatmapManager(this.sceneManager.scene, this.studentManager);
      this.studentManager.heatmapManager = this.heatmapManager;

      this.flowDiagramManager = new FlowDiagramManager(
        this.sceneManager.scene,
        this.studentManager.metricsCollector
      );

      this.analyticsDashboard = new AnalyticsDashboard(
        this.studentManager.metricsCollector,
        this.heatmapManager,
        this.flowDiagramManager
      );

      // 4. Setup Presentation, Layout, Work Study & Comparison Engines
      this.layoutManager = new LayoutManager(this.sceneManager, this.studentManager);
      this.studentManager.layoutManager = this.layoutManager;
      this.comparisonManager = new ComparisonManager(this.studentManager.metricsCollector, this.layoutManager);
      this.batchSimulation = new BatchSimulationEngine(this.studentManager);
      this.fieldObservation = new FieldObservationManager();
      this.layoutEditor = new LayoutEditor(this.sceneManager, this.studentManager, this.layoutManager);
      this.workStudyResearch = new WorkStudyResearch(this.sceneManager, this.studentManager, this.layoutManager);

      this.presentationMode = new PresentationMode(
        this.sceneManager,
        this.studentManager,
        this.heatmapManager,
        this.flowDiagramManager
      );

      this.navigationManager = new NavigationManager(
        this,
        this.layoutManager,
        this.comparisonManager,
        this.batchSimulation,
        this.fieldObservation,
        this.analyticsDashboard,
        this.presentationMode,
        this.layoutEditor,
        this.workStudyResearch
      );

      // 5. Setup UI Controls
      this.uiControls = new UIControls(
        this.sceneManager,
        this.studentManager,
        this.heatmapManager,
        this.flowDiagramManager,
        this.analyticsDashboard,
        this.presentationMode,
        this.layoutManager
      );
      this.uiControls.presentationMode = this.presentationMode;
      this.controls = this.uiControls;

      // 6. Start Render & Animation Loop
      this.animate();
    } catch (err) {
      console.error('Fatal initialization error:', err);
      if (this.container) {
        this.container.innerHTML = `
          <div style="padding: 30px; color: #b91c1c; background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; margin: 20px;">
            <h3 style="margin-bottom: 8px;">3D 場景載入發生錯誤 (WebGL / Scene Error)</h3>
            <p style="font-size: 0.9rem; color: #4b5563;">${err.message || err}</p>
            <p style="font-size: 0.8rem; color: #6b7280; margin-top: 8px;">請確認瀏覽器支援 WebGL 硬體加速，並使用 Chrome 或 Edge 瀏覽器開啟。</p>
          </div>
        `;
      }
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const delta = Math.min(this.clock.getDelta(), 0.1); // Cap delta to avoid large jump on tab focus

    // Update characters & animations
    if (this.studentManager) {
      this.studentManager.update(delta);
    }

    // Update Step 6 live analytics dashboard if open (throttled to 500ms)
    if (this.analyticsDashboard && this.analyticsDashboard.isOpen) {
      const now = performance.now();
      if (now - this.lastDashboardUpdate > 500) {
        this.lastDashboardUpdate = now;
        this.analyticsDashboard.updateDashboard();
      }
    }

    // Update Step 7 Presentation Mode HUD
    if (this.presentationMode && this.presentationMode.isActive) {
      this.presentationMode.updateHUD();
    }

    // Render 3D Scene
    if (this.sceneManager) {
      this.sceneManager.render();
    }
  }
}

// Start application after DOM loaded
window.addEventListener('DOMContentLoaded', () => {
  new App();
});
