/**
 * FieldObservationManager.js - Empirical Field Observation & Parameter Provenance Manager
 * Step 7: Academic data source tagging (Estimated, Observed, Calculated, Experimental) & JSON Exporter
 * 
 * Integrity Constraint:
 * Uncalibrated parameters MUST remain tagged as "Estimated". No automatic tagging as "Observed" is allowed.
 */

import { CONFIG } from '../config.js';

export class FieldObservationManager {
  constructor() {
    this.STORAGE_KEY = 'ntust_field_observation_meta_v910';
    this.LEGACY_STORAGE_KEY = 'ntust_field_observation_meta_v99';

    // Step 9.5/9.7/9.10: Pre-loaded Group 6 Actual Field Measurements (Strictly separate from adjustable simulation parameters)
    this.fieldMeasurements = JSON.parse(JSON.stringify(CONFIG.group6FieldObservations));

    // Step 9.10:
    // - 4 traffic/occupancy parameters: Sample Size = 5 Days (5天) — preserved unchanged!
    // - 8 student time-study items: Completed 20-participant field study (Sample Size = 20 Participants / 20人;
    //   "Planned" label removed; preserves original A/B records and exact validObservations count without fabricating 18 records!)
    const sOff = CONFIG.scenarios?.offPeak || { initialOccupancy: 0.30, inflowLeft: 6, inflowRight: 6, outflowDining: 8 };
    const sPeak = CONFIG.scenarios?.peak1210 || { initialOccupancy: 0.85, inflowLeft: 24, inflowRight: 24, outflowDining: 30 };

    this.metadata = {
      // 1. Pedestrian Inflows & Seat Occupancy (Confirmed 5-Day Field Observations by Group 6 — Sample Size stays 5 Days!)
      initialOccupancy: {
        id: 'initialOccupancy',
        name: '初始座位占用率 (Initial Seat Occupancy)',
        zhName: '初始座位占用率',
        enName: 'Initial Seat Occupancy',
        unit: '% (座位數/56)',
        tag: 'Field Observations',
        zhCategory: '小組實地觀測數據',
        sourceTag: 'Observed',
        dataSourceGroup: '第六組實地觀測 (Group 6 Field Observations)',
        zhSource: '第六組實地觀測',
        enSource: 'Group 6 Field Observations',
        date: 'Observed · 第六組實地觀測 (Group 6 Field Observations)',
        sampleSize: 5,
        validObservations: 5,
        sampleUnit: 'days',
        zhNotes: '本數據由第六組經過5天實地觀測取得。',
        enNotes: 'Data collected through five days of field observations by Group 6.',
        notes: '本數據由第六組經過5天實地觀測取得。 (Data collected through five days of field observations by Group 6.)'
      },
      inflowLeft: {
        id: 'inflowLeft',
        name: '左側樓梯進入量 (Left Stair Inflow)',
        zhName: '左側樓梯進入量',
        enName: 'Left Stair Inflow',
        unit: 'persons/min',
        tag: 'Field Observations',
        zhCategory: '小組實地觀測數據',
        sourceTag: 'Observed',
        dataSourceGroup: '第六組實地觀測 (Group 6 Field Observations)',
        zhSource: '第六組實地觀測',
        enSource: 'Group 6 Field Observations',
        date: 'Observed · 第六組實地觀測 (Group 6 Field Observations)',
        sampleSize: 5,
        validObservations: 5,
        sampleUnit: 'days',
        zhNotes: '本數據由第六組經過5天實地觀測取得。',
        enNotes: 'Data collected through five days of field observations by Group 6.',
        notes: '本數據由第六組經過5天實地觀測取得。 (Data collected through five days of field observations by Group 6.)'
      },
      inflowRight: {
        id: 'inflowRight',
        name: '右側樓梯進入量 (Right Stair Inflow)',
        zhName: '右側樓梯進入量',
        enName: 'Right Stair Inflow',
        unit: 'persons/min',
        tag: 'Field Observations',
        zhCategory: '小組實地觀測數據',
        sourceTag: 'Observed',
        dataSourceGroup: '第六組實地觀測 (Group 6 Field Observations)',
        zhSource: '第六組實地觀測',
        enSource: 'Group 6 Field Observations',
        date: 'Observed · 第六組實地觀測 (Group 6 Field Observations)',
        sampleSize: 5,
        validObservations: 5,
        sampleUnit: 'days',
        zhNotes: '本數據由第六組經過5天實地觀測取得。',
        enNotes: 'Data collected through five days of field observations by Group 6.',
        notes: '本數據由第六組經過5天實地觀測取得。 (Data collected through five days of field observations by Group 6.)'
      },
      outflowDining: {
        id: 'outflowDining',
        name: '用餐完畢流出量 (Dining Area Outflow)',
        zhName: '用餐完畢流出量',
        enName: 'Dining Area Outflow',
        unit: 'persons/min',
        tag: 'Field Observations',
        zhCategory: '小組實地觀測數據',
        sourceTag: 'Observed',
        dataSourceGroup: '第六組實地觀測 (Group 6 Field Observations)',
        zhSource: '第六組實地觀測',
        enSource: 'Group 6 Field Observations',
        date: 'Observed · 第六組實地觀測 (Group 6 Field Observations)',
        sampleSize: 5,
        validObservations: 5,
        sampleUnit: 'days',
        zhNotes: '本數據由第六組經過5天實地觀測取得。',
        enNotes: 'Data collected through five days of field observations by Group 6.',
        notes: '本數據由第六組經過5天實地觀測取得。 (Data collected through five days of field observations by Group 6.)'
      },

      // 2. Walking Calibration References (Field Observations — 20 Participants completed; original A/B records preserved!)
      obsSeatToDoor: {
        id: 'obsSeatToDoor',
        name: '離開座位至抵達餐廳門口 (Leave Seat to Entrance)',
        zhName: '離開座位至抵達餐廳門口',
        enName: 'Leave Seat to Entrance',
        unit: 's',
        obsA: 25.72,
        obsB: 19.76,
        recordedMean: 22.74,
        tag: 'Field Observations',
        zhCategory: '小組實地觀測數據',
        sourceTag: 'Observed',
        dataSourceGroup: '第六組實地觀測數據 (Group 6 Field Observations)',
        zhSource: '第六組實地觀測數據',
        enSource: 'Group 6 Field Observations',
        date: 'Observed · 第六組實地觀測數據 (Group 6 Field Observations)',
        sampleSize: 20,
        validObservations: 2,
        sampleUnit: 'participants',
        zhNotes: '整體研究樣本數 20 人；目前已登錄細項觀測 2 筆（Obs A = 25.72s, Obs B = 19.76s；平均值 22.74s 為已登錄 2 筆之平均，非 20 人逐筆平均）。',
        enNotes: 'Study sample size: 20 participants; 2 detailed records currently entered (Obs A = 25.72s, Obs B = 19.76s; mean 22.74s reflects the 2 entered records).',
        notes: '整體樣本數 20 人；目前已登錄有效觀測 2 筆（Obs A = 25.72s, Obs B = 19.76s，已登錄平均 = 22.74s；未虛構其餘 18 筆）。'
      },
      obsDoorToRecycle: {
        id: 'obsDoorToRecycle',
        name: '餐廳門口至回收區 (Entrance to Recycling Area)',
        zhName: '餐廳門口至回收區',
        enName: 'Entrance to Recycling Area',
        unit: 's',
        obsA: 4.72,
        obsB: 11.24,
        recordedMean: 7.98,
        tag: 'Field Observations',
        zhCategory: '小組實地觀測數據',
        sourceTag: 'Observed',
        dataSourceGroup: '第六組實地觀測數據 (Group 6 Field Observations)',
        zhSource: '第六組實地觀測數據',
        enSource: 'Group 6 Field Observations',
        date: 'Observed · 第六組實地觀測數據 (Group 6 Field Observations)',
        sampleSize: 20,
        validObservations: 2,
        sampleUnit: 'participants',
        zhNotes: '整體研究樣本數 20 人；目前已登錄細項觀測 2 筆（Obs A = 4.72s, Obs B = 11.24s；平均值 7.98s 為已登錄 2 筆之平均，非 20 人逐筆平均）。',
        enNotes: 'Study sample size: 20 participants; 2 detailed records currently entered (Obs A = 4.72s, Obs B = 11.24s; mean 7.98s reflects the 2 entered records).',
        notes: '整體樣本數 20 人；目前已登錄有效觀測 2 筆（Obs A = 4.72s, Obs B = 11.24s，已登錄平均 = 7.98s；未虛構其餘 18 筆）。'
      },
      obsStairAscend: {
        id: 'obsStairAscend',
        name: '樓梯底端走向頂端 (Stair Bottom to Top)',
        zhName: '樓梯底端走向頂端',
        enName: 'Stair Bottom to Top',
        unit: 's',
        obsA: 11.23,
        obsB: 20.19,
        recordedMean: 15.71,
        tag: 'Field Observations',
        zhCategory: '小組實地觀測數據',
        sourceTag: 'Observed',
        dataSourceGroup: '第六組實地觀測數據 (Group 6 Field Observations)',
        zhSource: '第六組實地觀測數據',
        enSource: 'Group 6 Field Observations',
        date: 'Observed · 第六組實地觀測數據 (Group 6 Field Observations)',
        sampleSize: 20,
        validObservations: 2,
        sampleUnit: 'participants',
        zhNotes: '整體研究樣本數 20 人；目前已登錄細項觀測 2 筆（Obs A = 11.23s, Obs B = 20.19s；平均值 15.71s 為已登錄 2 筆之平均，非 20 人逐筆平均）。',
        enNotes: 'Study sample size: 20 participants; 2 detailed records currently entered (Obs A = 11.23s, Obs B = 20.19s; mean 15.71s reflects the 2 entered records).',
        notes: '整體樣本數 20 人；目前已登錄有效觀測 2 筆（Obs A = 11.23s, Obs B = 20.19s，已登錄平均 = 15.71s；未虛構其餘 18 筆）。'
      },

      // 3. Base Operation Times (Field Observations — 20 Participants completed; original A/B records preserved!)
      srvSorting: {
        id: 'srvSorting',
        name: '開始分類至完成 (Waste Sorting #4/#5/#6)',
        zhName: '開始分類至完成（垃圾與資源回收）',
        enName: 'Waste Sorting (#4/#5/#6)',
        unit: 's',
        obsA: 7.95,
        obsB: 7.18,
        recordedMean: 7.565,
        tag: 'Field Observations',
        zhCategory: '小組實地觀測數據',
        sourceTag: 'Observed',
        dataSourceGroup: '第六組實地觀測數據 (Group 6 Field Observations)',
        zhSource: '第六組實地觀測數據',
        enSource: 'Group 6 Field Observations',
        date: 'Observed · 第六組實地觀測數據 (Group 6 Field Observations)',
        sampleSize: 20,
        validObservations: 2,
        sampleUnit: 'participants',
        zhNotes: '整體研究樣本數 20 人；目前已登錄有效觀測 2 筆（Obs A = 7.95s, Obs B = 7.18s；平均值 7.565s 係依已登錄 2 筆計算，未區分純操作與排隊等待）。',
        enNotes: 'Study sample size: 20 participants; 2 valid records currently entered (Obs A = 7.95s, Obs B = 7.18s; mean 7.565s reflects the 2 entered records).',
        notes: '整體樣本數 20 人；目前已登錄有效觀測 2 筆（Obs A = 7.95s, Obs B = 7.18s，已登錄平均 = 7.565s；未虛構其餘 18 筆）。'
      },
      srvFoodWaste: {
        id: 'srvFoodWaste',
        name: '開始倒廚餘至完成 (Food Waste #7)',
        zhName: '開始倒廚餘至完成',
        enName: 'Food Waste Disposal (#7)',
        unit: 's',
        obsA: 5.90,
        obsB: 7.77,
        recordedMean: 6.835,
        tag: 'Field Observations',
        zhCategory: '小組實地觀測數據',
        sourceTag: 'Observed',
        dataSourceGroup: '第六組實地觀測數據 (Group 6 Field Observations)',
        zhSource: '第六組實地觀測數據',
        enSource: 'Group 6 Field Observations',
        date: 'Observed · 第六組實地觀測數據 (Group 6 Field Observations)',
        sampleSize: 20,
        validObservations: 2,
        sampleUnit: 'participants',
        zhNotes: '整體研究樣本數 20 人；目前已登錄有效觀測 2 筆（Obs A = 5.90s, Obs B = 7.77s；平均值 6.835s 係依已登錄 2 筆計算，未區分純操作與排隊等待）。',
        enNotes: 'Study sample size: 20 participants; 2 valid records currently entered (Obs A = 5.90s, Obs B = 7.77s; mean 6.835s reflects the 2 entered records).',
        notes: '整體樣本數 20 人；目前已登錄有效觀測 2 筆（Obs A = 5.90s, Obs B = 7.77s，已登錄平均 = 6.835s；未虛構其餘 18 筆）。'
      },
      srvTablewareBowl: {
        id: 'srvTablewareBowl',
        name: '放餐具（筷子、湯匙、碗）',
        zhName: '放餐具（筷子、湯匙、碗）',
        enName: 'Return Tableware (Chopsticks, Spoon, Bowl)',
        unit: 's',
        obsA: 5.27,
        obsB: null,
        recordedMean: 5.27,
        tag: 'Field Observations',
        zhCategory: '小組實地觀測數據',
        sourceTag: 'Observed',
        dataSourceGroup: '第六組實地觀測數據 (Group 6 Field Observations)',
        zhSource: '第六組實地觀測數據',
        enSource: 'Group 6 Field Observations',
        date: 'Observed · 第六組實地觀測數據 (Group 6 Field Observations)',
        sampleSize: 20,
        validObservations: 1,
        sampleUnit: 'participants',
        zhNotes: '整體研究樣本數 20 人；目前已登錄有效觀測 1 筆（Obs A = 5.27s, Obs B = N/A；N/A 不納入分母，平均值 5.27s 為已登錄有效筆數之平均）。',
        enNotes: 'Study sample size: 20 participants; 1 valid record entered (Obs A = 5.27s, Obs B = N/A; N/A excluded from denominator).',
        notes: '整體樣本數 20 人；目前已登錄有效觀測 1 筆（Obs A = 5.27s, Obs B = N/A；N/A 不納入分母，未虛構其餘紀錄）。'
      },
      srvTablewareTray: {
        id: 'srvTablewareTray',
        name: '放餐具（筷子、湯匙、餐盤）',
        zhName: '放餐具（筷子、湯匙、餐盤）',
        enName: 'Return Tableware (Chopsticks, Spoon, Tray)',
        unit: 's',
        obsA: null,
        obsB: 11.68,
        recordedMean: 11.68,
        tag: 'Field Observations',
        zhCategory: '小組實地觀測數據',
        sourceTag: 'Observed',
        dataSourceGroup: '第六組實地觀測數據 (Group 6 Field Observations)',
        zhSource: '第六組實地觀測數據',
        enSource: 'Group 6 Field Observations',
        date: 'Observed · 第六組實地觀測數據 (Group 6 Field Observations)',
        sampleSize: 20,
        validObservations: 1,
        sampleUnit: 'participants',
        zhNotes: '整體研究樣本數 20 人；目前已登錄有效觀測 1 筆（Obs A = N/A, Obs B = 11.68s；N/A 不納入分母，平均值 11.68s 為已登錄有效筆數之平均）。',
        enNotes: 'Study sample size: 20 participants; 1 valid record entered (Obs A = N/A, Obs B = 11.68s; N/A excluded from denominator).',
        notes: '整體樣本數 20 人；目前已登錄有效觀測 1 筆（Obs A = N/A, Obs B = 11.68s；N/A 不納入分母，未虛構其餘紀錄）。'
      },
      srvSink: {
        id: 'srvSink',
        name: '開始洗手至完成 (Handwashing Sink)',
        zhName: '開始洗手至完成',
        enName: 'Handwashing at Sink',
        unit: 's',
        obsA: 8.36,
        obsB: 16.91,
        recordedMean: 12.635,
        tag: 'Field Observations',
        zhCategory: '小組實地觀測數據',
        sourceTag: 'Observed',
        dataSourceGroup: '第六組實地觀測數據 (Group 6 Field Observations)',
        zhSource: '第六組實地觀測數據',
        enSource: 'Group 6 Field Observations',
        date: 'Observed · 第六組實地觀測數據 (Group 6 Field Observations)',
        sampleSize: 20,
        validObservations: 2,
        sampleUnit: 'participants',
        zhNotes: '整體研究樣本數 20 人；目前已登錄有效觀測 2 筆（Obs A = 8.36s, Obs B = 16.91s；平均值 12.635s 係依已登錄 2 筆計算，未區分純操作與排隊等待）。',
        enNotes: 'Study sample size: 20 participants; 2 valid records currently entered (Obs A = 8.36s, Obs B = 16.91s; mean 12.635s reflects the 2 entered records).',
        notes: '整體樣本數 20 人；目前已登錄有效觀測 2 筆（Obs A = 8.36s, Obs B = 16.91s，已登錄平均 = 12.635s；未虛構其餘 18 筆）。'
      }
    };

    this.loadMetadata();
  }

  /**
   * Step 9.10 Item 1: Format Sample Size cleanly with completed 20人 / 20 Participants (NO "Planned" text!)
   * and 5天 / 5 Days for traffic/occupancy parameters, plus honest validObservations count when detailed records are partial.
   */
  formatSampleSize(meta, format = 'html') {
    const unit = meta?.sampleUnit || 'participants';
    const n = (meta?.sampleSize !== null && meta?.sampleSize !== undefined && Number(meta.sampleSize) > 0)
      ? Number(meta.sampleSize)
      : null;
    const validN = (meta?.validObservations !== null && meta?.validObservations !== undefined && Number(meta.validObservations) > 0)
      ? Number(meta.validObservations)
      : null;

    if (unit === 'days') {
      if (n !== null) {
        const enUnit = n === 1 ? 'Day' : 'Days';
        return format === 'html'
          ? `<span>${n}天</span><br><small style="color:#64748b; font-weight:500;">(${n} ${enUnit})</small>`
          : `${n}天 (${n} ${enUnit})`;
      }
      return format === 'html' ? '<span class="text-muted">N/A</span>' : 'N/A';
    }

    // Student-based observations ('participants': 20人 / 20 Participants — completed study, NO "Planned" wording!)
    if (n !== null) {
      const enUnit = n === 1 ? 'Participant' : 'Participants';
      const showValid = validN !== null && validN < n;
      if (format === 'html') {
        const base = `<span>${n}人</span><br><small style="color:#64748b; font-weight:500;">(${n} ${enUnit})</small>`;
        return showValid
          ? `${base}<br><small style="color:#0369a1; font-weight:500;">已登錄有效筆數：${validN} 筆</small>`
          : base;
      }
      return showValid
        ? `${n}人 (${n} ${enUnit}) [已登錄有效筆數: ${validN}]`
        : `${n}人 (${n} ${enUnit})`;
    }
    return format === 'html' ? '<span class="text-muted">N/A</span>' : 'N/A';
  }

  /**
   * Read live simulator values directly for every parameter row (never overwrites simulator rates!)
   * Step 9.8 Item 6: Clearly displays Off-Peak and Peak values separately + active live value!
   */
  getLiveParameterValueDisplay(paramId, format = 'text') {
    const sOff = CONFIG.scenarios?.offPeak || { initialOccupancy: 0.30, inflowLeft: 6, inflowRight: 6, outflowDining: 8 };
    const sPeak = CONFIG.scenarios?.peak1210 || { initialOccupancy: 0.85, inflowLeft: 24, inflowRight: 24, outflowDining: 30 };
    const cp = CONFIG.currentParameters || {};
    const fmt2 = (v) => (Math.round((v + 1e-9) * 100) / 100).toFixed(2);
    const isHtml = format === 'html';

    switch (paramId) {
      case 'initialOccupancy': {
        const cur = Math.round((cp.initialOccupancy ?? 0.85) * 100);
        const offPct = Math.round(sOff.initialOccupancy * 100);
        const peakPct = Math.round(sPeak.initialOccupancy * 100);
        return isHtml
          ? `<div><strong>目前 Active：</strong>${cur}% (${Math.round(56 * cur / 100)}/56)</div><div style="color:#0369a1;">離峰 Off-Peak：${offPct}% (${Math.round(56 * offPct / 100)}/56)</div><div style="color:#b45309;">12:10 尖峰 Peak：${peakPct}% (${Math.round(56 * peakPct / 100)}/56)</div>`
          : `目前 ${cur}% (${Math.round(56 * cur / 100)}/56)｜離峰 Off-Peak: ${offPct}%｜12:10 尖峰 Peak: ${peakPct}%`;
      }
      case 'inflowLeft': {
        const cur = cp.inflowLeft ?? sPeak.inflowLeft;
        return isHtml
          ? `<div><strong>目前 Active：</strong>${cur} 人/分</div><div style="color:#0369a1;">離峰 Off-Peak：${sOff.inflowLeft} 人/分</div><div style="color:#b45309;">12:10 尖峰 Peak：${sPeak.inflowLeft} 人/分</div>`
          : `目前 ${cur} 人/分｜離峰 Off-Peak: ${sOff.inflowLeft} 人/分｜12:10 尖峰 Peak: ${sPeak.inflowLeft} 人/分`;
      }
      case 'inflowRight': {
        const cur = cp.inflowRight ?? sPeak.inflowRight;
        return isHtml
          ? `<div><strong>目前 Active：</strong>${cur} 人/分</div><div style="color:#0369a1;">離峰 Off-Peak：${sOff.inflowRight} 人/分</div><div style="color:#b45309;">12:10 尖峰 Peak：${sPeak.inflowRight} 人/分</div>`
          : `目前 ${cur} 人/分｜離峰 Off-Peak: ${sOff.inflowRight} 人/分｜12:10 尖峰 Peak: ${sPeak.inflowRight} 人/分`;
      }
      case 'outflowDining': {
        const cur = cp.outflowDining ?? sPeak.outflowDining;
        return isHtml
          ? `<div><strong>目前 Active：</strong>${cur} 人/分</div><div style="color:#0369a1;">離峰 Off-Peak：${sOff.outflowDining} 人/分</div><div style="color:#b45309;">12:10 尖峰 Peak：${sPeak.outflowDining} 人/分</div>`
          : `目前 ${cur} 人/分｜離峰 Off-Peak: ${sOff.outflowDining} 人/分｜12:10 尖峰 Peak: ${sPeak.outflowDining} 人/分`;
      }
      case 'obsSeatToDoor': return '22.74 s (A: 25.72 / B: 19.76)';
      case 'obsDoorToRecycle': return '7.98 s (A: 4.72 / B: 11.24)';
      case 'obsStairAscend': return '15.71 s (A: 11.23 / B: 20.19)';
      case 'srvSorting': return `${fmt2(cp.serviceTimes?.trash?.mean ?? 7.565)} s (實測均 7.565s)`;
      case 'srvFoodWaste': return `${fmt2(cp.serviceTimes?.foodWaste?.mean ?? 6.835)} s (實測均 6.835s)`;
      case 'srvTablewareBowl': return `${fmt2(cp.serviceTimes?.tablewareBowlSet?.mean ?? 5.27)} s (Obs A)`;
      case 'srvTablewareTray': return `${fmt2(cp.serviceTimes?.tablewareTraySet?.mean ?? 11.68)} s (Obs B)`;
      case 'srvSink': return `${fmt2(cp.serviceTimes?.sink?.mean ?? 12.635)} s (實測均 12.635s)`;
      default: return '—';
    }
  }

  getFieldMeasurements() {
    return this.fieldMeasurements;
  }

  loadMetadata() {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        Object.keys(parsed).forEach(k => {
          if (this.metadata[k]) {
            this.metadata[k] = { ...this.metadata[k], ...parsed[k] };
          } else {
            this.metadata[k] = parsed[k];
          }
        });
      }
    } catch (e) {
      console.warn('Failed to load field observation metadata:', e);
    }
  }

  saveMetadata() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.metadata));
    } catch (e) {
      console.warn('Failed to save field observation metadata:', e);
    }
  }

  getParameterMeta(paramId) {
    return this.metadata[paramId] || {
      id: paramId,
      name: paramId,
      tag: 'Estimated',
      date: '',
      sampleSize: 0,
      notes: ''
    };
  }

  updateParameterMeta(paramId, updates) {
    if (!this.metadata[paramId]) {
      this.metadata[paramId] = { id: paramId, name: paramId, tag: 'Estimated', date: '', sampleSize: 0, notes: '' };
    }
    Object.assign(this.metadata[paramId], updates);
    this.saveMetadata();
    return this.metadata[paramId];
  }

  getAllMetadata() {
    return this.metadata;
  }

  exportJSON() {
    return JSON.stringify(this.metadata, null, 2);
  }

  importJSON(jsonStr) {
    const parsed = JSON.parse(jsonStr);
    Object.assign(this.metadata, parsed);
    this.saveMetadata();
    return this.metadata;
  }
}
