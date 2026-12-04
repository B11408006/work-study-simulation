/**
 * WallManager.js - Free Editable 3D Wall System
 * Step 9.3:
 * - Independent Add / Select / Move / Rotate / Duplicate / Delete walls
 * - Exact numeric editing: Length (default 3.00m), Width/Thickness (0.15m), Height (2.80m),
 *   Position X/Y/Z, Rotation X/Y/Z, Color, Opacity, Visibility, Collision
 * - Interactive 3D drag resize handles (length endpoints, thickness sides, top height handle)
 * - Oriented Bounding Box (OBB) collision sync into CONFIG.wallObstacles
 * - Real-time obstruction warning if a wall blocks Entrance, Stairs, or Recycling Stations
 * - Visual-only Transparent Walls Mode (preserves full collision)
 */

import * as THREE from 'three';
import { CONFIG } from '../config.js';

export class WallManager {
  constructor(sceneManager) {
    this.sceneManager = sceneManager;
    this.scene = sceneManager.scene;

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'customWallsGroup';
    this.scene.add(this.rootGroup);

    this.walls = new Map(); // id -> wallData
    this.wallCounter = 0;
    this.transparentMode = false;

    // 3D Drag Resize Handles State
    this.handleGroup = new THREE.Group();
    this.handleGroup.name = 'wallResizeHandles';
    this.handleGroup.visible = false;
    this.scene.add(this.handleGroup);

    this.activeWallId = null;
    this.draggingHandle = null;
    this.dragPlane = new THREE.Plane();
    this.dragStartPoint = new THREE.Vector3();
    this.dragInitialState = null;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    // Callbacks wired by LayoutEditor
    this.onWallChanged = null;
    this.onDragStart = null;
    this.onDragEnd = null;

    this.initResizeHandles();
    this.bindHandlePointerEvents();

    CONFIG.wallObstacles = CONFIG.wallObstacles || [];
  }

  initResizeHandles() {
    const makeHandle = (role, color, radius = 0.11) => {
      const geo = role === 'height_top'
        ? new THREE.ConeGeometry(radius * 1.1, radius * 2.2, 12)
        : new THREE.SphereGeometry(radius, 14, 14);
      const mat = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.92 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 999;
      mesh.userData = { isWallResizeHandle: true, role };
      return mesh;
    };

    this.handles = {
      len_pos: makeHandle('len_pos', 0x06b6d4),    // Cyan: +Length endpoint
      len_neg: makeHandle('len_neg', 0x06b6d4),    // Cyan: -Length endpoint
      height_top: makeHandle('height_top', 0xf59e0b), // Amber: +Height top
      thick_pos: makeHandle('thick_pos', 0x10b981, 0.09), // Emerald: +Thickness
      thick_neg: makeHandle('thick_neg', 0x10b981, 0.09)  // Emerald: -Thickness
    };

    Object.values(this.handles).forEach(h => this.handleGroup.add(h));
  }

  createWallLabelTexture(name, dims) {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(6, 6, 308, 116, 16);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#64748b';
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 160, 48);

    ctx.fillStyle = '#475569';
    ctx.font = '600 22px sans-serif';
    ctx.fillText(dims, 160, 88);

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    return tex;
  }

  /**
   * Add a new editable Wall with default dimensions (3.00m L x 0.15m W x 2.80m H)
   */
  addWall(spec = {}) {
    this.wallCounter++;
    const id = spec.id || `wall-custom-${Date.now().toString(36)}-${this.wallCounter}`;
    const name = spec.name || `自訂牆面 ${this.wallCounter}`;

    const length = Math.max(0.20, Number(spec.length) || 3.00);
    const width = Math.max(0.05, Number(spec.width !== undefined ? spec.width : (spec.thickness || 0.15)));
    const height = Math.max(0.20, Number(spec.height) || 2.80);
    const x = spec.x !== undefined ? Number(spec.x) : 0.0;
    const y = spec.y !== undefined ? Number(spec.y) : 0.0;
    const z = spec.z !== undefined ? Number(spec.z) : 2.10;
    const rotX = Number(spec.rotX) || 0;
    const rotY = Number(spec.rotY !== undefined ? spec.rotY : (spec.rotationDeg || 0));
    const rotZ = Number(spec.rotZ) || 0;
    const color = spec.color || '#e2e8f0';
    const opacity = spec.opacity !== undefined ? Math.max(0.05, Math.min(1.0, Number(spec.opacity))) : 1.0;
    const visible = spec.visible !== undefined ? !!spec.visible : true;
    const collisionEnabled = spec.collisionEnabled !== undefined ? !!spec.collisionEnabled : true;
    const source = spec.source || 'User Custom';

    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.set(
      THREE.MathUtils.degToRad(rotX),
      THREE.MathUtils.degToRad(rotY),
      THREE.MathUtils.degToRad(rotZ)
    );
    group.visible = visible;
    group.userData = { isCustomWall: true, wallId: id, objectId: id };

    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: 0.55,
      metalness: 0.05,
      transparent: this.transparentMode || opacity < 1.0,
      opacity: this.transparentMode ? Math.min(opacity, 0.25) : opacity
    });

    const geo = new THREE.BoxGeometry(length, height, width);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = height / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { isCustomWall: true, wallId: id };
    group.add(mesh);

    // Subtle top trim line for architectural clarity
    const trimGeo = new THREE.BoxGeometry(length + 0.01, 0.03, width + 0.01);
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4 });
    const trimMesh = new THREE.Mesh(trimGeo, trimMat);
    trimMesh.position.y = height + 0.015;
    group.add(trimMesh);

    // Billboard label for this wall
    const lblTex = this.createWallLabelTexture(name, `${length.toFixed(2)}×${width.toFixed(2)}×${height.toFixed(2)}m`);
    const lblMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.24),
      new THREE.MeshBasicMaterial({ map: lblTex, transparent: true, side: THREE.DoubleSide })
    );
    const baseY = height + 0.28;
    lblMesh.position.set(0, baseY, 0);
    lblMesh.userData = { labelId: id, baseY };
    group.add(lblMesh);

    this.rootGroup.add(group);

    const wallObj = {
      id,
      name,
      length,
      width,
      height,
      x,
      y,
      z,
      rotX,
      rotY,
      rotZ,
      color,
      opacity,
      visible,
      collisionEnabled,
      source,
      group,
      mesh,
      trimMesh,
      material: mat,
      labelMesh: lblMesh
    };

    this.walls.set(id, wallObj);

    if (window.app && window.app.labelSettingsManager) {
      window.app.labelSettingsManager.registerLabel({
        id,
        category: 'walls',
        zhName: name,
        enName: name.replace('自訂牆面', 'Custom Wall'),
        mesh: lblMesh,
        defaultVisible: true
      });
      window.app.labelSettingsManager.applyAllLabels();
    }

    this.syncWallObstacles();
    this.checkObstructions();
    return wallObj;
  }

  getWall(id) {
    return this.walls.get(id) || null;
  }

  getAllWalls() {
    return Array.from(this.walls.values());
  }

  updateWall(id, patch = {}) {
    const w = this.walls.get(id);
    if (!w) return null;

    if (patch.name !== undefined) w.name = String(patch.name);
    if (patch.length !== undefined) w.length = Math.max(0.20, Math.min(25.0, Number(patch.length) || 0.20));
    if (patch.width !== undefined) w.width = Math.max(0.05, Math.min(3.0, Number(patch.width) || 0.05));
    if (patch.thickness !== undefined) w.width = Math.max(0.05, Math.min(3.0, Number(patch.thickness) || 0.05));
    if (patch.height !== undefined) w.height = Math.max(0.20, Math.min(8.0, Number(patch.height) || 0.20));
    if (patch.x !== undefined) w.x = Number(patch.x) || 0;
    if (patch.y !== undefined) w.y = Number(patch.y) || 0;
    if (patch.z !== undefined) w.z = Number(patch.z) || 0;
    if (patch.rotX !== undefined) w.rotX = Number(patch.rotX) || 0;
    if (patch.rotY !== undefined) w.rotY = Number(patch.rotY) || 0;
    if (patch.rotZ !== undefined) w.rotZ = Number(patch.rotZ) || 0;
    if (patch.color !== undefined) w.color = patch.color;
    if (patch.opacity !== undefined) w.opacity = Math.max(0.05, Math.min(1.0, Number(patch.opacity) || 1.0));
    if (patch.visible !== undefined) w.visible = !!patch.visible;
    if (patch.collisionEnabled !== undefined) w.collisionEnabled = !!patch.collisionEnabled;
    if (patch.source !== undefined) w.source = patch.source;

    // Sync Group Transform
    w.group.position.set(w.x, w.y, w.z);
    w.group.rotation.set(
      THREE.MathUtils.degToRad(w.rotX),
      THREE.MathUtils.degToRad(w.rotY),
      THREE.MathUtils.degToRad(w.rotZ)
    );
    w.group.scale.set(1, 1, 1);
    w.group.visible = w.visible;

    // Rebuild Box Geometry cleanly to exact meters
    if (w.mesh.geometry) w.mesh.geometry.dispose();
    w.mesh.geometry = new THREE.BoxGeometry(w.length, w.height, w.width);
    w.mesh.position.y = w.height / 2;

    if (w.trimMesh.geometry) w.trimMesh.geometry.dispose();
    w.trimMesh.geometry = new THREE.BoxGeometry(w.length + 0.01, 0.03, w.width + 0.01);
    w.trimMesh.position.y = w.height + 0.015;

    // Sync material color & opacity (respecting Transparent Walls Mode)
    w.material.color.set(w.color);
    const effOpacity = this.transparentMode ? Math.min(w.opacity, 0.25) : w.opacity;
    w.material.transparent = this.transparentMode || effOpacity < 1.0;
    w.material.opacity = effOpacity;
    w.material.needsUpdate = true;

    // Refresh wall label text & height
    if (w.labelMesh) {
      if (w.labelMesh.material.map) w.labelMesh.material.map.dispose();
      w.labelMesh.material.map = this.createWallLabelTexture(
        w.name,
        `${w.length.toFixed(2)}×${w.width.toFixed(2)}×${w.height.toFixed(2)}m`
      );
      w.labelMesh.material.needsUpdate = true;
      const newBaseY = w.height + 0.28;
      w.labelMesh.userData.baseY = newBaseY;
      const offset = window.app?.labelSettingsManager?.state?.heightOffset || 0;
      w.labelMesh.position.y = newBaseY + offset;
    }

    if (this.activeWallId === id) {
      this.positionResizeHandles(w);
    }

    this.syncWallObstacles();
    this.checkObstructions();
    return w;
  }

  /**
   * Sync wall data after TransformControls translate/rotate/scale finishes or ticks
   */
  syncFromGroupTransform(id) {
    const w = this.walls.get(id);
    if (!w) return;

    w.x = w.group.position.x;
    w.y = w.group.position.y;
    w.z = w.group.position.z;
    w.rotX = THREE.MathUtils.radToDeg(w.group.rotation.x);
    w.rotY = THREE.MathUtils.radToDeg(w.group.rotation.y);
    w.rotZ = THREE.MathUtils.radToDeg(w.group.rotation.z);

    // If user scaled the wall via TransformControls (R), bake scale into meters
    if (Math.abs(w.group.scale.x - 1) > 0.001 || Math.abs(w.group.scale.y - 1) > 0.001 || Math.abs(w.group.scale.z - 1) > 0.001) {
      w.length = Math.max(0.20, Math.min(25.0, w.length * w.group.scale.x));
      w.height = Math.max(0.20, Math.min(8.0, w.height * w.group.scale.y));
      w.width = Math.max(0.05, Math.min(3.0, w.width * w.group.scale.z));
      w.group.scale.set(1, 1, 1);
      this.updateWall(id, { length: w.length, height: w.height, width: w.width });
      return;
    }

    if (this.activeWallId === id) {
      this.positionResizeHandles(w);
    }
    this.syncWallObstacles();
    this.checkObstructions();
  }

  duplicateWall(id) {
    const src = this.walls.get(id);
    if (!src) return null;
    return this.addWall({
      name: `${src.name} (複製)`,
      length: src.length,
      width: src.width,
      height: src.height,
      x: src.x,
      y: src.y,
      z: src.z + 0.60,
      rotX: src.rotX,
      rotY: src.rotY,
      rotZ: src.rotZ,
      color: src.color,
      opacity: src.opacity,
      visible: src.visible,
      collisionEnabled: src.collisionEnabled,
      source: src.source
    });
  }

  deleteWall(id) {
    const w = this.walls.get(id);
    if (!w) return false;

    if (this.activeWallId === id) {
      this.detachResizeHandles();
    }

    this.rootGroup.remove(w.group);
    if (w.mesh.geometry) w.mesh.geometry.dispose();
    if (w.material) w.material.dispose();
    if (w.trimMesh?.geometry) w.trimMesh.geometry.dispose();
    if (w.labelMesh?.material?.map) w.labelMesh.material.map.dispose();

    this.walls.delete(id);

    if (window.app && window.app.labelSettingsManager) {
      window.app.labelSettingsManager.unregisterLabel(id);
    }

    this.syncWallObstacles();
    this.checkObstructions();
    return true;
  }

  clearAllWalls() {
    this.detachResizeHandles();
    Array.from(this.walls.keys()).forEach(id => this.deleteWall(id));
    this.wallCounter = 0;
  }

  exportWalls() {
    return this.getAllWalls().map(w => ({
      id: w.id,
      name: w.name,
      length: Number(w.length.toFixed(3)),
      width: Number(w.width.toFixed(3)),
      height: Number(w.height.toFixed(3)),
      x: Number(w.x.toFixed(3)),
      y: Number(w.y.toFixed(3)),
      z: Number(w.z.toFixed(3)),
      rotX: Number(w.rotX.toFixed(2)),
      rotY: Number(w.rotY.toFixed(2)),
      rotZ: Number(w.rotZ.toFixed(2)),
      color: w.color,
      opacity: Number(w.opacity.toFixed(2)),
      visible: w.visible,
      collisionEnabled: w.collisionEnabled,
      source: w.source
    }));
  }

  importWalls(wallsArray = []) {
    this.clearAllWalls();
    if (!Array.isArray(wallsArray)) return;
    wallsArray.forEach(spec => this.addWall(spec));
  }

  /**
   * Transparent Wall Display Mode (visual only — preserves 100% solid collision)
   */
  setTransparentMode(enabled) {
    this.transparentMode = !!enabled;
    this.walls.forEach(w => {
      const effOpacity = this.transparentMode ? Math.min(w.opacity, 0.25) : w.opacity;
      w.material.transparent = this.transparentMode || effOpacity < 1.0;
      w.material.opacity = effOpacity;
      w.material.needsUpdate = true;
    });
  }

  // -----------------------------------------------------------------
  // Interactive 3D Drag Resize Handles (Length, Thickness, Height)
  // -----------------------------------------------------------------

  attachResizeHandles(wallId) {
    const w = this.walls.get(wallId);
    if (!w) {
      this.detachResizeHandles();
      return;
    }
    this.activeWallId = wallId;
    this.handleGroup.visible = true;
    this.positionResizeHandles(w);
  }

  detachResizeHandles() {
    this.activeWallId = null;
    this.draggingHandle = null;
    this.handleGroup.visible = false;
  }

  positionResizeHandles(w) {
    if (!w) return;
    this.handleGroup.position.set(w.x, w.y, w.z);
    this.handleGroup.rotation.set(
      THREE.MathUtils.degToRad(w.rotX),
      THREE.MathUtils.degToRad(w.rotY),
      THREE.MathUtils.degToRad(w.rotZ)
    );
    this.handles.len_pos.position.set(w.length / 2 + 0.08, w.height / 2, 0);
    this.handles.len_neg.position.set(-w.length / 2 - 0.08, w.height / 2, 0);
    this.handles.height_top.position.set(0, w.height + 0.14, 0);
    this.handles.thick_pos.position.set(0, w.height / 2, w.width / 2 + 0.08);
    this.handles.thick_neg.position.set(0, w.height / 2, -w.width / 2 - 0.08);
  }

  bindHandlePointerEvents() {
    const dom = this.sceneManager.renderer.domElement;

    const getNDC = (e) => {
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    dom.addEventListener('pointerdown', (e) => {
      if (!this.handleGroup.visible || !this.activeWallId) return;
      getNDC(e);
      this.raycaster.setFromCamera(this.pointer, this.sceneManager.camera);
      const hits = this.raycaster.intersectObjects(Object.values(this.handles), false);
      if (hits.length === 0) return;

      const handleMesh = hits[0].object;
      const role = handleMesh.userData.role;
      const w = this.walls.get(this.activeWallId);
      if (!w) return;

      e.stopImmediatePropagation();
      this.draggingHandle = role;
      this.dragInitialState = {
        length: w.length,
        width: w.width,
        height: w.height,
        x: w.x,
        y: w.y,
        z: w.z,
        rotYRad: THREE.MathUtils.degToRad(w.rotY)
      };

      // Define mathematical drag plane
      const hitWorld = hits[0].point.clone();
      if (role === 'height_top') {
        const camDir = new THREE.Vector3();
        this.sceneManager.camera.getWorldDirection(camDir);
        camDir.y = 0;
        if (camDir.lengthSq() < 0.001) camDir.set(0, 0, 1);
        camDir.normalize();
        this.dragPlane.setFromNormalAndCoplanarPoint(camDir, hitWorld);
      } else {
        this.dragPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), hitWorld);
      }

      this.dragStartPoint.copy(hitWorld);

      if (this.sceneManager.controls) this.sceneManager.controls.enabled = false;
      if (this.onDragStart) this.onDragStart(w.id);
    }, true);

    window.addEventListener('pointermove', (e) => {
      if (!this.draggingHandle || !this.activeWallId) return;
      const w = this.walls.get(this.activeWallId);
      if (!w || !this.dragInitialState) return;

      getNDC(e);
      this.raycaster.setFromCamera(this.pointer, this.sceneManager.camera);
      const intersectPt = new THREE.Vector3();
      if (!this.raycaster.ray.intersectPlane(this.dragPlane, intersectPt)) return;

      const deltaWorld = intersectPt.clone().sub(this.dragStartPoint);
      const init = this.dragInitialState;
      const cosR = Math.cos(init.rotYRad);
      const sinR = Math.sin(init.rotYRad);

      // Local X axis of rotated wall (Three.js rotation.y): (cosR, 0, -sinR)
      // Local Z axis of rotated wall: (sinR, 0, cosR)
      const deltaLocalX = deltaWorld.x * cosR - deltaWorld.z * sinR;
      const deltaLocalZ = deltaWorld.x * sinR + deltaWorld.z * cosR;

      if (this.draggingHandle === 'len_pos') {
        const newLen = Math.max(0.30, Math.min(20.0, init.length + deltaLocalX));
        const shift = (newLen - init.length) / 2;
        this.updateWall(w.id, {
          length: newLen,
          x: init.x + shift * cosR,
          z: init.z - shift * sinR
        });
      } else if (this.draggingHandle === 'len_neg') {
        const newLen = Math.max(0.30, Math.min(20.0, init.length - deltaLocalX));
        const shift = -(newLen - init.length) / 2;
        this.updateWall(w.id, {
          length: newLen,
          x: init.x + shift * cosR,
          z: init.z - shift * sinR
        });
      } else if (this.draggingHandle === 'height_top') {
        const newH = Math.max(0.30, Math.min(8.0, init.height + deltaWorld.y));
        this.updateWall(w.id, { height: newH });
      } else if (this.draggingHandle === 'thick_pos') {
        const newW = Math.max(0.05, Math.min(3.0, init.width + deltaLocalZ * 2));
        this.updateWall(w.id, { width: newW });
      } else if (this.draggingHandle === 'thick_neg') {
        const newW = Math.max(0.05, Math.min(3.0, init.width - deltaLocalZ * 2));
        this.updateWall(w.id, { width: newW });
      }

      if (this.onWallChanged) this.onWallChanged(w);
    });

    window.addEventListener('pointerup', () => {
      if (!this.draggingHandle) return;
      const wallId = this.activeWallId;
      this.draggingHandle = null;
      this.dragInitialState = null;
      if (this.sceneManager.controls) this.sceneManager.controls.enabled = true;
      if (this.onDragEnd) this.onDragEnd(wallId);
    });
  }

  // -----------------------------------------------------------------
  // OBB Collision Sync & Obstruction Validation
  // -----------------------------------------------------------------

  syncWallObstacles() {
    const list = [];
    this.walls.forEach(w => {
      if (!w.collisionEnabled) return;
      const rad = THREE.MathUtils.degToRad(w.rotY);
      list.push({
        id: w.id,
        name: w.name,
        type: 'custom_wall',
        cx: w.x,
        cz: w.z,
        halfL: w.length / 2,
        halfT: w.width / 2,
        rotYRad: rad,
        cosR: Math.cos(rad),
        sinR: Math.sin(rad),
        enabled: true
      });
    });
    CONFIG.wallObstacles = list;
  }

  /**
   * Test whether point (px, pz) with clearance radius intersects wall OBB
   */
  static pointHitsWallOBB(obb, px, pz, r = 0.26) {
    const dx = px - obb.cx;
    const dz = pz - obb.cz;
    // Transform world delta into wall local space (inverse of rotation.y)
    const lx = dx * obb.cosR - dz * obb.sinR;
    const lz = dx * obb.sinR + dz * obb.cosR;
    return Math.abs(lx) < (obb.halfL + r) && Math.abs(lz) < (obb.halfT + r);
  }

  /**
   * Check whether any custom wall blocks Entrance, Stairs, or Recycling Facilities
   */
  checkObstructions() {
    const warnings = [];
    const obbs = CONFIG.wallObstacles || [];

    const checkPoints = [
      { label: '餐廳主出入口 (Entrance)', x: CONFIG.entrance?.x || 0, z: CONFIG.entrance?.z || 1.12, r: 0.75 },
      { label: '洗手台 (Sink)', x: CONFIG.sink?.userStandX || 2.65, z: CONFIG.sink?.userStandZ || 0.97, r: 0.35 }
    ];

    ['left', 'right'].forEach(side => {
      const ep = CONFIG.getStairEndpoints(side);
      if (ep?.ascendingNodes?.entry) {
        checkPoints.push({
          label: side === 'left' ? '左側樓梯入口 (Left Stair)' : '右側樓梯入口 (Right Stair)',
          x: ep.ascendingNodes.entry.x,
          z: ep.ascendingNodes.entry.z,
          r: 0.55
        });
      }
    });

    (CONFIG.recyclingStations || []).forEach(st => {
      checkPoints.push({
        label: `回收站 #${st.id} (${st.name})`,
        x: st.x,
        z: (st.z || -1.16) + 0.42,
        r: 0.30
      });
    });

    obbs.forEach(obb => {
      checkPoints.forEach(cp => {
        if (WallManager.pointHitsWallOBB(obb, cp.x, cp.z, cp.r)) {
          warnings.push(`${obb.name} 阻擋了 ${cp.label}`);
        }
      });
    });

    this.renderObstructionWarning(warnings);
    return warnings;
  }

  renderObstructionWarning(warnings) {
    let banner = document.getElementById('wall-obstruction-warning');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'wall-obstruction-warning';
      banner.className = 'wall-warning-banner';
      document.body.appendChild(banner);
    }

    if (warnings.length === 0) {
      banner.style.display = 'none';
      return;
    }

    const preview = warnings.slice(0, 3).join('、') + (warnings.length > 3 ? ` 等共 ${warnings.length} 處` : '');
    banner.innerHTML = `<span>⚠️ 牆面動線警告：${preview}（模擬仍可安全執行，但建議調整牆面位置）</span>`;
    banner.style.display = 'flex';
  }
}
