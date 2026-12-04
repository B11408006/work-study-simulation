/**
 * BatchSimulation.js - Fast Headless Batch Simulation Runner & Statistical Evaluator
 * Step 7: Multi-run paired seed simulation, Mean, Std Dev, Min, Max & Sample Size aggregation
 */

import { CONFIG } from '../config.js';

export class BatchSimulationEngine {
  constructor(studentManager) {
    this.studentManager = studentManager;
    this.isRunning = false;
    this.progress = 0;
  }

  /**
   * Run a batch of N simulations using paired seeds
   * @param {number} runsCount - Number of runs (1, 5, 10, or custom)
   * @param {number} durationSeconds - Simulation duration for each run (default 60s)
   * @param {number} baseSeed - Starting random seed
   * @param {function} onProgress - Progress callback (percent, currentRun, totalRuns)
   */
  async runBatch(runsCount = 5, durationSeconds = 60, baseSeed = null, onProgress = null) {
    if (this.isRunning) return null;
    this.isRunning = true;

    const startSeed = (baseSeed !== null && !isNaN(baseSeed)) ? parseInt(baseSeed) : (CONFIG.currentParameters.randomSeed || 101);
    const results = [];
    const dt = 0.05; // 20 Hz fixed time-step for rapid convergence

    console.log(`[BatchSimulation] Starting batch of ${runsCount} runs, duration: ${durationSeconds}s, baseSeed: ${startSeed}`);

    // Backup current live simulation state
    const originalParams = JSON.parse(JSON.stringify(CONFIG.currentParameters));

    try {
      for (let runIdx = 0; runIdx < runsCount; runIdx++) {
        const currentSeed = startSeed + runIdx;
        CONFIG.currentParameters.randomSeed = currentSeed;

        // Reset student manager with the new seed
        this.studentManager.reset();

        const totalSteps = Math.ceil(durationSeconds / dt);
        const stepsPerChunk = 100; // Yield to browser every 100 steps to keep UI responsive

        for (let step = 0; step < totalSteps; step++) {
          this.studentManager.update(dt);

          if (step % stepsPerChunk === 0) {
            const currentSimTime = step * dt;
            const runPercent = (currentSimTime / durationSeconds) * 100;
            const totalPercent = Math.min(100, Math.round(((runIdx + (currentSimTime / durationSeconds)) / runsCount) * 100));
            if (onProgress) {
              onProgress(totalPercent, runIdx + 1, runsCount);
            }
            // Non-blocking yield
            await new Promise(resolve => setTimeout(resolve, 0));
          }
        }

        // Collect quantitative run KPIs
        const kpis = this.studentManager.metricsCollector.getKPIs();
        results.push({
          runIndex: runIdx + 1,
          seed: currentSeed,
          duration: durationSeconds,
          arrivals: kpis.totalArrivals,
          departures: kpis.totalDepartures,
          activeRemaining: kpis.activeStudents,
          externalQueue: kpis.externalQueue,
          throughput: parseFloat(kpis.throughput) || 0,
          avgTotalTime: parseFloat(kpis.avgTotalTime) || 0,
          avgWalkTime: parseFloat(kpis.avgWalkTime) || 0,
          avgServiceTime: parseFloat(kpis.avgServiceTime) || 0,
          avgQueueTime: parseFloat(kpis.avgQueueTime) || 0,
          avgBlockTime: parseFloat(kpis.avgBlockTime) || 0,
          avgWaitTime: parseFloat(kpis.avgWaitTime) || 0,
          maxWaitTime: parseFloat(kpis.maxWaitTime) || 0,
          avgDistance: parseFloat(kpis.avgWalkDistance) || 0,
          returnAreaConflicts: parseInt(kpis.returnAreaConflicts) || 0,
          handwashingAreaConflicts: parseInt(kpis.handwashingAreaConflicts) || 0,
          conflicts: parseInt(kpis.conflictEvents) || 0,
          maxQueue: parseInt(this.studentManager.metrics.maxQueueLength) || 0
        });
      }
    } finally {
      // Restore original simulation parameters
      Object.assign(CONFIG.currentParameters, originalParams);
      this.studentManager.reset();
      this.isRunning = false;
      if (onProgress) onProgress(100, runsCount, runsCount);
    }

    // Compute aggregated statistical metrics
    const stats = this.computeStatistics(results);
    return {
      runsCount,
      durationSeconds,
      baseSeed: startSeed,
      runs: results,
      statistics: stats,
      completedAt: new Date().toISOString()
    };
  }

  /**
   * Run 4-Scheme Automated Batch Comparison (Before, After A, After B, After C)
   * Strictly enforces Fair Comparison Invariant (Part 6):
   * - Identical Duration (e.g. 60s)
   * - Identical Random Seed (e.g. 101)
   * - Identical Total Arrival Demand (redistributed legally for one-way stairs)
   * - Zero Artificial Speedups
   */
  async run4SchemeBatchComparison(durationSeconds = 60, baseSeed = 101, layoutManager = null, onProgress = null) {
    if (this.isRunning) return null;
    this.isRunning = true;

    const originalParams = JSON.parse(JSON.stringify(CONFIG.currentParameters));
    const dt = 0.05;
    const schemes = ['before', 'afterB']; // Step 9.5: Compare ONLY Before vs After B
    const results = {};

    console.log(`[BatchSimulation] Starting Before vs After B Fair Comparison batch: duration=${durationSeconds}s, seed=${baseSeed}`);

    try {
      for (let i = 0; i < schemes.length; i++) {
        const schemeId = schemes[i];
        if (layoutManager) {
          layoutManager.switchLayout(schemeId, { silent: true });
        }

        // Set exact same seed
        CONFIG.currentParameters.randomSeed = baseSeed;
        this.studentManager.reset();

        const totalSteps = Math.ceil(durationSeconds / dt);
        const stepsPerChunk = 120;

        for (let step = 0; step < totalSteps; step++) {
          this.studentManager.update(dt);
          if (step % stepsPerChunk === 0) {
            const currentSimTime = step * dt;
            const currentProgress = Math.min(100, Math.round(((i + (currentSimTime / durationSeconds)) / schemes.length) * 100));
            if (onProgress) {
              onProgress(currentProgress, i + 1, schemes.length, schemeId);
            }
            await new Promise(r => setTimeout(r, 0));
          }
        }

        const kpis = this.studentManager.metricsCollector.getKPIs();
        results[schemeId] = {
          schemeId,
          seed: baseSeed,
          duration: durationSeconds,
          arrivals: kpis.totalArrivals,
          departures: kpis.totalDepartures,
          throughput: parseFloat(kpis.throughput) || 0,
          avgTotalTime: parseFloat(kpis.avgTotalTime) || 0,
          avgWalkTime: parseFloat(kpis.avgWalkTime) || 0,
          avgWaitTime: parseFloat(kpis.avgWaitTime) || 0,
          avgQueueTime: parseFloat(kpis.avgQueueTime) || 0,
          avgBlockTime: parseFloat(kpis.avgBlockTime) || 0,
          avgDistance: parseFloat(kpis.avgWalkDistance) || 0,
          conflicts: parseInt(kpis.conflictEvents) || 0,
          maxQueue: parseInt(this.studentManager.metrics.maxQueueLength) || 0
        };
      }
    } finally {
      // Restore layout & parameters
      if (layoutManager) layoutManager.switchLayout('before', { silent: true });
      Object.assign(CONFIG.currentParameters, originalParams);
      this.studentManager.reset();
      this.isRunning = false;
      if (onProgress) onProgress(100, schemes.length, schemes.length, 'complete');
    }

    return {
      durationSeconds,
      baseSeed,
      schemes: results,
      completedAt: new Date().toISOString()
    };
  }

  /**
   * Step 9.10 Item 3: Controlled Before vs. After B Automated Paired Comparison
   * Runs Before (現況配置) and After B (回收動線重組 — 新方案1) under 100% IDENTICAL scenario parameters,
   * walk speed, service times, duration, and random seed, sampling all 14 required KPIs and 1Hz zone time series.
   */
  async runBeforeAfterComparison({ scenarioId = 'peak1210', durationSeconds = 60, seed = 1210, layoutManager = null, onProgress = null } = {}) {
    if (this.isRunning) return null;
    this.isRunning = true;

    const schemes = ['before', 'afterB'];
    const originalLayoutId = layoutManager ? layoutManager.activeLayoutId : (CONFIG.currentLayoutId || 'before');
    const originalParams = JSON.parse(JSON.stringify(CONFIG.currentParameters));
    const scenarioCfg = CONFIG.scenarios?.[scenarioId] || CONFIG.scenarios?.peak1210 || {};

    // Identical zone bounds for BOTH Before and After B (Step 9.10 Item 3.2)
    const ZONES = {
      entrance: { minX: -1.60, maxX: 1.60, minZ: 0.45, maxZ: 2.35 },
      recycling: { minX: -3.05, maxX: 3.05, minZ: -1.25, maxZ: 0.45 }
    };

    const runParamsSnapshot = {
      scenarioId,
      scenarioName: scenarioCfg.zhName || scenarioCfg.name || scenarioId,
      durationSeconds,
      randomSeed: seed,
      initialOccupancy: scenarioCfg.initialOccupancy ?? originalParams.initialOccupancy ?? 0.85,
      inflowLeft: scenarioCfg.inflowLeft ?? originalParams.inflowLeft ?? 24,
      inflowRight: scenarioCfg.inflowRight ?? originalParams.inflowRight ?? 24,
      outflowDining: scenarioCfg.outflowDining ?? originalParams.outflowDining ?? 30,
      avgWalkSpeed: scenarioCfg.avgWalkSpeed ?? originalParams.avgWalkSpeed ?? 1.15,
      speedVariance: scenarioCfg.speedVariance ?? originalParams.speedVariance ?? 0.20,
      routeWeights: JSON.parse(JSON.stringify(scenarioCfg.routeWeights || originalParams.routeWeights)),
      serviceTimes: JSON.parse(JSON.stringify(originalParams.serviceTimes || {})),
      zones: ZONES
    };

    const results = {};
    const timeSeries = { before: [], afterB: [] };

    try {
      for (let i = 0; i < schemes.length; i++) {
        const schemeId = schemes[i];

        // Apply IDENTICAL scenario parameters before initializing each scheme!
        CONFIG.currentParameters.activeScenario = scenarioId;
        CONFIG.currentParameters.initialOccupancy = runParamsSnapshot.initialOccupancy;
        CONFIG.currentParameters.inflowLeft = runParamsSnapshot.inflowLeft;
        CONFIG.currentParameters.inflowRight = runParamsSnapshot.inflowRight;
        CONFIG.currentParameters.outflowDining = runParamsSnapshot.outflowDining;
        CONFIG.currentParameters.avgWalkSpeed = runParamsSnapshot.avgWalkSpeed;
        CONFIG.currentParameters.speedVariance = runParamsSnapshot.speedVariance;
        CONFIG.currentParameters.routeWeights = JSON.parse(JSON.stringify(runParamsSnapshot.routeWeights));
        CONFIG.currentParameters.simDuration = Math.max(1, Math.round(durationSeconds / 60));
        CONFIG.currentParameters.randomSeed = seed;
        CONFIG.currentParameters.stopSpawning = false;

        if (layoutManager) {
          layoutManager.switchLayout(schemeId, { silent: true });
        }

        // Re-ensure exact deterministic init with identical seed & parameters
        this.studentManager.initSimulation();
        this.studentManager.isRunning = true;

        const dt = this.studentManager.fixedTimeStep || (1 / 60);
        const totalSteps = Math.round(durationSeconds / dt);
        let sumActive = 0, maxActive = 0;
        let sumEntrance = 0, maxEntrance = 0;
        let sumRecycling = 0, maxRecycling = 0;
        let sampleCount = 0;

        const recordSample = (tSec) => {
          const students = this.studentManager.students || [];
          const active = students.length;
          let entCnt = 0;
          let recCnt = 0;
          for (let k = 0; k < students.length; k++) {
            const st = students[k];
            if (st.isSeated) continue;
            const px = st.position.x;
            const pz = st.position.z;
            if (px >= ZONES.entrance.minX && px <= ZONES.entrance.maxX && pz >= ZONES.entrance.minZ && pz <= ZONES.entrance.maxZ) {
              entCnt++;
            }
            if (px >= ZONES.recycling.minX && px <= ZONES.recycling.maxX && pz >= ZONES.recycling.minZ && pz <= ZONES.recycling.maxZ) {
              recCnt++;
            }
          }
          sumActive += active;
          if (active > maxActive) maxActive = active;
          sumEntrance += entCnt;
          if (entCnt > maxEntrance) maxEntrance = entCnt;
          sumRecycling += recCnt;
          if (recCnt > maxRecycling) maxRecycling = recCnt;
          sampleCount++;

          timeSeries[schemeId].push({
            timeSec: tSec,
            activeCount: active,
            entranceCount: entCnt,
            recyclingCount: recCnt
          });
        };

        recordSample(0);

        for (let step = 1; step <= totalSteps; step++) {
          this.studentManager.fixedPhysicsTick(dt);

          if (step % 60 === 0) {
            recordSample(Math.round(step * dt));
          }

          if (step % 300 === 0 || step === totalSteps) {
            const currentSimTime = step * dt;
            const pct = Math.min(100, Math.round(((i + (currentSimTime / durationSeconds)) / schemes.length) * 100));
            if (onProgress) onProgress(pct, i + 1, schemes.length, schemeId);
            await new Promise(r => setTimeout(r, 0));
          }
        }

        // Update telemetry once at end so totalBlockedWaitTime & stateBreakdown are 100% current
        this.studentManager.updateTelemetryUI();
        const kpis = this.studentManager.metricsCollector.getKPIs();
        const cumBlockEx = this.studentManager.metrics.cumulativeExitedBlockedTime || 0;
        let activeBlock = 0;
        for (const st of (this.studentManager.students || [])) {
          activeBlock += (st.timeBlockedCongestion || 0) + (st.timeCourtesyWait || 0);
        }
        const totalBlockingTime = Number((cumBlockEx + activeBlock).toFixed(2));

        results[schemeId] = {
          schemeId,
          seed,
          duration: durationSeconds,
          arrivals: kpis.totalArrivals || 0,
          departures: kpis.totalDepartures || 0,
          throughput: parseFloat(kpis.throughput) || 0,
          avgFlowTime: parseFloat(kpis.avgTotalTime) || 0,
          avgWaitTime: parseFloat(kpis.avgWaitTime) || 0,
          avgQueueTime: parseFloat(kpis.avgQueueTime) || 0,
          avgBlockTime: parseFloat(kpis.avgBlockTime) || 0,
          avgDistance: parseFloat(kpis.avgWalkDistance) || 0,
          returnAreaConflicts: parseInt(kpis.returnAreaConflicts) || 0,
          handwashingAreaConflicts: parseInt(kpis.handwashingAreaConflicts) || 0,
          conflicts: parseInt(kpis.conflictEvents) || 0,
          maxQueue: parseInt(this.studentManager.metrics.maxQueueLength) || 0,
          avgActive: sampleCount > 0 ? Number((sumActive / sampleCount).toFixed(2)) : 0,
          maxActive,
          avgEntranceCount: sampleCount > 0 ? Number((sumEntrance / sampleCount).toFixed(2)) : 0,
          avgRecyclingCount: sampleCount > 0 ? Number((sumRecycling / sampleCount).toFixed(2)) : 0,
          maxEntranceCount: maxEntrance,
          maxRecyclingCount: maxRecycling,
          totalBlockingTime,
          deadlockEvents: this.studentManager.metrics.deadlockEvents || 0,
          navigationErrors: this.studentManager.metrics.stateBreakdown?.navigationError || 0
        };
      }
    } finally {
      Object.assign(CONFIG.currentParameters, originalParams);
      if (layoutManager) layoutManager.switchLayout(originalLayoutId, { silent: true });
      this.studentManager.initSimulation();
      this.isRunning = false;
      if (onProgress) onProgress(100, schemes.length, schemes.length, 'complete');
    }

    return {
      scenarioId,
      durationSeconds,
      baseSeed: seed,
      params: runParamsSnapshot,
      schemes: results,
      timeSeries,
      completedAt: new Date().toISOString(),
      dataSourceEn: 'Simulation Results Based on Field Observations',
      dataSourceZh: '以實地觀測數據為基礎的模擬結果'
    };
  }

  /**
   * Compute Mean, Standard Deviation, Min, Max for key metrics
   */
  computeStatistics(runs) {
    if (!runs || runs.length === 0) return {};

    const keys = [
      'arrivals', 'departures', 'throughput', 'avgTotalTime', 'avgWalkTime',
      'avgServiceTime', 'avgQueueTime', 'avgBlockTime', 'avgWaitTime',
      'avgDistance', 'conflicts', 'maxQueue'
    ];

    const stats = {};
    const n = runs.length;

    keys.forEach(k => {
      const vals = runs.map(r => r[k]);
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const sum = vals.reduce((a, b) => a + b, 0);
      const mean = sum / n;
      const variance = vals.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (n > 1 ? (n - 1) : 1);
      const stdDev = n > 1 ? Math.sqrt(variance) : 0;

      stats[k] = {
        sampleSize: n,
        mean: parseFloat(mean.toFixed(2)),
        stdDev: parseFloat(stdDev.toFixed(2)),
        min: parseFloat(min.toFixed(2)),
        max: parseFloat(max.toFixed(2))
      };
    });

    return stats;
  }

  /**
   * Export Batch Simulation Results to CSV with UTF-8 BOM
   */
  generateBatchCSV(batchData) {
    if (!batchData || !batchData.runs) return '';
    const BOM = '\ufeff';
    let csv = BOM;

    csv += 'NTUST Cafeteria Pedestrian Simulation - Batch Simulation Statistical Results\n';
    csv += '國立臺灣科技大學第一學生餐廳人流動線模擬 — 批次模擬統計彙整報告\n';
    csv += 'Academic Notice: Simulation Results Based on Estimated Parameters — Pending Field Observation\n\n';

    csv += `Batch Runs Count,${batchData.runsCount},Base Seed,${batchData.baseSeed},Duration Per Run,${batchData.durationSeconds}s,Date,${batchData.completedAt}\n\n`;

    // 1. Statistical Summary Table
    csv += '1. AGGREGATED STATISTICAL METRICS (統計指標彙整)\n';
    csv += 'Metric (指標名稱),Sample Size (N),Mean (平均值 μ),Std Dev (標準差 σ),Min (最小值),Max (最大值)\n';

    const labels = {
      arrivals: 'Total Arrivals (進入人次)',
      departures: 'Total Departures (離場人次)',
      throughput: 'Throughput (人/分鐘)',
      avgTotalTime: 'Average Total Time (秒)',
      avgWalkTime: 'Average Walking Time (秒)',
      avgServiceTime: 'Average Service Time (秒)',
      avgQueueTime: 'Average Queueing Time (秒)',
      avgBlockTime: 'Average Blocking Time (秒)',
      avgWaitTime: 'Average Waiting Time (秒)',
      avgDistance: 'Average Walking Distance (公尺)',
      conflicts: 'Cross-Traffic Conflicts (次數)',
      maxQueue: 'Maximum Queue Length (人)'
    };

    Object.keys(batchData.statistics).forEach(k => {
      const s = batchData.statistics[k];
      csv += `"${labels[k] || k}",${s.sampleSize},${s.mean},${s.stdDev},${s.min},${s.max}\n`;
    });

    // 2. Individual Runs Table
    csv += '\n2. INDIVIDUAL RUN RAW DATA (各次模擬原始數據)\n';
    csv += 'Run #,Seed,Arrivals,Departures,Active Remaining,External Queue,Throughput (/min),Avg Total (s),Avg Walk (s),Avg Service (s),Avg Queue (s),Avg Block (s),Avg Wait (s),Max Wait (s),Avg Dist (m),Conflicts,Max Queue\n';

    batchData.runs.forEach(r => {
      csv += `${r.runIndex},${r.seed},${r.arrivals},${r.departures},${r.activeRemaining},${r.externalQueue},${r.throughput},${r.avgTotalTime},${r.avgWalkTime},${r.avgServiceTime},${r.avgQueueTime},${r.avgBlockTime},${r.avgWaitTime},${r.maxWaitTime},${r.avgDistance},${r.conflicts},${r.maxQueue}\n`;
    });

    return csv;
  }
}
