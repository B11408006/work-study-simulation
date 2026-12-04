/**
 * HeatmapManager.js - 3D Campus Pedestrian Heatmap Overlay
 * Step 6: 4 Heatmap Modes, 0.25m Spatial Grid, Dynamic Canvas Texture & Legend
 * 
 * Heatmap Modes:
 * 1. density: Pedestrian Density (avg ped / m2)
 * 2. waiting: Waiting & Queueing Duration (seconds)
 * 3. traffic: Traffic Passage Frequency (total passes)
 * 4. conflict: Conflict & Bottleneck Locations (count)
 */

import * as THREE from 'three';
import { CONFIG } from '../config.js';

export class HeatmapManager {
  constructor(scene, studentManager) {
    this.scene = scene;
    this.studentManager = studentManager;

    // Grid Specifications
    this.cellSize = 0.25; // 0.25m cell resolution as specified
    this.minX = -4.5;
    this.maxX = 4.5;
    this.minZ = -2.2;
    this.maxZ = 2.2;
    this.cols = Math.round((this.maxX - this.minX) / this.cellSize); // 36
    this.rows = Math.round((this.maxZ - this.minZ) / this.cellSize); // 18

    // Heatmap Modes: 'density', 'waiting', 'traffic', 'conflict'
    this.mode = 'density';
    this.isCumulative = true;
    this.isVisible = false;
    this.opacity = 0.65;

    // Internal Grid Data Structures
    this.grid = [];
    this.initGrid();

    // 3D Visual Mesh & Canvas Texture
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 256;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;

    // Heatmap Plane Mesh positioned just above floor (Y = 0.005)
    const planeW = this.maxX - this.minX; // 9.0m
    const planeD = this.maxZ - this.minZ; // 4.4m
    const geo = new THREE.PlaneGeometry(planeW, planeD);
    geo.rotateX(-Math.PI / 2);

    this.material = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      opacity: this.opacity,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.position.set((this.minX + this.maxX) / 2, 0.005, (this.minZ + this.maxZ) / 2);
    this.mesh.visible = this.isVisible;
    this.mesh.renderOrder = 2; // Render above floor, below character meshes
    this.scene.add(this.mesh);

    // Throttle canvas texture uploads
    this.lastRenderTime = 0;
  }

  initGrid() {
    this.grid = [];
    for (let r = 0; r < this.rows; r++) {
      const row = [];
      const z = this.minZ + (r + 0.5) * this.cellSize;
      for (let c = 0; c < this.cols; c++) {
        const x = this.minX + (c + 0.5) * this.cellSize;
        row.push({
          x: x,
          z: z,
          c: c,
          r: r,
          densityAccum: 0,
          currentCount: 0,
          waitingDuration: 0,
          trafficCount: 0,
          conflictCount: 0,
          sampleCount: 0
        });
      }
      this.grid.push(row);
    }
  }

  reset() {
    this.initGrid();
    this.clearCanvas();
  }

  clearCanvas() {
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.texture.needsUpdate = true;
    }
  }

  setMode(mode) {
    if (['density', 'waiting', 'traffic', 'conflict'].includes(mode)) {
      this.mode = mode;
      this.renderHeatmap();
      this.updateLegendUI();
    }
  }

  setVisible(visible) {
    this.isVisible = visible;
    if (this.mesh) this.mesh.visible = visible;
    if (visible) this.renderHeatmap();
  }

  toggleVisible() {
    this.setVisible(!this.isVisible);
    return this.isVisible;
  }

  setOpacity(val) {
    this.opacity = Math.max(0.05, Math.min(1.0, val));
    if (this.material) this.material.opacity = this.opacity;
  }

  setCumulative(isCumulative) {
    this.isCumulative = isCumulative;
    this.renderHeatmap();
  }

  /**
   * Called during fixed physics update (60 Hz) to sample pedestrian locations
   */
  sample(dt) {
    const students = this.studentManager.students;
    const simTime = this.studentManager.simTime;

    // Reset current active occupancy for real-time mode
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        this.grid[r][c].currentCount = 0;
      }
    }

    students.forEach(student => {
      const x = student.position.x;
      const z = student.position.z;

      const c = Math.floor((x - this.minX) / this.cellSize);
      const r = Math.floor((z - this.minZ) / this.cellSize);

      if (c >= 0 && c < this.cols && r >= 0 && r < this.rows) {
        const cell = this.grid[r][c];
        cell.currentCount++;
        cell.densityAccum += dt;
        cell.sampleCount++;

        // Waiting Heatmap: Queueing or Blocked
        if (student.behaviorState === 'Queueing' || student.behaviorState === 'Blocked') {
          cell.waitingDuration += dt;
        }

        // Traffic Heatmap: Moving through cell
        if (student.currentSpeed > 0.08) {
          // Increment if student entered a new cell
          if (student._lastCellC !== c || student._lastCellR !== r) {
            cell.trafficCount++;
            student._lastCellC = c;
            student._lastCellR = r;
          }
        }

        // Conflict Heatmap: Actively avoiding or blocked
        if (student.behaviorState === 'Avoiding' || student.behaviorState === 'Blocked') {
          cell.conflictCount += dt * 0.5;
        }
      }
    });

    // Re-render heatmap texture every 0.1s
    if (this.isVisible && simTime - this.lastRenderTime >= 0.1) {
      this.lastRenderTime = simTime;
      this.renderHeatmap();
    }
  }

  /**
   * Render continuous bilinear color gradient on 2D canvas
   */
  renderHeatmap() {
    if (!this.ctx) return;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const ctx = this.ctx;

    ctx.clearRect(0, 0, cw, ch);

    // 1. Calculate values for active mode and find peak for normalization
    let maxVal = 0.001;
    const cellValues = [];

    const simTime = Math.max(0.1, this.studentManager.simTime);
    const cellArea = this.cellSize * this.cellSize; // 0.0625 m2

    for (let r = 0; r < this.rows; r++) {
      const rowVals = [];
      for (let c = 0; c < this.cols; c++) {
        const cell = this.grid[r][c];
        let val = 0;

        if (this.mode === 'density') {
          val = this.isCumulative ? (cell.densityAccum / simTime / cellArea) : (cell.currentCount / cellArea);
        } else if (this.mode === 'waiting') {
          val = cell.waitingDuration;
        } else if (this.mode === 'traffic') {
          val = cell.trafficCount;
        } else if (this.mode === 'conflict') {
          val = cell.conflictCount;
        }

        rowVals.push(val);
        if (val > maxVal) maxVal = val;
      }
      cellValues.push(rowVals);
    }

    // 2. Draw smooth heat spots onto canvas
    const cellW = cw / this.cols;
    const cellH = ch / this.rows;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const val = cellValues[r][c];
        if (val <= 0.001) continue;

        const norm = Math.min(1.0, val / maxVal);
        const px = c * cellW + cellW / 2;
        const py = (this.rows - 1 - r) * cellH + cellH / 2; // Flip Z for Three.js texture coordinate

        const radius = Math.max(cellW, cellH) * (1.2 + norm * 0.8);
        const grad = ctx.createRadialGradient(px, py, 0, px, py, radius);

        const color = this.getHeatColor(norm);
        grad.addColorStop(0, color.start);
        grad.addColorStop(0.5, color.mid);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    this.texture.needsUpdate = true;
    this.currentPeak = maxVal;
    this.updateLegendUI();
  }

  /**
   * Color ramp: Blue (low) -> Cyan -> Green -> Yellow -> Red (peak)
   */
  getHeatColor(norm) {
    if (norm < 0.2) {
      return { start: 'rgba(59, 130, 246, 0.45)', mid: 'rgba(59, 130, 246, 0.15)' };
    } else if (norm < 0.4) {
      return { start: 'rgba(6, 182, 212, 0.65)', mid: 'rgba(6, 182, 212, 0.25)' };
    } else if (norm < 0.65) {
      return { start: 'rgba(34, 197, 94, 0.75)', mid: 'rgba(34, 197, 94, 0.3)' };
    } else if (norm < 0.85) {
      return { start: 'rgba(234, 179, 8, 0.85)', mid: 'rgba(234, 179, 8, 0.35)' };
    } else {
      return { start: 'rgba(239, 68, 68, 0.95)', mid: 'rgba(239, 68, 68, 0.45)' };
    }
  }

  /**
   * Update Floating Heatmap Legend UI
   */
  updateLegendUI() {
    const elLegend = document.getElementById('heatmap-legend-container');
    if (!elLegend) return;

    elLegend.style.display = this.isVisible ? 'flex' : 'none';

    const elTitle = document.getElementById('hm-legend-title');
    const elUnit = document.getElementById('hm-legend-unit');
    const elMin = document.getElementById('hm-legend-min');
    const elMax = document.getElementById('hm-legend-max');

    const titles = {
      density: 'Pedestrian Density (人流密度)',
      waiting: 'Waiting & Queue Time (等待時間)',
      traffic: 'Traffic Frequency (通行頻率)',
      conflict: 'Conflict Events (衝突位置)'
    };
    const units = {
      density: 'ped / m²',
      waiting: 'seconds',
      traffic: 'passes',
      conflict: 'events'
    };

    if (elTitle) elTitle.textContent = titles[this.mode] || 'Heatmap';
    if (elUnit) elUnit.textContent = units[this.mode] || '';
    if (elMin) elMin.textContent = '0';
    if (elMax) elMax.textContent = (this.currentPeak || 1).toFixed(1);
  }

  /**
   * Export all cell data for CSV generation (Section 7.4)
   */
  getGridData() {
    const cells = [];
    const simTime = Math.max(0.1, this.studentManager.simTime);
    const cellArea = this.cellSize * this.cellSize;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.grid[r][c];
        cells.push({
          x: cell.x,
          z: cell.z,
          size: this.cellSize,
          density: cell.densityAccum / simTime / cellArea,
          trafficCount: cell.trafficCount,
          waitingDuration: cell.waitingDuration,
          conflictCount: Math.round(cell.conflictCount)
        });
      }
    }
    return { cells, cellSize: this.cellSize, rows: this.rows, cols: this.cols };
  }
}
