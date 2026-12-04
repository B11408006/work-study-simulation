/**
 * NTUST Cafeteria Pedestrian Flow Simulation - Configuration
 * Phase 1: Pre-improvement Baseline Simulation
 * Step 5: Control Panel, Simulation Scenarios & Academic Reproducibility
 */

/**
 * Deterministic Seeded PRNG (Mulberry32) for Academic Reproducibility
 * Guarantees that the same random seed and parameters produce identical pedestrian flow
 */
export class SeededRandom {
  constructor(seed = 101) {
    this.seed = seed;
  }
  setSeed(seed) {
    this.seed = Math.floor(Math.abs(seed)) || 1;
  }
  next() {
    let t = (this.seed += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(min, max) {
    return min + this.next() * (max - min);
  }
}

export const GLOBAL_RNG = new SeededRandom(101);

export const CONFIG = {
  // Academic Research Meta Information
  meta: {
    title: 'NTUST Student Cafeteria No. 1 — Pedestrian Flow Simulation',
    zhTitle: '國立臺灣科技大學第一學生餐廳 — 人流動線模擬',
    subtitle: 'A Work Study Approach to Pedestrian Flow Optimization',
    zhSubtitle: '工作研究 (Work Study) 課程期末專題 — 現況人流模擬分析',
    location: 'National Taiwan University of Science and Technology, 1st Student Cafeteria',
    course: 'Work Study (工作研究) 期末專題',
    disclaimer: 'Estimated Parameters — Pending Field Observation',
    zhDisclaimer: '估計參數 — 待實地觀測數據校正',
    version: 'Phase 1 - Step 5 (Control Panel & Simulation Scenarios)'
  },

  // Language Setting ('en' = English default, 'zh' = Traditional Chinese)
  currentLang: 'en',

  // Step 9.5: Group 6 Actual Field Measurements (Stored separately from adjustable simulation parameters!)
  group6FieldObservations: {
    sourceZh: '第六組自行實地觀測',
    sourceEn: 'Field Observations Conducted by Group 6',
    dataTypeZh: '實地觀測數據 (Actual Field Measurements)',
    dataTypeEn: 'Actual Field Measurements',
    unit: 's',
    preliminaryNoteZh: '目前實測資料尚未區分純操作時間與排隊等待時間，暫作為初步校正參數（Preliminary Calibration Parameters），不可宣稱已完成精確校正。',
    preliminaryNoteEn: 'Current field recordings do not separate pure operation time from queueing delay; values serve as preliminary calibration parameters only.',
    records: [
      { id: 'obs_seat_to_door', code: 'OBS-01', category: 'walking_ref', zhName: '離開座位至抵達餐廳門口', enName: 'Leave Seat to Cafeteria Entrance', obsA: 25.72, obsB: 19.76, mean: 22.74 },
      { id: 'obs_door_to_recycle', code: 'OBS-02', category: 'walking_ref', zhName: '餐廳門口至回收區', enName: 'Cafeteria Entrance to Recycling Area', obsA: 4.72, obsB: 11.24, mean: 7.98 },
      { id: 'obs_sorting', code: 'OBS-03', category: 'operation', zhName: '開始分類至完成', enName: 'Waste Sorting (Start to Finish)', obsA: 7.95, obsB: 7.18, mean: 7.565 },
      { id: 'obs_food_waste', code: 'OBS-04', category: 'operation', zhName: '開始倒廚餘至完成', enName: 'Food Waste Disposal (Start to Finish)', obsA: 5.90, obsB: 7.77, mean: 6.835 },
      { id: 'obs_tableware_bowl', code: 'OBS-05', category: 'operation', zhName: '放餐具（筷子、湯匙、碗）', enName: 'Return Tableware (Chopsticks, Spoons, Bowls)', obsA: 5.27, obsB: null, mean: 5.27 },
      { id: 'obs_tableware_tray', code: 'OBS-06', category: 'operation', zhName: '放餐具（筷子、湯匙、餐盤）', enName: 'Return Tableware (Chopsticks, Spoons, Tray)', obsA: null, obsB: 11.68, mean: 11.68 },
      { id: 'obs_handwash', code: 'OBS-07', category: 'operation', zhName: '開始洗手至完成', enName: 'Handwashing (Start to Finish)', obsA: 8.36, obsB: 16.91, mean: 12.635 },
      { id: 'obs_stair_ascend', code: 'OBS-08', category: 'walking_ref', zhName: '樓梯底端走向頂端', enName: 'Stair Bottom to Top Landing', obsA: 11.23, obsB: 20.19, mean: 15.71 }
    ],
    totalObsA: 69.15,
    totalObsB: 94.73,
    avgRecordedTotal: 81.94
  },

  // Pre-defined Simulation Scenarios (Step 9.5: Retain ONLY Scenario A Off-Peak & Scenario C 12:10 Peak)
  scenarios: {
    offPeak: {
      id: 'offPeak',
      name: 'Scenario A — Off-Peak',
      zhName: '情境 A — 離峰時段 (Off-Peak)',
      description: 'Low pedestrian volume (30% initial seat occupancy, 6/6/8 p/m — Group 6 5-Day Field Observations), minimal queues, smooth circulation.',
      zhDescription: '離峰時段：初始座位占用率 30%（17/56）、進出流量 6/6/8 人/分（第六組 5 天實地觀測數據），進出人流較少、動線順暢。',
      initialOccupancy: 0.30, // Observed (第六組 5 天實地觀測)
      occupancySource: 'Group 6 Field Observations (第六組實地觀測，5天)',
      inflowLeft: 6,          // persons / min
      inflowRight: 6,         // persons / min
      outflowDining: 8,       // persons / min
      exitStairRatioLeft: 50, // %
      exitStairRatioRight: 50,// %
      avgWalkSpeed: 1.15,     // m/s
      speedVariance: 0.15,    // +/- 15%
      simDuration: 1,         // minutes (60s unified default)
      randomSeed: 42,
      routeWeights: {
        routeA: 25,  // Direct exit
        routeB: 25,  // Waste -> Tray/Utensil set -> Exit
        routeC: 25,  // Food waste -> Bowl/Utensil set -> Exit
        routeD: 15,  // Waste -> Tableware -> Sink -> Exit
        routeE: 10   // Full meal set -> Sink -> Exit
      }
    },
    peak1210: {
      id: 'peak1210',
      name: 'Scenario C — 12:10 Peak',
      zhName: '情境 C — 12:10 尖峰時段 (12:10 Peak)',
      description: 'High volume surge (85% initial seat occupancy, 24/24/30 p/m — Group 6 5-Day Field Observations), heavy cross traffic & natural queues.',
      zhDescription: '12:10 下課尖峰：初始座位占用率 85%（48/56）、進出流量 24/24/30 人/分（第六組 5 天實地觀測數據），大量人潮進出與自然排隊需求。',
      initialOccupancy: 0.85, // Observed (第六組 5 天實地觀測)
      occupancySource: 'Group 6 Field Observations (第六組實地觀測，5天)',
      inflowLeft: 24,
      inflowRight: 24,
      outflowDining: 30,
      exitStairRatioLeft: 50,
      exitStairRatioRight: 50,
      avgWalkSpeed: 1.15,
      speedVariance: 0.20,
      simDuration: 1,         // minutes (60s unified default)
      randomSeed: 1210,
      routeWeights: {
        routeA: 10,
        routeB: 20,
        routeC: 35,
        routeD: 20,
        routeE: 15
      }
    }
  },

  // Currently Active Parameter Set (User Adjustable; strictly separate from group6FieldObservations!)
  currentParameters: {
    activeScenario: 'peak1210',
    disclaimer: 'Group 6 Field Observations (5-Day Traffic & Occupancy Observations + Time Study Calibration)',
    initialOccupancy: 0.85,  // Observed (Off-Peak: 0.30, Peak: 0.85; Group 6 5-Day Field Observations)
    stairCenterDivider: false, // Step 9.5: false for Before, true for After B

    // Flow rates (persons / minute)
    inflowLeft: 24,
    inflowRight: 24,
    outflowDining: 30,
    exitStairRatioLeft: 50,  // %
    exitStairRatioRight: 50, // %
    avgWalkSpeed: 1.15,      // m/s
    speedVariance: 0.20,     // ratio (e.g. 0.20 = 20%)
    simDuration: 1,          // minutes (60s unified default)
    randomSeed: 1210,
    simSpeedMultiplier: 1.0, // Animation playback speed only; never alters simTime math
    stopSpawning: false,
    simulationEndMode: 'fixed',

    // Route Weights
    routeWeights: {
      routeA: 10,
      routeB: 20,
      routeC: 35,
      routeD: 20,
      routeE: 15
    },

    // Facility Base Operation Times (Step 9.5: Preliminary calibration from Group 6 Actual Field Measurements)
    // Note: Bowl-set (5.27s) & Tray-set (11.68s) are distinct tableware combinations; students never run both or sum them!
    serviceTimes: {
      trash: { mean: 7.565, variance: 0.385, capacity: 1, name: '一般垃圾 (General Waste)', source: 'Group 6 Field Obs (Preliminary)' },
      paper: { mean: 7.565, variance: 0.385, capacity: 1, name: '紙容器 (Paper Container)', source: 'Group 6 Field Obs (Preliminary)' },
      plastic: { mean: 7.565, variance: 0.385, capacity: 1, name: '資源回收 (Recycling)', source: 'Group 6 Field Obs (Preliminary)' },
      foodWaste: { mean: 6.835, variance: 0.935, capacity: 1, name: '廚餘 (Food Waste)', source: 'Group 6 Field Obs (Preliminary)' },
      tray: { mean: 7.68, variance: 0.80, capacity: 1, name: '餐盤回收 (Tray — 11.68s Set)', source: 'Group 6 Field Obs (Preliminary)' },
      smallBowl: { mean: 3.27, variance: 0.40, capacity: 1, name: '小碗回收 (Small Bowl — 5.27s Set)', source: 'Group 6 Field Obs (Preliminary)' },
      largeBowl: { mean: 3.27, variance: 0.40, capacity: 1, name: '大碗回收 (Large Bowl — 5.27s Set)', source: 'Group 6 Field Obs (Preliminary)' },
      chopsticks: { mean: 2.00, variance: 0.25, capacity: 1, name: '筷子回收 (Chopsticks)', source: 'Group 6 Field Obs (Preliminary)' },
      spoons: { mean: 2.00, variance: 0.25, capacity: 1, name: '湯匙回收 (Spoons)', source: 'Group 6 Field Obs (Preliminary)' },
      tablewareBowlSet: { mean: 5.27, variance: 0.40, capacity: 1, name: '放餐具（筷子、湯匙、碗）', source: 'Group 6 Field Obs (Obs A)' },
      tablewareTraySet: { mean: 11.68, variance: 0.80, capacity: 1, name: '放餐具（筷子、湯匙、餐盤）', source: 'Group 6 Field Obs (Obs B)' },
      sink: { mean: 12.635, variance: 2.50, capacity: 1, name: '洗手台 (Handwashing Sink)', source: 'Group 6 Field Obs (Preliminary)' }
    },

    // Stair Selection Mode: 'fixed' (Fixed Ratio default: 50/50) or 'dynamic' (Dynamic Routing)
    stairSelectionMode: 'fixed',

    // Layout Settings (Section 8)
    layout: {
      studyAreaLength: 8.0,   // meters
      studyAreaWidth: 3.5,    // meters
      corridorDepth: 1.8,     // meters
      leftStairWidth: 1.2,    // meters
      rightStairWidth: 1.2,   // meters
      entranceWidth: 2.4,     // meters
      leftStairRotation: 270, // degrees
      rightStairRotation: 90, // degrees
      sinkX: 2.05,            // meters
      sinkZ: 1.15             // meters
    }
  },

  // Spatial Dimensions (Meters) - Step 9 Exact Field Measurements & Specifications
  scene: {
    width: 20.0,           // Total world width accommodating stairs (-10.0m to +10.0m)
    depth: 14.0,           // Total world depth (-2.0m to +12.0m)
    corridorDepth: 1.60,   // Net walking corridor depth between recycling and entrance (1.60m)
    wallHeight: 0.80,      // Cutaway perimeter wall height
    floorY: 0.0,
    diningWidth: 12.00,    // Dining hall width (12.00m)
    diningDepth: 10.00,    // Dining hall depth (10.00m)
    ceilingHeight: 2.80,   // Ceiling height (2.80m)
    wallThickness: 0.15,   // Wall thickness (0.15m)
    floorTileSize: 0.30,   // Floor tile: 0.30m x 0.30m
    wallTileW: 0.60,       // Wall tile width: 0.60m
    wallTileH: 0.30        // Wall tile height: 0.30m
  },

  // Dimension Metadata & Data Source Records (Section 5)
  dimensionSources: {
    trashCabinet: { length: 2.75, width: 0.72, height: 0.95, source: 'Measured (實測)' },
    singleCabinet: { length: 0.6875, width: 0.72, height: 0.95, source: 'Calculated (2.75 / 4)' },
    leftTablewareZone: { length: 1.31, width: 0.55, height: 0.65, source: 'Measured (實測)' },
    rightTablewareZone: { length: 1.72, width: 0.55, height: 0.85, source: 'Measured (實測)' },
    blueCrate: { length: 0.60, width: 0.40, height: 0.30, source: 'Measured (實測)' },
    greenCrate: { length: 0.60, width: 0.40, height: 0.30, source: 'Measured (實測)' },
    dollyPlatform: { length: 0.65, width: 0.45, height: 0.10, source: 'Estimated (合理估計)' },
    sink: { length: 0.60, width: 0.50, height: 0.85, source: 'Estimated (合理估計)' },
    mirror: { length: 0.45, width: 0.02, height: 0.65, source: 'Estimated (合理估計)' },
    totalRecyclingLength: { length: 5.78, source: 'Calculated (1.31 + 2.75 + 1.72 = 5.78m)' },
    corridorClearWidth: { width: 1.60, source: 'Estimated (實地通道淨寬度 1.60m)' },
    sinkStairGap: { distance: 0.15, source: 'Estimated (洗手台與右側樓梯邊緣距離 0.15m)' },
    smallTable: { length: 1.30, width: 0.80, height: 0.80, source: 'Measured (實測)' },
    largeTable: { length: 1.95, width: 0.80, height: 0.80, source: 'Measured (實測)' },
    smallBench: { length: 1.12, width: 0.35, height: 0.50, source: 'Measured (實測)' },
    largeBench: {
      length: 1.65,
      width: 0.35,
      height: 0.50,
      rawRecord: '1.65 x 0.80 x 0.80',
      modeled: '1.65 x 0.35 x 0.50',
      source: 'Measured (長度實測 1.65m；寬高按人體工學暫以 0.35x0.50 建模並保留原始紀錄)'
    },
    decorativePillar: { length: 0.45, width: 0.45, height: 2.80, source: 'Estimated (合理估計)' },
    woodSlatPartition: { length: 4.50, width: 0.10, height: 2.80, source: 'Estimated (合理估計)' },
    ntustEmblem: { length: 1.80, width: 0.15, height: 1.80, source: 'Estimated (合理估計)' },
    stairs: {
      width: 2.40,
      flight1Steps: 5,
      flight2Steps: 12,
      stepHeight: 0.17,
      stepDepth: 0.30,
      landingLength: 1.20,
      totalLength: 6.30,
      totalHeight: 2.89,
      handrailHeight: 0.90,
      source: 'Calculated & Estimated (5*0.30 + 1.20 + 12*0.30 = 6.30m, 17*0.17 = 2.89m)'
    }
  },

  // Stairs Dimensions - Two-Flight Staircase with Intermediate Landing (Step 9 Exact Spec)
  stairs: {
    width: 2.40,           // Staircase width: 2.40m
    depth: 6.30,           // Total horizontal run: 5*0.30 + 1.20 + 12*0.30 = 6.30m
    height: 2.89,          // Total vertical rise: (5 + 12) * 0.17 = 2.89m
    flight1Steps: 5,       // Flight 1: 5 steps
    flight2Steps: 12,      // Flight 2: 12 steps
    stepDepth: 0.30,       // Tread depth: 0.30m
    stepRise: 0.17,        // Step rise: 0.17m
    flight1Length: 1.50,   // 5 * 0.30 = 1.50m
    flight1Rise: 0.85,     // 5 * 0.17 = 0.85m
    landingDepth: 1.20,    // Intermediate landing run: 1.20m
    landingHeight: 0.85,   // Intermediate landing elevation: 0.85m
    flight2Length: 3.60,   // 12 * 0.30 = 3.60m
    flight2Rise: 2.04,     // 12 * 0.17 = 2.04m
    topLandingDepth: 1.00, // Step 9.7: 1.00m flat top landing platform on both stairs
    handrailHeight: 0.90,  // Handrail height: 0.90m
    steps: 17,             // Total steps: 17

    left: {
      width: 2.40,
      depth: 6.30,
      height: 2.89,
      flight1Steps: 5,
      flight2Steps: 12,
      stepDepth: 0.30,
      stepRise: 0.17,
      landingDepth: 1.20,
      landingHeight: 0.85,
      topLandingDepth: 1.00,
      centerX: -6.25,      // Low end at X = -3.10m, center at X = -6.25m, Top steps at X = -9.40m, 1m Top Platform to X = -10.40m
      centerZ: 0.0,
      defaultRotationDeg: 270,
      rotationDeg: 270,    // Points Westwards (Upwards towards X=-9.40m..-10.40m)
      rotationY: 270 * (Math.PI / 180),
      direction: 'left'
    },
    right: {
      width: 2.40,
      depth: 6.30,
      height: 2.89,
      flight1Steps: 5,
      flight2Steps: 12,
      stepDepth: 0.30,
      stepRise: 0.17,
      landingDepth: 1.20,
      landingHeight: 0.85,
      topLandingDepth: 1.00,
      centerX: 6.25,       // Low end at X = +3.10m, center at X = +6.25m, Top steps at X = +9.40m, 1m Top Platform to X = +10.40m
      centerZ: 0.0,
      defaultRotationDeg: 90,
      rotationDeg: 90,     // Points Eastwards (Upwards towards X=+9.40m..+10.40m)
      rotationY: 90 * (Math.PI / 180),
      direction: 'right'
    }
  },

  // Main Entrance / Exit - Double-Leaf Transparent Glass Push Doors (Step 9.10: Unified with 新方案1 base architecture)
  entrance: {
    width: 1.80,           // Net clear width: 1.80m
    singleLeafWidth: 0.90, // Single door leaf width: 0.90m
    height: 2.10,          // Glass door height: 2.10m
    depth: 0.15,
    x: -0.014,
    z: 1.097,              // Unified with 新方案1 entrance portal position
    name: '第一學生餐廳出入口 (Cafeteria Main Entrance / Exit)'
  },

  // Handwashing Sink (Bottom Right, south of right stairs)
  sink: {
    id: 'sink',
    width: 0.60,           // Width: 0.60m
    depth: 0.50,           // Depth: 0.50m
    height: 0.85,          // Height: 0.85m
    mirrorWidth: 0.45,     // Mirror width: 0.45m
    mirrorThickness: 0.02, // Mirror thickness: 0.02m
    mirrorHeight: 0.65,    // Mirror height: 0.65m
    x: 2.65,               // X = 2.65m (outer edge at 2.95m, exactly 0.15m from stair low end at 3.10m!)
    z: 1.37,               // Z = 1.37m
    userStandX: 2.65,
    userStandZ: 0.85,      // User stands North of sink facing South
    serviceCapacity: 1,    // 1 student at a time
    baseServiceTime: 15.0, // Calibrated Estimated: 15.0s handwashing duration
    queueDirection: { dx: -0.50, dz: 0.0 }, // Queues extend laterally Westwards into corridor
    name: '洗手台 (Handwashing Sink)'
  },

  // Top Recycling Facilities - Strictly Ordered Left to Right (Total 5.78m)
  // Left Tableware (1.31m) + 4-Unit Wooden Sorting Cabinet (2.75m) + Right Tableware (1.72m)
  recyclingArea: {
    totalLength: 5.78,
    corridorClearWidth: 1.60,
    zPos: -0.84,           // Center Z of recycling facilities
    cabinet: { length: 2.75, depth: 0.72, height: 0.95, unitLength: 0.6875 },
    leftTableware: { length: 1.31, depth: 0.55, height: 0.65 },
    rightTableware: { length: 1.72, depth: 0.55, height: 0.85 },
    crate: { length: 0.60, width: 0.40, height: 0.30 },
    dolly: { length: 0.65, width: 0.45, height: 0.10 }
  },

  recyclingStations: [
    // Left Tableware Zone: 1.31m (X: -2.89m to -1.58m)
    { id: 1, name: '湯匙回收區', enName: 'Spoons', type: 'spoon', container: 'blue_crate', category: 'tableware', zone: 'left_tableware', x: -2.67, z: -0.84, crateTier: 1, color: '#005bbb', serviceTime: 1.0, source: 'Estimated' },
    { id: 2, name: '筷子回收區', enName: 'Chopsticks', type: 'chopsticks', container: 'green_crate', category: 'tableware', zone: 'left_tableware', x: -2.23, z: -0.84, crateTier: 1, color: '#16a34a', serviceTime: 1.0, source: 'Estimated' },
    { id: 3, name: '餐盤回收區', enName: 'Trays', type: 'tray', container: 'blue_crate', category: 'tray', zone: 'left_tableware', x: -1.79, z: -0.84, crateTier: 2, color: '#005bbb', serviceTime: 2.0, source: 'Estimated' },

    // 4-Unit Connected Wooden Sorting Cabinet: 2.75m (X: -1.58m to +1.17m, single unit: 0.6875m)
    { id: 4, name: '一般垃圾', enName: 'General Trash', type: 'trash', container: 'wooden_cabinet', category: 'waste', zone: 'cabinet', x: -1.236, z: -0.84, cabinetIndex: 0, color: '#f59e0b', serviceTime: 2.0, source: 'Estimated' },
    { id: 5, name: '紙容器', enName: 'Paper Containers', type: 'paper', container: 'wooden_cabinet', category: 'recycle', zone: 'cabinet', x: -0.549, z: -0.84, cabinetIndex: 1, color: '#10b981', serviceTime: 2.0, source: 'Estimated' },
    { id: 6, name: '資源回收', enName: 'Recyclables', type: 'plastic', container: 'wooden_cabinet', category: 'recycle', zone: 'cabinet', x: 0.139, z: -0.84, cabinetIndex: 2, color: '#3b82f6', serviceTime: 2.0, source: 'Estimated' },
    { id: 7, name: '廚餘', enName: 'Kitchen Food Waste', type: 'food_waste', container: 'wooden_cabinet', category: 'food_waste', zone: 'cabinet', x: 0.826, z: -0.84, cabinetIndex: 3, color: '#ef4444', serviceTime: 5.0, source: 'Estimated' },

    // Right Tableware Zone: 1.72m (X: +1.17m to +2.89m)
    { id: 8, name: '小碗回收區', enName: 'Small Bowls', type: 'small_bowl', container: 'green_crate', category: 'tableware', zone: 'right_tableware', x: 1.38, z: -0.84, crateTier: 2, color: '#16a34a', serviceTime: 2.0, source: 'Estimated' },
    { id: 9, name: '大碗回收區', enName: 'Large Bowls', type: 'large_bowl', container: 'blue_crate', category: 'tableware', zone: 'right_tableware', x: 1.82, z: -0.84, crateTier: 1, color: '#005bbb', serviceTime: 2.0, source: 'Estimated' },
    { id: 10, name: '筷子回收區', enName: 'Chopsticks', type: 'chopsticks', container: 'blue_crate', category: 'tableware', zone: 'right_tableware', x: 2.26, z: -0.84, crateTier: 2, color: '#005bbb', serviceTime: 1.0, source: 'Estimated' },
    { id: 11, name: '湯匙回收區', enName: 'Spoons', type: 'spoon', container: 'green_crate', category: 'tableware', zone: 'right_tableware', x: 2.70, z: -0.84, crateTier: 1, color: '#16a34a', serviceTime: 1.0, source: 'Estimated' }
  ],

  // Step 9.6 / 9.7: After B Reorganized North-Side Recycling Stations + Stair-Top Dual Sinks (Y = 2.89m)
  // Ground North Line: [Bowl, Tray, Chopsticks, Spoon] | [Plastic, General Waste, Food Waste, Paper] | [Chopsticks, Spoon, Bowl, Tray]
  // Top Platforms (Y=2.89m): Left Sink beside Left Stair Top Platform, Right Sink beside Right Stair Top Platform
  afterBConfig: {
    sinks: {
      sink_left: {
        id: 'sink_left',
        side: 'left',
        name: '左側頂端洗手台',
        enName: 'Left Top Sink',
        width: 0.60,
        depth: 0.50,
        height: 0.85,
        mirrorWidth: 0.45,
        mirrorThickness: 0.02,
        mirrorHeight: 0.65,
        x: -9.90,
        y: 2.89,
        z: -1.45,
        userStandX: -9.90,
        userStandY: 2.89,
        userStandZ: -0.92,
        faceAngle: Math.PI,
        onTopPlatform: true
      },
      sink_right: {
        id: 'sink_right',
        side: 'right',
        name: '右側頂端洗手台',
        enName: 'Right Top Sink',
        width: 0.60,
        depth: 0.50,
        height: 0.85,
        mirrorWidth: 0.45,
        mirrorThickness: 0.02,
        mirrorHeight: 0.65,
        x: 9.90,
        y: 2.89,
        z: -1.45,
        userStandX: 9.90,
        userStandY: 2.89,
        userStandZ: -0.92,
        faceAngle: Math.PI,
        onTopPlatform: true
      }
    },
    stations: [
      // Left 4 Tableware Crates: 碗 -> 餐盤 -> 筷子 -> 湯匙 (Spacious ground-floor frontage now that sinks moved to top!)
      { id: 101, slot: 3, side: 'left', name: '碗回收籃', enName: 'Bowls (L)', type: 'small_bowl', container: 'green_crate', category: 'tableware', zone: 'left_tableware', x: -2.68, z: -0.84, crateTier: 2, color: '#16a34a' },
      { id: 102, slot: 4, side: 'left', name: '餐盤回收籃', enName: 'Trays (L)', type: 'tray', container: 'blue_crate', category: 'tray', zone: 'left_tableware', x: -2.26, z: -0.84, crateTier: 2, color: '#005bbb' },
      { id: 103, slot: 5, side: 'left', name: '筷子回收籃', enName: 'Chopsticks (L)', type: 'chopsticks', container: 'green_crate', category: 'tableware', zone: 'left_tableware', x: -1.84, z: -0.84, crateTier: 1, color: '#16a34a' },
      { id: 104, slot: 6, side: 'left', name: '湯匙回收籃', enName: 'Spoons (L)', type: 'spoon', container: 'blue_crate', category: 'tableware', zone: 'left_tableware', x: -1.42, z: -0.84, crateTier: 1, color: '#005bbb' },

      // Central 4-Unit Wooden Sorting Cabinet: 塑膠 -> 一般垃圾 -> 廚餘 -> 紙類
      { id: 6, slot: 7, side: 'center', name: '塑膠回收', enName: 'Plastic', type: 'plastic', container: 'wooden_cabinet', category: 'recycle', zone: 'cabinet', x: -0.90, z: -0.84, color: '#3b82f6' },
      { id: 4, slot: 8, side: 'center', name: '一般垃圾', enName: 'General Waste', type: 'trash', container: 'wooden_cabinet', category: 'waste', zone: 'cabinet', x: -0.30, z: -0.84, color: '#f59e0b' },
      { id: 7, slot: 9, side: 'center', name: '廚餘', enName: 'Food Waste', type: 'food_waste', container: 'wooden_cabinet', category: 'food_waste', zone: 'cabinet', x: 0.30, z: -0.84, color: '#ef4444' },
      { id: 5, slot: 10, side: 'center', name: '紙類回收', enName: 'Paper', type: 'paper', container: 'wooden_cabinet', category: 'recycle', zone: 'cabinet', x: 0.90, z: -0.84, color: '#10b981' },

      // Right 4 Tableware Crates: 筷子 -> 湯匙 -> 碗 -> 餐盤
      { id: 105, slot: 11, side: 'right', name: '筷子回收籃', enName: 'Chopsticks (R)', type: 'chopsticks', container: 'green_crate', category: 'tableware', zone: 'right_tableware', x: 1.42, z: -0.84, crateTier: 1, color: '#16a34a' },
      { id: 106, slot: 12, side: 'right', name: '湯匙回收籃', enName: 'Spoons (R)', type: 'spoon', container: 'blue_crate', category: 'tableware', zone: 'right_tableware', x: 1.84, z: -0.84, crateTier: 1, color: '#005bbb' },
      { id: 107, slot: 13, side: 'right', name: '碗回收籃', enName: 'Bowls (R)', type: 'large_bowl', container: 'green_crate', category: 'tableware', zone: 'right_tableware', x: 2.26, z: -0.84, crateTier: 2, color: '#16a34a' },
      { id: 108, slot: 14, side: 'right', name: '餐盤回收籃', enName: 'Trays (R)', type: 'tray', container: 'blue_crate', category: 'tray', zone: 'right_tableware', x: 2.68, z: -0.84, crateTier: 2, color: '#005bbb' }
    ]
  },

  isAfterBLayout() {
    return this.currentLayoutId === 'afterB';
  },

  getActiveRecyclingStations() {
    return this.isAfterBLayout() ? this.afterBConfig.stations : this.recyclingStations;
  },

  syncLayoutObstacles(layoutId) {
    const isAfterB = layoutId === 'afterB';
    // Remove any previous dynamic layout sink obstacles
    this.obstacles = this.obstacles.filter(o =>
      o.name !== 'SinkCounter' && o.name !== 'SinkLeft_AfterB' && o.name !== 'SinkRight_AfterB'
    );

    const recObs = this.obstacles.find(o => o.name === 'RecyclingFacilities');
    if (recObs) {
      recObs.minX = -2.95;
      recObs.maxX = 2.95;
    }

    const swRight = this.obstacles.find(o => o.name === 'SouthWallRight');
    if (swRight) {
      swRight.maxX = isAfterB ? 3.20 : 2.35;
    }

    if (!isAfterB) {
      // Before Layout: Ground-floor South-East Sink active; After B sinks are elevated on Stair Top Platforms (Y=2.89m) so ground corridor is 100% clear!
      this.obstacles.push(
        { name: 'SinkCounter', minX: 2.35, maxX: 2.95, minZ: 1.12, maxZ: 1.62 }
      );
    }
  },

  // Interior Dining Hall Scene Configuration - 12.00m x 10.00m (Total 56 Seats)
  // 8 Small Tables (1.30 x 0.80, 4 seats) + 4 Large Tables (1.95 x 0.80, 6 seats)
  diningHall: {
    width: 12.00,          // 12.00m (X: -6.0m to +6.0m)
    depth: 10.00,          // 10.00m (Z: 1.20m to 11.20m)
    ceilingHeight: 2.80,   // 2.80m
    mainAisleWidth: 1.50,  // Main central walkway net width: 1.50m (X: -0.75m to +0.75m)
    subAisleWidth: 0.90,   // Secondary aisle net width: 0.90m
    tableGap: 0.90,        // Clearance between adjacent table sets: 0.90m
    tableBenchGap: 0.15,   // Clearance between table and bench: 0.15m

    // Decorative Pillars (0.45 x 0.45 x 2.80m) - positioned along perimeter walls clear of all walkways
    pillars: [
      { id: 'P01', x: -5.40, z: 4.50, width: 0.45, depth: 0.45, height: 2.80 },
      { id: 'P02', x: 5.40, z: 4.50, width: 0.45, depth: 0.45, height: 2.80 },
      { id: 'P03', x: -5.40, z: 8.50, width: 0.45, depth: 0.45, height: 2.80 },
      { id: 'P04', x: 5.40, z: 8.50, width: 0.45, depth: 0.45, height: 2.80 }
    ],

    // Single Wood Slat Partition (Step 9.10 Item 4.1: Unified with 新方案1 base architecture for fair Before vs After B!)
    partitions: [
      { id: 'S01_Left', x: -1.142, z: 3.305, length: 2.30, width: 0.12, height: 2.80, orientation: 'x' },
      { id: 'S01_Right', x: 1.252, z: 3.306, length: 2.30, width: 0.12, height: 2.80, orientation: 'x' }
    ],

    // Hexagonal NTUST Emblem mounted in front of the wood partition facing entrance
    emblem: {
      x: 0.0,
      y: 2.05,
      z: 3.20,
      width: 1.50,
      depth: 0.12,
      height: 1.50
    },

    // 12 Representative Dining Tables: 8 Small (4 seats) + 4 Large (6 seats) = 56 Seats
    // Step 9.10 Item 4.3: Unified with 新方案1 interior layout for BOTH Before & After B!
    tables: [
      // --- WEST SIDE (X < 0) ---
      // Inner Row along main aisle
      { id: 'T01', type: 'large', name: '大桌 1', seats: 6, length: 1.95, width: 0.80, height: 0.80, benchLength: 1.65, benchWidth: 0.35, benchHeight: 0.50, x: -2.298, z: 5.061 },
      { id: 'T02', type: 'large', name: '大桌 2', seats: 6, length: 1.95, width: 0.80, height: 0.80, benchLength: 1.65, benchWidth: 0.35, benchHeight: 0.50, x: -2.35, z: 7.70 },
      { id: 'T03', type: 'small', name: '小桌 1', seats: 4, length: 1.30, width: 0.80, height: 0.80, benchLength: 1.12, benchWidth: 0.35, benchHeight: 0.50, x: -2.35, z: 9.80 },

      // Outer Row along west wall
      { id: 'T04', type: 'small', name: '小桌 2', seats: 4, length: 1.30, width: 0.80, height: 0.80, benchLength: 1.12, benchWidth: 0.35, benchHeight: 0.50, x: -4.741, z: 5.188 },
      { id: 'T05', type: 'small', name: '小桌 3', seats: 4, length: 1.30, width: 0.80, height: 0.80, benchLength: 1.12, benchWidth: 0.35, benchHeight: 0.50, x: -4.75, z: 7.70 },
      { id: 'T06', type: 'small', name: '小桌 4', seats: 4, length: 1.30, width: 0.80, height: 0.80, benchLength: 1.12, benchWidth: 0.35, benchHeight: 0.50, x: -4.75, z: 9.80 },

      // --- EAST SIDE (X > 0) ---
      // Inner Row along main aisle
      { id: 'T07', type: 'large', name: '大桌 3', seats: 6, length: 1.95, width: 0.80, height: 0.80, benchLength: 1.65, benchWidth: 0.35, benchHeight: 0.50, x: 2.306, z: 5.079 },
      { id: 'T08', type: 'large', name: '大桌 4', seats: 6, length: 1.95, width: 0.80, height: 0.80, benchLength: 1.65, benchWidth: 0.35, benchHeight: 0.50, x: 2.35, z: 7.70 },
      { id: 'T09', type: 'small', name: '小桌 5', seats: 4, length: 1.30, width: 0.80, height: 0.80, benchLength: 1.12, benchWidth: 0.35, benchHeight: 0.50, x: 2.35, z: 9.80 },

      // Outer Row along east wall
      { id: 'T10', type: 'small', name: '小桌 6', seats: 4, length: 1.30, width: 0.80, height: 0.80, benchLength: 1.12, benchWidth: 0.35, benchHeight: 0.50, x: 4.754, z: 5.076 },
      { id: 'T11', type: 'small', name: '小桌 7', seats: 4, length: 1.30, width: 0.80, height: 0.80, benchLength: 1.12, benchWidth: 0.35, benchHeight: 0.50, x: 4.75, z: 7.70 },
      { id: 'T12', type: 'small', name: '小桌 8', seats: 4, length: 1.30, width: 0.80, height: 0.80, benchLength: 1.12, benchWidth: 0.35, benchHeight: 0.50, x: 4.75, z: 9.80 }
    ]
  },

  // Student Physical Attributes
  student: {
    radius: 0.26,          // Collision radius ~0.26m -> Diameter ~0.52m (Preserved!)
    height: 1.68,          // Miniature figurine height
    shoulderWidth: 0.46,
    walkingSpeed: 1.15,    // Default m/s
    speedVariance: 0.15,
  },

  // Legacy simulation parameters for backward compatibility
  simulation: {
    fixedTimeStep: 1 / 60,
    normalSpawnInterval: 2.4,
    peakSpawnInterval: 1.3,
    maxActiveStudents: 32,
    peakMode: false,
    behaviorDistribution: {
      typeA: 0.28,
      typeB: 0.16,
      typeC: 0.14,
      typeD: 0.28,
      typeE: 0.14
    }
  },

  // Static collision boundaries and obstacle boxes [minX, maxX, minZ, maxZ]
  obstacles: [
    // Top Recycling Facilities: Total Length 5.78m, Depth ~0.72m
    { name: 'RecyclingFacilities', minX: -2.95, maxX: 2.95, minZ: -1.40, maxZ: -0.48 },
    // South Wall Left & Right of Entrance (Double Doors 1.80m: X in [-0.90, +0.90])
    { name: 'SouthWallLeft', minX: -3.20, maxX: -0.90, minZ: 1.05, maxZ: 1.25 },
    { name: 'SouthWallRight', minX: 0.90, maxX: 2.35, minZ: 1.05, maxZ: 1.25 },
    // Handwashing Sink (0.60 x 0.50m) at X=2.65, Z=1.37
    { name: 'SinkCounter', minX: 2.35, maxX: 2.95, minZ: 1.12, maxZ: 1.62 },
    { name: 'SouthWallFarRight', minX: 2.95, maxX: 3.20, minZ: 1.05, maxZ: 1.25 },

    // Dining Hall 12 Tables (Step 9.10: Unified with 新方案1 Row 1 positions; tight halfD=0.78m)
    // --- WEST SIDE (X < 0) ---
    { name: 'Table_T01', minX: -3.273, maxX: -1.323, minZ: 4.281, maxZ: 5.841 }, // Large 1.95m (新方案1)
    { name: 'Table_T02', minX: -3.32, maxX: -1.38, minZ: 6.92, maxZ: 8.48 },   // Large 1.95m
    { name: 'Table_T03', minX: -3.00, maxX: -1.70, minZ: 9.02, maxZ: 10.58 },  // Small 1.30m
    { name: 'Table_T04', minX: -5.391, maxX: -4.091, minZ: 4.408, maxZ: 5.968 }, // Small 1.30m (新方案1)
    { name: 'Table_T05', minX: -5.40, maxX: -4.10, minZ: 6.92, maxZ: 8.48 },   // Small 1.30m
    { name: 'Table_T06', minX: -5.40, maxX: -4.10, minZ: 9.02, maxZ: 10.58 },  // Small 1.30m

    // --- EAST SIDE (X > 0) ---
    { name: 'Table_T07', minX: 1.331, maxX: 3.281, minZ: 4.299, maxZ: 5.859 },   // Large 1.95m (新方案1)
    { name: 'Table_T08', minX: 1.38, maxX: 3.32, minZ: 6.92, maxZ: 8.48 },       // Large 1.95m
    { name: 'Table_T09', minX: 1.70, maxX: 3.00, minZ: 9.02, maxZ: 10.58 },      // Small 1.30m
    { name: 'Table_T10', minX: 4.104, maxX: 5.404, minZ: 4.296, maxZ: 5.856 },   // Small 1.30m (新方案1)
    { name: 'Table_T11', minX: 4.10, maxX: 5.40, minZ: 6.92, maxZ: 8.48 },       // Small 1.30m
    { name: 'Table_T12', minX: 4.10, maxX: 5.40, minZ: 9.02, maxZ: 10.58 },      // Small 1.30m

    // Structural Pillars (0.45 x 0.45m) aligned against outer walls
    { name: 'Pillar_P01', minX: -5.62, maxX: -5.18, minZ: 4.27, maxZ: 4.73 },
    { name: 'Pillar_P02', minX: 5.18, maxX: 5.62, minZ: 4.27, maxZ: 4.73 },
    { name: 'Pillar_P03', minX: -5.62, maxX: -5.18, minZ: 8.27, maxZ: 8.73 },
    { name: 'Pillar_P04', minX: 5.18, maxX: 5.62, minZ: 8.27, maxZ: 8.73 },

    // Wood Slat Partition (Step 9.10 Item 4.1: Unified with 新方案1 at Z ≈ 3.305m for BOTH Before & After B!)
    { name: 'Partition_Slat_Left', minX: -2.292, maxX: 0.008, minZ: 3.245, maxZ: 3.365 },
    { name: 'Partition_Slat_Right', minX: 0.102, maxX: 2.402, minZ: 3.246, maxZ: 3.366 }
  ],

  // Step 9.3/9.4: Dynamic custom wall & rotated object OBB obstacles
  wallObstacles: [],
  dynamicOBBs: [],

  /**
   * Transform local coordinates of a staircase to World Space
   */
  stairLocalToWorld(side, lx, ly = 0, lz = 0) {
    const cfg = this.stairs[side];
    const rad = (cfg.rotationDeg || 0) * (Math.PI / 180);
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);

    const xw = cfg.centerX + lx * cosR + lz * sinR;
    const yw = ly;
    const zw = cfg.centerZ - lx * sinR + lz * cosR;
    return { x: xw, y: yw, z: zw };
  },

  /**
   * Transform World coordinates to local coordinates of a staircase
   * Step 9.3 Fix: Returns both {x, y, z} and {lx, ly, lz} so all stair zone checks work reliably!
   */
  stairWorldToLocal(side, wx, wy = 0, wz = 0) {
    const cfg = this.stairs[side];
    const rad = (cfg.rotationDeg || 0) * (Math.PI / 180);
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);

    const dx = wx - cfg.centerX;
    const dz = wz - cfg.centerZ;
    const lx = dx * cosR - dz * sinR;
    const ly = wy;
    const lz = dx * sinR + dz * cosR;
    return { x: lx, y: ly, z: lz, lx, ly, lz };
  },

  /**
   * Step 9.3: Compute exact dynamic staircase zone metrics (adapts automatically to resized/moved/rotated stairs)
   */
  getStairGeometryMetrics(side) {
    const cfg = (side && this.stairs[side]) ? this.stairs[side] : this.stairs.left;
    const width = cfg.width || 2.40;
    const depth = cfg.depth || 6.30;
    const height = cfg.height || 2.89;
    const halfW = width / 2;
    const halfD = depth / 2;
    const f1Steps = cfg.flight1Steps || 5;
    const f2Steps = cfg.flight2Steps || 12;
    const rawStepDepth = cfg.stepDepth || 0.30;
    const rawLandingLen = cfg.landingLength || 1.20;
    const rawTotalRun = f1Steps * rawStepDepth + rawLandingLen + f2Steps * rawStepDepth;
    const runScale = rawTotalRun > 0 ? (depth / rawTotalRun) : 1.0;

    const stepDepth = rawStepDepth * runScale;
    const effF1Len = f1Steps * stepDepth;
    const effLandingLen = rawLandingLen * runScale;
    const effF2Len = f2Steps * stepDepth;

    const totalSteps = f1Steps + f2Steps;
    const stepRise = totalSteps > 0 ? (height / totalSteps) : 0.17;
    const landingH = f1Steps * stepRise;

    const f1EndLz = -halfD + effF1Len;
    const f2StartLz = f1EndLz + effLandingLen;
    const midLandingLz = (f1EndLz + f2StartLz) / 2;

    return {
      width, depth, height, halfW, halfD,
      f1Steps, f2Steps, stepDepth, stepRise,
      effF1Len, effLandingLen, effF2Len,
      landingH, f1EndLz, f2StartLz, midLandingLz,
      topLandingDepth: cfg.topLandingDepth || 1.00,
      wallThick: 0.15
    };
  },

  /**
   * Step 9.3: Exact step-surface & landing elevation at local coordinate lz
   */
  getStairElevationAtLocalZ(side, lz) {
    const m = this.getStairGeometryMetrics(side);
    if (lz <= -m.halfD) return 0.0;
    if (lz < m.f1EndLz) {
      const progress = Math.max(0, Math.min(1, (lz - (-m.halfD)) / Math.max(0.01, m.effF1Len)));
      return progress * m.landingH;
    }
    if (lz <= m.f2StartLz) {
      return m.landingH;
    }
    if (lz < m.halfD) {
      const progress = Math.max(0, Math.min(1, (lz - m.f2StartLz) / Math.max(0.01, m.effF2Len)));
      return m.landingH + progress * (m.height - m.landingH);
    }
    return m.height;
  },

  /**
   * Helper to get all key 5-zone 3D navigation coordinates and nodes for a staircase
   * Zones: Top Entrance -> Upper Flight -> Mid Landing -> Lower Flight -> Bottom Entrance
   */
  getStairEndpoints(side) {
    const cfg = this.stairs[side];
    const m = this.getStairGeometryMetrics(side);
    const { halfW, halfD, f1Steps, f2Steps, stepDepth, stepRise, landingH, f2StartLz, midLandingLz, height } = m;

    // Step 9.5: Support central stair divider railing (After B) vs open bi-directional stairs (Before)
    const hasCenterDivider = !!(this.currentParameters && this.currentParameters.stairCenterDivider);
    const safeHalf = Math.max(0.45, halfW - 0.35);
    let upLaneLx, downLaneLx, upCorridorEntryLx, downCorridorExitLx;

    if (hasCenterDivider) {
      // Step 9.6: Strictly align BOTH stairs so SOUTH lane (+Z, near entrance) = Down/Entry, NORTH lane (-Z, near recycling/sinks) = Up/Exit!
      // Left stair (270 deg, world Z = +lx): South Down(Enter) -> lx = +0.56, North Up(Exit) -> lx = -0.56
      // Right stair (90 deg, world Z = -lx): South Down(Enter) -> lx = -0.56, North Up(Exit) -> lx = +0.56
      const laneMag = Math.min(safeHalf, 0.56);
      downLaneLx = side === 'left' ? +laneMag : -laneMag;
      upLaneLx = side === 'left' ? -laneMag : +laneMag;
      // Corridor mouth points: South entry strip at Z = +0.58; North exit strip at Z = -0.34 (clear of North sinks & South entry!)
      downCorridorExitLx = side === 'left' ? +0.58 : -0.58;
      upCorridorEntryLx = side === 'left' ? -0.34 : +0.34;
    } else {
      const northZ = Math.max(-safeHalf, Math.min(safeHalf, 0.08));
      const southZ = Math.max(-safeHalf, Math.min(safeHalf, 0.56));
      upLaneLx = side === 'left' ? northZ : -southZ;
      downLaneLx = side === 'left' ? southZ : -northZ;
      upCorridorEntryLx = upLaneLx;
      downCorridorExitLx = downLaneLx;
    }

    // 1. ASCENDING PATH NODES: Bottom Entrance -> Lower Flight -> Mid Landing -> Upper Flight -> 1m Top Platform -> Exit
    const topD = m.topLandingDepth || 1.00;
    const upEntry = this.stairLocalToWorld(side, upCorridorEntryLx, 0.0, -halfD - 0.55);
    const upLow = this.stairLocalToWorld(side, upLaneLx, 0.0, -halfD + 0.02);
    const upSteps = [];

    for (let i = 0; i < f1Steps; i++) {
      const sz = -halfD + (i + 0.5) * stepDepth;
      const sy = (i + 1) * stepRise;
      upSteps.push({ ...this.stairLocalToWorld(side, upLaneLx, sy, sz), zone: 'lower_flight' });
    }
    upSteps.push({ ...this.stairLocalToWorld(side, upLaneLx, landingH, midLandingLz), zone: 'mid_landing' });
    for (let j = 0; j < f2Steps; j++) {
      const sz = f2StartLz + (j + 0.5) * stepDepth;
      const sy = landingH + (j + 1) * stepRise;
      upSteps.push({ ...this.stairLocalToWorld(side, upLaneLx, sy, sz), zone: 'upper_flight' });
    }

    const upTop = this.stairLocalToWorld(side, upLaneLx, height, halfD + 0.14);
    const upTopMid = this.stairLocalToWorld(side, upLaneLx, height, halfD + topD * 0.52);
    const upExit = this.stairLocalToWorld(side, upLaneLx, height, halfD + topD - 0.08);

    // 2. DESCENDING PATH NODES: 1m Top Platform -> Upper Flight -> Mid Landing -> Lower Flight -> Bottom Entrance -> Corridor
    const downSpawn = this.stairLocalToWorld(side, downLaneLx, height, halfD + topD - 0.10);
    const downTopMid = this.stairLocalToWorld(side, downLaneLx, height, halfD + topD * 0.48);
    const downTop = this.stairLocalToWorld(side, downLaneLx, height, halfD + 0.10);
    const downSteps = [];

    for (let j = f2Steps - 1; j >= 0; j--) {
      const sz = f2StartLz + (j + 0.5) * stepDepth;
      const sy = landingH + (j + 1) * stepRise;
      downSteps.push({ ...this.stairLocalToWorld(side, downLaneLx, sy, sz), zone: 'upper_flight' });
    }
    downSteps.push({ ...this.stairLocalToWorld(side, downLaneLx, landingH, midLandingLz), zone: 'mid_landing' });
    for (let i = f1Steps - 1; i >= 0; i--) {
      const sz = -halfD + (i + 0.5) * stepDepth;
      const sy = (i + 1) * stepRise;
      downSteps.push({ ...this.stairLocalToWorld(side, downLaneLx, sy, sz), zone: 'lower_flight' });
    }

    const downLow = this.stairLocalToWorld(side, downLaneLx, 0.0, -halfD + 0.02);
    const downExitToCorridor = this.stairLocalToWorld(side, downCorridorExitLx, 0.0, -halfD - 0.55);

    // Center coordinates (legacy fallback)
    const lowCenter = this.stairLocalToWorld(side, 0, 0, -halfD);
    const highCenter = this.stairLocalToWorld(side, 0, height, halfD + topD * 0.50);

    return {
      xLow: lowCenter.x,
      yLow: lowCenter.y,
      zLow: lowCenter.z,
      xHigh: highCenter.x,
      yHigh: highCenter.y,
      zHigh: highCenter.z,
      xApproach: this.stairLocalToWorld(side, 0, 0, -halfD - 0.55).x,
      zApproach: this.stairLocalToWorld(side, 0, 0, -halfD - 0.55).z,
      xTopStep: this.stairLocalToWorld(side, 0, height, halfD).x,
      zTopStep: this.stairLocalToWorld(side, 0, height, halfD).z,

      metrics: m,
      upLaneLx: upLaneLx,
      downLaneLx: downLaneLx,

      ascendingNodes: {
        entry: upEntry,
        low: upLow,
        steps: upSteps,
        top: upTop,
        topMid: upTopMid,
        exit: upExit
      },

      descendingNodes: {
        spawn: downSpawn,
        topMid: downTopMid,
        top: downTop,
        steps: downSteps,
        low: downLow,
        corridor: downExitToCorridor
      },

      down: {
        spawn: downSpawn,
        top: downTop,
        low: downLow,
        approach: downExitToCorridor
      },
      up: {
        approach: upEntry,
        low: upLow,
        top: upTop,
        exit: upExit
      },

      rad: (cfg.rotationDeg || 0) * (Math.PI / 180),
      rotationDeg: cfg.rotationDeg || 0,
      centerX: cfg.centerX,
      centerZ: cfg.centerZ
    };
  },

  checkStairValidity(side, angleDeg) {
    const rad = angleDeg * (Math.PI / 180);
    const cfg = this.stairs[side];
    const halfW = cfg.width / 2;
    const halfD = cfg.depth / 2;

    const localCorners = [
      { lx: -halfW, lz: -halfD },
      { lx: halfW, lz: -halfD },
      { lx: halfW, lz: halfD + 0.65 },
      { lx: -halfW, lz: halfD + 0.65 }
    ];

    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);
    const corners = localCorners.map(pt => ({
      x: cfg.centerX + pt.lx * cosR + pt.lz * sinR,
      z: cfg.centerZ - pt.lx * sinR + pt.lz * cosR
    }));

    for (let c of corners) {
      if (c.x > -2.95 && c.x < 2.95 && c.z < -0.48) {
        return { valid: false, reason: 'Staircase rotation overlaps top recycling facilities! (階梯與上方回收區重疊)' };
      }
    }

    for (let c of corners) {
      if (c.x > 2.35 && c.x < 2.95 && c.z > 1.10 && c.z < 1.65) {
        return { valid: false, reason: 'Staircase rotation overlaps handwashing sink! (階梯與洗手台重疊)' };
      }
    }

    for (let c of corners) {
      if (Math.abs(c.x) > 10.5 || Math.abs(c.z) > 6.0) {
        return { valid: false, reason: 'Staircase extends unreasonably outside study boundary! (超出研究範圍邊界)' };
      }
    }

    return { valid: true };
  },

  updateStairRotation(side, angleDeg) {
    const val = (angleDeg % 360 + 360) % 360;
    this.stairs[side].rotationDeg = val;
    this.stairs[side].rotationY = val * (Math.PI / 180);
    this.currentParameters.layout[`${side}StairRotation`] = val;
  },

  resetStairRotations() {
    this.updateStairRotation('left', this.stairs.left.defaultRotationDeg || 270);
    this.updateStairRotation('right', this.stairs.right.defaultRotationDeg || 90);
  },

  /**
   * Apply a preset scenario to current parameters
   */
  applyScenario(scenarioId) {
    const s = this.scenarios[scenarioId] || this.scenarios.peak1210;
    if (!s) return null;
    this.currentParameters.activeScenario = s.id;
    this.currentParameters.initialOccupancy = s.initialOccupancy !== undefined ? s.initialOccupancy : 0.85;
    this.currentParameters.inflowLeft = s.inflowLeft;
    this.currentParameters.inflowRight = s.inflowRight;
    this.currentParameters.outflowDining = s.outflowDining;
    this.currentParameters.exitStairRatioLeft = s.exitStairRatioLeft;
    this.currentParameters.exitStairRatioRight = s.exitStairRatioRight;
    this.currentParameters.avgWalkSpeed = s.avgWalkSpeed;
    this.currentParameters.speedVariance = s.speedVariance;
    this.currentParameters.simDuration = s.simDuration;
    this.currentParameters.randomSeed = s.randomSeed;
    this.currentParameters.routeWeights = { ...s.routeWeights };
    GLOBAL_RNG.setSeed(s.randomSeed);
    return this.currentParameters;
  },

  // Visual Theme (Clean Academic Minimalist Dashboard)
  theme: {
    bg: 0xf8fafc,
    floor: 0xf1f5f9,
    floorLines: 0xe2e8f0,
    wall: 0xffffff,
    wallCap: 0x3b82f6,
    blueCrate: 0x0284c7,
    blueCrateRim: 0x0369a1,
    accentBlue: '#1e40af',
    accentCyan: '#0284c7',
    warningAmber: '#f59e0b',
    dangerRose: '#e11d48',
    successEmerald: '#10b981',
    textDark: '#0f172a'
  }
};
