/**
 * StudentManager.js - Comprehensive Step 4 Simulation & Micro-Pedestrian Engine
 * Features:
 * - 2.1 Independent Student State Machines & Path Evaluation
 * - 2.2 Dynamic Local Rerouting (2s lateral detour, 5s alternative exit swap, 10s deadlock recovery)
 * - 2.3 Deadlock Detection & Asymmetric Courtesy Yielding (Two-way right-hand passing, backoff yielding)
 * - 2.4 Entrance & Exit Buffer Management (Virtual entrance queue prevents overlapping spawns; clean despawning)
 * - 3.0 Full 360-degree Staircase Rotation support for student navigation, spawn/exit, and 3D elevation
 * - 4.0 Collision Detection (Agent-agent non-penetration + Static obstacle bounding boxes)
 * - 5.0 Real-time Debug Telemetry Panel with required live metrics and state breakdown
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { StudentModel } from './StudentModel.js';
import { CONFIG, GLOBAL_RNG, SeededRandom } from '../config.js';
import { MetricsCollector } from '../analytics/MetricsCollector.js';
import { NavGrid } from '../scene/NavGrid.js';

export class StudentManager {
  constructor(scene) {
    this.scene = scene;
    this.students = [];
    this.isRunning = true;
    this.simTime = 0;
    this.spawnTimer = 0;
    this.fixedTimeStep = CONFIG.simulation.fixedTimeStep || (1 / 60);
    this.timeAccumulator = 0;

    // Deterministic PRNG for reproducibility
    this.rng = new SeededRandom(CONFIG.currentParameters.randomSeed || 101);

    // 3-stream flow timers
    this.inflowLeftTimer = 0;
    this.inflowRightTimer = 0;
    this.outflowDiningTimer = 0;

    // Step 6 Work Study Analytics & Quantitative Metrics Engine
    this.metricsCollector = new MetricsCollector(this);
    this.heatmapManager = null;
    this.flowDiagramManager = null;

    // 3D Model Asset Registry
    this.assets = null;
    this.assetsLoading = false;
    this.assetsLoaded = false;
    this._loadPromise = null;

    // Debug Mode Visual Group (Section 7)
    this.debugVisualGroup = new THREE.Group();
    this.debugVisualGroup.visible = false;
    this.scene.add(this.debugVisualGroup);

    // Simulation settings (Step 9.4: 120 capacity = 56 dining seats + up to 64 active circulating pedestrians)
    this.isPeakMode = CONFIG.simulation.peakMode || false;
    this.spawnInterval = this.isPeakMode ? CONFIG.simulation.peakSpawnInterval : CONFIG.simulation.normalSpawnInterval;
    this.maxStudents = 120;
    this.debugMode = false;

    // Step 9.4: Real-time 2D A* Navigation Grid for dynamic obstacle avoidance (partitions, walls, furniture)
    this.navGrid = new NavGrid();
    this.navGridDebugMesh = null;

    // Virtual entrance queues to prevent overlapping spawns
    this.pendingEntranceQueue = []; // Array of { type, preferredSide, retryTimer }

    // Live Telemetry & Research Metrics (Section 9)
    this.metrics = {
      activeCount: 0,
      totalEntered: 0,
      totalExited: 0,
      movingStudents: 0,
      blockedStudents: 0,
      queueingStudents: 0,
      avgWaitTime: 0,
      completedAvgWaitTime: 0,
      activeAvgWaitTime: 0,
      maxQueueLength: 0,
      maxQueueFacilityId: null,
      maxQueueFacilityName: null,
      maxQueueTime: 0,
      deadlockEvents: 0,
      deadlockRecoveryEvents: 0,
      leftStairQueue: 0,
      rightStairQueue: 0,
      totalBlockedWaitTime: 0,
      totalQueueWaitTime: 0,
      totalWalkDistance: 0,
      trafficConflictsCount: 0,
      cumulativeExitedWaitTime: 0,
      cumulativeExitedQueueTime: 0,
      cumulativeExitedBlockedTime: 0,
      cumulativeExitedNormalWalkTime: 0,
      cumulativeExitedDetourWalkTime: 0,
      cumulativeExitedServeTime: 0,
      additionalClearanceTime: 0,
      stairUsage: {
        left: 0,
        right: 0,
        leftRatioActual: 50.0,
        rightRatioActual: 50.0
      },
      stateBreakdown: {
        normalWalking: 0,
        serving: 0,
        queueing: 0,
        yielding: 0,
        congestionDelay: 0,
        navigationError: 0,
        completed: 0
      }
    };

    // Initialize facility queues (1..11 and 'sink')
    this.initFacilityQueues();
  }

  /**
   * Asynchronously load and retarget GLB human character assets
   */
  async loadAssets() {
    if (this.assetsLoaded) return this.assets;
    if (this.assetsLoading && this._loadPromise) return this._loadPromise;

    this.assetsLoading = true;
    const loader = new GLTFLoader();

    const loadGLTF = (url) => new Promise((resolve) => {
      loader.load(
        url,
        (gltf) => resolve(gltf),
        undefined,
        (err) => {
          console.warn(`[StudentManager] Optional asset ${url} failed to load, using procedural fallback:`, err);
          resolve(null);
        }
      );
    });

    this._loadPromise = Promise.all([
      loadGLTF('models/male_casual_1.glb'),
      loadGLTF('models/male_casual_2.glb'),
      loadGLTF('models/female_casual_1.glb'),
      loadGLTF('models/female_casual_2.glb'),
      loadGLTF('models/anim_source.glb')
    ]).then(([m1, m2, f1, f2, anim]) => {
      let walkClip = null;
      let idleClip = null;

      if (anim && anim.animations && anim.animations.length > 0) {
        const rawWalk = anim.animations.find(a => a.name === 'Walk') || anim.animations[0];
        const rawIdle = anim.animations.find(a => a.name === 'Idle') || anim.animations[1];

        if (rawWalk) {
          walkClip = rawWalk.clone();
          walkClip.tracks.forEach(track => {
            track.name = track.name.replace(/mixamorig:/g, '');
          });
        }
        if (rawIdle) {
          idleClip = rawIdle.clone();
          idleClip.tracks.forEach(track => {
            track.name = track.name.replace(/mixamorig:/g, '');
          });
        }
      }

      this.assets = {
        templates: {
          male_1: m1,
          male_2: m2,
          female_1: f1,
          female_2: f2
        },
        walkClip: walkClip,
        idleClip: idleClip
      };

      this.assetsLoaded = true;
      this.assetsLoading = false;
      console.log('✅ 3D Character models & skeletal animations ready:', this.assets);
      return this.assets;
    }).catch(err => {
      console.error('[StudentManager] Asset loading error:', err);
      this.assetsLoading = false;
      return null;
    });

    return this._loadPromise;
  }

  /**
   * Set up independent queue manager for every facility
   */
  initFacilityQueues() {
    this.facilities = {};
    const isAfterB = CONFIG.isAfterBLayout && CONFIG.isAfterBLayout();
    const activeStations = CONFIG.getActiveRecyclingStations ? CONFIG.getActiveRecyclingStations() : CONFIG.recyclingStations;

    // Recycling Stations (Before: 11 stations; After B Step 9.7: 12 spacious symmetric stations)
    activeStations.forEach(st => {
      const clampX = isAfterB ? Math.max(-2.72, Math.min(2.72, st.x)) : Math.max(-2.52, Math.min(2.52, st.x));
      this.facilities[st.id] = {
        id: st.id,
        name: st.name,
        type: st.type,
        serviceSpot: { x: clampX, z: isAfterB ? -0.18 : -0.16, faceAngle: Math.PI },
        capacity: 1,
        serviceTime: st.serviceTime || 2.5,
        currentStudent: null,
        isServing: false,
        serviceTimer: 0,
        arrivalWaitTimer: 0,
        queue: [],
        queueOffset: { dx: 0.36, dz: 0.08 }
      };
    });

    if (isAfterB && CONFIG.afterBConfig && CONFIG.afterBConfig.sinks) {
      // Step 9.7 After B: Dual Stair-Top Platform Sinks (Y = 2.89m, beside 1.00m Left & Right Top Platforms)
      Object.values(CONFIG.afterBConfig.sinks).forEach(sCfg => {
        const standZ = Math.max(-0.88, Math.min(-0.82, sCfg.userStandZ || -0.88));
        this.facilities[sCfg.id] = {
          id: sCfg.id,
          name: sCfg.name,
          type: 'sink',
          side: sCfg.side,
          onTopPlatform: true,
          serviceSpot: { x: sCfg.userStandX, y: sCfg.userStandY || 2.89, z: standZ, faceAngle: sCfg.faceAngle || Math.PI },
          capacity: 1,
          serviceTime: CONFIG.currentParameters.serviceTimes?.sink?.mean || 12.635,
          currentStudent: null,
          isServing: false,
          serviceTimer: 0,
          arrivalWaitTimer: 0,
          queue: [],
          queueOffset: { dx: sCfg.side === 'left' ? 0.30 : -0.30, dz: 0.25 }
        };
      });
    } else {
      // Before Layout: Original Single Handwashing Sink (South-East, X=2.65, Z=1.37) — 100% preserved!
      const sinkCfg = CONFIG.sink;
      const safeSinkStandZ = Math.min(0.72, sinkCfg.z - (sinkCfg.depth || 0.50) / 2 - 0.38);
      this.facilities['sink'] = {
        id: 'sink',
        name: sinkCfg.name,
        type: 'sink',
        serviceSpot: { x: sinkCfg.userStandX, z: safeSinkStandZ, faceAngle: 0 },
        capacity: 1,
        serviceTime: CONFIG.currentParameters.serviceTimes?.sink?.mean || sinkCfg.baseServiceTime || 12.635,
        currentStudent: null,
        isServing: false,
        serviceTimer: 0,
        arrivalWaitTimer: 0,
        queue: [],
        queueOffset: { dx: -0.42, dz: -0.04 }
      };
    }
  }

  initSimulation() {
    this._editModeLock = false;
    this.clearAll();
    this.simTime = 0;
    this.tickCount = 0;
    this.timeAccumulator = 0;
    this._studentSeqId = 0;
    this.spawnTimer = 0;
    this.inflowLeftTimer = 0;
    this.inflowRightTimer = 0;
    this.outflowDiningTimer = 0;
    this.isRunning = true;

    // Step 9.7 Item 7.4: Strictly once-per-run special character tracking (no extra headcount!)
    this.specialSpawned = { sheep_student: false, leaf_student: false };
    this.specialSpawnCount = { sheep_student: 0, leaf_student: 0 };
    this._enteringSpawnCounter = 0;

    // Reset PRNG with configured random seed
    const seed = CONFIG.currentParameters.randomSeed || 101;
    this.rng = new SeededRandom(seed);
    GLOBAL_RNG.setSeed(seed);

    this.initFacilityQueues();
    this.pendingEntranceQueue = [];
    this.metrics = {
      activeCount: 0,
      totalEntered: 0,
      totalExited: 0,
      movingStudents: 0,
      blockedStudents: 0,
      queueingStudents: 0,
      avgWaitTime: 0,
      completedAvgWaitTime: 0,
      activeAvgWaitTime: 0,
      maxQueueLength: 0,
      maxQueueFacilityId: null,
      maxQueueFacilityName: null,
      maxQueueTime: 0,
      deadlockEvents: 0,
      deadlockRecoveryEvents: 0,
      leftStairQueue: 0,
      rightStairQueue: 0,
      totalBlockedWaitTime: 0,
      totalQueueWaitTime: 0,
      totalWalkDistance: 0,
      trafficConflictsCount: 0,
      returnAreaConflicts: 0,
      handwashingAreaConflicts: 0,
      cumulativeExitedWaitTime: 0,
      cumulativeExitedQueueTime: 0,
      cumulativeExitedBlockedTime: 0,
      cumulativeExitedNormalWalkTime: 0,
      cumulativeExitedDetourWalkTime: 0,
      cumulativeExitedServeTime: 0,
      additionalClearanceTime: 0,
      stairUsage: {
        left: 0,
        right: 0,
        leftRatioActual: 50.0,
        rightRatioActual: 50.0
      },
      stateBreakdown: {
        normalWalking: 0,
        serving: 0,
        queueing: 0,
        yielding: 0,
        congestionDelay: 0,
        navigationError: 0,
        completed: 0
      }
    };

    // Reset Step 6 Analytics & Visualizers
    if (this.metricsCollector) {
      this.metricsCollector.reset();
    }
    if (this.heatmapManager) {
      this.heatmapManager.reset();
    }
    if (this.flowDiagramManager) {
      this.flowDiagramManager.rebuildVisuals();
    }

    // Step 9.4/9.5: Rebuild 2D A* NavGrid before populating diners or spawning entering students
    this.rebuildNavGrid();

    // Step 9.5: Pre-populate dining seats according to scenario initialOccupancy (Off-Peak 30% vs Peak 85% assumption)
    const targetOcc = CONFIG.currentParameters.initialOccupancy !== undefined
      ? CONFIG.currentParameters.initialOccupancy
      : (CONFIG.currentParameters.activeScenario === 'offPeak' ? 0.30 : 0.85);
    this.initPreExistingDiners(targetOcc);

    // Spawn initial staggered cohort across entrances (respecting one-way stair rules)
    if (CONFIG.currentParameters.oneWayStairs && CONFIG.currentParameters.oneWayStairs.right === 'exit_only') {
      this.spawnEnteringStudent('left');
    } else if (CONFIG.currentParameters.oneWayStairs && CONFIG.currentParameters.oneWayStairs.left === 'exit_only') {
      this.spawnEnteringStudent('right');
    } else {
      this.spawnEnteringStudent('left');
      this.spawnEnteringStudent('right');
    }

    if (this.metricsCollector) {
      this.metricsCollector.updateTimeSeriesSnapshot(0);
    }
    this.students.forEach(s => s.updateVisuals(0));
    this.updateTelemetryUI();
  }

  nextStudentId() {
    this._studentSeqId = (this._studentSeqId || 0) + 1;
    return 'student-' + String(this._studentSeqId).padStart(4, '0');
  }

  /**
   * Step 9.2: Pre-occupy dining hall seats at T=0 with seated dining students
   * Staggered remaining dining times ensure natural, continuous outflow throughout simulation
   */
  initPreExistingDiners(occupancyRatio = 0.70) {
    if (!this.diningTableManager || !this.diningTableManager.seats || this.diningTableManager.seats.length === 0) return;

    // Reset any previously assigned seats
    this.diningTableManager.seats.forEach(s => this.diningTableManager.releaseSeat(s.id));

    const allSeats = [...this.diningTableManager.seats];
    // Deterministic shuffle using seeded PRNG
    for (let i = allSeats.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng.next() * (i + 1));
      const temp = allSeats[i];
      allSeats[i] = allSeats[j];
      allSeats[j] = temp;
    }

    const countToFill = Math.max(0, Math.min(Math.round(allSeats.length * occupancyRatio), allSeats.length));
    const scen = CONFIG.currentParameters.activeScenario || 'peak1210';
    const maxRemTime = scen === 'peak1210' ? 140 : 250;
    const minRemTime = scen === 'peak1210' ? 3 : 10;

    const baseSpeed = CONFIG.currentParameters.avgWalkSpeed || 1.15;
    const speedVar = CONFIG.currentParameters.speedVariance || 0.18;

    for (let i = 0; i < countToFill; i++) {
      const seat = allSeats[i];
      const facingAngle = seat.side === 'north' ? 0 : Math.PI;
      const dinerWalkSpeed = baseSpeed * (1 + (this.rng.next() * 2 - 1) * speedVar);
      const dinerPriority = Math.floor(this.rng.next() * 1000);

      const student = new StudentModel({
        id: this.nextStudentId(),
        type: 'Diner',
        x: seat.worldPos.x,
        y: 0.0,
        z: seat.worldPos.z,
        walkSpeed: dinerWalkSpeed,
        priority: dinerPriority,
        hasTray: false,
        facingAngle: facingAngle
      }, this.assets);

      student.originSeat = seat;
      student.assignedSeat = seat;
      student.isSeated = true;
      this.diningTableManager.occupySeat(seat.id, student.id);
      student.setSeated(true, facingAngle);
      student.setBehaviorState('Eating');

      // Stagger remaining meal times calibrated to scenario turnover
      student.diningRemainingTime = minRemTime + (i / Math.max(1, countToFill)) * (maxRemTime - minRemTime) + (this.rng.next() - 0.5) * 4;

      this.addStudent(student);
      this.metrics.totalEntered++;
    }
  }

  /**
   * Step 9.4: Rebuild 2D A* NavGrid after any Scene Editor change (Move/Rotate/Scale/Add/Delete/Undo/Redo/Load)
   * Replans active walking students cleanly without teleporting or clipping obstacles.
   */
  rebuildNavGrid() {
    if (!this.navGrid) this.navGrid = new NavGrid();
    this.navGrid.rebuild();

    // Update Debug Navigation grid overlay if active
    if (this.navGridDebugMesh) {
      this.debugVisualGroup.remove(this.navGridDebugMesh);
      this.navGridDebugMesh = null;
    }
    if (this.debugMode) {
      this.navGridDebugMesh = this.navGrid.createDebugMesh();
      this.debugVisualGroup.add(this.navGridDebugMesh);
    }

    // Replan any active walking students whose path is now obstructed
    this.students.forEach(s => {
      if (!s.isSeated && !s.stairZone && s.behaviorState !== 'Returning' && s.behaviorState !== 'Washing Hands' && s.behaviorState !== 'Queueing') {
        this.replanStudentPath(s, false);
      }
    });
  }

  /**
   * Step 9.4: Recompute a legal A* detour path to the student's next major goal without teleporting
   */
  replanStudentPath(student, countAsReplan = true) {
    if (!this.navGrid || !student || student.isSeated || student.stairZone) return false;
    if (!student.waypoints || student.currentWaypointIndex >= student.waypoints.length) return false;

    const wp = student.waypoints[student.currentWaypointIndex];
    if (!wp) return false;

    // After B ONLY: preserve dedicated zero-crossing 3-lane doorway/corridor waypoints instead of overwriting with generic center-door A*
    const isAfterB = CONFIG.isAfterBLayout && CONFIG.isAfterBLayout();
    if (isAfterB && !this.hasCorridorCustomBarrier() &&
        (wp.type === 'corridor_nav' || wp.type === 'doorway_entry' || wp.type === 'dining_portal_approach') &&
        student.position.z >= 0.10 && student.position.z <= 2.40) {
      return false;
    }

    // For facility service, goal is facility serviceSpot; otherwise next concrete coordinate waypoint
    let goalX = wp.x;
    let goalZ = wp.z;
    let targetIdx = student.currentWaypointIndex;

    if (wp.type === 'facility_service') {
      const fac = this.facilities[wp.facilityId];
      if (!fac) return false;
      goalX = fac.serviceSpot.x;
      goalZ = fac.serviceSpot.z;
    } else if (wp.type === 'nav' || wp.type === 'dining_aisle_merge' || wp.type === 'dining_sub_aisle' || wp.type === 'nav_astar') {
      // Look ahead to the next meaningful anchor (seat_approach, doorway, facility, stair_entry)
      for (let k = student.currentWaypointIndex; k < student.waypoints.length; k++) {
        const cand = student.waypoints[k];
        if (cand.type === 'seat_approach' || cand.type === 'dining_aisle_entry' || cand.type === 'dining_portal_approach' || cand.type === 'doorway_entry' || cand.type === 'stair_entry' || cand.type === 'stair_approach' || cand.type === 'facility_service') {
          targetIdx = k;
          if (cand.type === 'facility_service') {
            const fac = this.facilities[cand.facilityId];
            if (fac) { goalX = fac.serviceSpot.x; goalZ = fac.serviceSpot.z; }
          } else {
            goalX = cand.x; goalZ = cand.z;
          }
          break;
        }
      }
    }

    if (goalX === undefined || goalZ === undefined) return false;

    // If heading to a reserved seat and it became unreachable, find another reachable Available seat!
    if (student.assignedSeat && student.type === 'A' && !student.isSeated) {
      const testPath = this.navGrid.findPath(student.position.x, student.position.z, student.assignedSeat.approachPos.x, student.assignedSeat.approachPos.z);
      if (!testPath) {
        this.diningTableManager?.releaseSeat(student.assignedSeat.id);
        student.assignedSeat = null;
        student.originSeat = null;
        return this.assignReachableSeatToStudent(student);
      }
    }

    const path = this.navGrid.findPath(student.position.x, student.position.z, goalX, goalZ);
    if (!path || path.length === 0) return false;

    const inserted = [];
    const lastIdx = wp.type === 'facility_service' ? path.length - 1 : path.length - 1;
    for (let i = 0; i < lastIdx; i++) {
      inserted.push({ x: path[i].x, z: path[i].z, type: 'nav_astar' });
    }

    if (wp.type === 'facility_service') {
      if (inserted.length > 0) {
        student.waypoints.splice(student.currentWaypointIndex, 0, ...inserted);
      }
    } else {
      // Replace intermediate nav nodes up to targetIdx (keep targetIdx itself)
      const removeCount = targetIdx - student.currentWaypointIndex;
      student.waypoints.splice(student.currentWaypointIndex, removeCount, ...inserted);
    }

    student.blockedTimer = 0;
    student.zeroDisplacementTimer = 0;
    student.yieldState = 'none';
    if (countAsReplan) student.replanCount = (student.replanCount || 0) + 1;
    return true;
  }

  /**
   * Step 9.9: Check whether any custom wall or dynamic OBB actually lies inside the ground-floor corridor (Z < 1.35m).
   * Dining-hall partitions (e.g., 新方案1 at Z ≈ 3.31m) must NOT disable After B's 3-lane corridor/doorway separation!
   */
  hasCorridorCustomBarrier() {
    const walls = CONFIG.wallObstacles || [];
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      if (w && w.enabled !== false && (w.cz - (w.halfT || 0.2)) < 1.35) return true;
    }
    const obbs = CONFIG.dynamicOBBs || [];
    for (let i = 0; i < obbs.length; i++) {
      const o = obbs[i];
      if (o && o.enabled !== false && (o.cz - (o.halfT || 0.2)) < 1.35) return true;
    }
    return false;
  }

  /**
   * Step 9.4/9.9: Find and reserve a reachable Available seat using NavGrid A* (capped to 6 candidates for 60 FPS).
   * In After B (新方案1), entering students prefer available seats on their own entry side first (Left->West, Right->East)
   * so they route smoothly around the wood slat screen without crossing head-on in the entrance foyer!
   */
  assignReachableSeatToStudent(student) {
    if (!this.diningTableManager) return false;
    const available = this.diningTableManager.getAvailableSeats();
    if (available.length === 0) return false;

    const shuffle = (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng.next() * (i + 1));
        const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      }
      return arr;
    };

    let candidates;
    const isAfterB = CONFIG.isAfterBLayout && CONFIG.isAfterBLayout();
    if (isAfterB && (student.entrySide === 'left' || student.entrySide === 'right')) {
      // After B ONLY: Left Enter (-0.56 -> West foyer) prefers West seats; Right Enter (+0.56 -> East foyer) prefers East seats!
      const preferWest = student.entrySide === 'left';
      const sameSide = shuffle(available.filter(s => preferWest ? s.worldPos.x < 0 : s.worldPos.x >= 0));
      const otherSide = shuffle(available.filter(s => preferWest ? s.worldPos.x >= 0 : s.worldPos.x < 0));
      candidates = [...sameSide, ...otherSide];
    } else {
      candidates = shuffle([...available]);
    }

    const maxTries = Math.min(8, candidates.length);
    for (let idx = 0; idx < maxTries; idx++) {
      const seat = candidates[idx];
      const ap = seat.approachPos || seat.worldPos;
      const path = this.navGrid.findPath(student.position.x, student.position.z, ap.x, ap.z);
      if (path && path.length > 0) {
        if (this.diningTableManager.reserveSeat(seat.id, student.id)) {
          student.assignedSeat = seat;
          student.originSeat = seat;
          student.setBehaviorState('Walking to Seat');
          const wps = path.slice(0, -1).map(p => ({ x: p.x, z: p.z, type: 'nav_astar' }));
          wps.push({ x: ap.x, z: ap.z, type: 'seat_approach', seat: seat });
          student.waypoints = wps;
          student.currentWaypointIndex = 0;
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Step 9.4: Deterministic weighted route picker shared by transitionDinerToExiting & spawnDiningStudent
   */
  pickRouteKey() {
    const weights = CONFIG.currentParameters.routeWeights || { routeA: 15, routeB: 20, routeC: 30, routeD: 20, routeE: 15 };
    const totalW = (weights.routeA || 0) + (weights.routeB || 0) + (weights.routeC || 0) + (weights.routeD || 0) + (weights.routeE || 0);
    const pick = this.rng.next() * (totalW > 0 ? totalW : 100);

    let cumulative = 0;
    if (pick < (cumulative += (weights.routeA || 0))) return 'routeA';
    if (pick < (cumulative += (weights.routeB || 0))) return 'routeB';
    if (pick < (cumulative += (weights.routeC || 0))) return 'routeC';
    if (pick < (cumulative += (weights.routeD || 0))) return 'routeD';
    return 'routeE';
  }

  /**
   * Step 9.4: Transition finished dining student cleanly:
   * Occupied -> Leaving -> Step onto open-aisle approachPos -> Release seat to Available -> A* route to Entrance & Recycling
   */
  transitionDinerToExiting(student) {
    const seat = student.originSeat || student.assignedSeat;

    student.setBehaviorState('Standing Up');
    student.setSeated(false);
    student.setBehaviorState('Picking Up Tray');
    student.pickUpTray();

    if (seat && this.diningTableManager) {
      this.diningTableManager.setSeatLeaving(seat.id);
      // Place student cleanly at the seat's open-aisle approach/exit node so they NEVER clip through the table!
      if (seat.approachPos) {
        student.position.x = seat.approachPos.x;
        student.position.z = seat.approachPos.z;
        student.position.y = 0.0;
        student.lastDisplacementPos.copy(student.position);
      }
      this.diningTableManager.releaseSeat(seat.id);
    }
    student.originSeat = null;
    student.assignedSeat = null;

    // Pick Route based on configurable Route Weights (varied subsets of items, never all 11 bins!)
    const routeKey = this.pickRouteKey();
    student.isExiting = true;
    student.priority = Math.max(student.priority || 50, 65); // Exiting diners get doorway priority over entering crowds

    if (routeKey === 'routeA') {
      student.dropProp(); // Direct exit without tray
    }

    const exitSide = this.chooseExitStair(student, student.position.x, student.position.z);
    student.type = routeKey.replace('route', 'Route ');
    student.waypoints = this.buildDiningStudentWaypoints(seat, routeKey, exitSide, student.position.x, student.position.z);
    student.currentWaypointIndex = 0;
    student.zeroDisplacementTimer = 0;
    student.blockedTimer = 0;
    student.setBehaviorState('Walking to Return Area');
  }

  /**
   * Step 9.4: Build NavGrid A* waypoints from open seat exit out through doorway -> item-specific recycling -> optional sink -> stair exit
   */
  buildDiningStudentWaypoints(originSeat, routeKey, exitSide, currX = 0, currZ = 1.05) {
    const waypoints = [];
    const isAfterB = CONFIG.isAfterBLayout && CONFIG.isAfterBLayout();

    // 1. Route cleanly from dining interior through 1.80m double glass door
    // Before: Keep-right East leaf (+0.45);
    // After B: Zero-Crossing 3-Lane Planar Doorway (Left Enter -0.56 | Center Exit 0.00 | Right Enter +0.56)
    const doorExitX = isAfterB ? 0.00 : 0.45;
    if (currZ > 1.25 && this.navGrid) {
      if (isAfterB && currZ > 1.95) {
        // After B ONLY: approach along South foyer (Z=2.55, parallel to wood slat screen & 0.87m South of Entry peel Z=1.68)
        // -> converge smoothly at Center Exit (0.00, 2.35) -> straight North through (0.00, 1.10) -> (0.00, 0.24) -> ZERO crossings!
        const stageX = currX < -0.55 ? -0.65 : (currX > 0.55 ? 0.65 : 0.00);
        const stageZ = 2.55;
        const toStage = this.navGrid.findPath(currX, currZ, stageX, stageZ);
        if (toStage && toStage.length > 0) {
          toStage.forEach(pt => {
            waypoints.push({ x: pt.x, z: pt.z, type: 'nav_astar' });
          });
        } else {
          waypoints.push({ x: stageX, z: stageZ, type: 'nav' });
        }
        waypoints.push({ x: 0.00, z: 2.30, type: 'dining_portal_approach' });
        waypoints.push({ x: 0.00, z: 1.10, type: 'dining_portal_approach', passZNorth: 1.08 });
        waypoints.push({ x: 0.00, z: 0.24, type: 'nav', passZNorth: 0.30 });
      } else {
        const doorPath = this.navGrid.findPath(currX, currZ, doorExitX, 1.10);
        if (doorPath && doorPath.length > 0) {
          doorPath.forEach((pt, idx) => {
            waypoints.push({
              x: pt.x,
              z: pt.z,
              type: idx === doorPath.length - 1 ? 'dining_portal_approach' : 'nav_astar'
            });
          });
        } else {
          waypoints.push({ x: doorExitX, z: 1.10, type: 'dining_portal_approach', passZNorth: isAfterB ? 1.08 : undefined });
        }
        if (isAfterB) {
          waypoints.push({ x: 0.00, z: 0.24, type: 'nav', passZNorth: 0.30 });
        } else {
          waypoints.push({ x: doorExitX + (this.rng.next() - 0.5) * 0.10, z: 0.35, type: 'nav' });
        }
      }
    } else {
      waypoints.push({ x: Math.max(-2.2, Math.min(2.2, currX)), z: isAfterB ? 0.24 : 0.35, type: 'nav' });
    }

    // 2. Diverse item-based recycling stops (Step 9.5/9.6/9.9: Identical route probabilities & service times as Before;
    //    After B routes monotonically outward to matching symmetric tableware & stair exit with ZERO backtracking!)
    if (isAfterB) {
      const qLen = (id) => {
        const f = this.facilities[id];
        return f ? (f.queue.length + (f.currentStudent ? 1 : 0)) : 0;
      };
      const leftLoad = qLen('sink_left') + qLen(101) + qLen(102) + qLen(103) + qLen(104);
      const rightLoad = qLen('sink_right') + qLen(105) + qLen(106) + qLen(107) + qLen(108);
      const pickBalancedSide = (preferredSide, tol = 2) => {
        if (preferredSide === 'left' && leftLoad >= rightLoad + tol) return 'right';
        if (preferredSide === 'right' && rightLoad >= leftLoad + tol) return 'left';
        return preferredSide;
      };
      const getTableware = (s) => (s === 'left'
        ? { bowl: 101, tray: 102, chopsticks: 103, spoon: 104, sink: 'sink_left' }
        : { chopsticks: 105, spoon: 106, bowl: 107, tray: 108, sink: 'sink_right' });

      if (routeKey === 'routeA') {
        const side = pickBalancedSide(exitSide === 'left' ? 'left' : 'right', 2);
        waypoints.push(...this.buildStairAscendWaypoints(side, { washAtTop: false }));
      } else if (routeKey === 'routeB') {
        // Identical bin probabilities as Before (#4: 45%, #5: 27.5%, #6: 27.5%); monotonically continue outward!
        const wasteBin = this.rng.next() < 0.45 ? 4 : (this.rng.next() < 0.5 ? 5 : 6);
        const naturalSide = (wasteBin === 6 || wasteBin === 4) ? 'left' : 'right';
        const side = pickBalancedSide(naturalSide, 3);
        const tw = getTableware(side);
        const utensilId = this.rng.next() < 0.5 ? tw.chopsticks : tw.spoon;
        const doWash = this.rng.next() < 0.35;
        waypoints.push({ facilityId: wasteBin, type: 'facility_service' });
        waypoints.push({ facilityId: utensilId, type: 'facility_service' });
        waypoints.push({ facilityId: tw.tray, type: 'facility_service', dropProp: true });
        waypoints.push(...this.buildStairAscendWaypoints(side, { washAtTop: doWash, optionalWash: true }));
      } else if (routeKey === 'routeC') {
        // Food waste #7 (+0.30): naturally continues Right (+1.42..+2.26 -> Right Stair), balancing to Left when Right is busier!
        const stairBiasRight = (this.metrics.stairUsage.right || 0) > (this.metrics.stairUsage.left || 0) + 5;
        const side = (stairBiasRight && leftLoad <= rightLoad) ? 'left' : pickBalancedSide('right', 2);
        const tw = getTableware(side);
        const utensilId = this.rng.next() < 0.65 ? tw.chopsticks : tw.spoon;
        const doWash = this.rng.next() < 0.45;
        waypoints.push({ facilityId: 7, type: 'facility_service' });
        waypoints.push({ facilityId: utensilId, type: 'facility_service' });
        waypoints.push({ facilityId: tw.bowl, type: 'facility_service', dropProp: true });
        waypoints.push(...this.buildStairAscendWaypoints(side, { washAtTop: doWash, optionalWash: true }));
      } else if (routeKey === 'routeD') {
        const binId = this.rng.next() < 0.45 ? 4 : (this.rng.next() < 0.5 ? 5 : 6);
        const naturalSide = (binId === 6 || binId === 4) ? 'left' : 'right';
        const side = pickBalancedSide(naturalSide, 3);
        const tw = getTableware(side);
        const utensilId = this.rng.next() < 0.5 ? tw.chopsticks : tw.spoon;
        waypoints.push({ facilityId: binId, type: 'facility_service' });
        waypoints.push({ facilityId: utensilId, type: 'facility_service' });
        waypoints.push({ facilityId: tw.tray, type: 'facility_service', dropProp: true });
        waypoints.push(...this.buildStairAscendWaypoints(side, { washAtTop: true, optionalWash: false }));
      } else {
        // Route E (Waste + Food Waste #7 + Bowl-set + mandatory Top-Platform Sink) — strictly monotonic X order toward exit side!
        const wasteId = this.rng.next() < 0.6 ? 4 : (this.rng.next() < 0.5 ? 5 : 6);
        const preferredSide = wasteId === 5 ? 'right' : pickBalancedSide(exitSide === 'left' ? 'left' : 'right', 2);
        const tw = getTableware(preferredSide);
        const utensilId = this.rng.next() < 0.5 ? tw.chopsticks : tw.spoon;
        if (preferredSide === 'left') {
          // Moving Right -> Left: visit eastern bin first (#5 or #7), then western bin (#7 or #4/#6)
          if (wasteId === 5) {
            waypoints.push({ facilityId: 5, type: 'facility_service' });
            waypoints.push({ facilityId: 7, type: 'facility_service' });
          } else {
            waypoints.push({ facilityId: 7, type: 'facility_service' });
            waypoints.push({ facilityId: wasteId, type: 'facility_service' });
          }
        } else {
          // Moving Left -> Right: visit western bin first (#6/#4 or #7), then eastern bin (#7 or #5)
          if (wasteId === 5) {
            waypoints.push({ facilityId: 7, type: 'facility_service' });
            waypoints.push({ facilityId: 5, type: 'facility_service' });
          } else {
            waypoints.push({ facilityId: wasteId, type: 'facility_service' });
            waypoints.push({ facilityId: 7, type: 'facility_service' });
          }
        }
        waypoints.push({ facilityId: utensilId, type: 'facility_service' });
        waypoints.push({ facilityId: tw.bowl, type: 'facility_service', dropProp: true });
        waypoints.push(...this.buildStairAscendWaypoints(preferredSide, { washAtTop: true, optionalWash: false }));
      }
      return waypoints;
    }

    // Before Layout (100% Preserved!)
    if (routeKey === 'routeA') {
      // Direct exit (e.g. finished bottled drink / takeout)
      waypoints.push(...this.buildStairAscendWaypoints(exitSide));
    } else if (routeKey === 'routeB') {
      // Tray-set student: Waste (#5 Paper / #6 Recycle / #4 General Waste) -> Tray (#3) -> Left Utensil (#1/#2) -> Optional Sink -> Stair exit
      const wasteBin = this.rng.next() < 0.45 ? 4 : (this.rng.next() < 0.5 ? 5 : 6);
      const utensilId = this.rng.next() < 0.5 ? 2 : 1;
      waypoints.push({ facilityId: wasteBin, type: 'facility_service' });
      waypoints.push({ facilityId: 3, type: 'facility_service', dropProp: true });
      waypoints.push({ facilityId: utensilId, type: 'facility_service', dropProp: true });
      if (this.rng.next() < 0.35) {
        waypoints.push({ facilityId: 'sink', type: 'facility_service', dropProp: true, optional: true });
      }
      waypoints.push(...this.buildStairAscendWaypoints(exitSide));
    } else if (routeKey === 'routeC') {
      // Bowl-set student: Food waste (#7) -> Bowl (#8 small or #9 large) -> Right Utensil (#10/#11) -> Optional Sink -> Stair exit
      const bowlId = this.rng.next() < 0.5 ? 8 : 9;
      const utensilId = this.rng.next() < 0.65 ? 10 : 11;
      waypoints.push({ facilityId: 7, type: 'facility_service' });
      waypoints.push({ facilityId: bowlId, type: 'facility_service', dropProp: true });
      waypoints.push({ facilityId: utensilId, type: 'facility_service', dropProp: true });
      if (this.rng.next() < 0.45) {
        waypoints.push({ facilityId: 'sink', type: 'facility_service', dropProp: true, optional: true });
      }
      waypoints.push(...this.buildStairAscendWaypoints(exitSide));
    } else if (routeKey === 'routeD') {
      // Tray-set + mandatory handwashing: Waste (#5/#6/#4) -> Tray (#3) -> Utensil (#1/#2) -> Sink -> Stair exit
      const binId = this.rng.next() < 0.45 ? 4 : (this.rng.next() < 0.5 ? 5 : 6);
      const utensilId = this.rng.next() < 0.5 ? 2 : 1;
      waypoints.push({ facilityId: binId, type: 'facility_service' });
      waypoints.push({ facilityId: 3, type: 'facility_service', dropProp: true });
      waypoints.push({ facilityId: utensilId, type: 'facility_service', dropProp: true });
      waypoints.push({ facilityId: 'sink', type: 'facility_service', dropProp: true });
      waypoints.push(...this.buildStairAscendWaypoints(exitSide));
    } else {
      // Route E (Bowl-set + Waste + Food Waste + mandatory Sink)
      const wasteId = this.rng.next() < 0.6 ? 4 : (this.rng.next() < 0.5 ? 5 : 6);
      const bowlId = this.rng.next() < 0.5 ? 8 : 9;
      const utensilId = this.rng.next() < 0.5 ? 10 : 11;
      waypoints.push({ facilityId: wasteId, type: 'facility_service' });
      waypoints.push({ facilityId: 7, type: 'facility_service' });
      waypoints.push({ facilityId: bowlId, type: 'facility_service', dropProp: true });
      waypoints.push({ facilityId: utensilId, type: 'facility_service', dropProp: true });
      waypoints.push({ facilityId: 'sink', type: 'facility_service', dropProp: true });
      waypoints.push(...this.buildStairAscendWaypoints(exitSide));
    }
    return waypoints;
  }

  /**
   * Dynamically calculate facility service time based on configurable mean and variance
   * Identical Group 6 base operation times across BOTH Before and After B!
   */
  getServiceTimeForFacility(facilityId) {
    const cpTimes = CONFIG.currentParameters.serviceTimes || {};
    let cfg = null;

    if (facilityId === 'sink' || facilityId === 'sink_left' || facilityId === 'sink_right') {
      cfg = cpTimes.sink;
    } else {
      const activeStations = CONFIG.getActiveRecyclingStations ? CONFIG.getActiveRecyclingStations() : CONFIG.recyclingStations;
      const station = activeStations.find(s => s.id === facilityId) || CONFIG.recyclingStations.find(s => s.id === facilityId);
      if (station) {
        if (station.type === 'spoon') cfg = cpTimes.spoons;
        else if (station.type === 'chopsticks') cfg = cpTimes.chopsticks;
        else if (station.type === 'tray') cfg = cpTimes.tray;
        else if (station.type === 'trash') cfg = cpTimes.trash;
        else if (station.type === 'paper') cfg = cpTimes.paper;
        else if (station.type === 'plastic') cfg = cpTimes.plastic;
        else if (station.type === 'food_waste') cfg = cpTimes.foodWaste;
        else if (station.type === 'small_bowl') cfg = cpTimes.smallBowl;
        else if (station.type === 'large_bowl') cfg = cpTimes.largeBowl;
      }
    }

    const mean = cfg && cfg.mean !== undefined ? cfg.mean : 2.5;
    const variance = cfg && cfg.variance !== undefined ? cfg.variance : 0.5;
    const sample = mean + (this.rng.next() * 2 - 1) * variance;
    return Math.max(0.6, sample);
  }

  /**
   * Calculate physical queue spot for a slot in line
   * Step 9.4/9.6: Strictly kept clear of the 1.80m glass doorway & South Entry Lane!
   */
  getFacilityQueueSpot(facilityId, slotIndex) {
    const fac = this.facilities[facilityId];
    if (!fac) return { x: 0, z: 0, faceAngle: 0 };

    if (slotIndex === 0) {
      return fac.serviceSpot;
    }

    if (facilityId === 'sink') {
      // Before layout South-East Sink queue along right south wall
      const col = (slotIndex - 1) % 3;
      const row = Math.floor((slotIndex - 1) / 3);
      const qX = Math.max(1.18, Math.min(2.65, fac.serviceSpot.x - (col + 1) * 0.44));
      const qZ = Math.max(0.32, Math.min(0.78, fac.serviceSpot.z - row * 0.40));
      return { x: qX, z: qZ, faceAngle: 0 };
    }

    if (facilityId === 'sink_left' || facilityId === 'sink_right') {
      // Step 9.9 Item 2.3: Keep Top-Platform Sink queue neatly along the NORTH bay (Z in [-0.92, -0.74])
      // so non-washing exiting students glide straight past along Z ≈ -0.56 without ever being blocked!
      const isLeft = facilityId === 'sink_left';
      const offsets = [
        { dx: isLeft ? 0.30 : -0.30, dz: 0.04 },
        { dx: isLeft ? -0.30 : 0.30, dz: 0.04 },
        { dx: isLeft ? 0.42 : -0.42, dz: 0.16 },
        { dx: isLeft ? -0.42 : 0.42, dz: 0.16 }
      ];
      const off = offsets[(slotIndex - 1) % offsets.length];
      const qX = isLeft
        ? Math.min(-9.46, Math.max(-10.34, fac.serviceSpot.x + off.dx))
        : Math.max(9.46, Math.min(10.34, fac.serviceSpot.x + off.dx));
      const qZ = Math.max(-0.92, Math.min(-0.72, fac.serviceSpot.z + off.dz));
      return { x: qX, y: fac.serviceSpot.y || 2.89, z: qZ, faceAngle: Math.PI };
    }

    // Recycling stations: snake laterally along north counter frontage
    // After B ONLY: Staggered hexagonal own-wing queue (5 cols x 2 rows = 10 spots on own wing, 0.425m min separation > 0.42m!)
    // Zero cross-wing interference, zero collision bulge south into doorway (Row 0 Z=-0.17, Row 1 Z=+0.20, 0.48m clear of Entry strip Z=0.68)!
    const isAfterB = CONFIG.isAfterBLayout && CONFIG.isAfterBLayout();
    if (isAfterB) {
      const isLeftHalf = fac.serviceSpot.x < 0;
      const ownDir = isLeftHalf ? -1 : 1;
      const idx = slotIndex - 1;
      const col = idx % 5;
      const row = Math.min(1, Math.floor(idx / 5));
      const baseStartX = isLeftHalf ? Math.min(-0.72, fac.serviceSpot.x - 0.42) : Math.max(0.72, fac.serviceSpot.x + 0.42);
      const staggerX = row === 1 ? (ownDir * 0.21) : 0;
      const qX = Math.max(-2.68, Math.min(2.68, baseStartX + staggerX + ownDir * (col * 0.42)));
      const qZ = row === 0 ? -0.17 : 0.20;
      return { x: qX, z: qZ, faceAngle: fac.serviceSpot.faceAngle };
    }

    const sideDir = fac.serviceSpot.x >= 0 ? -1 : 1;
    const col = (slotIndex - 1) % 4;
    const row = Math.floor((slotIndex - 1) / 4);
    const qX = Math.max(-2.45, Math.min(2.45, fac.serviceSpot.x + sideDir * (col + 1) * 0.42));
    const qZ = Math.max(-0.16, Math.min(0.30, fac.serviceSpot.z + 0.12 + row * 0.20));

    return {
      x: qX,
      z: qZ,
      faceAngle: fac.serviceSpot.faceAngle
    };
  }

  /**
   * Unified single-facility simultaneous waiting queue count (identical across Before, After A & After B).
   * Strictly counts ONLY students in fac.queue who are genuinely standing/waiting in line:
   * - Excludes fac.currentStudent (actively operating / returning / washing hands)
   * - Excludes normal walkers, avoiding/detouring walkers, and brief <0.5s slowdowns
   * - Requires either behaviorState === 'Queueing' (at queue spot) OR continuously stopped (<0.15 m/s for >=0.50s) within 0.70m of queue spot
   */
  getFacilityWaitingQueueCount(fac) {
    if (!fac || !fac.queue || fac.queue.length === 0) return 0;
    let waiting = 0;
    for (let i = 0; i < fac.queue.length; i++) {
      const s = fac.queue[i];
      if (!s || s._isDespawned || s.isCompleted) continue;
      if (s.behaviorState === 'Queueing') {
        waiting++;
      } else if ((s._queueStoppedTimer || 0) >= 0.50) {
        const spot = this.getFacilityQueueSpot(fac.id, i + 1);
        const dSpot = Math.hypot(spot.x - s.position.x, spot.z - s.position.z);
        if (dSpot < 0.70) {
          waiting++;
        }
      }
    }
    return waiting;
  }

  /**
   * Check if a 2D spawn location is clear of any active students
   */
  isSpawnLocationClear(x, z, requiredClearance = 0.65) {
    for (let s of this.students) {
      const dx = s.position.x - x;
      const dz = s.position.z - z;
      if (Math.hypot(dx, dz) < requiredClearance) {
        return false;
      }
    }
    return true;
  }

  /**
   * Spawn a student entering from a staircase (Stream 1 or 2)
   */
  spawnEnteringStudent(side = 'left') {
    if (this._editModeLock) return null;
    if (this.students.length >= this.maxStudents) return null;
    if (CONFIG.currentParameters.stopSpawning) return null;

    // Enforce one-way stair entry constraint
    if (CONFIG.currentParameters.oneWayStairs) {
      if (CONFIG.currentParameters.oneWayStairs[side] === 'exit_only') {
        side = side === 'left' ? 'right' : 'left';
      }
    }

    const stairEndpoints = CONFIG.getStairEndpoints(side);
    const spawnX = stairEndpoints.descendingNodes.spawn.x;
    const spawnY = CONFIG.stairs[side].height || 2.89;
    const spawnZ = stairEndpoints.descendingNodes.spawn.z;

    if (!this.isSpawnLocationClear(spawnX, spawnZ, 0.48)) {
      this.pendingEntranceQueue.push({ type: 'A', preferredSide: side, retryTimer: 0 });
      return null;
    }

    return this.createAndAddStudent('A', side, spawnX, spawnY, spawnZ, stairEndpoints);
  }

  /**
   * Spawn a student exiting the dining area (Stream 3) executing Routes A..E
   * Step 9.4: Prefer transitioning an active seated 'Eating' diner first so Stream 3 drives real seat turnover!
   */
  spawnDiningStudent() {
    if (this._editModeLock) return null;
    if (CONFIG.currentParameters.stopSpawning) return null;

    // 1. Prefer transitioning an existing Eating diner (shortest remaining meal time)
    let bestDiner = null;
    let minRemaining = Infinity;
    for (let i = 0; i < this.students.length; i++) {
      const s = this.students[i];
      if (s.behaviorState === 'Eating' && s.isSeated && !s._isDespawned) {
        const rem = s.diningRemainingTime !== undefined ? s.diningRemainingTime : 30;
        if (rem < minRemaining) {
          minRemaining = rem;
          bestDiner = s;
        }
      }
    }
    if (bestDiner) {
      this.transitionDinerToExiting(bestDiner);
      return bestDiner;
    }

    if (this.students.length >= this.maxStudents) return null;

    // 2. Fallback when no seated diners exist yet: pick an Available seat's open-aisle approachPos
    const routeKey = this.pickRouteKey();
    let originSeat = null;
    let spawnX = 0.0 + (this.rng.next() - 0.5) * 0.4;
    let spawnY = 0.0;
    let spawnZ = 1.65;

    if (this.diningTableManager && this.diningTableManager.getAvailableSeats) {
      const availableSeats = this.diningTableManager.getAvailableSeats();
      if (availableSeats.length > 0) {
        const seat = availableSeats[Math.floor(this.rng.next() * availableSeats.length)];
        originSeat = seat;
        const ap = seat.approachPos || { x: seat.worldPos.x, z: seat.side === 'north' ? seat.worldPos.z - 0.50 : seat.worldPos.z + 0.50 };
        spawnX = ap.x;
        spawnZ = ap.z;
      }
    }

    const exitSide = this.chooseExitStair(null, spawnX, spawnZ);

    if (!this.isSpawnLocationClear(spawnX, spawnZ, 0.44)) {
      this.pendingEntranceQueue.push({ type: routeKey, preferredSide: exitSide, retryTimer: 0 });
      return null;
    }

    return this.createAndAddDiningStudent(routeKey, exitSide, spawnX, spawnY, spawnZ, originSeat);
  }

  /**
   * Spawn a student with legacy/manual trigger
   */
  spawnStudent(forcedType = null, preferredSide = null) {
    if (this.students.length >= this.maxStudents) return null;

    let type = forcedType;
    if (!type) {
      const rand = this.rng.next();
      if (rand < 0.3) return this.spawnEnteringStudent(preferredSide || (this.rng.next() < 0.5 ? 'left' : 'right'));
      return this.spawnDiningStudent();
    }

    if (type === 'A') {
      return this.spawnEnteringStudent(preferredSide || 'left');
    }

    // Manual Types B, C, D, E mapped to routes
    const routeMap = { 'B': 'routeA', 'C': 'routeB', 'D': 'routeC', 'E': 'routeD' };
    const routeKey = routeMap[type] || 'routeA';
    const spawnX = 0.15 + (this.rng.next() - 0.5) * 0.4;
    const exitSide = preferredSide || this.chooseExitStair(null, spawnX, 1.55);
    return this.createAndAddDiningStudent(routeKey, exitSide, spawnX, 0.0, 1.55);
  }

  /**
   * Step 9.1 Stair Selection Mechanism:
   * Supports Fixed Ratio (default 50/50) and Dynamic Routing with hysteresis (3.0m threshold)
   */
  chooseExitStair(student = null, currentX = 0, currentZ = 0) {
    // 1. One-way layout constraints take strict priority
    if (CONFIG.currentParameters.oneWayStairs) {
      if (CONFIG.currentParameters.oneWayStairs.left === 'entry_only') return 'right';
      if (CONFIG.currentParameters.oneWayStairs.right === 'entry_only') return 'left';
    }

    const mode = CONFIG.currentParameters.stairSelectionMode || 'fixed';
    if (mode === 'dynamic') {
      const epLeft = CONFIG.getStairEndpoints('left').ascendingNodes.entry;
      const epRight = CONFIG.getStairEndpoints('right').ascendingNodes.entry;

      const distLeft = Math.hypot(epLeft.x - currentX, epLeft.z - currentZ);
      const distRight = Math.hypot(epRight.x - currentX, epRight.z - currentZ);

      // Congestion estimation at each staircase
      let leftQueue = 0;
      let rightQueue = 0;
      for (const s of this.students) {
        if (s === student) continue;
        if (s.position.x < -2.2) leftQueue++;
        else if (s.position.x > 2.2) rightQueue++;
      }

      // Cost function: distance + 2.0m equivalent per queued person
      const costLeft = distLeft + leftQueue * 2.0;
      const costRight = distRight + rightQueue * 2.0;

      // Hysteresis threshold of 3.0m to prevent rapid oscillation / ping-ponging
      const hysteresis = 3.0;
      if (costLeft + hysteresis < costRight) {
        return 'left';
      } else if (costRight + hysteresis < costLeft) {
        return 'right';
      } else {
        return distLeft <= distRight ? 'left' : 'right';
      }
    }

    // Default Fixed Ratio mode (default 50/50)
    const leftRatio = CONFIG.currentParameters.exitStairRatioLeft !== undefined ? CONFIG.currentParameters.exitStairRatioLeft : 50;
    return (this.rng.next() * 100 < leftRatio) ? 'left' : 'right';
  }

  recordStairAscent(side) {
    if (side === 'left') {
      this.metrics.stairUsage.left++;
    } else if (side === 'right') {
      this.metrics.stairUsage.right++;
    }
    const total = this.metrics.stairUsage.left + this.metrics.stairUsage.right;
    if (total > 0) {
      this.metrics.stairUsage.leftRatioActual = (this.metrics.stairUsage.left / total) * 100;
      this.metrics.stairUsage.rightRatioActual = (this.metrics.stairUsage.right / total) * 100;
    }
  }

  /**
   * Step 9.3/9.7: Dynamic Ascending Stair Waypoints + 1.00m Top Platform Traversal + Optional Top-Platform Sink (After B)
   * Corridor -> Bottom -> Lower Flight -> Mid Landing -> Upper Flight -> Top Platform -> [Optional Top Sink] -> Top Exit Despawn
   */
  buildStairAscendWaypoints(side, opts = {}) {
    this.recordStairAscent(side);
    const ep = CONFIG.getStairEndpoints(side);
    const nodes = ep.ascendingNodes;
    const halfD = ep.metrics ? ep.metrics.halfD : (CONFIG.stairs[side].depth / 2);
    const isAfterB = CONFIG.isAfterBLayout && CONFIG.isAfterBLayout();
    const washAtTop = !!(opts && typeof opts === 'object' && opts.washAtTop && isAfterB);
    const optionalWash = !!(opts && typeof opts === 'object' && opts.optionalWash);

    const waypoints = [];
    if (isAfterB) {
      // Step 9.10 Item 5.2: Step cleanly past outer crate (±2.68) directly into North ascending stair mouth!
      const approachX = side === 'left' ? -2.92 : 2.92;
      waypoints.push({ x: approachX, z: -0.36, y: 0.0, type: 'stair_approach', side: side });
      waypoints.push({ x: nodes.entry.x, z: nodes.entry.z, y: 0.0, type: 'stair_entry', side: side, dropProp: true });
      waypoints.push({ x: nodes.low.x, z: nodes.low.z, y: 0.0, type: 'stair_low', side: side });
    } else {
      const dynamicApproach = CONFIG.stairLocalToWorld(side, ep.upLaneLx || 0, 0.0, -halfD - 1.05);
      waypoints.push({ x: dynamicApproach.x, z: dynamicApproach.z, y: 0.0, type: 'stair_approach', side: side });
      waypoints.push({ x: nodes.entry.x, z: nodes.entry.z, y: 0.0, type: 'stair_entry', side: side, dropProp: true });
      waypoints.push({ x: nodes.low.x, z: nodes.low.z, y: 0.0, type: 'stair_low', side: side });
    }

    nodes.steps.forEach((step, idx) => {
      waypoints.push({ x: step.x, z: step.z, y: step.y, type: 'stair_step', side: side, stepIndex: idx, zone: step.zone });
    });

    const topH = CONFIG.stairs[side].height || 2.89;
    waypoints.push({ x: nodes.top.x, z: nodes.top.z, y: topH, type: 'stair_top', side: side });

    if (washAtTop) {
      // Step 9.7 Item 3: Wash hands at Stair-Top Platform Sink AFTER finishing the stairs, then immediately exit!
      const topSinkId = side === 'left' ? 'sink_left' : 'sink_right';
      waypoints.push({ facilityId: topSinkId, type: 'facility_service', dropProp: true, optional: optionalWash, onTopPlatform: true, side: side });
    } else if (nodes.topMid) {
      // Physically walk across the 1.00m Top Platform before exiting!
      waypoints.push({ x: nodes.topMid.x, z: nodes.topMid.z, y: topH, type: 'stair_top', side: side });
    }

    waypoints.push({ x: nodes.exit.x, z: nodes.exit.z, y: topH, type: 'exit_scene', exitSide: side, side: side, stairTopExit: true });
    return waypoints;
  }

  /**
   * Step 9.3/9.7: Dynamic Descending Stair Waypoints across 1.00m Top Platform -> Upper Flight -> Mid Landing -> Lower Flight -> Corridor
   */
  buildStairDescendWaypoints(side) {
    const ep = CONFIG.getStairEndpoints(side);
    const nodes = ep.descendingNodes;
    const topH = CONFIG.stairs[side].height || 2.89;
    const waypoints = [];
    if (nodes.topMid) {
      waypoints.push({ x: nodes.topMid.x, z: nodes.topMid.z, y: topH, type: 'stair_top_nav', side: side });
    }
    waypoints.push({ x: nodes.top.x, z: nodes.top.z, y: topH, type: 'stair_top_nav', side: side });
    nodes.steps.forEach((step, idx) => {
      waypoints.push({ x: step.x, z: step.z, y: step.y, type: 'stair_step_down', side: side, stepIndex: idx, zone: step.zone });
    });
    waypoints.push({ x: nodes.low.x, z: nodes.low.z, y: 0.0, type: 'stair_low_nav', side: side });
    waypoints.push({ x: nodes.corridor.x, z: nodes.corridor.z, y: 0.0, type: 'stair_corridor_nav', side: side });
    return waypoints;
  }

  /**
   * Create Dining Student executing Route A, B, C, D, or E using NavGrid A* routing
   */
  createAndAddDiningStudent(routeKey, exitSide, spawnX, spawnY, spawnZ, originSeat = null) {
    // Enforce one-way stair exit constraint
    if (CONFIG.currentParameters.oneWayStairs) {
      if (CONFIG.currentParameters.oneWayStairs[exitSide] === 'entry_only') {
        exitSide = exitSide === 'left' ? 'right' : 'left';
      }
    }

    const baseSpeed = CONFIG.currentParameters.avgWalkSpeed || 1.15;
    const speedVar = CONFIG.currentParameters.speedVariance || 0.18;
    const walkSpeed = baseSpeed * (1 + (this.rng.next() * 2 - 1) * speedVar);

    const hasTray = routeKey !== 'routeA';
    const propType = routeKey === 'routeC' ? 'bowl' : 'tray';

    const studentOptions = {
      id: this.nextStudentId(),
      priority: Math.floor(this.rng.next() * 1000) + 2000,
      type: routeKey.replace('route', 'Route '),
      x: spawnX,
      y: spawnY,
      z: spawnZ,
      walkSpeed: walkSpeed,
      isExiting: true,
      hasTray: hasTray,
      propType: propType,
      originSeat: null, // Already spawned in open aisle; seat remains Available
      initialState: routeKey === 'routeA' ? 'WALKING_TO_EXIT' : 'Walking'
    };

    const waypoints = this.buildDiningStudentWaypoints(originSeat, routeKey, exitSide, spawnX, spawnZ);
    studentOptions.waypoints = waypoints;
    const student = new StudentModel(studentOptions, this.assets);
    student.exitSide = exitSide;
    student.priority = Math.max(student.priority || 50, 65);
    if (this.debugMode) student.setDebugMode(true, this.scene);

    this.addStudent(student);
    this.metrics.totalEntered++;
    if (this.metricsCollector) {
      this.metricsCollector.onStudentEnter(student, 'Cafeteria Door');
    }
    return student;
  }

  /**
   * Create student instance and build dynamic waypoints based on current stair rotation (Type A)
   */
  createAndAddStudent(type, side, spawnX, spawnY, spawnZ, stairEndpoints) {
    const baseSpeed = CONFIG.currentParameters.avgWalkSpeed || 1.15;
    const speedVar = CONFIG.currentParameters.speedVariance || 0.18;
    const walkSpeed = baseSpeed * (1 + (this.rng.next() * 2 - 1) * speedVar);

    // Step 9.7 Item 7.4: Assign sheep_student & leaf_student ONCE EACH per full run into normal entering flow
    // Zero extra headcount, identical speed/priority/collision radius, full normal lifecycle!
    let assignedCharId = null;
    if (type === 'A') {
      this._enteringSpawnCounter = (this._enteringSpawnCounter || 0) + 1;
      if (!this.specialSpawned?.sheep_student && this._enteringSpawnCounter === 1) {
        assignedCharId = 'sheep_student';
        this.specialSpawned = this.specialSpawned || {};
        this.specialSpawned.sheep_student = true;
        this.specialSpawnCount = this.specialSpawnCount || { sheep_student: 0, leaf_student: 0 };
        this.specialSpawnCount.sheep_student++;
      } else if (!this.specialSpawned?.leaf_student && this._enteringSpawnCounter === 2) {
        assignedCharId = 'leaf_student';
        this.specialSpawned = this.specialSpawned || {};
        this.specialSpawned.leaf_student = true;
        this.specialSpawnCount = this.specialSpawnCount || { sheep_student: 0, leaf_student: 0 };
        this.specialSpawnCount.leaf_student++;
      }
    }

    const studentOptions = {
      id: this.nextStudentId(),
      priority: Math.floor(this.rng.next() * 1000),
      type: type,
      characterId: assignedCharId,
      x: spawnX,
      y: spawnY,
      z: spawnZ,
      walkSpeed: walkSpeed,
      hasTray: false // Step 9.2/9.3: Entering students are always empty-handed
    };

    if (type === 'A') {
      // Type A: Top Entrance -> Stair Descent (South Lane in After B!) -> Corridor -> WEST leaf of 1.80m glass door (-0.45) -> Dining Interior
      const descWps = this.buildStairDescendWaypoints(side);
      const lastDesc = descWps[descWps.length - 1];
      const entryGoalX = -0.45 + (this.rng.next() - 0.5) * 0.14;
      const entryGoalZ = 1.85;
      const isAfterB = CONFIG.isAfterBLayout && CONFIG.isAfterBLayout();
      const hasCorridorBarrier = this.hasCorridorCustomBarrier();
      let corridorToDining = [];

      if (isAfterB && !hasCorridorBarrier) {
        // After B ONLY: Zero-Crossing Planar 3-Lane Doorway (Left Enter -0.56 | Center Exit 0.00 | Right Enter +0.56)
        // North approach at Z=0.68 (0.11m clear of SouthWall Z=0.79 & 0.44m South of Exit strip Z=0.24)
        // Tight-turn corner anchors at (±0.56, 0.68) -> (±0.56, 1.12) -> (±0.56, 1.66) prevent SouthWall clipping,
        // then immediately peel outward along Z=1.68 (0.17m clear of SouthWall Z=1.51 & 0.87m North of Exiting foyer Z=2.55)!
        const enterX = side === 'left' ? -0.56 : 0.56;
        const approachX = side === 'left' ? -2.05 : 2.05;
        const peelX = side === 'left' ? -1.85 : 1.85;
        corridorToDining = [
          { x: approachX, z: 0.68, type: 'corridor_nav' },
          { x: enterX, z: 0.68, type: 'corridor_nav', tightTurn: true },
          { x: enterX, z: 1.12, type: 'doorway_entry', passZSouth: 1.10 },
          { x: enterX, z: 1.66, type: 'doorway_entry', passZSouth: 1.62 },
          { x: peelX, z: 1.68, type: 'dining_aisle_entry' }
        ];
      } else if (this.navGrid && lastDesc) {
        const navPath = this.navGrid.findPath(lastDesc.x, lastDesc.z, entryGoalX, entryGoalZ);
        if (navPath && navPath.length > 0) {
          corridorToDining = navPath.map((p, idx) => ({
            x: p.x,
            z: p.z,
            type: idx === navPath.length - 1 ? 'dining_aisle_entry' : 'corridor_nav'
          }));
        }
      }
      if (corridorToDining.length === 0) {
        corridorToDining = [
          { x: -0.45, z: 0.56, type: 'corridor_nav' },
          { x: -0.45, z: 1.12, type: 'doorway_entry' },
          { x: entryGoalX, z: entryGoalZ, type: 'dining_aisle_entry' }
        ];
      }
      studentOptions.waypoints = [
        ...descWps,
        ...corridorToDining
      ];
    } else {
      return this.createAndAddDiningStudent('routeA', side, spawnX, spawnY, spawnZ);
    }

    const student = new StudentModel(studentOptions, this.assets);
    // Explicitly enter strict 3D Stair Zone (descending from Top Entrance)
    student.entrySide = side;
    student.stairZone = { side: side, direction: 'down' };
    student.setBehaviorState('Walking Downstairs');
    if (this.debugMode) {
      student.setDebugMode(true, this.scene);
    }

    this.addStudent(student);
    this.metrics.totalEntered++;
    if (this.metricsCollector) {
      this.metricsCollector.onStudentEnter(student, side === 'left' ? 'Left Stair' : 'Right Stair');
    }
    return student;
  }

  addStudent(student) {
    this.students.push(student);
    this.scene.add(student.mesh);
  }

  /**
   * Deterministic Exit and Despawn Mechanism
   * Cleanly despawns an agent, releases queues, destroys 3D meshes, and preserves metrics
   */
  despawnStudent(student) {
    if (student._isDespawned) return;
    student._isDespawned = true;
    student.isCompleted = true;
    student.setBehaviorState('DESPAWNED');

    // 1. Release any occupied facility slot or queue
    this.leaveFacility(student);

    // Release any reserved/occupied dining seat cleanly via 4-state manager
    if (this.diningTableManager && this.diningTableManager.releaseSeat) {
      if (student.assignedSeat) {
        this.diningTableManager.releaseSeat(student.assignedSeat.id);
      }
      if (student.originSeat && (!student.assignedSeat || student.originSeat.id !== student.assignedSeat.id)) {
        this.diningTableManager.releaseSeat(student.originSeat.id);
      }
    } else if (student.originSeat) {
      student.originSeat.status = 'Available';
    }
    student.assignedSeat = null;
    student.originSeat = null;

    // 2. Accumulate metrics (Preserve statistics!)
    this.metrics.totalExited++;
    this.metrics.cumulativeExitedWaitTime += (student.waitingTime || 0);
    this.metrics.cumulativeExitedQueueTime += (student.queueWaitingTime || 0);
    this.metrics.cumulativeExitedBlockedTime += ((student.timeBlockedCongestion || 0) + (student.timeCourtesyWait || 0));
    this.metrics.cumulativeExitedNormalWalkTime += (student.timeNormalWalk || 0);
    this.metrics.cumulativeExitedDetourWalkTime += (student.timeDetourWalk || 0);
    this.metrics.cumulativeExitedServeTime += (student.timeServing || 0);
    this.metrics.totalBlockedWaitTime += (student.waitingTime || 0);
    this.metrics.totalQueueWaitTime += (student.queueWaitingTime || 0);
    this.metrics.totalWalkDistance += (student.totalDistanceWalked || 0);

    if (this.metricsCollector) {
      const exitLoc = student.exitSide === 'left' ? 'Left Stair' : (student.exitSide === 'right' ? 'Right Stair' : (student.position.x < 0 ? 'Left Stair' : (student.position.x > 0 ? 'Right Stair' : 'Cafeteria Door')));
      this.metricsCollector.onStudentExit(student, exitLoc);
    }

    // 3. Destroy 3D scene meshes, canvas labels, animations
    student.destroy(this.scene);

    // 4. Remove from active students array (Clears collision radius & updates count)
    const idx = this.students.indexOf(student);
    if (idx !== -1) {
      this.students.splice(idx, 1);
    }

    console.log(`[StudentManager] Student ${student.id} (${student.type}) exited & despawned. Total exited: ${this.metrics.totalExited}, Remaining active: ${this.students.length}`);
  }

  removeStudent(student) {
    this.despawnStudent(student);
  }

  clearAll() {
    this.students.forEach(s => s.destroy(this.scene));
    this.students = [];
    this.pendingEntranceQueue = [];
    this.initFacilityQueues();
    if (this.diningTableManager) {
      if (this.diningTableManager.clearAllSeatsAndTrays) {
        this.diningTableManager.clearAllSeatsAndTrays();
      } else if (this.diningTableManager.seats) {
        this.diningTableManager.seats.forEach(seat => {
          this.diningTableManager.releaseSeat(seat.id);
        });
      }
    }
  }

  /**
   * Step 9.3 Requirement #3: Clear all students for Scene Editor Edit Mode
   * - Auto-pauses simulation and locks spawning
   * - Removes all student 3D models, tabletop trays/utensils, seat occupancy, queues & paths
   * - DOES NOT increment totalExited and DOES NOT alter saved historical research logs
   */
  clearAllForEditMode() {
    this.isRunning = false;
    this._editModeLock = true;

    this.students.forEach(s => s.destroy(this.scene));
    this.students = [];
    this.pendingEntranceQueue = [];
    this.initFacilityQueues();

    if (this.diningTableManager) {
      if (this.diningTableManager.clearAllSeatsAndTrays) {
        this.diningTableManager.clearAllSeatsAndTrays();
      } else if (this.diningTableManager.seats) {
        this.diningTableManager.seats.forEach(seat => this.diningTableManager.releaseSeat(seat.id));
      }
    }

    if (this.flowDiagramManager && this.flowDiagramManager.clear) {
      this.flowDiagramManager.clear();
    }

    this.updateTelemetryUI();
  }

  /**
   * Process virtual entrance queue (students waiting outside until entrance clears)
   */
  processEntranceQueue(dt) {
    if (this._editModeLock || CONFIG.currentParameters.stopSpawning) return;
    if (this.pendingEntranceQueue.length === 0) return;
    if (this.students.length >= this.maxStudents) return;

    for (let i = this.pendingEntranceQueue.length - 1; i >= 0; i--) {
      const item = this.pendingEntranceQueue[i];
      item.retryTimer += dt;

      const side = item.preferredSide;
      const stairEndpoints = CONFIG.getStairEndpoints(side);
      let spawnX, spawnY, spawnZ;

      if (item.type === 'A') {
        // Strictly spawn at Stair Top Entrance (never mid-stair!)
        spawnX = stairEndpoints.descendingNodes.spawn.x;
        spawnY = CONFIG.stairs[side].height || 2.89;
        spawnZ = stairEndpoints.descendingNodes.spawn.z;
      } else {
        spawnX = 0.2;
        spawnY = 0.0;
        spawnZ = 1.05;
      }

      if (this.isSpawnLocationClear(spawnX, spawnZ, 0.55)) {
        this.pendingEntranceQueue.splice(i, 1);
        this.createAndAddStudent(item.type, side, spawnX, spawnY, spawnZ, stairEndpoints);
        if (this.students.length >= this.maxStudents) break;
      }
    }
  }

  /**
   * Main per-frame animation and simulation update.
   * Strictly decouples deterministic 60Hz fixed-timestep physics from variable-framerate rendering
   * so 0.5x / 1x / 2x / 5x / 10x playback speeds produce 100% identical simulation results!
   */
  update(delta) {
    if (!this.isRunning || this._editModeLock) return;

    const mult = CONFIG.currentParameters.simSpeedMultiplier || 1.0;
    const clampedRawDelta = Math.min(Math.max(delta, 0), 0.1);
    const effectiveDelta = clampedRawDelta * mult;

    this.timeAccumulator += effectiveDelta;
    let steps = 0;
    const maxStepsPerFrame = 30; // Supports up to 10x even at 20 FPS without altering fixedTimeStep or skipping ticks
    while (this.timeAccumulator >= this.fixedTimeStep && steps < maxStepsPerFrame) {
      if (!this.isRunning) {
        this.timeAccumulator = 0;
        break;
      }
      this.fixedPhysicsTick(this.fixedTimeStep);
      this.timeAccumulator -= this.fixedTimeStep;
      steps++;
    }

    // Pure visual & skeletal animation sync (zero physics/metrics mutation!)
    const visualDelta = this.isRunning ? effectiveDelta : 0;
    this.students.forEach(s => s.updateVisuals(visualDelta));

    // Read-only UI telemetry sync
    this.updateClockUI();
    this.updateTelemetryUI();

    // Update Section 7 Debug Visuals if active
    if (this.debugMode) {
      this.updateDebugVisuals();
    }
  }

  /**
   * Fixed Timestep Physics Cycle (strictly 60 Hz, identical across Live 3D & Paired Batch Comparison!)
   */
  fixedPhysicsTick(dt) {
    const durationMins = CONFIG.currentParameters.simDuration || 1;
    const durationSeconds = durationMins * 60;
    const endMode = CONFIG.currentParameters.simulationEndMode || 'fixed';
    const maxTicks = durationMins > 0 ? Math.round(durationSeconds / dt) : 0;

    // Guard: if fixed-period limit already reached, stop immediately without extra ticks
    if (maxTicks > 0 && endMode !== 'drain' && (this.tickCount || 0) >= maxTicks) {
      this.simTime = durationSeconds;
      this.timeAccumulator = 0;
      this.pause();
      return;
    }

    this.tickCount = (this.tickCount || 0) + 1;
    this.simTime = this.tickCount * dt;

    let stopSpawningDueToDuration = false;
    if (maxTicks > 0 && this.tickCount > maxTicks && endMode === 'drain') {
      stopSpawningDueToDuration = true;
      if (this.students.length === 0) {
        this.metrics.additionalClearanceTime = Math.max(0, this.simTime - durationSeconds);
        this.pause();
        this.updateClockUI();
        this.updateTelemetryUI();
        return;
      }
    }

    // 1. 3-Stream Inflow/Outflow Generators
    const cp = CONFIG.currentParameters;
    if (!cp.stopSpawning && !stopSpawningDueToDuration) {
      let rateLeft = cp.inflowLeft !== undefined ? cp.inflowLeft : 14;
      let rateRight = cp.inflowRight !== undefined ? cp.inflowRight : 14;

      // Legal Demand Redistribution for One-way Stair layouts (Part 6 Fair Comparison)
      if (cp.oneWayStairs) {
        if (cp.oneWayStairs.left === 'entry_only' && cp.oneWayStairs.right === 'exit_only') {
          rateLeft = rateLeft + rateRight;
          rateRight = 0;
        } else if (cp.oneWayStairs.right === 'entry_only' && cp.oneWayStairs.left === 'exit_only') {
          rateRight = rateLeft + rateRight;
          rateLeft = 0;
        }
      }

      // Stream 1: Left stair inflow
      if (rateLeft > 0) {
        this.inflowLeftTimer += dt;
        const intervalLeft = 60 / rateLeft;
        if (this.inflowLeftTimer >= intervalLeft) {
          this.inflowLeftTimer -= intervalLeft;
          this.spawnEnteringStudent('left');
        }
      }

      // Stream 2: Right stair inflow
      if (rateRight > 0) {
        this.inflowRightTimer += dt;
        const intervalRight = 60 / rateRight;
        if (this.inflowRightTimer >= intervalRight) {
          this.inflowRightTimer -= intervalRight;
          this.spawnEnteringStudent('right');
        }
      }

      // Stream 3: Cafeteria Dining Outflow
      const rateDining = cp.outflowDining !== undefined ? cp.outflowDining : 20;
      if (rateDining > 0) {
        this.outflowDiningTimer += dt;
        const intervalDining = 60 / rateDining;
        if (this.outflowDiningTimer >= intervalDining) {
          this.outflowDiningTimer -= intervalDining;
          this.spawnDiningStudent();
        }
      }
    }

    this.processEntranceQueue(dt);

    // 2. Facility queues update
    this.updateFacilityQueues(dt);

    // 2.5. Step 9.2: Update seated eating students
    for (let i = 0; i < this.students.length; i++) {
      const student = this.students[i];
      if (student.behaviorState === 'Eating') {
        student.diningRemainingTime = (student.diningRemainingTime || 30) - dt;
        if (student.diningRemainingTime <= 0) {
          this.transitionDinerToExiting(student);
        }
      }
    }

    // 3. Spatial hash grid
    this.buildSpatialGrid();

    // 4. Update individual student AI, avoidance, and deadlock checks
    for (let i = this.students.length - 1; i >= 0; i--) {
      const student = this.students[i];
      this.updateStudentAI(student, dt);

      if (student.isCompleted) {
        this.removeStudent(student);
      } else if (this.metricsCollector) {
        this.metricsCollector.updateStudentTick(student, dt);
      }
    }

    // 5. Agent-Agent hard non-penetration solver
    this.resolveAgentCollisions();

    // 6. Static obstacle collisions (Walls, counters, sink)
    this.resolveObstacleCollisions();

    // 7. Dynamic Stair Elevation based on 360-degree rotation
    this.students.forEach(s => this.updateStairsElevation(s));

    // 7.5. Deterministic Fixed-Timestep Student Physics (speed lerp, timers, displacement, state classification & replanning)
    const nStu = this.students.length;
    for (let i = 0; i < nStu; i++) {
      const s = this.students[i];
      let hasCrowd = false;
      for (let j = 0; j < nStu; j++) {
        if (i === j) continue;
        const dx = this.students[j].position.x - s.position.x;
        const dz = this.students[j].position.z - s.position.z;
        if (dx * dx + dz * dz < 0.85 * 0.85) {
          hasCrowd = true;
          break;
        }
      }
      s.hasNearbyCrowd = hasCrowd;
      s.updatePhysics(dt);

      if (s.classifiedState === 'Navigation Error' && s.zeroDisplacementTimer > 8.0 && (s._replanCooldown || 0) <= 0 && !s.stairZone && !s.isSeated) {
        s._replanCooldown = 3.0;
        this.replanStudentPath(s, true);
        s.zeroDisplacementTimer = 0;
      }
    }

    // 8. Step 6 Analytics & Heatmap Updates (all driven purely by fixed physics dt)
    if (this.metricsCollector) {
      this.metricsCollector.updateFacilityTick(dt);
      this.metricsCollector.updateConflictPairSeparation(dt);
      this.metricsCollector.updateTimeSeriesSnapshot(this.simTime);
    }
    if (this.heatmapManager) {
      this.heatmapManager.sample(dt);
    }

    // 9. Exact stop right after final tick (e.g. tick 3600 = exact 60.000s = 01:00)
    if (maxTicks > 0 && endMode !== 'drain' && this.tickCount >= maxTicks) {
      this.simTime = durationSeconds;
      this.timeAccumulator = 0;
      this.pause();
      this.students.forEach(s => s.updateVisuals(0));
      this.updateClockUI();
      this.updateTelemetryUI();
    }
  }

  buildSpatialGrid() {
    this.grid = new Map();
    this.cellSize = 0.6;

    this.students.forEach(s => {
      const cx = Math.floor(s.position.x / this.cellSize);
      const cz = Math.floor(s.position.z / this.cellSize);
      const key = `${cx},${cz}`;
      if (!this.grid.has(key)) {
        this.grid.set(key, []);
      }
      this.grid.get(key).push(s);
    });
  }

  getNearbyStudents(student, radius = 0.85) {
    const nearby = [];
    const minCellX = Math.floor((student.position.x - radius) / this.cellSize);
    const maxCellX = Math.floor((student.position.x + radius) / this.cellSize);
    const minCellZ = Math.floor((student.position.z - radius) / this.cellSize);
    const maxCellZ = Math.floor((student.position.z + radius) / this.cellSize);

    for (let cx = minCellX; cx <= maxCellX; cx++) {
      for (let cz = minCellZ; cz <= maxCellZ; cz++) {
        const key = `${cx},${cz}`;
        const cell = this.grid.get(key);
        if (cell) {
          for (let other of cell) {
            if (other !== student) {
              const dx = other.position.x - student.position.x;
              const dz = other.position.z - student.position.z;
              if (dx * dx + dz * dz <= radius * radius) {
                nearby.push(other);
              }
            }
          }
        }
      }
    }
    return nearby;
  }

  updateFacilityQueues(dt) {
    Object.values(this.facilities).forEach(fac => {
      // Purge any despawned or stale students from queue
      if (fac.queue.length > 0) {
        fac.queue = fac.queue.filter(s => s && !s._isDespawned && !s.isCompleted);
      }

      if (fac.currentStudent) {
        const cur = fac.currentStudent;
        if (cur._isDespawned || cur.isCompleted) {
          fac.currentStudent = null;
          fac.isServing = false;
          fac.serviceTimer = 0;
          fac.arrivalWaitTimer = 0;
        } else {
          // Step 9.4: Tick serviceTimer once student physically arrives (fac.isServing === true)!
          const isPhysicallyServing = fac.isServing || cur.behaviorState === 'Returning' || cur.behaviorState === 'Washing Hands';
          if (isPhysicallyServing) {
            fac.isServing = true;
            fac.serviceTimer += dt;
            fac.arrivalWaitTimer = 0;
            const currentServiceTarget = fac.serviceDuration || fac.serviceTime || 2.5;
            if (fac.serviceTimer >= currentServiceTarget) {
              const finishedStudent = fac.currentStudent;
              fac.currentStudent = null;
              fac.isServing = false;
              fac.serviceTimer = 0;
              fac.arrivalWaitTimer = 0;

              finishedStudent.currentFacilityId = null;
              finishedStudent.currentWaypointIndex++;
              finishedStudent.zeroDisplacementTimer = 0;
              finishedStudent.blockedTimer = 0;
              finishedStudent.yieldState = 'none';
              finishedStudent.yieldTimer = 0;
              finishedStudent.priority = 92; // High departure priority so finished student immediately vacates counter/sink!

              const hasMoreFacilities = finishedStudent.waypoints.slice(finishedStudent.currentWaypointIndex).some(w => w.type === 'facility_service');
              finishedStudent.setBehaviorState(hasMoreFacilities ? 'Walking' : 'WALKING_TO_EXIT');
              finishedStudent.targetSpeed = finishedStudent.walkSpeed;

              // Only insert ground-floor NavGrid detour if a custom wall/OBB actually blocks the corridor (NEVER dining partitions or Top Platform!)
              const nextWp = finishedStudent.waypoints[finishedStudent.currentWaypointIndex];
              if (!fac.onTopPlatform && nextWp && nextWp.type !== 'facility_service' && nextWp.x !== undefined && nextWp.z !== undefined && this.navGrid &&
                  this.hasCorridorCustomBarrier()) {
                const navPath = this.navGrid.findPath(finishedStudent.position.x, finishedStudent.position.z, nextWp.x, nextWp.z);
                if (navPath && navPath.length > 2) {
                  const intermediate = navPath.slice(0, -1).map(p => ({ x: p.x, z: p.z, type: 'nav' }));
                  if (intermediate.length > 0) {
                    finishedStudent.waypoints.splice(finishedStudent.currentWaypointIndex, 0, ...intermediate);
                  }
                }
              }

              // Promote next queued student (pick the one physically closest to the counter!)
              if (fac.queue.length > 0) {
                let bestQ = 0;
                let bestD = Infinity;
                for (let qi = 0; qi < fac.queue.length; qi++) {
                  const d = Math.hypot(fac.serviceSpot.x - fac.queue[qi].position.x, fac.serviceSpot.z - fac.queue[qi].position.z);
                  if (d < bestD) { bestD = d; bestQ = qi; }
                }
                const nextStudent = fac.queue.splice(bestQ, 1)[0];
                fac.currentStudent = nextStudent;
                fac.isServing = false;
                fac.serviceTimer = 0;
                fac.arrivalWaitTimer = 0;
                fac.serviceDuration = this.getServiceTimeForFacility(fac.id);
                if (this.metricsCollector) {
                  this.metricsCollector.onFacilityServiceStart(fac.id, nextStudent);
                }
                nextStudent.setBehaviorState('Walking');
              }
            }
          } else {
            // Student is still walking up to the serviceSpot — prevent Head-of-Line Deadlock!
            fac.arrivalWaitTimer = (fac.arrivalWaitTimer || 0) + dt;
            cur.priority = 95;

            const curDist = Math.hypot(fac.serviceSpot.x - cur.position.x, fac.serviceSpot.z - cur.position.z);

            // 1. Closest-to-Counter Promotion after 1.0s
            if (fac.arrivalWaitTimer > 1.0 && fac.queue.length > 0) {
              let bestIdx = -1;
              let bestDist = curDist - 0.25;
              for (let q = 0; q < fac.queue.length; q++) {
                const cand = fac.queue[q];
                const d = Math.hypot(fac.serviceSpot.x - cand.position.x, fac.serviceSpot.z - cand.position.z);
                if (d < bestDist) {
                  bestDist = d;
                  bestIdx = q;
                }
              }
              if (bestIdx !== -1) {
                const promoted = fac.queue.splice(bestIdx, 1)[0];
                fac.queue.unshift(cur);
                fac.currentStudent = promoted;
                fac.isServing = false;
                fac.arrivalWaitTimer = 0;
                fac.serviceTimer = 0;
                promoted.priority = 95;
                return;
              }
            }

            // 2. Peak crowd arm's-reach start: lock fac.isServing=true so updateStudentAI will NEVER overwrite it!
            if (fac.arrivalWaitTimer > 3.0 && curDist < 1.45) {
              fac.isServing = true;
              cur.facingAngle = fac.serviceSpot.faceAngle;
              cur.setBehaviorState(fac.type === 'sink' ? 'Washing Hands' : 'Returning');
              cur.currentSpeed = 0;
              fac.arrivalWaitTimer = 0;
            } else if (fac.arrivalWaitTimer > 6.5) {
              fac.arrivalWaitTimer = 0;
              if (fac.queue.length > 0) {
                const nextS = fac.queue.shift();
                fac.queue.push(cur);
                fac.currentStudent = nextS;
                fac.isServing = false;
              } else {
                this.replanStudentPath(cur, true);
              }
            }
          }
        }
      }

      if (!fac.currentStudent && fac.queue.length > 0) {
        const nextStudent = fac.queue.shift();
        fac.currentStudent = nextStudent;
        fac.isServing = false;
        fac.serviceTimer = 0;
        fac.arrivalWaitTimer = 0;
        fac.serviceDuration = this.getServiceTimeForFacility(fac.id);
        if (this.metricsCollector) {
          this.metricsCollector.onFacilityServiceStart(fac.id, nextStudent);
        }
        nextStudent.setBehaviorState('Walking');
      }
    });
  }

  leaveFacility(student) {
    if (!student.currentFacilityId) return;
    const fac = this.facilities[student.currentFacilityId];
    if (!fac) return;

    if (fac.currentStudent === student) {
      fac.currentStudent = null;
      fac.isServing = false;
      fac.serviceTimer = 0;
      fac.arrivalWaitTimer = 0;
    } else {
      const qIdx = fac.queue.indexOf(student);
      if (qIdx !== -1) fac.queue.splice(qIdx, 1);
    }
    student.currentFacilityId = null;
  }

  /**
   * Student AI: Waypoints, Queueing, Local Avoidance, Deadlock Detection & Recovery
   */
  updateStudentAI(student, dt) {
    // Seated eating students remain stationary
    if (student.isSeated || student.behaviorState === 'Eating') {
      student.currentSpeed = 0;
      student.targetSpeed = 0;
      return;
    }

    if (student.currentWaypointIndex >= student.waypoints.length) {
      this.despawnStudent(student);
      return;
    }

    const wp = student.waypoints[student.currentWaypointIndex];

    // Seat approach / arrival waypoint (Step 9.4: walk to open-aisle approachPos, then smoothly sit on seat.worldPos)
    if (wp.type === 'seat_approach' || wp.type === 'seat_spot') {
      const distToSeat = Math.hypot(wp.x - student.position.x, wp.z - student.position.z);
      if (distToSeat < 0.36) {
        const seat = wp.seat || student.assignedSeat;
        student.setBehaviorState('Sitting Down');
        if (seat && seat.worldPos) {
          student.position.set(seat.worldPos.x, 0.0, seat.worldPos.z);
        }
        const facingAngle = (seat && seat.side === 'north') ? 0 : Math.PI;
        if (seat && this.diningTableManager && this.diningTableManager.occupySeat) {
          this.diningTableManager.occupySeat(seat.id, student.id);
        }
        student.setSeated(true, facingAngle);
        student.setBehaviorState('Eating');
        const activeScenario = CONFIG.currentParameters.activeScenario || 'regularLunch';
        const minEat = activeScenario === 'peak1210' ? 20 : (activeScenario === 'regularLunch' ? 28 : 35);
        const spanEat = activeScenario === 'peak1210' ? 32 : 40;
        student.diningRemainingTime = minEat + this.rng.next() * spanEat;
        student.currentSpeed = 0;
        student.targetSpeed = 0;
        student.zeroDisplacementTimer = 0;
        student.blockedTimer = 0;
        return;
      }
    }

    // Entering student finding a reachable Available seat in dining hall
    if (student.type === 'A' && !student.assignedSeat && !student.isExiting && student.behaviorState !== 'Eating') {
      if (student._seatSearchCooldown > 0) student._seatSearchCooldown -= dt;
      const isAfterBSeat = CONFIG.isAfterBLayout && CONFIG.isAfterBLayout();
      const seatSearchZ = isAfterBSeat ? 1.62 : 1.35;
      // After B ONLY: wait until entering student has peeled slightly outward from the doorway (|x| >= 1.15 or z >= 1.72) before assigning a seat
      const clearedAfterBDoorway = !isAfterBSeat || Math.abs(student.position.x) >= 1.15 || student.position.z >= 1.72;
      if (!student.stairZone && student.position.z >= seatSearchZ && clearedAfterBDoorway) {
        if ((student._seatSearchCooldown || 0) <= 0) {
          const assigned = this.assignReachableSeatToStudent(student);
          if (assigned) {
            return;
          }
          student._seatSearchCooldown = 1.0;
          // All 56 seats currently occupied: step out of Entrance Zone into open side foyer while checking for an opening!
          if (!student._movedToWaitZone && Math.abs(student.position.x) < 2.2) {
            student._movedToWaitZone = true;
            const waitX = student.entrySide === 'right' ? 3.25 : -3.25;
            const waitZ = isAfterBSeat ? (1.92 + (this.rng.next() - 0.5) * 0.25) : (2.15 + (this.rng.next() - 0.5) * 0.40);
            student.waypoints = [{ x: waitX, z: waitZ, type: 'dining_wait_foyer' }];
            student.currentWaypointIndex = 0;
          }
        }
        // In After B ONLY: do not start the full-seat turn-around timer until student has cleared the doorway (prevents U-turns inside doorway at 1:20-1:50!)
        const clearedDoorwayForWait = !isAfterBSeat || Math.abs(student.position.x) >= 1.95 || student.position.z >= 1.95;
        if (clearedDoorwayForWait) {
          student.seatWaitTimer = (student.seatWaitTimer || 0) + dt;
        }
        if (student.seatWaitTimer > 3.0) {
          student.isExiting = true;
          const exitSide = this.chooseExitStair(student, student.position.x, student.position.z);
          student.exitSide = exitSide;
          student.waypoints = this.buildDiningStudentWaypoints(null, 'routeA', exitSide, student.position.x, student.position.z);
          student.currentWaypointIndex = 0;
          student.setBehaviorState('WALKING_TO_EXIT');
          return;
        }
      }
    }

    // Step 9.4/9.10: Dynamic Stagnation Detection & Legal NavGrid Recovery (shared fairly across Before & After B)
    if (student._replanCooldown > 0) student._replanCooldown -= dt;
    const isWalkingOffStair = !student.stairZone && !student.isSeated &&
      student.behaviorState !== 'Eating' && student.behaviorState !== 'Queueing' &&
      student.behaviorState !== 'Returning' && student.behaviorState !== 'Washing Hands';
    if (isWalkingOffStair && student.zeroDisplacementTimer > 2.2 && (student._replanCooldown || 0) <= 0) {
      student._replanCooldown = 2.0;
      // If heading to a Reserved seat that became unreachable, pick a different Available seat
      if (student.assignedSeat && student.assignedSeat.status === 'Reserved') {
        if (this.diningTableManager && this.diningTableManager.releaseSeat) {
          this.diningTableManager.releaseSeat(student.assignedSeat.id);
        }
        student.assignedSeat = null;
        student.originSeat = null;
        if (this.assignReachableSeatToStudent(student)) {
          student.replanCount = (student.replanCount || 0) + 1;
          student.zeroDisplacementTimer = 0;
          return;
        }
      }
      // Otherwise replan legal A* path around current obstacles/moved walls/partitions
      const replanned = this.replanStudentPath(student, true);
      if (replanned) {
        student.zeroDisplacementTimer = 0;
        student.blockedTimer = 0;
      }
    }

    // 1. Service Completion State Machine Transitions
    if (student.behaviorState === 'SERVICE_COMPLETED') {
      const hasMoreFacilities = student.waypoints.slice(student.currentWaypointIndex).some(w => w.type === 'facility_service');
      if (!hasMoreFacilities) {
        student.setBehaviorState('WALKING_TO_EXIT');
      } else {
        student.setBehaviorState('Walking');
      }
    }

    // 2. Step 9.3: Strict 3D Stair Zone State Transitions (Top <-> Upper Flight <-> Mid Landing <-> Lower Flight <-> Bottom)
    if (wp.type === 'stair_corridor_nav' || wp.type === 'corridor_nav' || wp.type === 'doorway_entry') {
      // Descending student has stepped completely off the bottom stair onto the flat corridor
      if (student.stairZone && student.stairZone.direction === 'down') {
        const localExit = CONFIG.stairWorldToLocal(student.stairZone.side, student.position.x, 0, student.position.z);
        const mExit = CONFIG.getStairGeometryMetrics(student.stairZone.side);
        if (localExit.lz <= -mExit.halfD - 0.15) {
          student.stairZone = null;
          student.position.y = 0.0;
        }
      }
      if (wp.type === 'corridor_nav' && student.behaviorState !== 'Blocked' && student.behaviorState !== 'Avoiding' && student.behaviorState !== 'Slowing Down') {
        student.setBehaviorState('Walking');
      }
    } else if (wp.type === 'stair_approach') {
      student.dropProp();
      student.hasTray = false;
      // Step 9.4 Fix: If already aligned in front of the 2.40m bottom stair mouth, advance directly to stair_entry (never turn backward!)
      if (wp.side) {
        const localA = CONFIG.stairWorldToLocal(wp.side, student.position.x, 0, student.position.z);
        const mA = CONFIG.getStairGeometryMetrics(wp.side);
        if (Math.abs(localA.lx) <= mA.halfW - 0.10 && localA.lz >= -mA.halfD - 1.25 && localA.lz <= -mA.halfD + 0.25) {
          student.stairZone = { side: wp.side, direction: 'up' };
          student.currentWaypointIndex++;
          return;
        }
      }
      if (student.behaviorState !== 'Blocked' && student.behaviorState !== 'Avoiding' && student.behaviorState !== 'Slowing Down') {
        student.setBehaviorState('WALKING_TO_EXIT');
      }
    } else if (wp.type === 'stair_entry') {
      student.dropProp();
      student.hasTray = false;
      // Activate strict ascending stair zone anywhere along the full 2.40m bottom entrance mouth
      if (wp.side) {
        const localE = CONFIG.stairWorldToLocal(wp.side, student.position.x, 0, student.position.z);
        const mE = CONFIG.getStairGeometryMetrics(wp.side);
        if (Math.abs(localE.lx) <= mE.halfW - 0.08 && localE.lz >= -mE.halfD - 1.35 && localE.lz <= -mE.halfD + 0.30) {
          student.stairZone = { side: wp.side, direction: 'up' };
          if (localE.lz >= -mE.halfD - 0.75) {
            student.currentWaypointIndex++;
            return;
          }
        }
      }
      const distEntry = Math.hypot(wp.x - student.position.x, wp.z - student.position.z);
      if (distEntry < 1.35) {
        student.stairZone = { side: wp.side, direction: 'up' };
      }
      if (student.behaviorState !== 'Blocked' && student.behaviorState !== 'Avoiding' && student.behaviorState !== 'Slowing Down') {
        student.setBehaviorState('WALKING_TO_EXIT');
      }
    } else if (wp.type === 'stair_low' || wp.type === 'stair_step' || wp.type === 'stair_top') {
      student.dropProp();
      student.hasTray = false; // Guaranteed empty hands when ascending stairs
      if (!student.stairZone || student.stairZone.side !== wp.side) {
        student.stairZone = { side: wp.side, direction: 'up' };
      }
      if (student.behaviorState !== 'Blocked' && student.behaviorState !== 'Avoiding' && student.behaviorState !== 'Slowing Down') {
        student.setBehaviorState('Walking Upstairs');
      }
    } else if (wp.type === 'stair_step_down' || wp.type === 'stair_top_nav' || wp.type === 'stair_low_nav') {
      if (!student.stairZone || student.stairZone.side !== wp.side) {
        student.stairZone = { side: wp.side, direction: 'down' };
      }
      if (student.behaviorState !== 'Blocked' && student.behaviorState !== 'Avoiding' && student.behaviorState !== 'Slowing Down') {
        student.setBehaviorState('Walking Downstairs');
      }
    }

    // B. Strict Top-Platform-End Exit Despawn (Step 9.7: Must walk across 1.00m Top Platform AND finish Top Sink if assigned!)
    if (student.stairZone && student.stairZone.direction === 'up') {
      const hasTopSinkPending = student.waypoints
        .slice(student.currentWaypointIndex)
        .some(w => w.type === 'facility_service' && w.onTopPlatform);
      if (!hasTopSinkPending) {
        const upSide = student.stairZone.side;
        const mUp = CONFIG.getStairGeometryMetrics(upSide);
        const local = CONFIG.stairWorldToLocal(upSide, student.position.x, student.position.y, student.position.z);
        const topEndThreshold = mUp.halfD + (mUp.topLandingDepth || 1.00) - 0.16;
        if (local.lz >= topEndThreshold && student.position.y >= mUp.height - 0.20) {
          student.setBehaviorState('EXIT_REACHED');
          this.despawnStudent(student);
          return;
        }
      }
    }

    // C. Waypoint distance threshold (Stair top exit strictly requires reaching top platform height)
    if (wp.type === 'exit_scene') {
      const distToExit = Math.hypot(wp.x - student.position.x, wp.z - student.position.z);
      if (wp.stairTopExit && wp.side) {
        const mTop = CONFIG.getStairGeometryMetrics(wp.side);
        if (distToExit < 0.55 && student.position.y >= mTop.height - 0.25) {
          student.setBehaviorState('EXIT_REACHED');
          this.despawnStudent(student);
          return;
        }
      } else if (distToExit < 0.55) {
        student.setBehaviorState('EXIT_REACHED');
        this.despawnStudent(student);
        return;
      }
    }

    // -----------------------------------------------------------------
    // A. FACILITY SERVICE & QUEUEING
    // -----------------------------------------------------------------
    if (wp.type === 'facility_service') {
      const facId = wp.facilityId;
      const fac = this.facilities[facId];
      if (!fac) {
        student.currentWaypointIndex++;
        return;
      }

      // Step 9.4/9.7 Fix: If ground-floor exiting student is still SOUTH of the entrance wall (Z > 1.18), route cleanly through exit doorway lane FIRST!
      if (!wp.onTopPlatform && student.position.z > 1.18 && !student.currentFacilityId) {
        const isAfterBFac = CONFIG.isAfterBLayout && CONFIG.isAfterBLayout();
        const doorX = isAfterBFac ? 0.00 : 0.42;
        if (Math.abs(student.position.x - doorX) > (isAfterBFac ? 0.35 : 0.65)) {
          this.steerTowardsTarget(student, doorX, isAfterBFac ? 2.25 : 1.55, dt);
        } else {
          this.steerTowardsTarget(student, doorX, isAfterBFac ? 0.24 : 0.35, dt);
        }
        return;
      }

      if (student.currentFacilityId !== facId) {
        // Optional handwashing balking: if sink line >= 4 during peak, optional washers skip sink and proceed to stairs
        if (wp.optional && fac.queue.length >= 4) {
          if (wp.dropProp) student.dropProp();
          student.currentWaypointIndex++;
          return;
        }
        student.currentFacilityId = facId;
        if (!fac.currentStudent && fac.queue.length === 0) {
          fac.currentStudent = student;
          fac.serviceTimer = 0;
          fac.arrivalWaitTimer = 0;
          fac.serviceDuration = this.getServiceTimeForFacility(facId);
          if (this.metricsCollector) {
            this.metricsCollector.onFacilityServiceStart(facId, student);
          }
        } else {
          fac.queue.push(student);
        }
      }

      if (fac.currentStudent === student) {
        const targetSpot = fac.serviceSpot;
        const distToSpot = Math.hypot(targetSpot.x - student.position.x, targetSpot.z - student.position.z);

        // Step 9.4/9.10 Fix: Respect fac.isServing & start smoothly within 0.58m so promoted Slot-1 student never wastes handoff gap!
        if (fac.isServing || distToSpot < 0.58) {
          fac.isServing = true;
          student.facingAngle = targetSpot.faceAngle;
          if (wp.dropProp) student.dropProp();
          student.setBehaviorState(fac.type === 'sink' ? 'Washing Hands' : 'Returning');
          student.currentSpeed = 0;
          return;
        } else {
          student.setBehaviorState('Walking');
          this.steerTowardsTarget(student, targetSpot.x, targetSpot.z, dt);
          return;
        }
      } else {
        // Step 9.5 Fix: Prevent orphaned queue state (indexOf === -1) from freezing a student at serviceSpot!
        let qIdx = fac.queue.indexOf(student);
        if (qIdx === -1) {
          if (!fac.currentStudent) {
            fac.currentStudent = student;
            fac.isServing = false;
            fac.serviceTimer = 0;
            fac.arrivalWaitTimer = 0;
            fac.serviceDuration = this.getServiceTimeForFacility(facId);
            return;
          }
          fac.queue.push(student);
          qIdx = fac.queue.length - 1;
        }
        const queueSlot = qIdx + 1;
        const targetSpot = this.getFacilityQueueSpot(facId, queueSlot);
        const distToQueueSpot = Math.hypot(targetSpot.x - student.position.x, targetSpot.z - student.position.z);

        if (distToQueueSpot < 0.38) {
          student.facingAngle = targetSpot.faceAngle;
          student.setBehaviorState('Queueing');
          student.currentSpeed = 0;
          return;
        } else {
          student.setBehaviorState('Walking');
          this.steerTowardsTarget(student, targetSpot.x, targetSpot.z, dt);
          return;
        }
      }
    }

    // Hold cleanly at open side-foyer wait spot until a seat opens or seatWaitTimer triggers legal stair exit (NEVER despawn early!)
    if (wp.type === 'dining_wait_foyer') {
      const distWait = Math.hypot(wp.x - student.position.x, wp.z - student.position.z);
      if (distWait < 0.42) {
        student.currentSpeed = 0;
        student.targetSpeed = 0;
        student.setBehaviorState('Walking');
        return;
      }
      this.steerTowardsTarget(student, wp.x, wp.z, dt);
      return;
    }

    // -----------------------------------------------------------------
    // B. STANDARD & STAIR NAVIGATION WAYPOINTS
    // -----------------------------------------------------------------
    const targetX = wp.x;
    const targetZ = wp.z;
    const distToWp = Math.hypot(targetX - student.position.x, targetZ - student.position.z);

    const advanceRadius = wp.tightTurn ? 0.16 : 0.38;
    let advanceWaypoint = distToWp < advanceRadius;
    // After B ONLY: monotonic Z-pass doorway progression prevents students from ever orbiting back into the glass doorway throat!
    if (!advanceWaypoint && wp.passZSouth !== undefined && student.position.z >= wp.passZSouth && Math.abs(student.position.x - targetX) <= 0.42) {
      advanceWaypoint = true;
    }
    if (!advanceWaypoint && wp.passZNorth !== undefined && student.position.z <= wp.passZNorth && Math.abs(student.position.x - targetX) <= 0.42) {
      advanceWaypoint = true;
    }

    // For active step waypoints INSIDE stair zone, advance when local Z progress has reached or passed the step
    // (Use full stair width m.halfW so students in adjacent lanes never stall at step 1!)
    if (!advanceWaypoint && wp.side && student.stairZone && student.stairZone.side === wp.side &&
        (wp.type === 'stair_step' || wp.type === 'stair_step_down' || wp.type === 'stair_low' || wp.type === 'stair_low_nav' || wp.type === 'stair_top' || wp.type === 'stair_top_nav')) {
      const local = CONFIG.stairWorldToLocal(wp.side, student.position.x, student.position.y, student.position.z);
      const wpLocal = CONFIG.stairWorldToLocal(wp.side, targetX, 0, targetZ);
      const mW = CONFIG.getStairGeometryMetrics(wp.side);
      if (Math.abs(local.lx) <= mW.halfW + 0.15) {
        if (wp.type.includes('down') || wp.type === 'stair_top_nav' || wp.type === 'stair_low_nav') {
          if (local.lz <= wpLocal.lz + 0.18) advanceWaypoint = true;
        } else {
          if (local.lz >= wpLocal.lz - 0.18) advanceWaypoint = true;
        }
      }
    }

    if (advanceWaypoint) {
      student.currentWaypointIndex++;
      student.blockedTimer = 0;
      return;
    }

    // Step 9.4/9.10 Fix: If an entering student (North of entrance wall) is pushed laterally behind SouthWallLeft/Right while aiming into the dining hall, route cleanly back to their assigned entry leaf!
    if (!student.isExiting && !student.stairZone && student.position.z < 1.05 && targetZ > 1.20 && Math.abs(student.position.x) > 0.62) {
      const isAfterB = CONFIG.isAfterBLayout && CONFIG.isAfterBLayout();
      const recoverDoorX = isAfterB ? (student.entrySide === 'right' ? 0.56 : -0.56) : -0.45;
      this.steerTowardsTarget(student, recoverDoorX, isAfterB ? 0.68 : 0.58, dt);
      return;
    }

    // Steer towards target with local avoidance, priority yielding, and deadlock recovery
    this.steerTowardsTarget(student, targetX, targetZ, dt);
  }

  /**
   * Check if lateral position has walkable clearance (Step 9.4: full dining hall + corridor NavGrid aware)
   */
  isLateralSpaceFree(x, z, radius = 0.30) {
    let onStair = false;
    for (let side of ['left', 'right']) {
      const local = CONFIG.stairWorldToLocal(side, x, 0, z);
      const halfW = CONFIG.stairs[side].width / 2;
      const halfD = CONFIG.stairs[side].depth / 2;
      if (Math.abs(local.lx) <= halfW + 0.35 && local.lz >= -halfD - 0.55 && local.lz <= halfD + 0.85) {
        onStair = true;
        break;
      }
    }
    if (!onStair && (Math.abs(x) > 5.85 || z < -1.35 || z > 11.15)) return false;
    if (onStair && Math.abs(x) > 10.50) return false;
    if (this.isPointInsideStaticObstacle(x, z, radius)) return false;
    if (!onStair && this.navGrid && !this.navGrid.isWorldWalkable(x, z)) return false;

    // Check distance to other students
    for (let s of this.students) {
      if (s.isSeated) continue;
      if (Math.hypot(s.position.x - x, s.position.z - z) < radius * 1.5) {
        return false;
      }
    }
    return true;
  }

  /**
   * Local Avoidance, Two-way Priority Yielding, and Deadlock Recovery (Sections 2.1 - 2.4)
   */
  steerTowardsTarget(student, targetX, targetZ, dt) {
    // 0. Active Deadlock Relief Waypoint Override
    if (student.reliefHoldTimer > 0 && student.reliefWaypoint) {
      const dxR = student.reliefWaypoint.x - student.position.x;
      const dzR = student.reliefWaypoint.z - student.position.z;
      const distR = Math.hypot(dxR, dzR);
      if (distR > 0.18) {
        student.facingAngle = this.lerpAngle(student.facingAngle, Math.atan2(dxR, dzR), dt * 10);
        student.targetSpeed = student.walkSpeed * 0.45;
        student.setBehaviorState('Avoiding');
        const moveDist = student.currentSpeed * dt;
        student.position.x += Math.sin(student.facingAngle) * moveDist;
        student.position.z += Math.cos(student.facingAngle) * moveDist;
        student.totalDistanceWalked += moveDist;
        this.updateStairsElevation(student);
        return;
      } else {
        student.reliefHoldTimer = 0;
        student.reliefWaypoint = null;
      }
    }

    const toTargetX = targetX - student.position.x;
    const toTargetZ = targetZ - student.position.z;
    const dist = Math.hypot(toTargetX, toTargetZ);
    if (dist < 0.001) return;

    const baseHeading = Math.atan2(toTargetX, toTargetZ);
    let finalHeading = baseHeading;
    let desiredSpeed = student.walkSpeed;

    // Determine if student is actively traversing a 3D staircase zone
    let selfStairSide = student.stairZone ? student.stairZone.side : null;
    if (!selfStairSide) {
      for (let side of ['left', 'right']) {
        const localS = CONFIG.stairWorldToLocal(side, student.position.x, 0, student.position.z);
        const m = CONFIG.getStairGeometryMetrics(side);
        if (Math.abs(localS.lx) <= m.halfW + 0.20 && localS.lz >= -m.halfD - 0.20 && localS.lz <= m.halfD + m.topLandingDepth) {
          selfStairSide = side;
          break;
        }
      }
    }

    const nearby = this.getNearbyStudents(student, 0.95);

    let isBlockedAhead = false;
    let needsAvoidance = false;
    let closestObstacleDist = 999;
    let avoidanceForceX = 0;
    let avoidanceForceZ = 0;
    let headOnConflictingAgent = null;
    let leadingAgentAhead = null;
    let leadingAgentDist = 999;

    const isAfterB = CONFIG.isAfterBLayout && CONFIG.isAfterBLayout();
    const afterBOwnLaneX = student.isExiting ? 0.00 : (student.entrySide === 'right' ? 0.56 : -0.56);
    const inAfterBTransitZone = isAfterB && !selfStairSide &&
      student.position.z >= -0.30 && student.position.z <= 2.65 && Math.abs(student.position.x) <= 2.95;
    // After B ONLY: narrow doorway throat lock ONLY while actively crossing the 1.80m glass doorway (Left -0.56 | Exit 0.00 | Right +0.56)
    const headingThroughDoor = student.isExiting
      ? (targetZ < student.position.z - 0.05)
      : (targetZ > student.position.z + 0.05);
    const inAfterBDoorThroat = isAfterB && !selfStairSide && headingThroughDoor &&
      student.position.z >= 0.68 && student.position.z <= 1.56 && Math.abs(student.position.x) <= 0.88;

    // 1. Inspect nearby agents
    for (let other of nearby) {
      if (other.isSeated) continue;
      // If both agents are on the same staircase in opposite lanes, let them pass smoothly
      if (selfStairSide && other.stairZone && other.stairZone.side === selfStairSide &&
          student.stairZone && student.stairZone.direction !== other.stairZone.direction) {
        const localS = CONFIG.stairWorldToLocal(selfStairSide, student.position.x, 0, student.position.z);
        const localO = CONFIG.stairWorldToLocal(selfStairSide, other.position.x, 0, other.position.z);
        if (Math.abs(localS.lx - localO.lx) >= 0.25) {
          continue; // Opposite stair lane passing - do not treat as collision
        }
      }

      // If both agents are moving in separated parallel lanes, let them glide past cleanly!
      if (!selfStairSide && (student.isExiting !== other.isExiting)) {
        // After B ONLY: smooth parallel-lane glide across doorway throat & corridor strips
        if (inAfterBTransitZone &&
            student.position.z >= 0.60 && student.position.z <= 1.65 &&
            other.position.z >= 0.60 && other.position.z <= 1.65 &&
            Math.abs(student.position.x - other.position.x) >= 0.34) {
          continue;
        }
        if (student.position.z >= 0.55 && student.position.z <= 1.75 &&
            other.position.z >= 0.55 && other.position.z <= 1.75 &&
            Math.abs(student.position.x - other.position.x) >= 0.38) {
          continue;
        }
        if (student.position.z >= -0.60 && student.position.z <= 0.90 &&
            other.position.z >= -0.60 && other.position.z <= 0.90 &&
            Math.abs(student.position.z - other.position.z) >= (inAfterBTransitZone ? 0.38 : 0.42)) {
          continue;
        }
      }

      // After B ONLY: walking corridor traffic (Z >= 0.45) cleanly ignores stationary north-counter recycling queue when separated in Z >= 0.34m
      if (inAfterBTransitZone &&
          (other.behaviorState === 'Queueing' || other.behaviorState === 'Returning') &&
          student.behaviorState !== 'Queueing' && student.behaviorState !== 'Returning' &&
          Math.abs(student.position.z - other.position.z) >= 0.34) {
        continue;
      }

      const relX = other.position.x - student.position.x;
      const relZ = other.position.z - student.position.z;
      const d = Math.hypot(relX, relZ);

      const angleToOther = Math.atan2(relX, relZ);
      const angleDiff = Math.abs(this.angleDifference(baseHeading, angleToOther));

      if (angleDiff < Math.PI / 2.8 && d < 0.85) {
        needsAvoidance = true;
        if (d < closestObstacleDist) closestObstacleDist = d;

        // Check if other student is actively walking towards us (Head-on confrontation — proper hysteresis 0.72m trigger / 0.95m clear!)
        // Step 9.9 Item 2.4: Stationary queueing/serving students are NOT oncoming head-on traffic — steer cleanly around them instead of stalling!
        const otherIsQueueingOrServing = (other.behaviorState === 'Queueing' || other.behaviorState === 'Returning' || other.behaviorState === 'Washing Hands');
        const otherIsStationary = (otherIsQueueingOrServing || (other.currentSpeed || 0) < 0.05);
        const otherHeading = other.facingAngle;
        const relativeFacing = Math.abs(this.angleDifference(baseHeading, otherHeading));
        const isFacingHeadOn = !otherIsStationary && relativeFacing > (Math.PI * 0.6); // Angle > 108 degrees

        if (inAfterBTransitZone) {
          // After B ONLY: NEVER misclassify an opposite-direction or stationary queueing agent as a same-lane leadingAgentAhead!
          // That prevents the mutual 0 m/s standstill cork when one crossing agent momentarily slows below 0.05 m/s.
          if (student.isExiting !== other.isExiting) {
            if (!otherIsQueueingOrServing && d < 0.68) {
              headOnConflictingAgent = other;
            }
          } else if (!otherIsQueueingOrServing && angleDiff < Math.PI / 4.2 && d < leadingAgentDist) {
            leadingAgentAhead = other;
            leadingAgentDist = d;
          }
        } else {
          if (isFacingHeadOn && d < 0.72) {
            headOnConflictingAgent = other;
          } else if (!isFacingHeadOn && d < leadingAgentDist) {
            leadingAgentAhead = other;
            leadingAgentDist = d;
          }
        }

        // Lateral steering force (only in open corridor, not on narrow stairs)
        if (!selfStairSide) {
          const repulseWeight = (0.88 - d) / 0.88;
          if (inAfterBDoorThroat) {
            // After B ONLY: inside actual glass door throat, steer laterally toward own 3-lane slot (Left -0.56 | Exit 0.00 | Right +0.56)
            const lanePull = Math.max(-2.2, Math.min(2.2, (afterBOwnLaneX - student.position.x) * 3.8));
            avoidanceForceX += lanePull * repulseWeight;
          } else {
            let sideSign;
            if (student.avoidanceLatchTimer > 0) {
              sideSign = student.avoidanceLatchSide;
            } else {
              const cross = toTargetX * relZ - toTargetZ * relX;
              sideSign = cross >= 0 ? 1 : -1;
              if (isFacingHeadOn) sideSign = 1; // Keep-right bias
              student.avoidanceLatchSide = sideSign;
              student.avoidanceLatchTimer = 0.8;
            }

            avoidanceForceX += Math.cos(baseHeading) * sideSign * repulseWeight * 1.8;
            avoidanceForceZ += -Math.sin(baseHeading) * sideSign * repulseWeight * 1.8;
          }
        }

        if (d < 0.54) {
          if (isFacingHeadOn && !inAfterBTransitZone) {
            isBlockedAhead = true;
            student.blockedReason = 'head_on_conflict';
            student.blockedBy = other.id;
          }
        }
      }
    }

    // Following behavior: follow leading student in same lane without multiplicative stall
    if (leadingAgentAhead) {
      if (inAfterBTransitZone) {
        // After B ONLY: smooth car-following speed matching (avoids hard 0 m/s shockwaves propagating through doorway)
        const leaderSpeed = leadingAgentAhead.currentSpeed || 0;
        if (leadingAgentDist < 0.24) {
          desiredSpeed = Math.min(student.walkSpeed * 0.28, Math.max(0.10, leaderSpeed * 0.90));
        } else if (leadingAgentDist < 0.42) {
          desiredSpeed = Math.max(student.walkSpeed * 0.48, Math.min(student.walkSpeed * 0.82, leaderSpeed * 0.98));
        } else {
          desiredSpeed = student.walkSpeed;
        }
      } else {
        const stopDist = 0.38;
        const slowDist = 0.52;
        if (leadingAgentDist < stopDist) {
          desiredSpeed = 0; // Brief pause to prevent physical overlap
        } else if (leadingAgentDist < slowDist) {
          desiredSpeed = student.walkSpeed * 0.65; // Safe steady follow speed
        } else {
          desiredSpeed = student.walkSpeed;
        }
      }
      isBlockedAhead = false;
    }

    // 2. Check forward static obstacles (including Custom Walls & Stair Side Barriers)
    if (dist > 0.35) {
      const probeDist = Math.min(0.45, Math.max(0.15, dist - 0.15));
      const forwardX = student.position.x + Math.sin(baseHeading) * probeDist;
      const forwardZ = student.position.z + Math.cos(baseHeading) * probeDist;
      const hitObs = this.getHitStaticObstacle(forwardX, forwardZ, student.radius, student);
      if (hitObs) {
        needsAvoidance = true;
        student.blockedReason = 'static_obstacle';
        closestObstacleDist = Math.min(closestObstacleDist, probeDist);

        // Apply tangential detour steering around the static obstacle / custom wall
        const rightPerpX = Math.cos(baseHeading);
        const rightPerpZ = -Math.sin(baseHeading);
        const leftPerpX = -rightPerpX;
        const leftPerpZ = -rightPerpZ;

        // Bias towards open corridor / walkable space
        if (this.isLateralSpaceFree(student.position.x + leftPerpX * 0.48, student.position.z + leftPerpZ * 0.48)) {
          avoidanceForceX += leftPerpX * 2.8;
          avoidanceForceZ += leftPerpZ * 2.8;
          isBlockedAhead = false;
        } else if (this.isLateralSpaceFree(student.position.x + rightPerpX * 0.48, student.position.z + rightPerpZ * 0.48)) {
          avoidanceForceX += rightPerpX * 2.8;
          avoidanceForceZ += rightPerpZ * 2.8;
          isBlockedAhead = false;
        } else {
          // Tangential slide along obstacle edge instead of hard wall-freeze deadlock (shared fairly across Before & After B)
          const obsCenterX = (hitObs.minX + hitObs.maxX) / 2;
          const obsCenterZ = (hitObs.minZ + hitObs.maxZ) / 2;
          const awayX = Math.sign(student.position.x - obsCenterX) || 1;
          const awayZ = Math.sign(student.position.z - obsCenterZ) || 1;
          avoidanceForceX += awayX * 2.2 + rightPerpX * 1.4;
          avoidanceForceZ += awayZ * 2.2 + rightPerpZ * 1.4;
          desiredSpeed = student.walkSpeed * 0.42;
          isBlockedAhead = false;
        }
      }
    }

    // -------------------------------------------------------------
    // SECTION 2.4: TWO-WAY MUTUAL COURTESY & ASYMMETRIC YIELDING (Step 9.4: capped duration, no stair flips)
    // -------------------------------------------------------------
    if (headOnConflictingAgent && !selfStairSide) {
      const other = headOnConflictingAgent;

      // Deterministic tie-breaking using priority then numeric student id
      const studentWins = (student.priority > other.priority) ||
        (student.priority === other.priority && String(student.id) > String(other.id));

      student.yieldTimer = (student.yieldTimer || 0) + dt;

      if (inAfterBDoorThroat) {
        // After B ONLY: inside glass doorway throat, align smoothly to own 3-lane slot (Left -0.56 | Exit 0.00 | Right +0.56)
        const laneDelta = Math.max(-2.2, Math.min(2.2, (afterBOwnLaneX - student.position.x) * 3.8));
        avoidanceForceX += laneDelta;
        desiredSpeed = student.walkSpeed * (studentWins ? 0.90 : 0.72);
        student.yieldState = 'none';
        isBlockedAhead = false;
      } else if (inAfterBTransitZone) {
        // After B ONLY: in corridor/foyer transit zone, resolve crossing encounters via smooth priority pacing & right-hand slip (no mutual freeze!)
        const rightPerpX = Math.cos(baseHeading);
        const rightPerpZ = -Math.sin(baseHeading);
        avoidanceForceX += rightPerpX * (studentWins ? 0.9 : 1.7);
        avoidanceForceZ += rightPerpZ * (studentWins ? 0.9 : 1.7);
        desiredSpeed = student.walkSpeed * (studentWins ? 0.90 : 0.62);
        student.yieldState = 'none';
        isBlockedAhead = false;
      } else if (!studentWins && student.yieldTimer < 0.75) {
        // Lower priority student yields rightward briefly (max 0.75s so never stuck in Courtesy Yielding!)
        const rightPerpX = Math.cos(baseHeading);
        const rightPerpZ = -Math.sin(baseHeading);
        const leftPerpX = -rightPerpX;
        const leftPerpZ = -rightPerpZ;
        const testRightX = student.position.x + rightPerpX * 0.42;
        const testRightZ = student.position.z + rightPerpZ * 0.42;
        const testLeftX = student.position.x + leftPerpX * 0.42;
        const testLeftZ = student.position.z + leftPerpZ * 0.42;

        if (this.isLateralSpaceFree(testRightX, testRightZ, 0.28)) {
          student.yieldState = 'yielding_side';
          avoidanceForceX += rightPerpX * 2.4;
          avoidanceForceZ += rightPerpZ * 2.4;
          desiredSpeed = student.walkSpeed * 0.45;
          isBlockedAhead = false;
        } else if (this.isLateralSpaceFree(testLeftX, testLeftZ, 0.28)) {
          student.yieldState = 'yielding_side';
          avoidanceForceX += leftPerpX * 2.4;
          avoidanceForceZ += leftPerpZ * 2.4;
          desiredSpeed = student.walkSpeed * 0.45;
          isBlockedAhead = false;
        } else {
          // Brief step-aside/pause without 180-degree spin lock
          student.yieldState = 'yielding_backoff';
          desiredSpeed = student.walkSpeed * 0.25;
          avoidanceForceX += rightPerpX * 1.4;
          avoidanceForceZ += rightPerpZ * 1.4;
          isBlockedAhead = false;
        }
      } else {
        // Higher priority student (or yield timeout elapsed) presses smoothly past with rightward bias
        avoidanceForceX += Math.cos(baseHeading) * 1.1;
        avoidanceForceZ += -Math.sin(baseHeading) * 1.1;
        desiredSpeed = student.walkSpeed * 0.82;
        student.yieldState = 'none';
        isBlockedAhead = false;
      }
    } else {
      student.yieldState = 'none';
      student.yieldTimer = Math.max(0, (student.yieldTimer || 0) - dt * 2);
      student.blockedBy = null;
    }

    // Doorway Lane Discipline inside 1.80m double glass door
    // Before: Keep-right (Entering West -0.45, Exiting East +0.45) in Z in [0.55, 1.65]
    // After B: Zero-Crossing 3-Lane Planar Doorway strictly inside active glass door throat (Left -0.56 | Exit 0.00 | Right +0.56)
    if (!selfStairSide && student.position.z >= 0.55 && student.position.z <= 1.65 && Math.abs(student.position.x) <= 1.15) {
      if (isAfterB) {
        if (inAfterBDoorThroat) {
          const laneErr = afterBOwnLaneX - student.position.x;
          avoidanceForceX += Math.max(-2.2, Math.min(2.2, laneErr * 3.6));
        }
      } else if (student.isExiting) {
        const laneErr = 0.45 - student.position.x;
        avoidanceForceX += Math.max(-1.5, Math.min(1.5, laneErr * 2.2));
      } else {
        const laneErr = -0.45 - student.position.x;
        avoidanceForceX += Math.max(-1.5, Math.min(1.5, laneErr * 2.2));
      }
    }

    // Stair Lane Keeping: Exact rotation-independent lane alignment via CONFIG.getStairEndpoints(side)
    // Step 9.9 Item 2.3: Release lane-keeping once on the flat Top Platform so Top-Sink washers walk freely to & from the sink!
    if (selfStairSide) {
      const ep = CONFIG.getStairEndpoints(selfStairSide);
      const mLane = ep.metrics || CONFIG.getStairGeometryMetrics(selfStairSide);
      const local = CONFIG.stairWorldToLocal(selfStairSide, student.position.x, 0, student.position.z);
      const isAscending = student.stairZone
        ? (student.stairZone.direction === 'up')
        : (student.behaviorState === 'Walking Upstairs' || student.isExiting);
      const onTopPlatformForSink = isAscending && local.lz >= (mLane.halfD - 0.05);
      if (!onTopPlatformForSink) {
        const targetLaneLx = isAscending ? ep.upLaneLx : ep.downLaneLx;
        const laneTargetWorld = CONFIG.stairLocalToWorld(selfStairSide, targetLaneLx, 0, local.lz);
        avoidanceForceX += (laneTargetWorld.x - student.position.x) * 2.0;
        avoidanceForceZ += (laneTargetWorld.z - student.position.z) * 2.0;
      }
      // Never completely freeze on stairs due to opposite-lane agents
      if (isBlockedAhead && !leadingAgentAhead) {
        isBlockedAhead = false;
        desiredSpeed = student.walkSpeed * 0.65;
      }
    }

    // -------------------------------------------------------------
    // SECTION 2.2 & 2.3: DEADLOCK DETECTION & DYNAMIC REROUTING
    // -------------------------------------------------------------
    if (isBlockedAhead && closestObstacleDist < 0.53 && student.yieldState === 'none') {
      student.setBehaviorState('Blocked');
      desiredSpeed = 0;
      student.blockedTimer += dt;
      student.totalBlockedDuration += dt;

      if (!student.hasActiveConflict) {
        student.hasActiveConflict = true;
      }

      // Check if alternative path is possible
      const rightX = student.position.x + Math.cos(baseHeading) * 0.52;
      const rightZ = student.position.z - Math.sin(baseHeading) * 0.52;
      const leftX = student.position.x - Math.cos(baseHeading) * 0.52;
      const leftZ = student.position.z + Math.sin(baseHeading) * 0.52;
      student.hasAlternativePath = this.isLateralSpaceFree(rightX, rightZ) || this.isLateralSpaceFree(leftX, leftZ);

      // --- Rule 1: Continuous 1.5 seconds blocked: Local flank detour check ---
      if (student.blockedTimer >= 1.5 && student.blockedTimer < 5.0 && !selfStairSide) {
        if (this.isLateralSpaceFree(rightX, rightZ)) {
          avoidanceForceX += Math.cos(baseHeading) * 2.4;
          avoidanceForceZ += -Math.sin(baseHeading) * 2.4;
          desiredSpeed = student.walkSpeed * 0.55;
          student.setBehaviorState('Avoiding');
          student.blockedTimer = Math.max(0, student.blockedTimer - dt * 1.5);
        } else if (this.isLateralSpaceFree(leftX, leftZ)) {
          avoidanceForceX -= Math.cos(baseHeading) * 2.4;
          avoidanceForceZ -= -Math.sin(baseHeading) * 2.4;
          desiredSpeed = student.walkSpeed * 0.55;
          student.setBehaviorState('Avoiding');
          student.blockedTimer = Math.max(0, student.blockedTimer - dt * 1.5);
        } else {
          const reliefSpot = this.findNearestClearSpot(student.position.x, student.position.z, 1.4);
          if (reliefSpot) {
            student.reliefWaypoint = reliefSpot;
            student.reliefHoldTimer = 1.8;
            student.blockedTimer = 0;
            student.setBehaviorState('Avoiding');
          }
        }
      }

      // --- Rule 2: Continuous 5 seconds blocked: Dynamic Exit Rerouting (Corridor only, NEVER on stairs!) ---
      else if (student.blockedTimer >= 5.0 && student.blockedTimer < 10.0 && !selfStairSide && !student.stairZone) {
        const curWp = student.waypoints[student.currentWaypointIndex];
        if (curWp && (curWp.exitSide || curWp.side)) {
          const currentSide = curWp.exitSide || curWp.side;
          const altSide = currentSide === 'left' ? 'right' : 'left';
          const oneWay = CONFIG.currentParameters.oneWayStairs;
          const altAllowed = !oneWay || oneWay[altSide] !== 'entry_only';

          const curStairBlocked = this.countBlockedNearStair(currentSide);
          const altStairBlocked = this.countBlockedNearStair(altSide);

          if (altAllowed && altStairBlocked < curStairBlocked) {
            const newWaypoints = [
              { x: altSide === 'left' ? -2.2 : 2.2, z: 0.10, type: 'nav' },
              ...this.buildStairAscendWaypoints(altSide)
            ];
            student.waypoints.splice(student.currentWaypointIndex, student.waypoints.length - student.currentWaypointIndex, ...newWaypoints);
            student.blockedTimer = 0;
            student.setBehaviorState('WALKING_TO_EXIT');
          }
        }
      }

      // --- Rule 3: Continuous 10 seconds blocked: Cyclic Deadlock Detection & Resolution ---
      else if (student.blockedTimer >= 10.0 && !selfStairSide) {
        this.metrics.deadlockEvents++;

        // Find nearest open clearance spot within 1.2m
        const reliefSpot = this.findNearestClearSpot(student.position.x, student.position.z, 1.2);
        if (reliefSpot) {
          // Guide student towards open pocket for 2.5s to break cycle cleanly
          student.reliefWaypoint = reliefSpot;
          student.reliefHoldTimer = 2.5;
          student.setBehaviorState('Avoiding');
          this.metrics.deadlockRecoveryEvents++;
        }
        student.blockedTimer = 0; // Reset timer
      }

    } else if (needsAvoidance) {
      student.hasActiveConflict = false;
      student.blockedTimer = Math.max(0, student.blockedTimer - dt);

      if (closestObstacleDist < 0.68) {
        student.setBehaviorState('Slowing Down');
        desiredSpeed = student.walkSpeed * 0.45;
      } else {
        student.setBehaviorState('Avoiding');
        desiredSpeed = student.walkSpeed * 0.75;
      }

      const steerX = Math.sin(baseHeading) + avoidanceForceX;
      const steerZ = Math.cos(baseHeading) + avoidanceForceZ;
      finalHeading = Math.atan2(steerX, steerZ);
    } else {
      student.hasActiveConflict = false;
      student.blockedTimer = Math.max(0, student.blockedTimer - dt * 2);
      if (student.behaviorState !== 'Walking Upstairs' && student.behaviorState !== 'Walking Downstairs' && student.behaviorState !== 'WALKING_TO_EXIT' && student.behaviorState !== 'Walking to Seat') {
        student.setBehaviorState('Walking');
      }
      desiredSpeed = student.walkSpeed;
    }
    student.targetSpeed = desiredSpeed;

    // Smooth angular turning to eliminate high-frequency twitching
    student.facingAngle = this.lerpAngle(student.facingAngle, finalHeading, dt * 10);

    // Apply movement
    if (student.currentSpeed > 0.02) {
      const step = student.currentSpeed * dt;
      const moveX = Math.sin(student.facingAngle) * step;
      const moveZ = Math.cos(student.facingAngle) * step;
      student.position.x += moveX;
      student.position.z += moveZ;

      student.totalDistanceWalked += Math.hypot(moveX, moveZ);
      this.metrics.totalWalkDistance += Math.hypot(moveX, moveZ);
    }
  }

  /**
   * Count how many students are blocked near a given stair
   */
  countBlockedNearStair(side) {
    const stair = CONFIG.stairs[side];
    let count = 0;
    for (let s of this.students) {
      if (s.behaviorState === 'Blocked' && Math.hypot(s.position.x - stair.centerX, s.position.z - stair.centerZ) < 1.8) {
        count++;
      }
    }
    return count;
  }

  /**
   * Find an unoccupied legal spot near a blocked agent to break deadlock
   */
  findNearestClearSpot(x, z, searchRadius = 1.2) {
    const angles = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, Math.PI * 0.75, -Math.PI * 0.75, Math.PI];
    for (let r = 0.5; r <= searchRadius; r += 0.3) {
      for (let a of angles) {
        const tx = x + Math.cos(a) * r;
        const tz = z + Math.sin(a) * r;
        if (this.isLateralSpaceFree(tx, tz, 0.32)) {
          return { x: tx, z: tz };
        }
      }
    }
    return null;
  }

  /**
   * Agent-Agent non-penetration collision solver (realistic shoulder squeeze in dense crowds: 0.42m)
   */
  resolveAgentCollisions() {
    const minDistance = 0.42;
    const minDistanceSq = minDistance * minDistance;

    for (let i = 0; i < this.students.length; i++) {
      const a = this.students[i];
      if (a.isSeated) continue;
      const nearby = this.getNearbyStudents(a, minDistance);

      for (let b of nearby) {
        if (a === b || b.isSeated) continue;

        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const distSq = dx * dx + dz * dz;

        // If both agents are on the same staircase in opposite lanes, skip repulsion!
        let oppositeStairLanes = false;
        if (a.stairZone && b.stairZone && a.stairZone.side === b.stairZone.side && a.stairZone.direction !== b.stairZone.direction) {
          const locA = CONFIG.stairWorldToLocal(a.stairZone.side, a.position.x, 0, a.position.z);
          const locB = CONFIG.stairWorldToLocal(a.stairZone.side, b.position.x, 0, b.position.z);
          if (Math.abs(locA.lx - locB.lx) >= 0.25) {
            oppositeStairLanes = true;
          }
        }
        if (oppositeStairLanes) continue;

        // Step 9.4: Realistic shoulder-turn squeeze (0.30m) for opposite-direction agents passing through the 1.80m double doorway or corridor
        let pairMinDist = minDistance;
        const isAfterBCol = CONFIG.isAfterBLayout && CONFIG.isAfterBLayout();
        if (!a.stairZone && !b.stairZone && a.isExiting !== b.isExiting &&
            a.position.z >= -0.25 && a.position.z <= 1.95 &&
            b.position.z >= -0.25 && b.position.z <= 1.95) {
          if (isAfterBCol &&
              a.position.z >= 0.60 && a.position.z <= 1.68 &&
              b.position.z >= 0.60 && b.position.z <= 1.68 &&
              Math.abs(a.position.x) <= 0.95 && Math.abs(b.position.x) <= 0.95) {
            // After B ONLY: separated parallel 3-lane doorway slots (Left -0.56 | Exit 0.00 | Right +0.56) glide past cleanly
            if (Math.abs(dx) >= 0.34) continue;
            pairMinDist = 0.28;
          } else if (isAfterBCol && a.position.z >= 0.25 && a.position.z <= 0.95 && b.position.z >= 0.25 && b.position.z <= 0.95) {
            // After B ONLY: realistic shoulder-turn clearance for corridor crossing north of doorway
            pairMinDist = 0.28;
          } else {
            pairMinDist = 0.30;
          }
        }
        const pairMinDistSq = pairMinDist * pairMinDist;

        if (distSq < pairMinDistSq && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const overlap = pairMinDist - dist;
          const nx = dx / dist;
          const nz = dz / dist;

          // Asymmetric priority push + keep-right tangential shoulder-slip breaks symmetric cork-in-bottle jams!
          const aServing = (a.behaviorState === 'Returning' || a.behaviorState === 'Washing Hands' || a.behaviorState === 'Queueing');
          const bServing = (b.behaviorState === 'Returning' || b.behaviorState === 'Washing Hands' || b.behaviorState === 'Queueing');
          let pushA = 0.5;
          let pushB = 0.5;
          if (aServing && !bServing) { pushA = 0.15; pushB = 0.85; }
          else if (bServing && !aServing) { pushA = 0.85; pushB = 0.15; }
          else if ((a.priority || 50) > (b.priority || 50)) { pushA = 0.35; pushB = 0.65; }
          else if ((b.priority || 50) > (a.priority || 50)) { pushA = 0.65; pushB = 0.35; }

          const prevAZ = a.position.z;
          const prevBZ = b.position.z;
          a.position.x -= nx * overlap * pushA;
          a.position.z -= nz * overlap * pushA;
          b.position.x += nx * overlap * pushB;
          b.position.z += nz * overlap * pushB;

          // Add gentle keep-right tangential shoulder-slip when two walking agents collide head-on off-stair
          if (!a.stairZone && !b.stairZone && !aServing && !bServing) {
            const dotHeading = Math.sin(a.facingAngle) * Math.sin(b.facingAngle) + Math.cos(a.facingAngle) * Math.cos(b.facingAngle);
            if (dotHeading < -0.25) {
              // Perpendicular right-hand slip vector
              const tx = nz;
              const tz = -nx;
              const slip = Math.min(0.06, overlap * 0.45);
              a.position.x += tx * slip;
              a.position.z += tz * slip;
              b.position.x -= tx * slip;
              b.position.z -= tz * slip;
            }
          }

          // After B ONLY: prevent opposite-direction crowd push from shoving an already-crossed student back across the glass doorway threshold (Z=1.10)
          // AND keep collisions inside the 3-lane glass door throat (Z in [0.74, 1.52]) within each agent's own non-overlapping lane band!
          if (isAfterBCol && !a.stairZone && !b.stairZone) {
            if (a.isExiting !== b.isExiting) {
              if (a.isExiting && prevAZ < 1.02 && a.position.z > 1.04) a.position.z = 1.04;
              if (!a.isExiting && prevAZ > 1.18 && a.position.z < 1.16) a.position.z = 1.16;
              if (b.isExiting && prevBZ < 1.02 && b.position.z > 1.04) b.position.z = 1.04;
              if (!b.isExiting && prevBZ > 1.18 && b.position.z < 1.16) b.position.z = 1.16;
            }
            const clampToAfterBLane = (ag) => {
              if (ag.position.z >= 0.74 && ag.position.z <= 1.52 && Math.abs(ag.position.x) <= 0.85) {
                if (ag.isExiting) {
                  ag.position.x = Math.max(-0.23, Math.min(0.23, ag.position.x));
                } else if (ag.entrySide === 'right') {
                  ag.position.x = Math.max(0.37, Math.min(0.63, ag.position.x));
                } else {
                  ag.position.x = Math.max(-0.63, Math.min(-0.37, ag.position.x));
                }
              }
              // Keep stationary north-counter recycling queue/serving students from being shoved south into doorway corridor (Z > 0.28)
              if ((ag.behaviorState === 'Queueing' || ag.behaviorState === 'Returning') && ag.position.z > 0.28 && ag.position.z < 0.70) {
                ag.position.z = 0.28;
              }
            };
            clampToAfterBLane(a);
            clampToAfterBLane(b);
          }
        }
      }
    }
  }

  /**
   * Step 9.3: Strict Static Obstacles + Staircase Side-Wall/Footprint Barriers + Custom Wall OBB Collisions
   */
  resolveObstacleCollisions() {
    const r = CONFIG.student.radius;
    const customWalls = CONFIG.wallObstacles || [];

    this.students.forEach(s => {
      if (s.isSeated) return;

      // 1. Strict 3D Staircase Zone & Side-Wall / Handrail Collision Enforcement
      for (let side of ['left', 'right']) {
        const m = CONFIG.getStairGeometryMetrics(side);
        const local = CONFIG.stairWorldToLocal(side, s.position.x, s.position.y, s.position.z);
        const inThisStairZone = s.stairZone && s.stairZone.side === side;

        if (inThisStairZone) {
          // Student legitimately on staircase: strictly clamp inside handrails/side-walls
          if (local.lz >= -m.halfD - 0.15 && local.lz <= m.halfD + m.topLandingDepth + 0.30) {
            const safeHalfW = Math.max(0.20, m.halfW - r - 0.04);
            let clampedLx = Math.max(-safeHalfW, Math.min(safeHalfW, local.lx));

            // Step 9.6: Enforce physical Central Divider Railing collision on LOWER FLIGHT ONLY (-halfD -> f1EndLz)!
            // Mid landing & Upper flight have NO central divider railing -> ZERO invisible obstacles!
            if (CONFIG.currentParameters.stairCenterDivider && local.lz >= -m.halfD - 0.05 && local.lz <= m.f1EndLz + 0.05) {
              const dividerLimit = 0.04 + r; // 0.04m rail half-width + 0.26m student radius = 0.30m
              const epDiv = CONFIG.getStairEndpoints(side);
              const assignedLaneLx = s.stairZone.direction === 'up' ? epDiv.upLaneLx : epDiv.downLaneLx;
              if (assignedLaneLx < 0) {
                clampedLx = Math.max(-safeHalfW, Math.min(-dividerLimit, clampedLx));
              } else {
                clampedLx = Math.max(dividerLimit, Math.min(safeHalfW, clampedLx));
              }
            }

            if (clampedLx !== local.lx) {
              const worldPos = CONFIG.stairLocalToWorld(side, clampedLx, local.ly, local.lz);
              s.position.x = worldPos.x;
              s.position.z = worldPos.z;
            }
          }
        } else {
          // Student NOT on this staircase: entire stair body is a SOLID impassable barrier (NO side entry or cut-through!)
          const minLx = -(m.halfW + m.wallThick + r);
          const maxLx = +(m.halfW + m.wallThick + r);
          const minLz = -m.halfD - r;
          const maxLz = m.halfD + m.topLandingDepth + r;

          if (local.lx > minLx && local.lx < maxLx && local.lz > minLz && local.lz < maxLz) {
            const dNegX = local.lx - minLx;
            const dPosX = maxLx - local.lx;
            const dNegZ = local.lz - minLz;
            const dPosZ = maxLz - local.lz;
            const minPen = Math.min(dNegX, dPosX, dNegZ, dPosZ);

            let newLx = local.lx;
            let newLz = local.lz;
            if (minPen === dNegX) newLx = minLx;
            else if (minPen === dPosX) newLx = maxLx;
            else if (minPen === dNegZ) newLz = minLz;
            else newLz = maxLz;

            const pushed = CONFIG.stairLocalToWorld(side, newLx, 0.0, newLz);
            s.position.x = pushed.x;
            s.position.z = pushed.z;
          }
        }
      }

      // 2. Overall unified scene boundary + Step 9.7 dynamic shrunk-floor clamping (students NEVER walk off shrunk floor!)
      const maxExtentX = Math.max(11.5, Math.abs(CONFIG.stairs.left.centerX) + CONFIG.stairs.left.depth / 2 + (CONFIG.stairs.left.topLandingDepth || 1.0) + 1.5, Math.abs(CONFIG.stairs.right.centerX) + CONFIG.stairs.right.depth / 2 + (CONFIG.stairs.right.topLandingDepth || 1.0) + 1.5);
      if (s.position.x < -maxExtentX) s.position.x = -maxExtentX;
      if (s.position.x > maxExtentX) s.position.x = maxExtentX;
      if (s.position.z < -2.2) s.position.z = -2.2;
      if (s.position.z > 11.50) s.position.z = 11.50;

      if (!s.stairZone && CONFIG.walkableFloorBounds) {
        const fb = CONFIG.walkableFloorBounds;
        if (s.position.z > 1.25 && fb.dining) {
          const minX = fb.dining.minX + r;
          const maxX = fb.dining.maxX - r;
          const maxZ = fb.dining.maxZ - r;
          if (minX < maxX) {
            if (s.position.x < minX) s.position.x = minX;
            if (s.position.x > maxX) s.position.x = maxX;
          }
          if (s.position.z > maxZ) s.position.z = maxZ;
        } else if (s.position.z <= 1.25 && fb.corridor) {
          const minZ = fb.corridor.minZ + r;
          if (s.position.z < minZ) s.position.z = minZ;
        }
      }

      // 3. Static AABB Obstacles (Recycling, entrance walls, sink, dining tables, pillars, partitions)
      CONFIG.obstacles.forEach(obs => {
        const minX = obs.minX - r;
        const maxX = obs.maxX + r;
        const minZ = obs.minZ - r;
        const maxZ = obs.maxZ + r;

        if (s.position.x > minX && s.position.x < maxX && s.position.z > minZ && s.position.z < maxZ) {
          const dLeft = s.position.x - minX;
          const dRight = maxX - s.position.x;
          const dTop = s.position.z - minZ;
          const dBottom = maxZ - s.position.z;

          const minDepth = Math.min(dLeft, dRight, dTop, dBottom);
          if (minDepth === dLeft) s.position.x = minX;
          else if (minDepth === dRight) s.position.x = maxX;
          else if (minDepth === dTop) s.position.z = minZ;
          else s.position.z = maxZ;
        }
      });

      // 4. Step 9.3/9.4: Custom Editable Wall OBBs + Dynamic Moved/Rotated/Scaled Object OBBs
      const allOBBs = [...customWalls, ...(CONFIG.dynamicOBBs || [])];
      for (let i = 0; i < allOBBs.length; i++) {
        const obb = allOBBs[i];
        if (!obb || obb.enabled === false) continue;
        const dx = s.position.x - obb.cx;
        const dz = s.position.z - obb.cz;
        const lx = dx * obb.cosR - dz * obb.sinR;
        const lz = dx * obb.sinR + dz * obb.cosR;

        const limX = obb.halfL + r;
        const limZ = obb.halfT + r;
        if (Math.abs(lx) < limX && Math.abs(lz) < limZ) {
          const penX = limX - Math.abs(lx);
          const penZ = limZ - Math.abs(lz);
          let outLx = lx;
          let outLz = lz;
          if (penX < penZ) {
            outLx = lx >= 0 ? limX : -limX;
          } else {
            outLz = lz >= 0 ? limZ : -limZ;
          }
          // Transform pushed local position back to world space
          s.position.x = obb.cx + outLx * obb.cosR + outLz * obb.sinR;
          s.position.z = obb.cz - outLx * obb.sinR + outLz * obb.cosR;
        }
      }
    });
  }

  getHitStaticObstacle(x, z, r = 0.26, student = null) {
    for (let obs of CONFIG.obstacles) {
      if (x > obs.minX - r && x < obs.maxX + r && z > obs.minZ - r && z < obs.maxZ + r) {
        return obs;
      }
    }

    // Check Custom Wall OBBs + Dynamic Moved/Rotated/Scaled Object OBBs
    const allOBBs = [...(CONFIG.wallObstacles || []), ...(CONFIG.dynamicOBBs || [])];
    for (let i = 0; i < allOBBs.length; i++) {
      const obb = allOBBs[i];
      if (!obb || obb.enabled === false) continue;
      const dx = x - obb.cx;
      const dz = z - obb.cz;
      const lx = dx * obb.cosR - dz * obb.sinR;
      const lz = dx * obb.sinR + dz * obb.cosR;
      if (Math.abs(lx) < (obb.halfL + r) && Math.abs(lz) < (obb.halfT + r)) {
        return {
          name: obb.name,
          minX: obb.cx - obb.halfL,
          maxX: obb.cx + obb.halfL,
          minZ: obb.cz - obb.halfT,
          maxZ: obb.cz + obb.halfT,
          isWall: true
        };
      }
    }

    // Check Staircase solid barriers for non-stair students (prevents side entry or walking through stair sides!)
    for (let side of ['left', 'right']) {
      if (student && student.stairZone && student.stairZone.side === side) continue;
      // Allow students explicitly approaching this stair's bottom entrance mouth cleanly
      const curWp = student && student.waypoints ? student.waypoints[student.currentWaypointIndex] : null;
      const approachingThisMouth = curWp && curWp.side === side && (curWp.type === 'stair_approach' || curWp.type === 'stair_entry');
      const m = CONFIG.getStairGeometryMetrics(side);
      const local = CONFIG.stairWorldToLocal(side, x, 0, z);
      const frontLimit = approachingThisMouth ? (-m.halfD + 0.15) : (-m.halfD - r);
      if (Math.abs(local.lx) < (m.halfW + m.wallThick + r) && local.lz > frontLimit && local.lz < m.halfD + m.topLandingDepth + r) {
        return {
          name: `StairBarrier_${side}`,
          minX: CONFIG.stairs[side].centerX - m.halfD,
          maxX: CONFIG.stairs[side].centerX + m.halfD,
          minZ: CONFIG.stairs[side].centerZ - m.halfW,
          maxZ: CONFIG.stairs[side].centerZ + m.halfW
        };
      }
    }

    return null;
  }

  isPointInsideStaticObstacle(x, z, r = 0.26, student = null) {
    return this.getHitStaticObstacle(x, z, r, student) !== null;
  }

  /**
   * Step 9.3: Exact Dynamic 3D Stair Elevation (Feet strictly match every step tread & landing!)
   */
  updateStairsElevation(student) {
    if (student.isSeated) {
      student.position.y = 0.0;
      return;
    }

    let targetY = 0.0;

    if (student.stairZone && student.stairZone.side) {
      const side = student.stairZone.side;
      const m = CONFIG.getStairGeometryMetrics(side);
      const local = CONFIG.stairWorldToLocal(side, student.position.x, 0, student.position.z);
      if (Math.abs(local.lx) <= m.halfW + 0.35 && local.lz >= -m.halfD - 0.15 && local.lz <= m.halfD + m.topLandingDepth + 0.45) {
        targetY = CONFIG.getStairElevationAtLocalZ(side, local.lz);
      }
    }

    student.position.y = targetY;
  }

  angleDifference(a, b) {
    let diff = (b - a) % (Math.PI * 2);
    if (diff < -Math.PI) diff += Math.PI * 2;
    if (diff > Math.PI) diff -= Math.PI * 2;
    return diff;
  }

  lerpAngle(a, b, t) {
    return a + this.angleDifference(a, b) * Math.min(1, t);
  }

  /**
   * Update Telemetry UI with Section 5 Live Metrics
   */
  updateTelemetryUI() {
    this.metrics.activeCount = this.students.length;

    let totalActiveWait = 0;
    let totalActiveQueue = 0;
    let totalActiveBlocked = 0;

    const counts = {
      normalWalking: 0,
      serving: 0,
      queueing: 0,
      yielding: 0,
      congestionDelay: 0,
      navigationError: 0,
      completed: this.metrics.totalExited
    };

    // Read-only state breakdown & wait aggregation (zero simulation state mutation!)
    this.students.forEach((s) => {
      totalActiveWait += (s.waitingTime || 0);
      totalActiveQueue += (s.queueWaitingTime || 0);
      totalActiveBlocked += ((s.timeBlockedCongestion || 0) + (s.timeCourtesyWait || 0));

      const state = s.classifiedState;
      if (state === 'Normal Walking' || state === 'Dining') {
        counts.normalWalking++;
      } else if (state === 'Serving') {
        counts.serving++;
      } else if (state === 'Queueing') {
        counts.queueing++;
      } else if (state === 'Yielding') {
        counts.yielding++;
      } else if (state === 'Congestion Delay') {
        counts.congestionDelay++;
      } else if (state === 'Navigation Error') {
        counts.navigationError++;
      } else {
        counts.normalWalking++;
      }
    });

    this.metrics.movingStudents = counts.normalWalking + counts.yielding;
    this.metrics.blockedStudents = counts.congestionDelay + counts.navigationError;
    this.metrics.queueingStudents = counts.queueing;
    this.metrics.stateBreakdown = counts;

    // Cumulative + Active wait times
    const cumExitedWait = this.metrics.cumulativeExitedWaitTime || 0;
    const cumExitedQueue = this.metrics.cumulativeExitedQueueTime || 0;
    const cumExitedBlocked = this.metrics.cumulativeExitedBlockedTime || 0;

    this.metrics.totalQueueWaitTime = cumExitedQueue + totalActiveQueue;
    this.metrics.totalBlockedWaitTime = cumExitedBlocked + totalActiveBlocked;

    const totalSystemWait = cumExitedWait + totalActiveWait;
    const totalStudents = this.metrics.totalEntered;

    this.metrics.avgWaitTime = totalStudents > 0 ? totalSystemWait / totalStudents : 0;
    this.metrics.completedAvgWaitTime = this.metrics.totalExited > 0 ? cumExitedWait / this.metrics.totalExited : 0;
    this.metrics.activeAvgWaitTime = this.students.length > 0 ? totalActiveWait / this.students.length : 0;

    let currentMaxQ = 0;
    let currentMaxFac = null;
    Object.values(this.facilities).forEach(fac => {
      const qLen = this.getFacilityWaitingQueueCount(fac);
      if (qLen > currentMaxQ) {
        currentMaxQ = qLen;
        currentMaxFac = fac;
      }
    });
    if (currentMaxQ > (this.metrics.maxQueueLength || 0)) {
      this.metrics.maxQueueLength = currentMaxQ;
      this.metrics.maxQueueFacilityId = currentMaxFac ? currentMaxFac.id : null;
      this.metrics.maxQueueFacilityName = currentMaxFac ? currentMaxFac.name : null;
      this.metrics.maxQueueTime = this.simTime || 0;
    }

    // Sync regional debounced conflict counters from MetricsCollector (single source of truth across HUD, Presentation & Exports)
    if (this.metricsCollector) {
      this.metrics.returnAreaConflicts = this.metricsCollector.returnAreaConflicts || 0;
      this.metrics.handwashingAreaConflicts = this.metricsCollector.handwashingAreaConflicts || 0;
      this.metrics.trafficConflictsCount = this.metrics.returnAreaConflicts + this.metrics.handwashingAreaConflicts;
    }

    // Staircase queue counters
    const leftStair = CONFIG.stairs.left;
    const rightStair = CONFIG.stairs.right;
    this.metrics.leftStairQueue = this.students.filter(s =>
      Math.hypot(s.position.x - leftStair.centerX, s.position.z - leftStair.centerZ) < 1.6 &&
      (s.behaviorState === 'Blocked' || s.behaviorState === 'Queueing')
    ).length;

    this.metrics.rightStairQueue = this.students.filter(s =>
      Math.hypot(s.position.x - rightStair.centerX, s.position.z - rightStair.centerZ) < 1.6 &&
      (s.behaviorState === 'Blocked' || s.behaviorState === 'Queueing')
    ).length;

    // DOM UI updates (Supports both modern and legacy stat element IDs)
    const setElemText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setElemText('stat-active-count', this.metrics.activeCount);
    setElemText('stat-active-students', this.metrics.activeCount);
    setElemText('stat-entered-count', this.metrics.totalEntered);
    setElemText('stat-total-entered', this.metrics.totalEntered);
    setElemText('stat-total-arrivals', this.metrics.totalEntered);
    setElemText('stat-exited-count', this.metrics.totalExited);
    setElemText('stat-total-exited', this.metrics.totalExited);
    setElemText('stat-total-departures', this.metrics.totalExited);

    // Sub-header Bar Horizontal Essential KPIs
    setElemText('stat-sub-active', this.metrics.activeCount);
    setElemText('stat-sub-in', this.metrics.totalEntered);
    setElemText('stat-sub-out', this.metrics.totalExited);
    setElemText('stat-sub-max-queue', this.metrics.maxQueueLength);
    setElemText('stat-sub-return-conflicts', this.metrics.returnAreaConflicts || 0);
    setElemText('stat-sub-sink-conflicts', this.metrics.handwashingAreaConflicts || 0);
    setElemText('stat-sub-conflicts', this.metrics.trafficConflictsCount);
    const kpis = this.metricsCollector ? this.metricsCollector.getKPIs() : {};
    setElemText('stat-sub-throughput', kpis.throughput || '0.0');

    // Step 5 9 Live Metrics
    setElemText('stat-moving-students', this.metrics.movingStudents);
    setElemText('stat-queueing-students', this.metrics.queueingStudents);
    setElemText('stat-blocked-students', this.metrics.blockedStudents);
    setElemText('stat-avg-wait-time', this.metrics.avgWaitTime.toFixed(1) + 's');
    setElemText('stat-max-queue-len', this.metrics.maxQueueLength);

    setElemText('stat-queue-wait', this.metrics.totalQueueWaitTime.toFixed(1) + 's');
    setElemText('stat-queue-wait-time', this.metrics.totalQueueWaitTime.toFixed(1) + 's');
    setElemText('stat-blocked-wait', this.metrics.totalBlockedWaitTime.toFixed(1) + 's');
    setElemText('stat-blocked-wait-time', this.metrics.totalBlockedWaitTime.toFixed(1) + 's');
    setElemText('stat-return-conflicts', this.metrics.returnAreaConflicts || 0);
    setElemText('stat-sink-conflicts', this.metrics.handwashingAreaConflicts || 0);
    setElemText('stat-traffic-conflicts', this.metrics.trafficConflictsCount);

    // Step 9.1 Stair usage telemetry
    const su = this.metrics.stairUsage || { left: 0, right: 0, leftRatioActual: 50.0, rightRatioActual: 50.0 };
    setElemText('stat-stair-left-use', su.left);
    setElemText('stat-stair-left-pct', su.leftRatioActual.toFixed(1));
    setElemText('stat-stair-right-use', su.right);
    setElemText('stat-stair-right-pct', su.rightRatioActual.toFixed(1));

    // Step 9.1 7-State Breakdown counts
    setElemText('stat-state-walking', counts.normalWalking);
    setElemText('stat-state-serving', counts.serving);
    setElemText('stat-state-queueing', counts.queueing);
    setElemText('stat-state-yielding', counts.yielding);
    setElemText('stat-state-congestion', counts.congestionDelay);
    setElemText('stat-state-nav-error', counts.navigationError);
    setElemText('stat-state-completed', counts.completed);

    // Step 9.1 Live 11-Zone Bottleneck Ranking
    const zoneRankingEl = document.getElementById('sidebar-11zone-ranking');
    if (zoneRankingEl && this.metricsCollector) {
      const topZones = this.metricsCollector.get11ZoneBottleneckRankings().slice(0, 5);
      zoneRankingEl.innerHTML = topZones.map((z, idx) => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:3px 6px; background:#f8fafc; border-radius:4px; border-left:3px solid ${idx === 0 ? '#ef4444' : (idx === 1 ? '#f59e0b' : '#3b82f6')}">
          <span><strong>#${idx + 1}</strong> ${CONFIG.currentLang === 'zh' ? z.name : z.enName}</span>
          <span><small>Wait:</small> <strong>${z.avgWaitTime}s</strong> | <small>Dens:</small> <strong>${z.avgDensity}</strong></span>
        </div>
      `).join('');
    }

    // Facility queue lengths & Step 9.4/9.6 Peak Demand/Capacity diagnostics (using unified waiting-only queue count)
    let totalRecQ = 0;
    let totalSinkQ = 0;
    Object.values(this.facilities).forEach(f => {
      if (!f) return;
      const cnt = this.getFacilityWaitingQueueCount(f);
      if (f.type === 'sink') totalSinkQ += cnt;
      else totalRecQ += cnt;
    });
    setElemText('stat-recycling-total-q', totalRecQ);
    if (this.facilities[7]) {
      setElemText('stat-fw-queue-len', this.getFacilityWaitingQueueCount(this.facilities[7]));
    }
    setElemText('stat-sink-queue-len', totalSinkQ);
    const cpNow = CONFIG.currentParameters;
    const totalInRate = (cpNow.inflowLeft || 0) + (cpNow.inflowRight || 0);
    setElemText('stat-demand-rates', `${totalInRate} / ${cpNow.outflowDining || 0} p/m`);
    const seatedNow = this.students.filter(s => s.isSeated || s.behaviorState === 'Eating').length;
    const totalSeatCount = this.diningTableManager?.seats?.length || 56;
    setElemText('stat-seated-diners', `${seatedNow} / ${totalSeatCount}`);

    // Section 5: Update Debug Telemetry values
    setElemText('dbg-moving-count', this.metrics.movingStudents);
    setElemText('dbg-blocked-count', this.metrics.blockedStudents);
    setElemText('dbg-queueing-count', this.metrics.queueingStudents);
    setElemText('dbg-active-count', this.metrics.activeCount);
    setElemText('dbg-completed-count', this.metrics.totalExited);
    setElemText('dbg-deadlock-count', this.metrics.deadlockEvents);
    setElemText('dbg-recovery-count', this.metrics.deadlockRecoveryEvents);
    setElemText('dbg-left-stair-q', this.metrics.leftStairQueue);
    setElemText('dbg-right-stair-q', this.metrics.rightStairQueue);
  }

  updateClockUI() {
    const elapsedSeconds = Math.floor(this.simTime);
    const em = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
    const es = String(elapsedSeconds % 60).padStart(2, '0');

    const setElemText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setElemText('stat-sim-time', `${em}:${es}`);
    setElemText('stat-sub-sim-time', `${em}:${es}`);

    const elClock = document.getElementById('sim-clock-display');
    if (elClock) {
      const baseSeconds = 12 * 3600 + 10 * 60; // 12:10:00
      const currentSeconds = Math.floor(baseSeconds + this.simTime);
      const h = String(Math.floor(currentSeconds / 3600)).padStart(2, '0');
      const m = String(Math.floor((currentSeconds % 3600) / 60)).padStart(2, '0');
      const s = String(currentSeconds % 60).padStart(2, '0');
      elClock.textContent = `${h}:${m}:${s}`;
    }
  }

  start() {
    this.isRunning = true;
    const badge = document.getElementById('sim-status-badge');
    if (badge) {
      badge.className = 'status-pill status-running';
      const text = CONFIG.currentLang === 'zh' ? '模擬運行中' : 'Running';
      badge.innerHTML = `<span class="status-dot pulse"></span> <span id="ui-status-text">${text}</span>`;
    }
  }

  pause() {
    this.isRunning = false;
    const badge = document.getElementById('sim-status-badge');
    if (badge) {
      badge.className = 'status-pill status-paused';
      const text = CONFIG.currentLang === 'zh' ? '已暫停' : 'Paused';
      badge.innerHTML = `<span class="status-dot" style="background-color: #f59e0b;"></span> <span id="ui-status-text">${text}</span>`;
    }
  }

  resume() {
    this.start();
  }

  reset() {
    CONFIG.currentParameters.stopSpawning = false;
    const btnStopSpawn = document.getElementById('btn-stop-spawning');
    if (btnStopSpawn) {
      btnStopSpawn.classList.remove('stopped');
      const label = document.getElementById('ui-btn-stop-spawn');
      if (label) {
        label.textContent = CONFIG.currentLang === 'zh' ? '停止生成學生' : 'Stop Spawning';
      }
    }

    this.initSimulation();
    const badge = document.getElementById('sim-status-badge');
    if (badge) {
      badge.className = 'status-pill status-running';
      const text = CONFIG.currentLang === 'zh' ? '已重置 (運行中)' : 'Reset (Running)';
      badge.innerHTML = `<span class="status-dot pulse"></span> <span id="ui-status-text">${text}</span>`;
    }
  }

  togglePeakMode() {
    this.isPeakMode = !this.isPeakMode;
    this.spawnInterval = this.isPeakMode ? CONFIG.simulation.peakSpawnInterval : CONFIG.simulation.normalSpawnInterval;
    return this.isPeakMode;
  }

  toggleDebugMode() {
    this.debugMode = !this.debugMode;
    this.setDebugMode(this.debugMode);
    return this.debugMode;
  }

  setPeakMode(isPeak) {
    this.isPeakMode = isPeak;
    this.spawnInterval = isPeak ? CONFIG.simulation.peakSpawnInterval : CONFIG.simulation.normalSpawnInterval;
  }

  setDebugMode(enabled) {
    this.debugMode = enabled;
    this.students.forEach(s => s.setDebugMode(enabled, this.scene));
    if (this.debugVisualGroup) {
      this.debugVisualGroup.visible = enabled;
      if (enabled) {
        this.updateDebugVisuals();
      }
    }
  }

  /**
   * Section 7: Debug Mode Visualizer
   * - Stair High End: Green markers (0x10b981)
   * - Stair Low End: Blue markers (0x3b82f6)
   * - Exit detection zone: Purple wireframe boxes (0xa855f7)
   * - Obstacle collision bounds: Red wireframe boxes (0xef4444)
   * - Student walking paths: Yellow lines (0xfacc15)
   */
  updateDebugVisuals() {
    if (!this.debugMode || !this.debugVisualGroup) return;

    // Clear previous debug geometry
    while (this.debugVisualGroup.children.length > 0) {
      const child = this.debugVisualGroup.children.pop();
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    }

    const matGreen = new THREE.MeshBasicMaterial({ color: 0x10b981, wireframe: false });
    const matBlue = new THREE.MeshBasicMaterial({ color: 0x3b82f6, wireframe: false });
    const matPurple = new THREE.MeshBasicMaterial({ color: 0xa855f7, wireframe: true });
    const matRed = new THREE.MeshBasicMaterial({ color: 0xef4444, wireframe: true });
    const matYellowLine = new THREE.LineBasicMaterial({ color: 0xfacc15, linewidth: 2 });

    // 1. Stair Endpoints (Green for High, Blue for Low) & Purple Exit Zones
    ['left', 'right'].forEach(side => {
      const ep = CONFIG.getStairEndpoints(side);

      // High end marker (Green)
      const geoHigh = new THREE.SphereGeometry(0.16, 12, 12);
      const meshHigh = new THREE.Mesh(geoHigh, matGreen);
      meshHigh.position.set(ep.xHigh, ep.yHigh + 0.16, ep.zHigh);
      this.debugVisualGroup.add(meshHigh);

      // Low end marker (Blue)
      const geoLow = new THREE.SphereGeometry(0.16, 12, 12);
      const meshLow = new THREE.Mesh(geoLow, matBlue);
      meshLow.position.set(ep.xLow, ep.yLow + 0.16, ep.zLow);
      this.debugVisualGroup.add(meshLow);

      // Approach point marker (Cyan)
      const geoApp = new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12);
      const matApp = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
      const meshApp = new THREE.Mesh(geoApp, matApp);
      meshApp.position.set(ep.xApproach, 0.02, ep.zApproach);
      this.debugVisualGroup.add(meshApp);

      // Exit detection zone (Purple Box) around elevated landing platform
      const cfg = CONFIG.stairs[side];
      const boxExit = new THREE.BoxGeometry(cfg.width * 1.05, 0.65, 0.70);
      const meshExit = new THREE.Mesh(boxExit, matPurple);
      meshExit.position.set(ep.xHigh, cfg.height / 2 + 0.25, ep.zHigh);
      meshExit.rotation.y = ep.rad;
      this.debugVisualGroup.add(meshExit);
    });

    // Cafeteria entrance portal exit detection zone (Purple)
    const portalExitGeo = new THREE.BoxGeometry(2.4, 0.4, 0.4);
    const portalExitMesh = new THREE.Mesh(portalExitGeo, matPurple);
    portalExitMesh.position.set(0, 0.2, 1.15);
    this.debugVisualGroup.add(portalExitMesh);

    // 2. Obstacle Collision Bounds (Red wireframe boxes + Orange OBB walls/partitions + NavGrid blocked cells)
    const r = CONFIG.student.radius;
    CONFIG.obstacles.forEach(obs => {
      const w = (obs.maxX - obs.minX) + 2 * r;
      const d = (obs.maxZ - obs.minZ) + 2 * r;
      const cx = (obs.minX + obs.maxX) / 2;
      const cz = (obs.minZ + obs.maxZ) / 2;

      const obsGeo = new THREE.BoxGeometry(w, 0.45, d);
      const obsMesh = new THREE.Mesh(obsGeo, matRed);
      obsMesh.position.set(cx, 0.22, cz);
      this.debugVisualGroup.add(obsMesh);
    });

    const matOrange = new THREE.MeshBasicMaterial({ color: 0xf97316, wireframe: true });
    const allOBBs = [...(CONFIG.wallObstacles || []), ...(CONFIG.dynamicOBBs || [])];
    allOBBs.forEach(obb => {
      if (!obb || obb.enabled === false) return;
      const obsGeo = new THREE.BoxGeometry((obb.halfL + r) * 2, 0.65, (obb.halfT + r) * 2);
      const obsMesh = new THREE.Mesh(obsGeo, matOrange);
      obsMesh.position.set(obb.cx, 0.34, obb.cz);
      obsMesh.rotation.y = Math.atan2(obb.sinR, obb.cosR);
      this.debugVisualGroup.add(obsMesh);
    });

    if (this.navGrid && this.navGrid.createDebugMesh) {
      const navDebugMesh = this.navGrid.createDebugMesh();
      if (navDebugMesh) this.debugVisualGroup.add(navDebugMesh);
    }

    // 3. Student Walking Paths & Next-Target Labels for Debug Navigation
    this.students.forEach(s => {
      if (s.waypoints && s.currentWaypointIndex < s.waypoints.length) {
        const curWp = s.waypoints[s.currentWaypointIndex];
        s.nextTargetLabel = curWp
          ? (curWp.facilityId ? `Fac:${curWp.facilityId}` : (curWp.type || 'wp'))
          : '-';
        const points = [new THREE.Vector3(s.position.x, s.position.y + 0.08, s.position.z)];
        for (let w = s.currentWaypointIndex; w < s.waypoints.length; w++) {
          const wp = s.waypoints[w];
          if (wp.facilityId) {
            const fac = this.facilities[wp.facilityId];
            if (fac) points.push(new THREE.Vector3(fac.serviceSpot.x, 0.08, fac.serviceSpot.z));
          } else if (wp.x !== undefined && wp.z !== undefined) {
            points.push(new THREE.Vector3(wp.x, (wp.y !== undefined ? wp.y : 0) + 0.08, wp.z));
          }
        }
        if (points.length >= 2) {
          const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
          const lineMesh = new THREE.Line(lineGeo, matYellowLine);
          this.debugVisualGroup.add(lineMesh);
        }
      }
    });
  }
}
