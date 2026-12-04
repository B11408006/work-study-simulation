/**
 * LayoutManager.js - Cafeteria Spatial Layout & Alternative Configuration Manager
 * Step 7: Before vs. After Optimization Architecture
 * 
 * Rules:
 * 1. "Before Layout" is strictly preserved as the baseline and CANNOT be overwritten.
 * 2. Allows duplication, creation, editing and switching of alternative layout schemes (After A, B, C).
 * 3. Each layout preserves independent spatial dimensions, stair rotations, sink positions and waypoints.
 */

import * as THREE from 'three';
import { CONFIG } from '../config.js';

// Step 9.8: Exact read-only fallback snapshot of saved project "新方案1" (proj_1192b74cfd.json)
// Never overwrites the saved project file; live GET /api/projects/proj_1192b74cfd overrides this cache on startup.
const NEW_SCHEME_1_FALLBACK = {
  id: 'proj_1192b74cfd',
  name: '新方案1',
  stairs: {
    left: { centerX: -6.25, centerZ: 0, rotationDeg: 270, width: 2.4, depth: 6.3, height: 2.89, topLandingDepth: 1.0, flight1Steps: 5, flight2Steps: 12, stepDepth: 0.3, stepRise: 0.17, landingLength: 1.2, landingHeight: 0.85 },
    right: { centerX: 6.25, centerZ: 0, rotationDeg: 90, width: 2.4, depth: 6.3, height: 2.89, topLandingDepth: 1.0, flight1Steps: 5, flight2Steps: 12, stepDepth: 0.3, stepRise: 0.17, landingLength: 1.2, landingHeight: 0.85 }
  },
  entrance: { x: -0.014, y: 0, z: 1.097, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true },
  tables: {
    'table-T01': { x: -2.298, y: 0, z: 5.061, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true },
    'table-T02': { x: -2.35, y: 0, z: 7.7, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true },
    'table-T03': { x: -2.35, y: 0, z: 9.8, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true },
    'table-T04': { x: -4.741, y: 0, z: 5.188, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true },
    'table-T05': { x: -4.75, y: 0, z: 7.7, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true },
    'table-T06': { x: -4.75, y: 0, z: 9.8, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true },
    'table-T07': { x: 2.306, y: 0, z: 5.079, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true },
    'table-T08': { x: 2.35, y: 0, z: 7.7, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true },
    'table-T09': { x: 2.35, y: 0, z: 9.8, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true },
    'table-T10': { x: 4.754, y: 0, z: 5.076, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true },
    'table-T11': { x: 4.75, y: 0, z: 7.7, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true },
    'table-T12': { x: 4.75, y: 0, z: 9.8, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true }
  },
  pillars: {
    'pillar-P01': { x: -5.4, y: 0, z: 4.5, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true },
    'pillar-P02': { x: 5.4, y: 0, z: 4.5, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true },
    'pillar-P03': { x: -5.4, y: 0, z: 8.5, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true },
    'pillar-P04': { x: 5.4, y: 0, z: 8.5, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true }
  },
  partitions: {
    'partition-S01_Left': { x: -1.142, y: 0, z: 3.305, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true },
    'partition-S01_Right': { x: 1.252, y: 0, z: 3.306, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, visible: true }
  }
};

export class LayoutManager {
  constructor(sceneManager, studentManager) {
    this.sceneManager = sceneManager;
    this.studentManager = studentManager;

    this.STORAGE_KEY = 'ntust_cafeteria_layouts';
    this.NEW_SCHEME_1_PROJECT_ID = 'proj_1192b74cfd';
    this.activeLayoutId = 'before';
    this.newScheme1Cache = JSON.parse(JSON.stringify(NEW_SCHEME_1_FALLBACK));
    this.beforeBaseline = null;

    this.defaultLayouts = {
      before: {
        id: 'before',
        name: 'Before — 現況配置 (Current Layout)',
        description: '原始第一餐廳現況配置：雙向無中央欄杆階梯（左270°/右90°）、原始四格回收櫃順序（一般垃圾➔紙容器➔資源回收➔廚餘）。',
        isReadOnly: true,
        stairRotations: { left: 270, right: 90 },
        oneWayStairs: null,
        stairCenterDivider: false,
        recyclingOrder: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
        notes: '實地測繪之現況基準方案，受學術規範保護。'
      },
      afterB: {
        id: 'afterB',
        name: 'After B — 回收動線重組 (Reorganized Return Flow)',
        description: '套用「新方案1」空間配置（格柵前移與第一排餐桌調整）＋中央四格【塑膠 ➔ 一般垃圾 ➔ 廚餘 ➔ 紙類】對稱餐具區＋左右樓梯下半階中央分流欄杆＋樓梯頂端統一平台與雙洗手台。',
        isReadOnly: false,
        stairRotations: { left: 270, right: 90 },
        oneWayStairs: null,
        stairCenterDivider: true,
        recyclingOrder: [6, 4, 7, 5],
        sourceProjectId: 'proj_1192b74cfd',
        sourceProjectName: '新方案1',
        notes: 'Step 9.8：直接套用已儲存之「新方案1」為基礎，整合統一頂端平台、頂端雙洗手台與修正欄杆配置（保留原儲存檔不被覆蓋）。'
      }
    };

    this.layouts = {};
    this.loadLayouts();
    this.captureBeforeBaseline();
    this.preloadNewScheme1();
  }

  /**
   * Read-only fetch of saved project "新方案1" (proj_1192b74cfd) so After B always uses its exact saved geometry.
   * Never writes back to or modifies the saved project file.
   */
  async preloadNewScheme1() {
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(this.NEW_SCHEME_1_PROJECT_ID)}`);
      if (!res.ok) return;
      const json = await res.json();
      if (json.status === 'ok' && json.project && json.project.data) {
        this.newScheme1Cache = JSON.parse(JSON.stringify(json.project.data));
        console.log('[LayoutManager] Cached read-only "新方案1" (proj_1192b74cfd) for After B.');
      }
    } catch (err) {
      console.warn('[LayoutManager] Using embedded read-only fallback for "新方案1":', err);
    }
  }

  /**
   * Snapshot the exact original Before baseline transforms right on startup so Before can always be restored cleanly.
   */
  captureBeforeBaseline() {
    if (!this.sceneManager) return;
    const captureTransform = (mesh) => {
      if (!mesh) return null;
      return {
        x: Number(mesh.position.x.toFixed(3)),
        y: Number(mesh.position.y.toFixed(3)),
        z: Number(mesh.position.z.toFixed(3)),
        rotX: Number(THREE.MathUtils.radToDeg(mesh.rotation.x).toFixed(2)),
        rotY: Number(THREE.MathUtils.radToDeg(mesh.rotation.y).toFixed(2)),
        rotZ: Number(THREE.MathUtils.radToDeg(mesh.rotation.z).toFixed(2)),
        scaleX: Number(mesh.scale.x.toFixed(3)),
        scaleY: Number(mesh.scale.y.toFixed(3)),
        scaleZ: Number(mesh.scale.z.toFixed(3)),
        visible: mesh.visible
      };
    };

    const fac = this.sceneManager.facilities;
    const dtm = this.sceneManager.diningTableManager;
    const entranceObj = fac?.facilityObjects?.find(f => f.type === 'entrance');
    const tables = {};
    Object.entries(dtm?.tableGroups || {}).forEach(([id, grp]) => {
      tables[`table-${id}`] = captureTransform(grp);
    });
    const pillars = {};
    Object.entries(dtm?.pillarGroups || {}).forEach(([pid, grp]) => {
      pillars[`pillar-${pid}`] = captureTransform(grp);
    });
    const partChildren = dtm?.layerGroups?.partitions?.children || [];
    const partitions = {
      'partition-S01_Left': captureTransform(partChildren[0]),
      'partition-S01_Right': captureTransform(partChildren[1])
    };

    this.beforeBaseline = {
      entrance: captureTransform(entranceObj?.group),
      tables,
      pillars,
      partitions,
      stairs: {
        left: JSON.parse(JSON.stringify(CONFIG.stairs.left)),
        right: JSON.parse(JSON.stringify(CONFIG.stairs.right))
      }
    };
  }

  /**
   * Apply a spatial layout snapshot (either "新方案1" for After B or original baseline for Before)
   * without overwriting active scenario rates, label settings, or saved project files.
   */
  applySpatialSnapshot(snapshot, isAfterB) {
    if (!snapshot || !this.sceneManager) return;
    const fac = this.sceneManager.facilities;
    const dtm = this.sceneManager.diningTableManager;

    const applyMeshTransform = (mesh, t) => {
      if (!mesh || !t) return;
      mesh.position.set(t.x || 0, t.y || 0, t.z || 0);
      mesh.rotation.set(
        THREE.MathUtils.degToRad(t.rotX || 0),
        THREE.MathUtils.degToRad(t.rotY || 0),
        THREE.MathUtils.degToRad(t.rotZ || 0)
      );
      mesh.scale.set(t.scaleX || 1, t.scaleY || 1, t.scaleZ || 1);
      mesh.visible = t.visible !== undefined ? !!t.visible : true;
    };

    // 1. Entrance
    if (snapshot.entrance && fac) {
      const entObj = fac.facilityObjects.find(f => f.type === 'entrance');
      if (entObj?.group) {
        applyMeshTransform(entObj.group, snapshot.entrance);
        CONFIG.entrance.x = snapshot.entrance.x ?? 0;
        CONFIG.entrance.z = snapshot.entrance.z ?? 1.12;
        entObj.x = CONFIG.entrance.x;
        entObj.z = CONFIG.entrance.z;
        entObj.interactionX = CONFIG.entrance.x;
        entObj.interactionZ = CONFIG.entrance.z - 0.3;
      }
    }

    // 2. Dining Tables (e.g. 新方案1 moved Row 1 tables T01/T04/T07/T10 to Z ≈ 5.07m)
    if (snapshot.tables && dtm?.tableGroups) {
      Object.entries(snapshot.tables).forEach(([key, t]) => {
        const id = key.replace('table-', '');
        const grp = dtm.tableGroups[id];
        if (grp) applyMeshTransform(grp, t);
      });
    }

    // 3. Pillars
    if (snapshot.pillars && dtm?.pillarGroups) {
      Object.entries(snapshot.pillars).forEach(([key, t]) => {
        const pid = key.replace('pillar-', '');
        const grp = dtm.pillarGroups[pid];
        if (grp) applyMeshTransform(grp, t);
      });
    }

    // 4. Wood Slat Partitions (e.g. 新方案1 moved S01_Left/Right forward to Z ≈ 3.305m)
    if (snapshot.partitions && dtm?.layerGroups?.partitions?.children) {
      const children = dtm.layerGroups.partitions.children;
      if (children[0] && snapshot.partitions['partition-S01_Left']) {
        applyMeshTransform(children[0], snapshot.partitions['partition-S01_Left']);
      }
      if (children[1] && snapshot.partitions['partition-S01_Right']) {
        applyMeshTransform(children[1], snapshot.partitions['partition-S01_Right']);
      }
    }

    // 5. Stairs: Apply saved specs while keeping unified Left & Right 1.00m top landing platforms!
    if (snapshot.stairs && fac) {
      ['left', 'right'].forEach((side) => {
        const src = snapshot.stairs[side];
        if (!src) return;
        const unifiedTopDepth = (src.topLandingDepth && src.topLandingDepth > 0.2)
          ? src.topLandingDepth
          : 1.00;
        Object.assign(CONFIG.stairs[side], {
          centerX: src.centerX ?? CONFIG.stairs[side].centerX,
          centerZ: src.centerZ ?? CONFIG.stairs[side].centerZ,
          rotationDeg: src.rotationDeg ?? CONFIG.stairs[side].rotationDeg,
          width: src.width ?? 2.40,
          depth: src.depth ?? 6.30,
          height: src.height ?? 2.89,
          flight1Steps: src.flight1Steps ?? 5,
          flight2Steps: src.flight2Steps ?? 12,
          stepDepth: src.stepDepth ?? 0.30,
          stepRise: src.stepRise ?? 0.17,
          landingLength: src.landingLength ?? src.landingDepth ?? 1.20,
          landingHeight: src.landingHeight ?? 0.85,
          topLandingDepth: unifiedTopDepth
        });
        CONFIG.stairs[side].rotationY = CONFIG.stairs[side].rotationDeg * (Math.PI / 180);
        if (fac.rebuildStair) {
          fac.rebuildStair(side);
        }
      });
      // Guarantee Right Stair top platform matches Left Stair top platform specs symmetrically
      CONFIG.stairs.right.topLandingDepth = CONFIG.stairs.left.topLandingDepth || 1.00;
    }

    // 6. Sync floors seamlessly to stair dimensions (Item 2.2) and sync top sinks (Item 3/4)
    if (this.sceneManager.syncFloorsToStairs) {
      this.sceneManager.syncFloorsToStairs();
    }
    if (fac?.syncAfterBTopSinksToStairs) {
      fac.syncAfterBTopSinksToStairs();
    }

    // 7. Synchronize Dining Seats & Obstacle Colliders (works even when 3D Editor has never been opened!)
    this.syncSceneObstaclesAndSeats(isAfterB);
  }

  /**
   * Synchronize live Table AABBs/OBBs, Partition OBBs, Pillar OBBs, Sink obstacles, and Dining Seat coordinates.
   * Ensures NavGrid & collision avoidance match the active layout ("新方案1" in After B or baseline in Before) with ZERO ghost walls!
   */
  syncSceneObstaclesAndSeats(isAfterB) {
    const dtm = this.sceneManager?.diningTableManager;
    const dynamicOBBs = [];

    const buildOBB = (name, mesh, baseL, baseD) => {
      if (!mesh || !mesh.visible || mesh.userData?.collisionEnabled === false) return null;
      mesh.updateMatrixWorld(true);
      const halfL = Math.max(0.05, (baseL * Math.abs(mesh.scale.x || 1)) / 2);
      const halfT = Math.max(0.05, (baseD * Math.abs(mesh.scale.z || 1)) / 2);
      const rotY = mesh.rotation.y || 0;
      const wp = new THREE.Vector3();
      mesh.getWorldPosition(wp);
      return {
        name,
        cx: wp.x,
        cz: wp.z,
        halfL,
        halfT,
        cosR: Math.cos(rotY),
        sinR: Math.sin(rotY),
        enabled: true
      };
    };

    // 1. Dining tables & seats
    if (dtm) {
      dtm.updateSeatWorldPositions();
      (dtm.tables || []).forEach(tbl => {
        const grp = tbl.group;
        if (!grp) return;
        const obs = CONFIG.obstacles.find(o => o.name === `Table_${tbl.id}`);
        const isActive = grp.visible && grp.userData?.collisionEnabled !== false;
        const isRotated = Math.abs(grp.rotation.y || 0) > 0.02;

        if (!isActive) {
          if (obs) { obs.minX = 999; obs.maxX = 999; obs.minZ = 999; obs.maxZ = 999; }
        } else if (isRotated) {
          if (obs) { obs.minX = 999; obs.maxX = 999; obs.minZ = 999; obs.maxZ = 999; }
          const obb = buildOBB(`Table_${tbl.id}`, grp, tbl.length, 1.56);
          if (obb) dynamicOBBs.push(obb);
        } else if (obs) {
          const halfL = (tbl.length * Math.abs(grp.scale.x || 1)) / 2;
          const halfD = 0.78 * Math.abs(grp.scale.z || 1);
          obs.minX = grp.position.x - halfL;
          obs.maxX = grp.position.x + halfL;
          obs.minZ = grp.position.z - halfD;
          obs.maxZ = grp.position.z + halfD;
        }
      });

      // 2. Wood Slat Partitions (neutralize static AABBs and push exact live OBBs!)
      const partConfigs = CONFIG.diningHall.partitions || [];
      const partChildren = dtm.layerGroups?.partitions?.children || [];
      [
        { obsName: 'Partition_Slat_Left', idx: 0 },
        { obsName: 'Partition_Slat_Right', idx: 1 }
      ].forEach(pd => {
        const staticObs = CONFIG.obstacles.find(o => o.name === pd.obsName);
        if (staticObs) {
          staticObs.minX = 999; staticObs.maxX = 999; staticObs.minZ = 999; staticObs.maxZ = 999;
        }
        const mesh = partChildren[pd.idx];
        const ptCfg = partConfigs[pd.idx] || { length: 2.30, width: 0.12 };
        if (mesh) {
          const obb = buildOBB(pd.obsName, mesh, ptCfg.length || 2.30, ptCfg.width || 0.12);
          if (obb) dynamicOBBs.push(obb);
        }
      });

      // 3. Pillars
      ['P01', 'P02', 'P03', 'P04'].forEach(pid => {
        const staticObs = CONFIG.obstacles.find(o => o.name === `Pillar_${pid}`);
        if (staticObs) {
          staticObs.minX = 999; staticObs.maxX = 999; staticObs.minZ = 999; staticObs.maxZ = 999;
        }
        const mesh = dtm.pillarGroups?.[pid];
        if (mesh) {
          const obb = buildOBB(`Pillar_${pid}`, mesh, 0.45, 0.45);
          if (obb) dynamicOBBs.push(obb);
        }
      });
    }

    // 4. Sink collider strictly isolated by layout (After B has ONLY stair-top sinks; zero ground-floor SinkCounter!)
    const sinkObs = CONFIG.obstacles.find(o => o.name === 'SinkCounter');
    if (sinkObs) {
      if (isAfterB) {
        sinkObs.minX = 999; sinkObs.maxX = 999; sinkObs.minZ = 999; sinkObs.maxZ = 999;
      } else {
        const hw = (CONFIG.sink.width || 0.60) / 2;
        const hd = (CONFIG.sink.depth || 0.50) / 2;
        sinkObs.minX = CONFIG.sink.x - hw;
        sinkObs.maxX = CONFIG.sink.x + hw;
        sinkObs.minZ = CONFIG.sink.z - hd;
        sinkObs.maxZ = CONFIG.sink.z + hd;
      }
    }

    CONFIG.dynamicOBBs = dynamicOBBs;
  }

  loadLayouts() {
    this.layouts = JSON.parse(JSON.stringify(this.defaultLayouts));
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        const systemKeys = ['before', 'afterA', 'afterB', 'afterC'];
        Object.keys(parsed).forEach(k => {
          if (!systemKeys.includes(k)) {
            this.layouts[k] = parsed[k];
          }
        });
      }
    } catch (e) {
      console.warn('Failed to load custom layouts from LocalStorage:', e);
    }
  }

  saveToStorage() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.layouts));
    } catch (e) {
      console.warn('Failed to persist layouts:', e);
    }
  }

  getAllLayouts() {
    return Object.values(this.layouts);
  }

  getActiveLayout() {
    return this.layouts[this.activeLayoutId] || this.layouts.before;
  }

  syncDropdowns(layoutId) {
    const normLayoutSel = document.getElementById('select-active-layout');
    if (normLayoutSel && normLayoutSel.value !== layoutId) normLayoutSel.value = layoutId;
    const presLayoutSel = document.getElementById('pres-select-layout');
    if (presLayoutSel && presLayoutSel.value !== layoutId) presLayoutSel.value = layoutId;
    const leSchemeSel = document.getElementById('le-scheme-select');
    if (leSchemeSel && leSchemeSel.value !== layoutId) leSchemeSel.value = layoutId;
  }

  showToast(message, type = 'success') {
    let toast = document.getElementById('app-toast-notification');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'app-toast-notification';
      toast.className = 'app-toast';
      document.body.appendChild(toast);
    }
    toast.className = `app-toast toast-${type} show`;
    toast.innerHTML = `<span class="toast-icon">${type === 'success' ? '✓' : 'ℹ'}</span> <span>${message}</span>`;
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
      toast.classList.remove('show');
    }, 4000);
  }

  /**
   * Switch the active simulation layout and apply geometry, stair divider, and recycling order
   * Step 9.5 Fix: Properly initializes new layout students, preserves running vs paused state, and isolates metrics!
   */
  switchLayout(layoutId, options = {}) {
    try {
      if (!this.layouts[layoutId]) {
        layoutId = 'before';
      }

      const layout = this.layouts[layoutId];
      const silent = !!options.silent;
      const wasRunning = this.studentManager ? !!this.studentManager.isRunning : true;

      // 1. Optional confirmation when switching mid-run via UI
      if (!silent && this.studentManager && this.studentManager.isRunning && this.studentManager.simTime > 3) {
        const confirmMsg = (CONFIG.currentLang === 'zh')
          ? `目前模擬正在進行中（已運行 ${Math.floor(this.studentManager.simTime)} 秒）。\n切換至【${layout.name}】將會重設並以新配置重新初始化模擬。\n\n是否確認切換？`
          : `Simulation is currently running (${Math.floor(this.studentManager.simTime)}s).\nSwitching to "${layout.name}" will reset and initialize the new layout.\n\nProceed?`;
        if (!confirm(confirmMsg)) {
          this.syncDropdowns(this.activeLayoutId);
          return false;
        }
      }

      // 2. Apply Layout Configuration (NEVER overwrite measured Before Sink position or saved 新方案1 file!)
      const isAfterB = layoutId === 'afterB';
      this.activeLayoutId = layoutId;
      CONFIG.currentLayoutId = layoutId;
      CONFIG.currentParameters.stairRotations = { ...layout.stairRotations };
      CONFIG.currentParameters.oneWayStairs = layout.oneWayStairs ? { ...layout.oneWayStairs } : null;
      CONFIG.currentParameters.stairCenterDivider = !!layout.stairCenterDivider;
      CONFIG.currentParameters.recyclingOrder = layout.recyclingOrder ? [...layout.recyclingOrder] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      CONFIG.currentParameters.stopSpawning = false;
      if (CONFIG.syncLayoutObstacles) {
        CONFIG.syncLayoutObstacles(layoutId);
      }

      // 2.5 Step 9.10 Item 4: BOTH Before and After B use the exact same unified base architecture from "新方案1"
      // (partitions, dining tables/benches, pillars, entrance, stairs & top platforms, floors),
      // while Before strictly preserves its original 11 recycling stations, South-East ground sink, and open bi-directional stairs!
      const sharedBaseSnapshot = this.newScheme1Cache || this.beforeBaseline;
      if (sharedBaseSnapshot) {
        this.applySpatialSnapshot(sharedBaseSnapshot, isAfterB);
      }

      // 3. Update 3D Facilities: Stair rotations, Lower-Flight Central Divider & Step 9.6/9.8 After B / Before Facilities
      if (this.sceneManager && this.sceneManager.facilities) {
        const fac = this.sceneManager.facilities;
        fac.setStairRotation('left', layout.stairRotations.left);
        fac.setStairRotation('right', layout.stairRotations.right);

        if (fac.setStairCenterDivider) {
          fac.setStairCenterDivider(CONFIG.currentParameters.stairCenterDivider);
        }

        if (fac.applyLayoutMode) {
          fac.applyLayoutMode(layoutId);
        } else if (fac.reorderRecyclingStations) {
          fac.reorderRecyclingStations(CONFIG.currentParameters.recyclingOrder);
        }
      }

      // 4. Re-initialize StudentManager cleanly (resets metrics/timers, rebuilds NavGrid & facility queues,
      //    populates scenario-appropriate dining occupancy & initial entering students — zero metric mixing!)
      const currentScenario = CONFIG.currentParameters.activeScenario || 'peak1210';
      if (this.studentManager) {
        const inEditMode = !!this.studentManager._editModeLock;
        if (!inEditMode) {
          if (this.studentManager.metricsCollector) {
            this.studentManager.metricsCollector.startNewRun(layoutId, currentScenario);
          }
          this.studentManager.initSimulation();
          // Preserve Running vs Paused state cleanly!
          if (wasRunning) {
            this.studentManager.start();
          } else {
            this.studentManager.pause();
          }
          this.studentManager.updateClockUI();
          this.studentManager.updateTelemetryUI();
        } else {
          this.studentManager.initFacilityQueues();
          this.studentManager.rebuildNavGrid();
        }
      }

      // 5. Sync Flow Diagram & dropdowns
      if (window.app && window.app.workStudyResearch && window.app.workStudyResearch.renderFlowDiagram) {
        window.app.workStudyResearch.renderFlowDiagram();
      }
      this.syncDropdowns(layoutId);
      const freeSchemeSel = document.getElementById('free-scheme-select');
      if (freeSchemeSel && freeSchemeSel.value !== layoutId) freeSchemeSel.value = layoutId;

      if (this.sceneManager) {
        this.sceneManager.render();
      }

      if (!silent) {
        const schemeTitle = layout.name.split('—')[0].trim();
        const stateMsg = wasRunning ? '並已重新啟動模擬！' : '（維持暫停並顯示初始學生）';
        this.showToast(`✓ 已切換至【${schemeTitle}】，樓梯分流欄杆、回收櫃順序與導航已同步${stateMsg}`, 'success');
      }

      console.log(`[LayoutManager] Applied layout: ${layout.name} (${layoutId}), wasRunning=${wasRunning}, divider=${CONFIG.currentParameters.stairCenterDivider}`);
      return layout;
    } catch (err) {
      console.error('[LayoutManager] Failed to switch layout:', err);
      alert(`切換改善方案失敗: ${err.message}`);
      return false;
    }
  }

  /**
   * Save current 3D scene parameters to an existing or custom layout
   */
  saveCurrentToLayout(layoutId, name = null, description = null) {
    if (layoutId === 'before') {
      throw new Error('Before Layout is strictly read-only baseline and cannot be overwritten!');
    }

    const currentStairs = { ...CONFIG.currentParameters.stairRotations };
    const currentSink = { ...CONFIG.currentParameters.sinkPosition };

    if (!this.layouts[layoutId]) {
      this.layouts[layoutId] = {
        id: layoutId,
        name: name || `Custom Layout ${layoutId}`,
        description: description || 'User-defined alternative layout scheme.',
        isReadOnly: false,
        stairRotations: currentStairs,
        sinkPosition: currentSink,
        bounds: { minX: -4.5, maxX: 4.5, minZ: -2.2, maxZ: 2.2 },
        notes: `Created on ${new Date().toLocaleDateString()}`
      };
    } else {
      const target = this.layouts[layoutId];
      if (target.isReadOnly) {
        throw new Error('This layout is read-only and cannot be modified!');
      }
      target.stairRotations = currentStairs;
      target.sinkPosition = currentSink;
      if (name) target.name = name;
      if (description) target.description = description;
      target.updatedAt = new Date().toISOString();
    }

    this.saveToStorage();
    return this.layouts[layoutId];
  }

  /**
   * Duplicate baseline or an existing layout to create a new proposal
   */
  duplicateLayout(sourceId, newId, newName) {
    const src = this.layouts[sourceId] || this.layouts.before;
    const duplicated = JSON.parse(JSON.stringify(src));
    duplicated.id = newId;
    duplicated.name = newName || `${src.name} (Copy)`;
    duplicated.isReadOnly = false;
    duplicated.createdAt = new Date().toISOString();

    this.layouts[newId] = duplicated;
    this.saveToStorage();
    return duplicated;
  }

  /**
   * Restore the original Before Layout
   */
  restoreBeforeLayout() {
    return this.switchLayout('before');
  }

  exportJSON() {
    return JSON.stringify(this.layouts, null, 2);
  }

  importJSON(jsonStr) {
    const parsed = JSON.parse(jsonStr);
    Object.keys(parsed).forEach(k => {
      if (k !== 'before') {
        this.layouts[k] = parsed[k];
      }
    });
    this.saveToStorage();
    return this.layouts;
  }
}
