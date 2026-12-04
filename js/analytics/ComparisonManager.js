/**
 * ComparisonManager.js - Before vs. After Simulation Run Comparison Engine
 * Step 7: Dual-run quantitative diff, improvement percentages, consistency checks & CSV exporter
 */

export class ComparisonManager {
  constructor(metricsCollector, layoutManager) {
    this.metrics = metricsCollector;
    this.layoutManager = layoutManager;
  }

  /**
   * Compare two simulation run records (Run A = Baseline / Before, Run B = Alternative / After)
   */
  compareRuns(runBefore, runAfter) {
    if (!runBefore || !runAfter) {
      return null;
    }

    // Consistency Warnings Check
    const warnings = [];
    if (runBefore.scenario !== runAfter.scenario) {
      warnings.push(`Scenario Mismatch: Run 1 used "${runBefore.scenario}" while Run 2 used "${runAfter.scenario}".`);
    }
    if (runBefore.randomSeed !== runAfter.randomSeed) {
      warnings.push(`Random Seed Mismatch: Run 1 seed (${runBefore.randomSeed}) differs from Run 2 seed (${runAfter.randomSeed}). Paired seeds are recommended for rigorous Work Study comparison.`);
    }
    if (Math.abs((runBefore.simDuration || 0) - (runAfter.simDuration || 0)) > 5) {
      warnings.push(`Duration Mismatch: Run 1 ran for ${runBefore.simDuration}s while Run 2 ran for ${runAfter.simDuration}s.`);
    }

    // Metric definition list
    // isHigherBetter: true for throughput, completion rate; false for times, delays, conflicts, distances
    const metricDefs = [
      { key: 'avgTotalTime', label: 'Average Total Time (平均總停留時間)', unit: 's', isHigherBetter: false },
      { key: 'avgWalkTime', label: 'Average Walking Time (平均行走時間)', unit: 's', isHigherBetter: false },
      { key: 'avgWaitTime', label: 'Average Waiting Time (平均等待時間)', unit: 's', isHigherBetter: false },
      { key: 'avgQueueTime', label: 'Average Queueing Time (平均排隊時間)', unit: 's', isHigherBetter: false },
      { key: 'avgBlockTime', label: 'Average Blocking Time (平均受阻時間)', unit: 's', isHigherBetter: false },
      { key: 'avgWalkDistance', label: 'Average Walking Distance (平均行走距離)', unit: 'm', isHigherBetter: false },
      { key: 'maxQueueLength', label: 'Maximum Queue Length (最高排隊人次)', unit: 'persons', isHigherBetter: false },
      { key: 'conflictEvents', label: 'Conflict Events (動線交會衝突次數)', unit: 'events', isHigherBetter: false },
      { key: 'throughput', label: 'Throughput (離場輸送量)', unit: '/min', isHigherBetter: true },
      { key: 'completionRate', label: 'Completion Rate (動線完成率)', unit: '%', isHigherBetter: true },
      { key: 'externalQueue', label: 'External Queue (場外緩衝人數)', unit: 'persons', isHigherBetter: false }
    ];

    const results = metricDefs.map(def => {
      const valBefore = parseFloat(runBefore[def.key] ?? (runBefore.kpi ? runBefore.kpi[def.key] : 0)) || 0;
      const valAfter = parseFloat(runAfter[def.key] ?? (runAfter.kpi ? runAfter.kpi[def.key] : 0)) || 0;
      const diff = valAfter - valBefore;

      let impPercent = 'N/A';
      let impNum = 0;
      if (Math.abs(valBefore) > 0.0001) {
        if (def.isHigherBetter) {
          impNum = ((valAfter - valBefore) / valBefore) * 100;
        } else {
          impNum = ((valBefore - valAfter) / valBefore) * 100;
        }
        impPercent = (impNum >= 0 ? '+' : '') + impNum.toFixed(1) + '%';
      }

      // Is the change beneficial according to Work Study principles?
      const isPositiveImprovement = impNum > 0.05;
      const isNegativeRegression = impNum < -0.05;

      return {
        key: def.key,
        label: def.label,
        unit: def.unit,
        before: valBefore,
        after: valAfter,
        absDiff: diff,
        improvementPercent: impPercent,
        improvementNum: impNum,
        isPositiveImprovement,
        isNegativeRegression,
        isHigherBetter: def.isHigherBetter
      };
    });

    return {
      runBefore,
      runAfter,
      warnings,
      metrics: results,
      generatedAt: new Date().toISOString()
    };
  }

  /**
   * Export Comparison Results to CSV with UTF-8 BOM
   */
  generateComparisonCSV(comparisonData) {
    if (!comparisonData) return '';
    const BOM = '\ufeff';
    let csv = BOM;

    csv += 'NTUST Cafeteria Pedestrian Flow Simulation - Before vs. After Optimization Comparison\n';
    csv += '國立臺灣科技大學第一學生餐廳人流動線模擬 — 改善前後量化比較分析報告\n';
    csv += 'Academic Notice: Simulation Results Based on Estimated Parameters — Pending Field Observation\n\n';

    csv += `Baseline Run (Before),${comparisonData.runBefore.runId || 'Run 1'},Scenario: ${comparisonData.runBefore.scenario},Seed: ${comparisonData.runBefore.randomSeed}\n`;
    csv += `Comparison Run (After),${comparisonData.runAfter.runId || 'Run 2'},Scenario: ${comparisonData.runAfter.scenario},Seed: ${comparisonData.runAfter.randomSeed}\n\n`;

    if (comparisonData.warnings && comparisonData.warnings.length > 0) {
      csv += 'Inconsistency Warnings:\n';
      comparisonData.warnings.forEach(w => {
        csv += `"- ${w.replace(/"/g, '""')}"\n`;
      });
      csv += '\n';
    }

    csv += 'Performance Metric,Before Value,After Value,Absolute Difference,Improvement Percentage (%),Evaluation\n';
    comparisonData.metrics.forEach(m => {
      const evalText = m.isPositiveImprovement ? 'Improved (改善)' : (m.isNegativeRegression ? 'Regressed (退步)' : 'Neutral (持平)');
      csv += `"${m.label}",${m.before.toFixed(2)},${m.after.toFixed(2)},${m.absDiff.toFixed(2)},"${m.improvementPercent}","${evalText}"\n`;
    });

    return csv;
  }
}
