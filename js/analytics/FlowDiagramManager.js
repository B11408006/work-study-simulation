/**
 * FlowDiagramManager.js - 3D Pedestrian Flow Diagram & Trajectory Visualizer
 * Step 6: Actual Walking Paths, Student Type Filters, Individual Selection & Flow Analysis
 */

import * as THREE from 'three';

export class FlowDiagramManager {
  constructor(scene, metricsCollector) {
    this.scene = scene;
    this.metricsCollector = metricsCollector;

    // Visual Group for 3D Trajectory Lines
    this.group = new THREE.Group();
    this.group.visible = false;
    this.scene.add(this.group);

    this.isVisible = false;
    this.filterType = 'all'; // 'all', 'entering', 'routeA', 'routeB', 'routeC', 'handwashing'
    this.selectedStudentId = null;

    // Predefined Type Colors
    this.colors = {
      entering: 0x3b82f6,    // Blue (Type A)
      routeA: 0x64748b,      // Slate (Direct Leaving)
      routeB: 0x10b981,      // Green (Waste Disposal)
      routeC: 0xf59e0b,      // Amber (Tableware Return)
      handwashing: 0x8b5cf6  // Purple (Handwashing Routes D & E)
    };
  }

  setVisible(visible) {
    this.isVisible = visible;
    this.group.visible = visible;
    if (visible) this.rebuildVisuals();
  }

  toggleVisible() {
    this.setVisible(!this.isVisible);
    return this.isVisible;
  }

  setFilter(type) {
    this.filterType = type;
    this.selectedStudentId = null;
    if (this.isVisible) this.rebuildVisuals();
  }

  selectStudent(studentId) {
    this.selectedStudentId = studentId;
    if (this.isVisible) this.rebuildVisuals();
  }

  clear() {
    while (this.group.children.length > 0) {
      const child = this.group.children.pop();
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    }
  }

  /**
   * Rebuild all 3D trajectory line meshes according to current filter and selection
   */
  rebuildVisuals() {
    this.clear();
    if (!this.isVisible) return;

    // Combine completed and active records
    const allRecords = [
      ...this.metricsCollector.completedStudents,
      ...Array.from(this.metricsCollector.activeStudentsMap.values())
    ];

    allRecords.forEach(rec => {
      // 1. Check ID filter
      if (this.selectedStudentId && rec.id !== this.selectedStudentId) {
        return;
      }

      // 2. Check Type filter
      const category = this.categorizeStudent(rec);
      if (this.filterType !== 'all') {
        if (this.filterType === 'entering' && category !== 'entering') return;
        if (this.filterType === 'routeA' && category !== 'routeA') return;
        if (this.filterType === 'routeB' && category !== 'routeB') return;
        if (this.filterType === 'routeC' && category !== 'routeC') return;
        if (this.filterType === 'handwashing' && category !== 'handwashing') return;
      }

      // 3. Build 3D Line from actual recorded trajectory points
      const pts = rec.trajectory;
      if (!pts || pts.length < 2) return;

      const vecPoints = pts.map(p => new THREE.Vector3(p.x, 0.035, p.z));
      const lineGeo = new THREE.BufferGeometry().setFromPoints(vecPoints);

      const color = this.colors[category] || 0x64748b;
      const isSelected = this.selectedStudentId === rec.id;

      const lineMat = new THREE.LineBasicMaterial({
        color: isSelected ? 0xff0055 : color,
        linewidth: isSelected ? 3 : 1.5,
        transparent: true,
        opacity: isSelected ? 1.0 : (this.selectedStudentId ? 0.25 : 0.75)
      });

      const lineMesh = new THREE.Line(lineGeo, lineMat);
      this.group.add(lineMesh);

      // Add small start & end pins
      const startPinGeo = new THREE.SphereGeometry(isSelected ? 0.06 : 0.035, 8, 8);
      const startPinMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
      const startPin = new THREE.Mesh(startPinGeo, startPinMat);
      startPin.position.set(pts[0].x, 0.04, pts[0].z);
      this.group.add(startPin);

      if (rec.status === 'Completed') {
        const endPinGeo = new THREE.SphereGeometry(isSelected ? 0.06 : 0.035, 8, 8);
        const endPinMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
        const endPin = new THREE.Mesh(endPinGeo, endPinMat);
        const lastP = pts[pts.length - 1];
        endPin.position.set(lastP.x, 0.04, lastP.z);
        this.group.add(endPin);
      }
    });

    this.updateDropdownUI();
  }

  categorizeStudent(record) {
    const t = record.type;
    if (t === 'A') return 'entering';
    if (t === 'Route A' || t === 'B') return 'routeA';
    if (t === 'Route B' || t === 'C') return 'routeB';
    if (t === 'Route C' || t === 'D') return 'routeC';
    if (t === 'Route D' || t === 'Route E' || t === 'E') return 'handwashing';
    return 'routeA';
  }

  updateDropdownUI() {
    const sel = document.getElementById('flow-student-select');
    if (!sel) return;

    const currentVal = sel.value;
    sel.innerHTML = '<option value="">All Students (所有學生)</option>';

    const allRecords = [
      ...this.metricsCollector.completedStudents,
      ...Array.from(this.metricsCollector.activeStudentsMap.values())
    ];

    allRecords.slice(-40).forEach(rec => {
      const opt = document.createElement('option');
      opt.value = rec.id;
      opt.textContent = `${rec.id} (${rec.type}) - ${rec.status}`;
      sel.appendChild(opt);
    });

    sel.value = this.selectedStudentId || currentVal || '';
  }
}
