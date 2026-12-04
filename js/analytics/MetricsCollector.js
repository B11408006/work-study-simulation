/**
 * MetricsCollector.js - Work Study Pedestrian Analytics & Quantitative Metrics Engine
 * Step 6: Data Analysis, KPI Engine, Time Series, Facility Metrics & CSV Exporter
 * 
 * Features:
 * - Mutually exclusive time decomposition: Total = Walking + Service + Queueing + Blocking + Other (Zero double-counting)
 * - Separation of completed vs active student statistics
 * - Debounced pairwise conflict detection (no multi-tick inflation)
 * - Incremental trajectory and distance accumulation
 * - Facility utilization: Busy Time / (Capacity * Observation Time)
 * - 1-second interval time series recorder
 * - UTF-8 BOM CSV exporter for Excel compatibility (student_records, facility_records, time_series, heatmap_data, summary)
 * - Simulation Run History manager (LocalStorage)
 * - Before vs After layout comparison data architecture
 */

import { CONFIG } from '../config.js';

export class MetricsCollector {
  constructor(studentManager) {
    this.studentManager = studentManager;

    // Simulation Metadata
    this.runId = this.generateRunId();
    this.startTime = Date.now();
    this.layoutVersion = 'Before Layout (Baseline)';
    this.disclaimer = 'Simulation Results Based on Estimated Parameters — Pending Field Observation';
    this.zhDisclaimer = '估計參數模擬結果 — 待實地觀測數據校正';

    // 1. Student Records
    this.completedStudents = []; // Array of finished student record objects
    this.activeStudentsMap = new Map(); // id -> live student tracking state

    // 2. High-level KPIs
    this.peakOccupancy = 0;
    this.totalArrivals = 0;
    this.totalDepartures = 0;
    this.returnAreaConflicts = 0;
    this.handwashingAreaConflicts = 0;
    this.totalConflictEvents = 0;
    this.activeConflictPairs = new Set(); // Set of "idA:idB" for active debounced conflicts
    this.conflictPairStates = new Map();  // Map of "idA:idB" -> { active, sustainTimer, clearTimer }

    // 3. Facility Utilization Trackers (1..11, sink, leftStair, rightStair)
    this.facilityStats = this.initFacilityStats();
    this.zoneStats = this.initZoneStats();

    // 3.1 Step 9.1 11-Zone Bottleneck Trackers
    this.zoneStats = this.initZoneStats();

    // 4. Stair Trackers
    this.stairStats = {
      left: { inflow: 0, outflow: 0, totalTransitTime: 0, completedCount: 0, totalBlockedTime: 0, conflictCount: 0 },
      right: { inflow: 0, outflow: 0, totalTransitTime: 0, completedCount: 0, totalBlockedTime: 0, conflictCount: 0 }
    };

    // 5. Time-Series Snapshots (Recorded every 1.0 second of simulation time)
    this.timeSeries = [];
    this.lastSnapshotSimTime = -1;

    // 6. Run History
    this.runHistory = this.loadRunHistory();
  }

  generateRunId() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    return `RUN-${stamp}`;
  }

  initFacilityStats() {
    const stats = {};
    const addStationStat = (st) => {
      if (!st || stats[st.id]) return;
      stats[st.id] = {
        id: st.id,
        name: st.name,
        enName: st.enName,
        type: st.type,
        totalUsers: 0,
        totalServiceTime: 0,
        totalQueueingTime: 0,
        maxQueueLength: 0,
        busyTime: 0,
        capacity: 1
      };
    };

    // Register active layout stations (Before 1..11 or After B 12 symmetric stations)
    const activeStations = CONFIG.getActiveRecyclingStations ? CONFIG.getActiveRecyclingStations() : CONFIG.recyclingStations;
    activeStations.forEach(addStationStat);

    if (CONFIG.isAfterBLayout && CONFIG.isAfterBLayout() && CONFIG.afterBConfig && CONFIG.afterBConfig.sinks) {
      Object.values(CONFIG.afterBConfig.sinks).forEach(sCfg => {
        stats[sCfg.id] = {
          id: sCfg.id,
          name: sCfg.name,
          enName: sCfg.enName,
          type: 'sink',
          totalUsers: 0,
          totalServiceTime: 0,
          totalQueueingTime: 0,
          maxQueueLength: 0,
          busyTime: 0,
          capacity: 1
        };
      });
    } else {
      stats['sink'] = {
        id: 'sink',
        name: '洗手台',
        enName: 'Handwashing Sink',
        type: 'sink',
        totalUsers: 0,
        totalServiceTime: 0,
        totalQueueingTime: 0,
        maxQueueLength: 0,
        busyTime: 0,
        capacity: 1
      };
    }

    return stats;
  }

  /**
   * Step 9.1 11-Zone Bottleneck Monitoring System
   */
  initZoneStats() {
    return {
      left_stair: {
        id: 'left_stair',
        name: '左側樓梯',
        enName: 'Left Stair',
        area: 7.50,
        activeCount: 0,
        cumulativeOccupancy: 0,
        maxCount: 0,
        totalWaitTime: 0,
        maxWaitTime: 0,
        maxQueue: 0,
        conflictCount: 0,
        throughput: 0,
        contains: (x, z) => x < -2.10 && z >= -1.20 && z <= 4.20
      },
      right_stair: {
        id: 'right_stair',
        name: '右側樓梯',
        enName: 'Right Stair',
        area: 7.50,
        activeCount: 0,
        cumulativeOccupancy: 0,
        maxCount: 0,
        totalWaitTime: 0,
        maxWaitTime: 0,
        maxQueue: 0,
        conflictCount: 0,
        throughput: 0,
        contains: (x, z) => x > 2.10 && z >= -1.20 && z <= 4.20
      },
      doorway: {
        id: 'doorway',
        name: '餐廳門口 (1.8m 雙開門)',
        enName: 'Doorway (1.8m Doors)',
        area: 2.16,
        activeCount: 0,
        cumulativeOccupancy: 0,
        maxCount: 0,
        totalWaitTime: 0,
        maxWaitTime: 0,
        maxQueue: 0,
        conflictCount: 0,
        throughput: 0,
        contains: (x, z) => Math.abs(x) <= 1.05 && z >= 0.70 && z <= 1.55
      },
      general_trash: {
        id: 'general_trash',
        name: '一般垃圾 (#4 Trash)',
        enName: 'General Trash',
        area: 0.85,
        activeCount: 0,
        cumulativeOccupancy: 0,
        maxCount: 0,
        totalWaitTime: 0,
        maxWaitTime: 0,
        maxQueue: 0,
        conflictCount: 0,
        throughput: 0,
        stationId: 4,
        contains: (x, z) => {
          const st = CONFIG.recyclingStations.find(s => s.id === 4);
          if (!st) return false;
          return Math.abs(x - st.x) <= 0.38 && z >= st.z - 0.20 && z <= st.z + 0.85;
        }
      },
      paper_containers: {
        id: 'paper_containers',
        name: '紙餐盒 (#5 Paper)',
        enName: 'Paper Containers',
        area: 0.85,
        activeCount: 0,
        cumulativeOccupancy: 0,
        maxCount: 0,
        totalWaitTime: 0,
        maxWaitTime: 0,
        maxQueue: 0,
        conflictCount: 0,
        throughput: 0,
        stationId: 5,
        contains: (x, z) => {
          const st = CONFIG.recyclingStations.find(s => s.id === 5);
          if (!st) return false;
          return Math.abs(x - st.x) <= 0.38 && z >= st.z - 0.20 && z <= st.z + 0.85;
        }
      },
      recyclables: {
        id: 'recyclables',
        name: '資源回收 (#6 Recyclables)',
        enName: 'Recyclables',
        area: 0.85,
        activeCount: 0,
        cumulativeOccupancy: 0,
        maxCount: 0,
        totalWaitTime: 0,
        maxWaitTime: 0,
        maxQueue: 0,
        conflictCount: 0,
        throughput: 0,
        stationId: 6,
        contains: (x, z) => {
          const list = CONFIG.getActiveRecyclingStations ? CONFIG.getActiveRecyclingStations() : CONFIG.recyclingStations;
          const st = list.find(s => s.id === 6);
          if (!st) return false;
          return Math.abs(x - st.x) <= 0.38 && z >= st.z - 0.20 && z <= st.z + 0.85;
        }
      },
      food_waste: {
        id: 'food_waste',
        name: '廚餘回收 (#7 Food Waste)',
        enName: 'Food Waste',
        area: 0.95,
        activeCount: 0,
        cumulativeOccupancy: 0,
        maxCount: 0,
        totalWaitTime: 0,
        maxWaitTime: 0,
        maxQueue: 0,
        conflictCount: 0,
        throughput: 0,
        stationId: 7,
        contains: (x, z) => {
          const list = CONFIG.getActiveRecyclingStations ? CONFIG.getActiveRecyclingStations() : CONFIG.recyclingStations;
          const st = list.find(s => s.id === 7);
          if (!st) return false;
          return Math.abs(x - st.x) <= 0.45 && z >= st.z - 0.20 && z <= st.z + 0.95;
        }
      },
      left_tableware: {
        id: 'left_tableware',
        name: '左側餐具區 (#1-#3 Tableware)',
        enName: 'Left Tableware',
        area: 2.10,
        activeCount: 0,
        cumulativeOccupancy: 0,
        maxCount: 0,
        totalWaitTime: 0,
        maxWaitTime: 0,
        maxQueue: 0,
        conflictCount: 0,
        throughput: 0,
        contains: (x, z) => x >= -2.60 && x <= -0.45 && z >= -1.40 && z <= -0.15
      },
      right_tableware: {
        id: 'right_tableware',
        name: '右側餐具區 (#8-#11 Tableware)',
        enName: 'Right Tableware',
        area: 2.10,
        activeCount: 0,
        cumulativeOccupancy: 0,
        maxCount: 0,
        totalWaitTime: 0,
        maxWaitTime: 0,
        maxQueue: 0,
        conflictCount: 0,
        throughput: 0,
        contains: (x, z) => x >= 2.05 && x <= 3.20 && z >= -1.40 && z <= -0.15
      },
      sink: {
        id: 'sink',
        name: '洗手台 (Handwashing Sink)',
        enName: 'Handwashing Sink',
        area: 1.20,
        activeCount: 0,
        cumulativeOccupancy: 0,
        maxCount: 0,
        totalWaitTime: 0,
        maxWaitTime: 0,
        maxQueue: 0,
        conflictCount: 0,
        throughput: 0,
        contains: (x, z) => {
          if (CONFIG.isAfterBLayout && CONFIG.isAfterBLayout() && CONFIG.afterBConfig?.sinks) {
            return Object.values(CONFIG.afterBConfig.sinks).some(s => Math.abs(x - s.x) <= 0.55 && Math.abs(z - s.z) <= 0.70);
          }
          const sx = CONFIG.sink.x;
          const sz = CONFIG.sink.z;
          return Math.abs(x - sx) <= 0.55 && Math.abs(z - sz) <= 0.65;
        }
      },
      dining_aisles: {
        id: 'dining_aisles',
        name: '餐廳內部走道 (Dining Aisles)',
        enName: 'Dining Aisles',
        area: 36.0,
        activeCount: 0,
        cumulativeOccupancy: 0,
        maxCount: 0,
        totalWaitTime: 0,
        maxWaitTime: 0,
        maxQueue: 0,
        conflictCount: 0,
        throughput: 0,
        contains: (x, z) => z > 1.55 && z <= 10.80 && Math.abs(x) <= 5.80
      }
    };
  }

  startNewRun(layoutId = null, scenarioId = null) {
    if (layoutId) {
      this.layoutVersion = layoutId;
    }
    this.reset();
  }

  reset() {
    this.runId = this.generateRunId();
    this.startTime = Date.now();
    this.completedStudents = [];
    this.activeStudentsMap.clear();
    this.peakOccupancy = 0;
    this.totalArrivals = 0;
    this.totalDepartures = 0;
    this.returnAreaConflicts = 0;
    this.handwashingAreaConflicts = 0;
    this.totalConflictEvents = 0;
    this.activeConflictPairs.clear();
    this.conflictPairStates.clear();
    this.facilityStats = this.initFacilityStats();
    this.zoneStats = this.initZoneStats();
    this.stairStats = {
      left: { inflow: 0, outflow: 0, totalTransitTime: 0, completedCount: 0, totalBlockedTime: 0, conflictCount: 0 },
      right: { inflow: 0, outflow: 0, totalTransitTime: 0, completedCount: 0, totalBlockedTime: 0, conflictCount: 0 }
    };
    this.timeSeries = [];
    this.lastSnapshotSimTime = -1;
  }

  /**
   * Called when a new student is spawned into the simulation
   */
  onStudentEnter(student, entryLocation = 'Corridor') {
    this.totalArrivals++;
    const simTime = this.studentManager.simTime;

    const record = {
      id: student.id,
      type: student.type,
      entryLocation: entryLocation,
      exitLocation: 'In Progress',
      entryTime: simTime,
      exitTime: null,
      totalTime: 0,
      walkingTime: 0,
      serviceTime: 0,
      queueingTime: 0,
      blockingTime: 0,
      otherTime: 0,
      walkingDistance: 0,
      conflictCount: 0,
      status: 'Active',
      lastPos: { x: student.position.x, z: student.position.z },
      trajectory: [{ x: student.position.x, z: student.position.z, t: simTime }],
      lastTrajectoryTime: simTime
    };

    student._metricsRecord = record;
    this.activeStudentsMap.set(student.id, record);

    if (entryLocation.includes('Left Stair')) this.stairStats.left.inflow++;
    else if (entryLocation.includes('Right Stair')) this.stairStats.right.inflow++;

    // Step 9.1 11-Zone Throughput Tracking
    if (this.zoneStats) {
      if (entryLocation.includes('Left Stair')) this.zoneStats.left_stair.throughput++;
      else if (entryLocation.includes('Right Stair')) this.zoneStats.right_stair.throughput++;
      else if (this.zoneStats.doorway) this.zoneStats.doorway.throughput++;
    }
  }

  /**
   * Record physics tick updates for an active student
   */
  updateStudentTick(student, dt) {
    const record = student._metricsRecord;
    if (!record) return;

    // 1. Distance accumulation (actual path traveled step by step)
    const curX = student.position.x;
    const curZ = student.position.z;
    const dx = curX - record.lastPos.x;
    const dz = curZ - record.lastPos.z;
    const stepDist = Math.hypot(dx, dz);
    record.walkingDistance += stepDist;
    record.lastPos = { x: curX, z: curZ };

    // 2. Trajectory point sampling (every 0.25s or when moving > 0.12m)
    const simTime = this.studentManager.simTime;
    if (simTime - record.lastTrajectoryTime >= 0.25 || stepDist >= 0.12) {
      record.trajectory.push({ x: curX, z: curZ, t: simTime });
      record.lastTrajectoryTime = simTime;
    }

    // 3. Mutually exclusive, non-overlapping time decomposition
    const state = student.behaviorState;
    const isServingAtStation = student.currentFacilityId && this.studentManager.facilities[student.currentFacilityId]?.currentStudent === student;

    if (isServingAtStation || state === 'Returning' || state === 'Washing Hands' || state === 'SERVICE_COMPLETED') {
      record.serviceTime += dt;
    } else if (state === 'Blocked') {
      record.blockingTime += dt;
    } else if (state === 'Queueing') {
      record.queueingTime += dt;
    } else if (student.currentSpeed > 0.05 && (
      state === 'Walking' || state === 'WALKING_TO_EXIT' || state === 'ASCENDING_STAIRS' ||
      state === 'Leaving' || state === 'Avoiding' || state === 'Slowing Down'
    )) {
      record.walkingTime += dt;
    } else {
      record.otherTime += dt;
    }

    record.totalTime = record.walkingTime + record.serviceTime + record.queueingTime + record.blockingTime + record.otherTime;
  }

  /**
   * Called when an agent begins service at a facility
   */
  onFacilityServiceStart(facilityId, student) {
    const fac = this.facilityStats[facilityId];
    if (fac) {
      fac.totalUsers++;
    }
  }

  /**
   * Called during fixed physics update to track facility busy and queue times
   */
  updateFacilityTick(dt) {
    const facilities = this.studentManager.facilities;
    if (!facilities) return;

    let tickMaxQ = 0;
    let tickMaxFac = null;

    Object.values(facilities).forEach(fac => {
      const stat = this.facilityStats[fac.id];
      // Unified single-facility simultaneous waiting queue count (identical across Before, After A & After B)
      const currentQ = this.studentManager.getFacilityWaitingQueueCount
        ? this.studentManager.getFacilityWaitingQueueCount(fac)
        : fac.queue.length;
      if (currentQ > tickMaxQ) {
        tickMaxQ = currentQ;
        tickMaxFac = fac;
      }
      if (!stat) return;

      if (fac.currentStudent) {
        stat.busyTime += dt;
        stat.totalServiceTime += dt;
      }
      if (currentQ > stat.maxQueueLength) {
        stat.maxQueueLength = currentQ;
      }
      // Cumulative waiting time of all students standing in line
      stat.totalQueueingTime += currentQ * dt;
    });

    // Update historical peak single-facility simultaneous queue length on EVERY 60Hz physics tick
    // (guarantees live 3D, Presentation Mode, Batch/Comparison Modal & CSV/Excel exports all agree!)
    if (this.studentManager.metrics && tickMaxQ > (this.studentManager.metrics.maxQueueLength || 0)) {
      this.studentManager.metrics.maxQueueLength = tickMaxQ;
      this.studentManager.metrics.maxQueueFacilityId = tickMaxFac ? tickMaxFac.id : null;
      this.studentManager.metrics.maxQueueFacilityName = tickMaxFac ? tickMaxFac.name : null;
      this.studentManager.metrics.maxQueueTime = this.studentManager.simTime || 0;
    }

    // Step 9.1 Update 11-Zone Spatial Statistics
    this.updateZoneTick(dt);
  }

  /**
   * Step 9.1 Update 11-Zone Real-Time Spatial Occupancy, Queues & Delays
   */
  updateZoneTick(dt) {
    if (!this.zoneStats) return;
    const zones = Object.values(this.zoneStats);

    // 1. Reset per-tick active counts
    zones.forEach(z => { z.activeCount = 0; });

    // 2. Spatial mapping for each active student
    const students = this.studentManager.students;
    students.forEach(s => {
      const sx = s.position.x;
      const sz = s.position.z;
      const isDelayed = s.currentSpeed < 0.15 || s.classifiedState === 'Queueing' || s.classifiedState === 'Serving' || s.classifiedState === 'Congestion Delay';

      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        if (z.contains(sx, sz)) {
          z.activeCount++;
          if (isDelayed) {
            z.totalWaitTime += dt;
            if (s.waitingTime > z.maxWaitTime) {
              z.maxWaitTime = s.waitingTime;
            }
          }
          break; // Map student to primary zone
        }
      }
    });

    // 3. Accumulate occupancy & update max stats
    zones.forEach(z => {
      z.cumulativeOccupancy += z.activeCount * dt;
      if (z.activeCount > z.maxCount) {
        z.maxCount = z.activeCount;
      }

      // Track waiting queue length (unified waiting-only standard, excluding active server)
      if (z.stationId !== undefined) {
        const fac = this.studentManager.facilities[z.stationId];
        const q = fac ? (this.studentManager.getFacilityWaitingQueueCount ? this.studentManager.getFacilityWaitingQueueCount(fac) : fac.queue.length) : 0;
        if (q > z.maxQueue) z.maxQueue = q;
      } else if (z.id === 'sink') {
        const facs = ['sink', 'sink_left', 'sink_right'].map(k => this.studentManager.facilities[k]).filter(Boolean);
        const q = facs.reduce((acc, f) => acc + (this.studentManager.getFacilityWaitingQueueCount ? this.studentManager.getFacilityWaitingQueueCount(f) : f.queue.length), 0);
        if (q > z.maxQueue) z.maxQueue = q;
      } else if (z.id === 'left_stair') {
        const q = this.studentManager.metrics.leftStairQueue || 0;
        if (q > z.maxQueue) z.maxQueue = q;
      } else if (z.id === 'right_stair') {
        const q = this.studentManager.metrics.rightStairQueue || 0;
        if (q > z.maxQueue) z.maxQueue = q;
      }
    });
  }

  /**
   * Classify a 3D point strictly into the two monitored conflict regions:
   * - 'handwashing': active Handwashing Sink & its waiting queue bay (ground sink in Before; top-platform sinks in After B)
   * - 'return': Recycling / Return Area & its waiting queue bay (X in [-3.05, 3.05], Z in [-1.25, 0.45], ground floor, excluding Handwashing Area)
   * - null: Dining interior, Cafeteria doorway, Stair flights, or other non-target areas (strictly excluded from conflict counting!)
   */
  classifyConflictRegion(x, y, z) {
    const facilities = this.studentManager?.facilities;
    if (facilities) {
      for (const fac of Object.values(facilities)) {
        if (!fac || fac.type !== 'sink' || !fac.serviceSpot) continue;
        const sx = fac.serviceSpot.x;
        const sz = fac.serviceSpot.z;
        if (fac.onTopPlatform) {
          const sy = fac.serviceSpot.y || 2.89;
          if (Math.abs(y - sy) < 0.40 && Math.abs(x - sx) <= 0.95 && Math.abs(z - sz) <= 0.85) {
            return 'handwashing';
          }
        } else {
          // Ground-floor sink frontage & queue bay (excludes doorway |x| <= 1.05 & dining hall z > 1.15)
          if (y < 0.50 && x >= sx - 1.55 && x <= sx + 0.50 && z >= sz - 0.45 && z <= sz + 0.42) {
            return 'handwashing';
          }
        }
      }
    }

    // Return / Recycling Area & queue bay (strictly Z <= 0.45 so doorway & dining interior are NEVER counted!)
    if (y < 0.50 && x >= -3.05 && x <= 3.05 && z >= -1.25 && z <= 0.45) {
      return 'return';
    }
    return null;
  }

  /**
   * Register ONE debounced regional conflict event ('return' or 'handwashing')
   */
  registerConflict(studentA, studentB, region = null) {
    if (!studentA || !studentB) return;
    const midX = (studentA.position.x + studentB.position.x) / 2;
    const midY = ((studentA.position.y || 0) + (studentB.position.y || 0)) / 2;
    const midZ = (studentA.position.z + studentB.position.z) / 2;
    const targetRegion = region || this.classifyConflictRegion(midX, midY, midZ);
    if (targetRegion !== 'return' && targetRegion !== 'handwashing') return;

    const pairKey = studentA.id < studentB.id ? `${studentA.id}:${studentB.id}` : `${studentB.id}:${studentA.id}`;
    if (!this.activeConflictPairs.has(pairKey)) {
      this.activeConflictPairs.add(pairKey);
      if (targetRegion === 'return') {
        this.returnAreaConflicts++;
      } else {
        this.handwashingAreaConflicts++;
      }
      this.totalConflictEvents = this.returnAreaConflicts + this.handwashingAreaConflicts;

      if (this.studentManager && this.studentManager.metrics) {
        this.studentManager.metrics.returnAreaConflicts = this.returnAreaConflicts;
        this.studentManager.metrics.handwashingAreaConflicts = this.handwashingAreaConflicts;
        this.studentManager.metrics.trafficConflictsCount = this.totalConflictEvents;
      }

      if (studentA._metricsRecord) studentA._metricsRecord.conflictCount++;
      if (studentB._metricsRecord) studentB._metricsRecord.conflictCount++;

      // Attribute conflict to 11 zones based on encounter midpoint
      if (this.zoneStats) {
        for (const zone of Object.values(this.zoneStats)) {
          if (zone.contains(midX, midZ)) {
            zone.conflictCount++;
            break;
          }
        }
      }
    }
  }

  /**
   * Regional, layout-agnostic sustained conflict detection + hysteresis release (100% identical for Before & After B).
   * - Counts ONLY inside Return Area (回收區) and Handwashing Area (洗手台).
   * - Excludes dining interior, cafeteria doorway, stair flights, normal walking, normal queueing, normal operating, and smooth brushing-past.
   * - Requires sustained physical obstruction (>= 0.20s walker-walker / >= 0.25s queue-blocking-walker) and counts ONCE per continuous event
   *   until genuinely resolved (dist > 1.10m or unimpeded for >= 0.60s).
   */
  updateConflictPairSeparation(dt = 1 / 60) {
    const students = this.studentManager.students || [];
    const studentsMap = new Map(students.map(s => [s.id, s]));

    const isEligible = (s) => {
      if (!s || s.isSeated || s._isDespawned || s.isCompleted) return false;
      const st = s.behaviorState;
      // Normal operating & dining are strictly excluded from conflicts
      if (st === 'Eating' || st === 'Sitting Down' || st === 'Returning' || st === 'Washing Hands' || st === 'SERVICE_COMPLETED') {
        return false;
      }
      return true;
    };

    const isActivelyWalking = (s) => isEligible(s) && s.behaviorState !== 'Queueing';
    const isQueueing = (s) => isEligible(s) && s.behaviorState === 'Queueing';

    const angleDiffAbs = (a, b) => {
      let d = a - b;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return Math.abs(d);
    };

    const currentConflictPairs = new Map(); // pairKey -> { sA, sB, region, threshold }

    // 1. Collect candidates physically inside Return Area or Handwashing Area
    const regionalStudents = [];
    for (let i = 0; i < students.length; i++) {
      const s = students[i];
      if (!isEligible(s)) continue;
      const reg = this.classifyConflictRegion(s.position.x, s.position.y || 0, s.position.z);
      if (reg) {
        regionalStudents.push({ s, reg });
      }
    }

    // 2. Evaluate pairs inside the two monitored regions
    for (let i = 0; i < regionalStudents.length; i++) {
      const sA = regionalStudents[i].s;
      for (let j = i + 1; j < regionalStudents.length; j++) {
        const sB = regionalStudents[j].s;

        const dx = sB.position.x - sA.position.x;
        const dz = sB.position.z - sA.position.z;
        const dy = (sB.position.y || 0) - (sA.position.y || 0);
        if (Math.abs(dy) > 0.60 || Math.abs(dx) >= 0.60 || Math.abs(dz) >= 0.60) continue;

        const distSq = dx * dx + dz * dz;
        if (distSq >= 0.58 * 0.58 || distSq < 0.00001) continue;

        const midX = (sA.position.x + sB.position.x) / 2;
        const midY = ((sA.position.y || 0) + (sB.position.y || 0)) / 2;
        const midZ = (sA.position.z + sB.position.z) / 2;
        const region = this.classifyConflictRegion(midX, midY, midZ);
        if (!region) continue;

        const aWalk = isActivelyWalking(sA);
        const bWalk = isActivelyWalking(sB);
        const aQueue = isQueueing(sA);
        const bQueue = isQueueing(sB);

        // Two queueing people waiting together is normal queueing, NOT a conflict
        if (aQueue && bQueue) continue;

        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        let isConflicting = false;
        let sustainThreshold = 0.20;

        if (aWalk && bWalk) {
          // Case A: Walker vs. Walker crossing/head-on blocking or forced yielding/avoidance
          const ang = angleDiffAbs(sA.facingAngle || 0, sB.facingAngle || 0);
          if (ang > 1.222) { // > 70 deg (crossing or opposing; same-direction walking excluded)
            const dirAx = Math.sin(sA.facingAngle || 0);
            const dirAz = Math.cos(sA.facingAngle || 0);
            const dirBx = Math.sin(sB.facingAngle || 0);
            const dirBz = Math.cos(sB.facingAngle || 0);
            const aApp = (dirAx * nx + dirAz * nz) > 0.25;
            const bApp = (dirBx * (-nx) + dirBz * (-nz)) > 0.25;
            if (aApp || bApp) {
              const effA = Math.min(sA.currentSpeed ?? 1.15, sA.targetSpeed ?? 1.15);
              const effB = Math.min(sB.currentSpeed ?? 1.15, sB.targetSpeed ?? 1.15);
              const aImp = (effA < (sA.walkSpeed || 1.15) * 0.55) || (sA.yieldState && sA.yieldState !== 'none') || sA.behaviorState === 'Blocked';
              const bImp = (effB < (sB.walkSpeed || 1.15) * 0.55) || (sB.yieldState && sB.yieldState !== 'none') || sB.behaviorState === 'Blocked';
              if (aImp || bImp) {
                isConflicting = true;
                sustainThreshold = 0.20;
              }
            }
          }
        } else if ((aQueue && bWalk) || (bQueue && aWalk)) {
          // Case B: Queueing person physically blocking a passing walker (NOT in same facility queue)
          const qStu = aQueue ? sA : sB;
          const wStu = aQueue ? sB : sA;
          if (dist < 0.54 && !(wStu.currentFacilityId && wStu.currentFacilityId === qStu.currentFacilityId)) {
            const toQx = (qStu.position.x - wStu.position.x) / dist;
            const toQz = (qStu.position.z - wStu.position.z) / dist;
            const dirWx = Math.sin(wStu.facingAngle || 0);
            const dirWz = Math.cos(wStu.facingAngle || 0);
            if ((dirWx * toQx + dirWz * toQz) > 0.45) {
              const effW = Math.min(wStu.currentSpeed ?? 1.15, wStu.targetSpeed ?? 1.15);
              const wImp = (effW < (wStu.walkSpeed || 1.15) * 0.50) ||
                wStu.behaviorState === 'Blocked' ||
                wStu.behaviorState === 'Avoiding' ||
                (wStu.yieldState && wStu.yieldState !== 'none');
              if (wImp) {
                isConflicting = true;
                sustainThreshold = 0.25;
              }
            }
          }
        }

        if (isConflicting) {
          const pairKey = sA.id < sB.id ? `${sA.id}:${sB.id}` : `${sB.id}:${sA.id}`;
          currentConflictPairs.set(pairKey, { sA, sB, region, threshold: sustainThreshold });
        }
      }
    }

    // 3. Advance per-pair sustained conflict timers & register ONCE per distinct event
    for (const [pairKey, info] of currentConflictPairs.entries()) {
      let st = this.conflictPairStates.get(pairKey);
      if (!st) {
        st = { active: false, sustainTimer: 0, clearTimer: 0 };
        this.conflictPairStates.set(pairKey, st);
      }
      st.clearTimer = 0;
      if (!st.active) {
        st.sustainTimer += dt;
        if (st.sustainTimer >= info.threshold) {
          st.active = true;
          this.registerConflict(info.sA, info.sB, info.region);
        }
      }
    }

    // 4. Release resolved pairs ONLY after genuine clearance (>= 0.60s separated > 1.10m or unimpeded)
    for (const [pairKey, st] of this.conflictPairStates.entries()) {
      if (currentConflictPairs.has(pairKey)) continue;
      if (!st.active) {
        this.conflictPairStates.delete(pairKey);
        continue;
      }
      const [idA, idB] = pairKey.split(':');
      const sA = studentsMap.get(idA);
      const sB = studentsMap.get(idB);
      if (!isEligible(sA) || !isEligible(sB)) {
        st.clearTimer += dt;
      } else {
        const dist = Math.hypot(sA.position.x - sB.position.x, sA.position.z - sB.position.z);
        if (dist > 1.10) {
          st.clearTimer += dt;
        } else {
          // Still close together; release gradually only when unimpeded
          st.clearTimer += dt * 0.5;
        }
      }
      if (st.clearTimer >= 0.60) {
        this.activeConflictPairs.delete(pairKey);
        this.conflictPairStates.delete(pairKey);
      }
    }

    if (this.studentManager && this.studentManager.metrics) {
      this.studentManager.metrics.returnAreaConflicts = this.returnAreaConflicts;
      this.studentManager.metrics.handwashingAreaConflicts = this.handwashingAreaConflicts;
      this.studentManager.metrics.trafficConflictsCount = this.totalConflictEvents;
    }
  }

  /**
   * Called when a student completes their journey and despawns
   */
  onStudentExit(student, exitLocation = 'Exit Stair') {
    this.totalDepartures++;
    const simTime = this.studentManager.simTime;
    const record = student._metricsRecord || this.activeStudentsMap.get(student.id);

    if (record) {
      record.exitLocation = exitLocation;
      record.exitTime = simTime;
      record.status = 'Completed';
      record.totalTime = record.exitTime - record.entryTime;

      // Final trajectory point
      record.trajectory.push({ x: student.position.x, z: student.position.z, t: simTime });

      // Add to completed records array (Separation of completed vs active!)
      this.completedStudents.push(record);
      this.activeStudentsMap.delete(student.id);

      // Track stair outflows
      if (exitLocation.includes('Left Stair') || student.exitSide === 'left') {
        this.stairStats.left.outflow++;
        this.stairStats.left.totalTransitTime += record.totalTime;
        this.stairStats.left.completedCount++;
        this.stairStats.left.totalBlockedTime += record.blockingTime;
      } else if (exitLocation.includes('Right Stair') || student.exitSide === 'right') {
        this.stairStats.right.outflow++;
        this.stairStats.right.totalTransitTime += record.totalTime;
        this.stairStats.right.completedCount++;
        this.stairStats.right.totalBlockedTime += record.blockingTime;
      }

      // Track 11-Zone Outflow Throughputs
      if (this.zoneStats) {
        if (exitLocation.includes('Left Stair') || student.exitSide === 'left') {
          this.zoneStats.left_stair.throughput++;
        } else if (exitLocation.includes('Right Stair') || student.exitSide === 'right') {
          this.zoneStats.right_stair.throughput++;
        } else if (this.zoneStats.doorway) {
          this.zoneStats.doorway.throughput++;
        }
      }
    }
  }

  /**
   * Take 1-second interval time series snapshot
   */
  updateTimeSeriesSnapshot(simTime) {
    if (simTime - this.lastSnapshotSimTime < 1.0) return;
    this.lastSnapshotSimTime = Math.floor(simTime);

    const activeCount = this.studentManager.students.length;
    if (activeCount > this.peakOccupancy) {
      this.peakOccupancy = activeCount;
    }

    const m = this.studentManager.metrics;
    const snapshot = {
      simTime: this.lastSnapshotSimTime,
      totalArrivals: this.totalArrivals,
      totalDepartures: this.totalDepartures,
      activeStudents: activeCount,
      movingStudents: m.movingStudents,
      queueingStudents: m.queueingStudents,
      blockedStudents: m.blockedStudents,
      externalQueue: this.studentManager.pendingEntranceQueue.length,
      fwQueue: this.studentManager.facilities[7] ? (this.studentManager.getFacilityWaitingQueueCount ? this.studentManager.getFacilityWaitingQueueCount(this.studentManager.facilities[7]) : this.studentManager.facilities[7].queue.length) : 0,
      sinkQueue: this.studentManager.facilities['sink'] ? (this.studentManager.getFacilityWaitingQueueCount ? this.studentManager.getFacilityWaitingQueueCount(this.studentManager.facilities['sink']) : this.studentManager.facilities['sink'].queue.length) : 0
    };

    this.timeSeries.push(snapshot);
  }

  // =========================================================================
  // QUANTITATIVE KPI CALCULATIONS (Sections 2.1, 2.2, 2.3)
  // =========================================================================

  getKPIs() {
    const simTime = Math.max(0.01, this.studentManager.simTime);
    const completed = this.completedStudents;
    const n = completed.length;

    // 2.1 Flow KPIs
    const throughput = (this.totalDepartures / (simTime / 60)); // Persons / min
    const activeCount = this.studentManager.students.length;
    const externalQueue = this.studentManager.pendingEntranceQueue.length;

    // 2.2 Time Analysis (Calculated over completed students to prevent unfinished distortion)
    let sumTotal = 0, sumWalk = 0, sumService = 0, sumQueue = 0, sumBlock = 0, sumOther = 0;
    let sumDistance = 0;
    const waitingTimes = [];

    completed.forEach(s => {
      sumTotal += s.totalTime;
      sumWalk += s.walkingTime;
      sumService += s.serviceTime;
      sumQueue += s.queueingTime;
      sumBlock += s.blockingTime;
      sumOther += s.otherTime;
      sumDistance += s.walkingDistance;

      const wait = s.queueingTime + s.blockingTime;
      waitingTimes.push(wait);
    });

    waitingTimes.sort((a, b) => a - b);
    const maxWaitTime = waitingTimes.length > 0 ? waitingTimes[waitingTimes.length - 1] : 0;
    const p95Index = waitingTimes.length > 0 ? Math.floor(0.95 * (waitingTimes.length - 1)) : 0;
    const p95WaitTime = waitingTimes.length > 0 ? waitingTimes[p95Index] : 0;

    const avgTotalTime = n > 0 ? (sumTotal / n) : 0;
    const avgWalkTime = n > 0 ? (sumWalk / n) : 0;
    const avgServiceTime = n > 0 ? (sumService / n) : 0;
    const avgQueueTime = n > 0 ? (sumQueue / n) : 0;
    const avgBlockTime = n > 0 ? (sumBlock / n) : 0;
    const avgWaitTime = n > 0 ? (avgQueueTime + avgBlockTime) : 0;
    const avgOtherTime = n > 0 ? (sumOther / n) : 0;

    // 2.3 Route & Walking Analysis
    const avgWalkDistance = n > 0 ? (sumDistance / n) : 0;
    const avgWalkSpeed = (sumWalk > 0) ? (sumDistance / sumWalk) : CONFIG.student.walkingSpeed;

    return {
      // 2.1
      totalArrivals: this.totalArrivals,
      totalDepartures: this.totalDepartures,
      activeStudents: activeCount,
      throughput: throughput.toFixed(1),
      peakOccupancy: this.peakOccupancy,
      externalQueue: externalQueue,
      completedCount: n,

      // 2.2
      avgTotalTime: avgTotalTime.toFixed(1),
      avgWalkTime: avgWalkTime.toFixed(1),
      avgServiceTime: avgServiceTime.toFixed(1),
      avgWaitTime: avgWaitTime.toFixed(1),
      avgQueueTime: avgQueueTime.toFixed(1),
      avgBlockTime: avgBlockTime.toFixed(1),
      avgOtherTime: avgOtherTime.toFixed(1),
      maxWaitTime: maxWaitTime.toFixed(1),
      p95WaitTime: p95WaitTime.toFixed(1),

      // 2.3
      avgWalkDistance: avgWalkDistance.toFixed(2),
      totalWalkDistance: sumDistance.toFixed(1),
      returnAreaConflicts: this.returnAreaConflicts,
      handwashingAreaConflicts: this.handwashingAreaConflicts,
      conflictEvents: this.totalConflictEvents,
      maxQueueLength: this.studentManager?.metrics?.maxQueueLength || 0,
      totalBlockedDuration: sumBlock.toFixed(1),
      avgWalkSpeed: avgWalkSpeed.toFixed(2),

      // Meta
      simTime: simTime.toFixed(1),
      runId: this.runId,
      disclaimer: this.disclaimer
    };
  }

  /**
   * Facility Bottleneck Ranking (Section 3 Chart E)
   * Dynamically determined from actual simulation results, never hardcoded.
   */
  getBottleneckRanking() {
    const list = Object.values(this.facilityStats).map(f => {
      const avgQueueTime = f.totalUsers > 0 ? (f.totalQueueingTime / f.totalUsers) : 0;
      const simTime = Math.max(0.01, this.studentManager.simTime);
      const utilization = (f.busyTime / (f.capacity * simTime)) * 100;
      return {
        id: f.id,
        name: f.name,
        enName: f.enName,
        totalUsers: f.totalUsers,
        avgQueueTime: avgQueueTime,
        maxQueueLength: f.maxQueueLength,
        busyTime: f.busyTime,
        utilization: Math.min(100, utilization)
      };
    });

    // Rank by descending average queueing time
    list.sort((a, b) => b.avgQueueTime - a.avgQueueTime);
    return list;
  }

  /**
   * Step 9.1 11-Zone Bottleneck Ranking Analysis
   * Dynamically evaluates all 11 physical zones: Left Stair, Right Stair, Doorway,
   * General Trash, Paper, Recyclables, Food Waste, Left Tableware, Right Tableware, Sink, Dining Aisles.
   */
  get11ZoneBottleneckRankings() {
    if (!this.zoneStats) return [];
    const simTime = Math.max(0.1, this.studentManager.simTime);
    const list = Object.values(this.zoneStats).map(z => {
      const avgCount = z.cumulativeOccupancy / simTime;
      const density = z.activeCount / z.area;
      const avgDensity = avgCount / z.area;
      const avgWaitTime = z.cumulativeOccupancy > 0 ? (z.totalWaitTime / Math.max(1, z.cumulativeOccupancy)) : 0;
      const throughputRate = (z.throughput / (simTime / 60)); // persons / min

      // Work Study Quantitative Bottleneck Severity Index
      const severity = (avgDensity * 18.0) + (avgWaitTime * 3.5) + (z.maxQueue * 4.5) + (z.conflictCount * 1.5);

      return {
        id: z.id,
        name: z.name,
        enName: z.enName,
        area: z.area,
        activeCount: z.activeCount,
        avgCount: avgCount.toFixed(1),
        maxCount: z.maxCount,
        avgWaitTime: avgWaitTime.toFixed(1),
        maxWaitTime: z.maxWaitTime.toFixed(1),
        maxQueue: z.maxQueue,
        conflictCount: z.conflictCount,
        throughput: throughputRate.toFixed(1),
        density: density.toFixed(2),
        avgDensity: avgDensity.toFixed(2),
        severity: severity
      };
    });

    // Rank descending by severity score
    list.sort((a, b) => b.severity - a.severity);
    return list;
  }

  // =========================================================================
  // CSV DATA EXPORT (Section 7)
  // Generates UTF-8 with BOM (\ufeff) files for direct Excel compatibility
  // =========================================================================

  /**
   * 7.1 student_records.csv
   */
  generateStudentCSV() {
    const BOM = '\ufeff';
    let csv = BOM + 'Student ID,Student Type,Entry Location,Exit Location,Arrival Time (s),Departure Time (s),Total Time (s),Walking Time (s),Walking Distance (m),Service Time (s),Queueing Time (s),Blocking Time (s),Other Time (s),Conflict Count,Completion Status\n';

    // 1. Completed students
    this.completedStudents.forEach(s => {
      csv += `"${s.id}","${s.type}","${s.entryLocation}","${s.exitLocation}",${s.entryTime.toFixed(2)},${s.exitTime.toFixed(2)},${s.totalTime.toFixed(2)},${s.walkingTime.toFixed(2)},${s.walkingDistance.toFixed(2)},${s.serviceTime.toFixed(2)},${s.queueingTime.toFixed(2)},${s.blockingTime.toFixed(2)},${s.otherTime.toFixed(2)},${s.conflictCount},"${s.status}"\n`;
    });

    // 2. Active students
    this.activeStudentsMap.forEach(s => {
      const curTotal = s.walkingTime + s.serviceTime + s.queueingTime + s.blockingTime + s.otherTime;
      csv += `"${s.id}","${s.type}","${s.entryLocation}","In Progress",${s.entryTime.toFixed(2)},N/A,${curTotal.toFixed(2)},${s.walkingTime.toFixed(2)},${s.walkingDistance.toFixed(2)},${s.serviceTime.toFixed(2)},${s.queueingTime.toFixed(2)},${s.blockingTime.toFixed(2)},${s.otherTime.toFixed(2)},${s.conflictCount},"In Progress"\n`;
    });

    return csv;
  }

  /**
   * 7.2 facility_records.csv
   */
  generateFacilityCSV() {
    const BOM = '\ufeff';
    const simTime = Math.max(0.01, this.studentManager.simTime);
    let csv = BOM + 'Facility ID,Facility Name,Category,Total Users,Average Service Time (s),Average Queueing Time (s),Max Queue Length,Total Busy Time (s),Service Capacity,Utilization Rate (%)\n';

    Object.values(this.facilityStats).forEach(f => {
      const avgService = f.totalUsers > 0 ? (f.totalServiceTime / f.totalUsers) : 0;
      const avgQueue = f.totalUsers > 0 ? (f.totalQueueingTime / f.totalUsers) : 0;
      const util = Math.min(100, (f.busyTime / (f.capacity * simTime)) * 100);
      csv += `"${f.id}","${f.name} (${f.enName})","${f.type}",${f.totalUsers},${avgService.toFixed(2)},${avgQueue.toFixed(2)},${f.maxQueueLength},${f.busyTime.toFixed(2)},${f.capacity},${util.toFixed(1)}%\n`;
    });

    // Add Stair Records
    const leftAvgT = this.stairStats.left.completedCount > 0 ? (this.stairStats.left.totalTransitTime / this.stairStats.left.completedCount) : 0;
    const rightAvgT = this.stairStats.right.completedCount > 0 ? (this.stairStats.right.totalTransitTime / this.stairStats.right.completedCount) : 0;
    csv += `"stair_left","左側階梯 (Left Staircase)","stair",${this.stairStats.left.inflow + this.stairStats.left.outflow},${leftAvgT.toFixed(2)},${(this.stairStats.left.totalBlockedTime / Math.max(1, this.stairStats.left.completedCount)).toFixed(2)},N/A,N/A,2,N/A\n`;
    csv += `"stair_right","右側階梯 (Right Staircase)","stair",${this.stairStats.right.inflow + this.stairStats.right.outflow},${rightAvgT.toFixed(2)},${(this.stairStats.right.totalBlockedTime / Math.max(1, this.stairStats.right.completedCount)).toFixed(2)},N/A,N/A,2,N/A\n`;

    return csv;
  }

  /**
   * 7.3 time_series.csv
   */
  generateTimeSeriesCSV() {
    const BOM = '\ufeff';
    let csv = BOM + 'Simulation Time (s),Total Arrivals,Total Departures,Active Students,Moving Students,Queueing Students,Blocked Students,External Queue,Station 7 Food Waste Queue,Sink Queue\n';

    this.timeSeries.forEach(s => {
      csv += `${s.simTime},${s.totalArrivals},${s.totalDepartures},${s.activeStudents},${s.movingStudents},${s.queueingStudents},${s.blockedStudents},${s.externalQueue},${s.fwQueue},${s.sinkQueue}\n`;
    });

    return csv;
  }

  /**
   * 7.4 heatmap_data.csv
   */
  generateHeatmapCSV(heatmapGrid) {
    const BOM = '\ufeff';
    let csv = BOM + 'Grid X (m),Grid Z (m),Cell Area (m2),Average Density (ped/m2),Traffic Count,Waiting Duration (s),Conflict Count\n';

    if (heatmapGrid && heatmapGrid.cells) {
      heatmapGrid.cells.forEach(cell => {
        csv += `${cell.x.toFixed(2)},${cell.z.toFixed(2)},${(cell.size * cell.size).toFixed(4)},${cell.density.toFixed(3)},${cell.trafficCount},${cell.waitingDuration.toFixed(2)},${cell.conflictCount}\n`;
      });
    }

    return csv;
  }

  /**
   * 7.5 summary.csv
   */
  generateSummaryCSV() {
    const BOM = '\ufeff';
    const kpi = this.getKPIs();
    const cp = CONFIG.currentParameters;
    const compRate = kpi.totalArrivals > 0 ? ((kpi.totalDepartures / kpi.totalArrivals) * 100).toFixed(1) : '100.0';

    let csv = BOM + 'Metric,Value,Unit,Note\n';
    csv += `"Run ID","${kpi.runId}","",""\n`;
    csv += `"Scenario","${cp.activeScenario}","","${CONFIG.scenarios[cp.activeScenario]?.name || ''}"\n`;
    csv += `"Layout Version","${this.layoutVersion}","","Baseline (270°/90° Stairs, South Sink)"\n`;
    csv += `"Random Seed","${cp.randomSeed}","","Mulberry32 PRNG Deterministic Seed"\n`;
    csv += `"Simulation Duration","${kpi.simTime}","seconds","${(parseFloat(kpi.simTime)/60).toFixed(1)} mins"\n`;
    csv += `"Total Arrivals","${kpi.totalArrivals}","persons","Cumulative students entered"\n`;
    csv += `"Total Departures","${kpi.totalDepartures}","persons","Cumulative students cleanly exited"\n`;
    csv += `"Active Students","${kpi.activeStudents}","persons","Currently in study area"\n`;
    csv += `"Completion Rate","${compRate}%","%","Departures / Arrivals"\n`;
    csv += `"Throughput","${kpi.throughput}","persons/min","Average exits per minute"\n`;
    csv += `"Peak Occupancy","${kpi.peakOccupancy}","persons","Maximum concurrent students"\n`;
    csv += `"External Entrance Queue","${kpi.externalQueue}","persons","Waiting to spawn"\n`;
    csv += `"Average Total Time","${kpi.avgTotalTime}","seconds","Per completed student"\n`;
    csv += `"Average Walking Time","${kpi.avgWalkTime}","seconds","Non-overlapping"\n`;
    csv += `"Average Service Time","${kpi.avgServiceTime}","seconds","Non-overlapping"\n`;
    csv += `"Average Queueing Time","${kpi.avgQueueTime}","seconds","Non-overlapping"\n`;
    csv += `"Average Blocking Time","${kpi.avgBlockTime}","seconds","Non-overlapping"\n`;
    csv += `"Average Other Time","${kpi.avgOtherTime}","seconds","Non-overlapping"\n`;
    csv += `"Average Waiting Time","${kpi.avgWaitTime}","seconds","Queueing + Blocking"\n`;
    csv += `"Maximum Waiting Time","${kpi.maxWaitTime}","seconds","Peak waiting delay"\n`;
    csv += `"95th Percentile Waiting Time","${kpi.p95WaitTime}","seconds","P95 wait time"\n`;
    csv += `"Average Walking Distance","${kpi.avgWalkDistance}","meters","Actual path traversed"\n`;
    csv += `"Total Walking Distance","${kpi.totalWalkDistance}","meters","Cumulative across all students"\n`;
    csv += `"Maximum Queue Length","${kpi.maxQueueLength}","persons","Peak simultaneous single-facility waiting queue"\n`;
    csv += `"Return Area Conflicts","${kpi.returnAreaConflicts}","events","Debounced regional conflicts in Return Area"\n`;
    csv += `"Handwashing Area Conflicts","${kpi.handwashingAreaConflicts}","events","Debounced regional conflicts in Handwashing Area"\n`;
    csv += `"Average Walking Speed","${kpi.avgWalkSpeed}","m/s","Actual realized ground speed"\n`;
    csv += `"Data Integrity Disclaimer","${this.disclaimer}","","Academic Rigor Warning"\n`;

    return csv;
  }

  /**
   * Complete Simulation Configuration JSON
   */
  generateConfigJSON() {
    return JSON.stringify({
      meta: CONFIG.meta,
      runId: this.runId,
      exportedAt: new Date().toISOString(),
      disclaimer: this.disclaimer,
      parameters: CONFIG.currentParameters,
      sceneLayout: {
        scene: CONFIG.scene,
        stairs: CONFIG.stairs,
        sink: CONFIG.sink,
        entrance: CONFIG.entrance,
        recyclingStations: CONFIG.recyclingStations,
        obstacles: CONFIG.obstacles
      }
    }, null, 2);
  }

  // =========================================================================
  // SIMULATION RUN HISTORY (Section 8)
  // =========================================================================

  saveRunToHistory() {
    const kpi = this.getKPIs();
    const runRecord = {
      runId: this.runId,
      scenario: CONFIG.currentParameters.activeScenario,
      scenarioName: CONFIG.scenarios[CONFIG.currentParameters.activeScenario]?.name || 'Custom',
      layoutVersion: this.layoutVersion,
      randomSeed: CONFIG.currentParameters.randomSeed,
      duration: kpi.simTime,
      date: new Date().toLocaleString(),
      kpi: kpi,
      config: JSON.parse(JSON.stringify(CONFIG.currentParameters))
    };

    this.runHistory.unshift(runRecord);
    if (this.runHistory.length > 25) this.runHistory.pop(); // Retain latest 25 runs

    try {
      localStorage.setItem('ntust_sim_history', JSON.stringify(this.runHistory));
    } catch (e) {
      console.warn('[MetricsCollector] Could not save history to LocalStorage:', e);
    }

    return runRecord;
  }

  loadRunHistory() {
    try {
      const raw = localStorage.getItem('ntust_sim_history');
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  clearRunHistory() {
    this.runHistory = [];
    localStorage.removeItem('ntust_sim_history');
  }

  // =========================================================================
  // BEFORE VS AFTER ARCHITECTURE (Section 9)
  // =========================================================================

  getComparisonData() {
    const currentKPI = this.getKPIs();
    return {
      before: {
        name: 'Before Layout (Baseline: Current 270°/90° Stairs, South Sink)',
        layoutVersion: 'v1.0 Baseline',
        kpi: currentKPI,
        status: 'Active Simulation'
      },
      afterA: {
        name: 'After Layout A (Widened Corridor / Parallel Return)',
        layoutVersion: 'Placeholder for Phase 2 Work Study Optimization',
        kpi: null,
        status: 'Pending Phase 2 Proposal'
      },
      afterB: {
        name: 'After Layout B (Relocated Food Waste & One-Way Loop)',
        layoutVersion: 'Placeholder for Phase 2 Work Study Optimization',
        kpi: null,
        status: 'Pending Phase 2 Proposal'
      },
      afterC: {
        name: 'After Layout C (Dual Handwashing & Decentralized Trays)',
        layoutVersion: 'Placeholder for Phase 2 Work Study Optimization',
        kpi: null,
        status: 'Pending Phase 2 Proposal'
      }
    };
  }
}
