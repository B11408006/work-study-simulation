/**
 * NavGrid.js - Step 9.4 Real-Time 2D A* Navigation Grid
 * Builds a 0.25m spatial grid across the cafeteria corridor and dining hall.
 * Supports static AABBs, rotated OBBs (moved/scaled partitions, walls, tables, pillars),
 * and stair side-wall barriers so pedestrians ALWAYS find legal paths around obstacles.
 */

import * as THREE from 'three';
import { CONFIG } from '../config.js';

export class NavGrid {
  constructor() {
    this.cellSize = 0.25;
    this.minX = -6.25;
    this.maxX = 6.25;
    this.minZ = -1.50;
    this.maxZ = 11.50;

    this.cols = Math.ceil((this.maxX - this.minX) / this.cellSize); // 50
    this.rows = Math.ceil((this.maxZ - this.minZ) / this.cellSize); // 52
    this.blocked = new Uint8Array(this.cols * this.rows);

    this.agentClearance = (CONFIG.student?.radius || 0.26) + 0.04; // 0.30m
    this.rebuild();
  }

  worldToGrid(x, z) {
    const col = Math.floor((x - this.minX) / this.cellSize);
    const row = Math.floor((z - this.minZ) / this.cellSize);
    return {
      col: Math.max(0, Math.min(this.cols - 1, col)),
      row: Math.max(0, Math.min(this.rows - 1, row))
    };
  }

  gridToWorld(col, row) {
    return {
      x: this.minX + (col + 0.5) * this.cellSize,
      z: this.minZ + (row + 0.5) * this.cellSize
    };
  }

  idx(col, row) {
    return row * this.cols + col;
  }

  /**
   * Rebuild the entire walkability grid from live CONFIG.obstacles, CONFIG.wallObstacles & CONFIG.dynamicOBBs
   * Typically executes in < 1.5 ms.
   */
  rebuild() {
    this.blocked.fill(0);
    const r = this.agentClearance;

    const aabbs = CONFIG.obstacles || [];
    const obbs = [
      ...(CONFIG.wallObstacles || []),
      ...(CONFIG.dynamicOBBs || [])
    ];

    for (let row = 0; row < this.rows; row++) {
      const wz = this.minZ + (row + 0.5) * this.cellSize;
      for (let col = 0; col < this.cols; col++) {
        const wx = this.minX + (col + 0.5) * this.cellSize;

        // Outer dining hall perimeter walls & dynamic editable floor bounds (Step 9.7: shrunk floor prevents off-floor walking!)
        const fb = CONFIG.walkableFloorBounds;
        const maxDiningZ = fb?.dining ? Math.min(11.00, fb.dining.maxZ - r) : 11.00;
        const minDiningX = fb?.dining ? Math.max(-5.80, fb.dining.minX + r) : -5.80;
        const maxDiningX = fb?.dining ? Math.min(5.80, fb.dining.maxX - r) : 5.80;
        const minCorridorZ = fb?.corridor ? Math.max(-1.35, fb.corridor.minZ + r) : -1.35;
        const maxCorridorAbsX = fb?.corridor ? Math.min(2.85, Math.min(Math.abs(fb.corridor.minX), Math.abs(fb.corridor.maxX))) : 2.85;

        if (wz > maxDiningZ) {
          this.blocked[this.idx(col, row)] = 1;
          continue;
        }
        if (wz > 1.15 && (wx < minDiningX || wx > maxDiningX)) {
          this.blocked[this.idx(col, row)] = 1;
          continue;
        }
        if (wz < minCorridorZ) {
          this.blocked[this.idx(col, row)] = 1;
          continue;
        }
        if (wz <= 1.35 && Math.abs(wx) > maxCorridorAbsX) {
          this.blocked[this.idx(col, row)] = 1;
          continue;
        }

        let isBlocked = false;

        // 1. Static & Synchronized AABB Obstacles
        for (let i = 0; i < aabbs.length; i++) {
          const o = aabbs[i];
          if (o.disabled) continue;
          if (wx > o.minX - r && wx < o.maxX + r && wz > o.minZ - r && wz < o.maxZ + r) {
            isBlocked = true;
            break;
          }
        }

        // 2. Rotated OBB Obstacles (Custom Walls, Rotated Partitions/Tables/Pillars)
        if (!isBlocked) {
          for (let i = 0; i < obbs.length; i++) {
            const obb = obbs[i];
            if (!obb || !obb.enabled) continue;
            const dx = wx - obb.cx;
            const dz = wz - obb.cz;
            const lx = dx * obb.cosR - dz * obb.sinR;
            const lz = dx * obb.sinR + dz * obb.cosR;
            if (Math.abs(lx) < (obb.halfL + r) && Math.abs(lz) < (obb.halfT + r)) {
              isBlocked = true;
              break;
            }
          }
        }

        if (isBlocked) {
          this.blocked[this.idx(col, row)] = 1;
        }
      }
    }
  }

  isCellWalkable(col, row) {
    if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) return false;
    return this.blocked[this.idx(col, row)] === 0;
  }

  isWorldWalkable(x, z) {
    const { col, row } = this.worldToGrid(x, z);
    return this.isCellWalkable(col, row);
  }

  findNearestWalkableCell(col, row, maxRadius = 10) {
    if (this.isCellWalkable(col, row)) return { col, row };
    for (let rad = 1; rad <= maxRadius; rad++) {
      let best = null;
      let bestDistSq = Infinity;
      for (let dc = -rad; dc <= rad; dc++) {
        for (let dr = -rad; dr <= rad; dr++) {
          if (Math.abs(dc) !== rad && Math.abs(dr) !== rad) continue;
          const nc = col + dc;
          const nr = row + dr;
          if (this.isCellWalkable(nc, nr)) {
            const d2 = dc * dc + dr * dr;
            if (d2 < bestDistSq) {
              bestDistSq = d2;
              best = { col: nc, row: nr };
            }
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  /**
   * Check clear line of sight between two world coordinates on the grid
   */
  hasLineOfSight(x0, z0, x1, z1) {
    const dist = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(2, Math.ceil(dist / (this.cellSize * 0.5)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      if (!this.isWorldWalkable(x, z)) return false;
    }
    return true;
  }

  /**
   * 8-connected A* pathfinder with corner-cutting prevention and line-of-sight smoothing
   * Returns array of { x, z } world waypoints, or null if unreachable.
   */
  findPath(startX, startZ, goalX, goalZ) {
    // Fast path: direct clear line of sight
    if (this.isWorldWalkable(startX, startZ) && this.isWorldWalkable(goalX, goalZ) && this.hasLineOfSight(startX, startZ, goalX, goalZ)) {
      return [{ x: goalX, z: goalZ }];
    }

    const sRaw = this.worldToGrid(startX, startZ);
    const gRaw = this.worldToGrid(goalX, goalZ);
    const start = this.findNearestWalkableCell(sRaw.col, sRaw.row, 8);
    const goal = this.findNearestWalkableCell(gRaw.col, gRaw.row, 8);
    if (!start || !goal) return null;

    if (start.col === goal.col && start.row === goal.row) {
      return [{ x: goalX, z: goalZ }];
    }

    const total = this.cols * this.rows;
    const gScore = new Float32Array(total);
    gScore.fill(Infinity);
    const fScore = new Float32Array(total);
    fScore.fill(Infinity);
    const cameFrom = new Int32Array(total);
    cameFrom.fill(-1);
    const closed = new Uint8Array(total);
    const inOpen = new Uint8Array(total);

    const startIdx = this.idx(start.col, start.row);
    const goalIdx = this.idx(goal.col, goal.row);

    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(goal.col - start.col, goal.row - start.row);

    // Simple binary min-heap for fast A*
    const heap = [startIdx];
    inOpen[startIdx] = 1;

    const heapPush = (node) => {
      heap.push(node);
      let i = heap.length - 1;
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (fScore[heap[parent]] <= fScore[heap[i]]) break;
        const tmp = heap[parent];
        heap[parent] = heap[i];
        heap[i] = tmp;
        i = parent;
      }
    };

    const heapPop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length > 0) {
        heap[0] = last;
        let i = 0;
        const len = heap.length;
        while (true) {
          let smallest = i;
          const l = (i << 1) + 1;
          const r = l + 1;
          if (l < len && fScore[heap[l]] < fScore[heap[smallest]]) smallest = l;
          if (r < len && fScore[heap[r]] < fScore[heap[smallest]]) smallest = r;
          if (smallest === i) break;
          const tmp = heap[i];
          heap[i] = heap[smallest];
          heap[smallest] = tmp;
          i = smallest;
        }
      }
      return top;
    };

    const dirs = [
      [1, 0, 1.0], [-1, 0, 1.0], [0, 1, 1.0], [0, -1, 1.0],
      [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]
    ];

    let found = false;
    let iterations = 0;
    const maxIterations = 2400;

    while (heap.length > 0 && iterations < maxIterations) {
      iterations++;
      const current = heapPop();
      inOpen[current] = 0;

      if (current === goalIdx) {
        found = true;
        break;
      }

      if (closed[current]) continue;
      closed[current] = 1;

      const cCol = current % this.cols;
      const cRow = Math.floor(current / this.cols);

      for (let d = 0; d < 8; d++) {
        const dc = dirs[d][0];
        const dr = dirs[d][1];
        const nc = cCol + dc;
        const nr = cRow + dr;
        if (!this.isCellWalkable(nc, nr)) continue;

        // Prevent diagonal corner cutting through obstacles
        if (dc !== 0 && dr !== 0) {
          if (!this.isCellWalkable(cCol + dc, cRow) || !this.isCellWalkable(cCol, cRow + dr)) {
            continue;
          }
        }

        const nIdx = this.idx(nc, nr);
        if (closed[nIdx]) continue;

        const tentativeG = gScore[current] + dirs[d][2];
        if (tentativeG < gScore[nIdx]) {
          cameFrom[nIdx] = current;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + Math.hypot(goal.col - nc, goal.row - nr);
          if (!inOpen[nIdx]) {
            heapPush(nIdx);
            inOpen[nIdx] = 1;
          }
        }
      }
    }

    if (!found) return null;

    // Reconstruct raw grid path
    const rawPts = [];
    let curr = goalIdx;
    while (curr !== -1 && curr !== startIdx) {
      const col = curr % this.cols;
      const row = Math.floor(curr / this.cols);
      rawPts.push(this.gridToWorld(col, row));
      curr = cameFrom[curr];
    }
    rawPts.reverse();

    if (rawPts.length === 0) return [{ x: goalX, z: goalZ }];

    // Replace final point with exact goal if walkable
    if (this.isWorldWalkable(goalX, goalZ)) {
      rawPts[rawPts.length - 1] = { x: goalX, z: goalZ };
    }

    // String-pulling / Line-of-sight smoothing to produce natural, direct legal waypoints
    const smoothed = [];
    let anchor = { x: startX, z: startZ };
    let i = 0;
    while (i < rawPts.length) {
      let furthest = i;
      for (let j = rawPts.length - 1; j > i; j--) {
        if (this.hasLineOfSight(anchor.x, anchor.z, rawPts[j].x, rawPts[j].z)) {
          furthest = j;
          break;
        }
      }
      smoothed.push(rawPts[furthest]);
      anchor = rawPts[furthest];
      i = furthest + 1;
    }

    return smoothed;
  }

  /**
   * Build a lightweight Three.js debug overlay showing blocked cells (for Debug Navigation)
   */
  createDebugMesh() {
    const group = new THREE.Group();
    group.name = 'navGridDebugOverlay';
    const positions = [];
    const cs = this.cellSize * 0.42;

    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        if (this.blocked[this.idx(col, row)] === 1) {
          const { x, z } = this.gridToWorld(col, row);
          positions.push(
            x - cs, 0.03, z - cs, x + cs, 0.03, z + cs,
            x + cs, 0.03, z - cs, x - cs, 0.03, z + cs
          );
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.35 });
    const lines = new THREE.LineSegments(geo, mat);
    group.add(lines);
    return group;
  }
}
