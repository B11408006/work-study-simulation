/**
 * DiningTableManager.js - Manages the interior dining hall, tables, benches, seats, and architectural elements
 * Realized based on NTUST 1st Cafeteria real-world photos:
 * - Natural oak tables with black steel frames
 * - Matching dual wooden benches (4 seats per table)
 * - Modern vertical wood slat partitions
 * - Clad structural columns / pillars
 * - Hexagonal blue & white acoustic hanging pendant lamps
 * - NTUST Cafeteria insignia emblem
 * - Interactive seating layout API (query, assign, vacate, add/remove, reposition)
 */

import * as THREE from 'three';
import { CONFIG } from '../config.js';

export class DiningTableManager {
  constructor(scene) {
    this.scene = scene;
    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'diningHallGroup';
    this.scene.add(this.rootGroup);

    this.tableGroups = {};
    this.pillarGroups = {};
    this.pillarLabels = {};
    this.benchLabels = {};
    this.wallLabels = {};
    this.perimeterWallMeshes = [];
    this.tables = [];
    this.seats = [];
    this.layerGroups = {
      floor: new THREE.Group(),
      pillars: new THREE.Group(),
      partitions: new THREE.Group(),
      tables: new THREE.Group(),
      ceiling: new THREE.Group(),
      decorations: new THREE.Group()
    };

    Object.values(this.layerGroups).forEach(g => this.rootGroup.add(g));

    this.createMaterials();
    this.init();
  }

  createMaterials() {
    // Light natural oak wood for tables and benches
    this.matOak = new THREE.MeshStandardMaterial({
      color: 0xd4b895,
      roughness: 0.55,
      metalness: 0.05
    });

    // Darker wood trim for table/bench edges
    this.matOakTrim = new THREE.MeshStandardMaterial({
      color: 0xbfa07d,
      roughness: 0.6
    });

    // Vertical wood slats
    this.matWoodSlat = new THREE.MeshStandardMaterial({
      color: 0xc8ad8d,
      roughness: 0.6
    });

    // Matte black steel frame
    this.matSteelLegs = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.7,
      roughness: 0.35
    });

    // Clad structural pillars
    this.matPillar = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.5
    });

    // Hexagonal acoustic lamp shell (Deep NTUST blue & clean white)
    this.matLampBlue = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.35,
      metalness: 0.1
    });

    this.matLampWhite = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.2
    });

    this.matLampGlow = new THREE.MeshBasicMaterial({
      color: 0xffedd5,
      transparent: true,
      opacity: 0.85
    });

    // Ceramic floor tile for dining hall
    this.matDiningFloor = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.7,
      metalness: 0.05
    });
  }

  init() {
    this.buildDiningFloor();
    this.buildPillars();
    this.buildPartitions();
    this.buildTablesAndSeats();
    // Step 9.2: Acoustic pendant lamps removed.
    // Step 9.3: NTUST hexagonal emblem temporarily removed from active scene
    // (buildInsignia() remains preserved in resource library for optional future use).
  }

  /**
   * Dining Hall Base Floor Extension (12.00m W x 10.00m D, Z: 1.20m to 11.20m, X: -6.00m to +6.00m)
   */
  buildDiningFloor() {
    this.editableArchitecture = {};
    const cfg = CONFIG.diningHall;
    const zStart = 1.20;
    const centerZ = zStart + cfg.depth / 2; // 6.20m

    // Step 9.7: Editable Dining Hall Floor Group
    const diningFloorGroup = new THREE.Group();
    diningFloorGroup.position.set(0, 0.001, centerZ);
    diningFloorGroup.userData = {
      objectId: 'floor-dining',
      baseDims: { length: cfg.width, width: cfg.depth, height: 0.02 }
    };

    const floorGeo = new THREE.PlaneGeometry(cfg.width, cfg.depth);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMesh = new THREE.Mesh(floorGeo, this.matDiningFloor);
    floorMesh.receiveShadow = true;
    diningFloorGroup.add(floorMesh);

    // Main Central Walkway Carpet Guide (1.50m net width aligning with entrance doors)
    const aisleW = cfg.mainAisleWidth || 1.50;
    const aisleGeo = new THREE.PlaneGeometry(aisleW, cfg.depth);
    aisleGeo.rotateX(-Math.PI / 2);
    const aisleMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.20,
      roughness: 0.8
    });
    const aisleMesh = new THREE.Mesh(aisleGeo, aisleMat);
    aisleMesh.position.set(0, 0.001, 0);
    aisleMesh.receiveShadow = true;
    diningFloorGroup.add(aisleMesh);

    this.layerGroups.floor.add(diningFloorGroup);
    this.editableArchitecture['floor-dining'] = diningFloorGroup;

    // Surrounding Low Cutaway Perimeter Walls (0.65m height for optimal camera visibility — independently editable!)
    const wallH = 0.65;
    this.perimeterWallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5, transparent: false, opacity: 1.0 });
    const wallMat = this.perimeterWallMat;
    const capMat = new THREE.MeshStandardMaterial({ color: 0xC0D696, roughness: 0.3 });

    const addWallLabel = (wallId, zhName, enName, x, y, z) => {
      const tex = this.createTableLabelTexture(zhName, enName, '#475569');
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.55, 0.20),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
      );
      mesh.position.set(x, y, z);
      mesh.userData = { labelId: wallId, baseY: y };
      mesh.visible = false; // Default hidden; individually toggleable in Label Settings
      this.layerGroups.floor.add(mesh);
      this.wallLabels[wallId] = mesh;
    };

    // South End Wall (Z = 11.20m) — Editable Group
    const southZ = zStart + cfg.depth;
    const southGroup = new THREE.Group();
    southGroup.position.set(0, 0, southZ);
    southGroup.userData = {
      objectId: 'wall-dining-south',
      baseDims: { length: cfg.width + 0.30, width: 0.15, height: wallH }
    };
    const southWall = new THREE.Mesh(new THREE.BoxGeometry(cfg.width + 0.30, wallH, 0.15), wallMat);
    southWall.position.set(0, wallH / 2, 0);
    southWall.castShadow = true;
    southGroup.add(southWall);
    this.perimeterWallMeshes.push(southWall);
    const southCap = new THREE.Mesh(new THREE.BoxGeometry(cfg.width + 0.32, 0.04, 0.17), capMat);
    southCap.position.set(0, wallH + 0.02, 0);
    southGroup.add(southCap);
    this.layerGroups.floor.add(southGroup);
    this.editableArchitecture['wall-dining-south'] = southGroup;
    addWallLabel('wall-south', '南側外牆', 'South Wall', 0, wallH + 0.35, southZ);

    // West and East Perimeter Walls (X = -6.00m, +6.00m) — Editable Groups
    [-cfg.width / 2, cfg.width / 2].forEach((wx, idx) => {
      const archId = idx === 0 ? 'wall-dining-west' : 'wall-dining-east';
      const wId = idx === 0 ? 'wall-west' : 'wall-east';
      const sideGroup = new THREE.Group();
      sideGroup.position.set(wx, 0, centerZ);
      sideGroup.userData = {
        objectId: archId,
        baseDims: { length: 0.15, width: cfg.depth, height: wallH }
      };
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.15, wallH, cfg.depth), wallMat);
      sideWall.position.set(0, wallH / 2, 0);
      sideWall.castShadow = true;
      sideGroup.add(sideWall);
      this.perimeterWallMeshes.push(sideWall);
      const sideCap = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.04, cfg.depth + 0.02), capMat);
      sideCap.position.set(0, wallH + 0.02, 0);
      sideGroup.add(sideCap);
      this.layerGroups.floor.add(sideGroup);
      this.editableArchitecture[archId] = sideGroup;
      addWallLabel(wId, idx === 0 ? '西側外牆' : '東側外牆', idx === 0 ? 'West Wall' : 'East Wall', wx, wallH + 0.35, centerZ);
    });
  }

  /**
   * Structural Clad Columns / Pillars (4 Pillars: 0.45m x 0.45m x 2.80m)
   */
  buildPillars() {
    const pillars = CONFIG.diningHall.pillars || [];
    pillars.forEach(p => {
      const pGroup = new THREE.Group();
      pGroup.position.set(p.x, 0, p.z);
      pGroup.userData.objectId = `pillar-${p.id}`;

      // Main White Clad Column Shaft
      const colGeo = new THREE.BoxGeometry(p.width, p.height, p.depth);
      const col = new THREE.Mesh(colGeo, this.matPillar);
      col.position.y = p.height / 2;
      col.castShadow = true;
      col.receiveShadow = true;
      pGroup.add(col);

      // Warm Oak Wood Base Trim (0.35m height from floor)
      const baseGeo = new THREE.BoxGeometry(p.width + 0.03, 0.35, p.depth + 0.03);
      const base = new THREE.Mesh(baseGeo, this.matOak);
      base.position.y = 0.175;
      base.castShadow = true;
      pGroup.add(base);

      // Optional Pillar Label (individually toggleable in Label Settings)
      const pTex = this.createTableLabelTexture(`柱子 ${p.id}`, `Pillar ${p.id}`, '#64748b');
      const pLbl = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.16),
        new THREE.MeshBasicMaterial({ map: pTex, transparent: true, side: THREE.DoubleSide })
      );
      pLbl.position.set(0, p.height + 0.22, 0);
      pLbl.userData = { labelId: `pillar-${p.id}`, baseY: p.height + 0.22 };
      pLbl.visible = false;
      pGroup.add(pLbl);

      this.pillarGroups[p.id] = pGroup;
      this.pillarLabels[`pillar-${p.id}`] = pLbl;
      this.layerGroups.pillars.add(pGroup);
    });
  }

  /**
   * Modern Vertical Wood Slat Partition Screen
   * Step 9.1: Single feature partition relocated ~10m from entrance doors along South wall (Z: 11.05m)
   * Spans across X from -2.40m to +2.40m (length 4.80m) behind the NTUST emblem
   */
  buildPartitions() {
    const partitions = CONFIG.diningHall.partitions || [];
    partitions.forEach(pt => {
      const ptGroup = new THREE.Group();
      ptGroup.position.set(pt.x, 0, pt.z);

      const numSlats = 28;
      const slatW = 0.05;
      const slatD = pt.width || 0.12;
      const slatH = pt.height || 2.80;
      const span = pt.length || 4.80;
      const step = span / (numSlats - 1);

      // Top and bottom horizontal rails running along X
      const railGeo = new THREE.BoxGeometry(span + 0.10, 0.06, slatD);
      const bRail = new THREE.Mesh(railGeo, this.matWoodSlat);
      bRail.position.set(0, 0.05, 0);
      ptGroup.add(bRail);

      const tRail = new THREE.Mesh(railGeo, this.matWoodSlat);
      tRail.position.set(0, slatH - 0.05, 0);
      ptGroup.add(tRail);

      // Vertical slats distributed along X
      for (let i = 0; i < numSlats; i++) {
        const lx = -span / 2 + i * step;
        const slatGeo = new THREE.BoxGeometry(slatW, slatH - 0.12, slatD * 0.85);
        const slat = new THREE.Mesh(slatGeo, this.matWoodSlat);
        slat.position.set(lx, slatH / 2, 0);
        slat.castShadow = true;
        ptGroup.add(slat);
      }

      this.layerGroups.partitions.add(ptGroup);
    });
  }

  /**
   * Dining Tables and Dual Benches (Total 12 Tables, 56 Seats)
   * 8 Small Tables (1.30 x 0.80 x 0.80m, 4 seats = 32 seats)
   * 4 Large Tables (1.95 x 0.80 x 0.80m, 6 seats = 24 seats)
   */
  buildTablesAndSeats() {
    const tableConfigs = CONFIG.diningHall.tables || [];
    this.tables = [];
    this.seats = [];

    tableConfigs.forEach(cfg => {
      const tGroup = new THREE.Group();
      tGroup.position.set(cfg.x, 0, cfg.z);
      tGroup.rotation.y = cfg.rotation || 0;

      const tw = cfg.length; // Table length (1.95m large, 1.30m small)
      const td = cfg.width;  // Table width (0.80m)
      const th = cfg.height; // Table height (0.80m)

      // 1. Natural Oak Tabletop with Chamfered Edges
      const topGeo = new THREE.BoxGeometry(tw, 0.045, td);
      const topMesh = new THREE.Mesh(topGeo, this.matOak);
      topMesh.position.y = th - 0.0225;
      topMesh.castShadow = true;
      topMesh.receiveShadow = true;
      tGroup.add(topMesh);

      // Tabletop edge border trim
      const edgeGeo = new THREE.BoxGeometry(tw + 0.015, 0.04, td + 0.015);
      const edgeMesh = new THREE.Mesh(edgeGeo, this.matOakTrim);
      edgeMesh.position.y = th - 0.0225;
      tGroup.add(edgeMesh);

      // 2. Black Steel Frame Under-Structure & Legs
      const legRadius = 0.022;
      const legH = th - 0.045;
      [[-tw / 2 + 0.12, -td / 2 + 0.08], [tw / 2 - 0.12, -td / 2 + 0.08], [-tw / 2 + 0.12, td / 2 - 0.08], [tw / 2 - 0.12, td / 2 - 0.08]].forEach(([lx, lz]) => {
        const legGeo = new THREE.CylinderGeometry(legRadius, legRadius, legH, 10);
        const leg = new THREE.Mesh(legGeo, this.matSteelLegs);
        leg.position.set(lx, legH / 2, lz);
        leg.castShadow = true;
        tGroup.add(leg);
      });

      // Horizontal steel stretcher beams connecting legs
      const beamGeoX = new THREE.BoxGeometry(tw - 0.24, 0.03, 0.03);
      [-td / 2 + 0.08, td / 2 - 0.08].forEach(bz => {
        const beam = new THREE.Mesh(beamGeoX, this.matSteelLegs);
        beam.position.set(0, 0.15, bz);
        tGroup.add(beam);
      });

      // 3. Paired Dual Benches (North and South of Table)
      const benchW = cfg.benchLength || (cfg.type === 'large' ? 1.65 : 1.12);
      const benchD = cfg.benchWidth || 0.35;
      const benchH = cfg.benchHeight || 0.50;
      const tableBenchGap = CONFIG.diningHall.tableBenchGap || 0.15;
      const benchOffsetZ = td / 2 + tableBenchGap + benchD / 2; // 0.80/2 + 0.15 + 0.35/2 = 0.725m

      const seatsPerBench = cfg.seats === 6 ? 3 : 2;

      [-benchOffsetZ, benchOffsetZ].forEach((bz, sideIdx) => {
        // Bench wood seat plank
        const bGeo = new THREE.BoxGeometry(benchW, 0.035, benchD);
        const bMesh = new THREE.Mesh(bGeo, this.matOak);
        bMesh.position.set(0, benchH - 0.0175, bz);
        bMesh.castShadow = true;
        tGroup.add(bMesh);

        // Bench steel legs
        const bLegH = benchH - 0.035;
        [[-benchW / 2 + 0.08, bz - benchD / 2 + 0.05], [benchW / 2 - 0.08, bz - benchD / 2 + 0.05], [-benchW / 2 + 0.08, bz + benchD / 2 - 0.05], [benchW / 2 - 0.08, bz + benchD / 2 - 0.05]].forEach(([blx, blz]) => {
          const legGeo = new THREE.CylinderGeometry(0.016, 0.016, bLegH, 8);
          const leg = new THREE.Mesh(legGeo, this.matSteelLegs);
          leg.position.set(blx, bLegH / 2, blz);
          leg.castShadow = true;
          tGroup.add(leg);
        });

        // 4. Seats (3 seats per bench for 6-seat tables, 2 seats per bench for 4-seat tables)
        const seatXOffsets = seatsPerBench === 3
          ? [-benchW * 0.32, 0, benchW * 0.32]
          : [-benchW * 0.25, benchW * 0.25];

        seatXOffsets.forEach((sx, seatIdx) => {
          const seatNumber = sideIdx * seatsPerBench + seatIdx + 1;
          const seatId = `${cfg.id}_S${seatNumber}`;

          // Seat interaction marker (subtle visual indicator)
          const seatPadGeo = new THREE.BoxGeometry(0.28, 0.01, 0.24);
          const seatPadMat = new THREE.MeshBasicMaterial({
            color: 0x3b82f6,
            transparent: true,
            opacity: 0.12
          });
          const pad = new THREE.Mesh(seatPadGeo, seatPadMat);
          pad.position.set(sx, benchH + 0.005, bz);
          tGroup.add(pad);

          const worldPos = new THREE.Vector3(cfg.x + sx, benchH, cfg.z + bz);

          // Tabletop meal tray for seated student
          const tableTrayGroup = new THREE.Group();
          const trayTblZ = sideIdx === 0 ? -td * 0.25 : td * 0.25;
          tableTrayGroup.position.set(sx, th + 0.008, trayTblZ);
          
          const tTrayGeo = new THREE.BoxGeometry(0.34, 0.015, 0.24);
          const tTrayMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.4 });
          const tTray = new THREE.Mesh(tTrayGeo, tTrayMat);
          tTray.castShadow = true;
          tableTrayGroup.add(tTray);

          const tBowlGeo = new THREE.CylinderGeometry(0.05, 0.035, 0.04, 12);
          const tBowlMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 });
          const tBowl = new THREE.Mesh(tBowlGeo, tBowlMat);
          tBowl.position.set(-0.07, 0.025, 0.02);
          tableTrayGroup.add(tBowl);

          const tPlateGeo = new THREE.CylinderGeometry(0.065, 0.05, 0.025, 12);
          const tPlate = new THREE.Mesh(tPlateGeo, tBowlMat);
          tPlate.position.set(0.05, 0.02, 0.02);
          tableTrayGroup.add(tPlate);

          const tChopGeo = new THREE.BoxGeometry(0.16, 0.005, 0.006);
          const tChopMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.5 });
          const tChop = new THREE.Mesh(tChopGeo, tChopMat);
          tChop.position.set(0.0, 0.015, -0.07);
          tableTrayGroup.add(tChop);

          tableTrayGroup.visible = false;
          tGroup.add(tableTrayGroup);

          const approachLocalZ = bz + (sideIdx === 0 ? -0.45 : 0.45);
          const approachPos = new THREE.Vector3(cfg.x + sx, 0.0, cfg.z + approachLocalZ);

          const seatObj = {
            id: seatId,
            tableId: cfg.id,
            tableName: cfg.name,
            tableType: cfg.type,
            side: sideIdx === 0 ? 'north' : 'south',
            localPos: { x: sx, y: benchH, z: bz },
            localApproachPos: { x: sx, y: 0.0, z: approachLocalZ },
            worldPos: worldPos,
            approachPos: approachPos,
            status: 'Available', // Step 9.4: 'Available' | 'Reserved' | 'Occupied' | 'Leaving'
            studentId: null,
            padMesh: pad,
            tableTrayMesh: tableTrayGroup
          };

          this.seats.push(seatObj);
        });
      });

      // Floating Table ID Label
      const labelTex = this.createTableLabelTexture(cfg.name, `${cfg.seats} 座位`);
      const labelGeo = new THREE.PlaneGeometry(0.38, 0.15);
      const labelMat = new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, side: THREE.DoubleSide });
      const labelMesh = new THREE.Mesh(labelGeo, labelMat);
      labelMesh.position.set(0, th + 0.26, 0);
      labelMesh.userData = { labelId: `table-${cfg.id}`, baseY: th + 0.26 };
      tGroup.add(labelMesh);

      // Optional Bench / Chair Label (individually toggleable in Label Settings)
      const benchLblTex = this.createTableLabelTexture(`${cfg.name} 長椅`, `Bench ${cfg.id}`, '#059669');
      const benchLblMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.36, 0.13),
        new THREE.MeshBasicMaterial({ map: benchLblTex, transparent: true, side: THREE.DoubleSide })
      );
      benchLblMesh.position.set(0, benchH + 0.22, benchOffsetZ);
      benchLblMesh.userData = { labelId: `bench-${cfg.id}`, baseY: benchH + 0.22 };
      benchLblMesh.visible = false;
      tGroup.add(benchLblMesh);
      this.benchLabels[`bench-${cfg.id}`] = benchLblMesh;

      this.layerGroups.tables.add(tGroup);
      this.tableGroups[cfg.id] = tGroup;

      this.tables.push({
        ...cfg,
        group: tGroup,
        labelMesh: labelMesh,
        benchLabelMesh: benchLblMesh
      });
    });
  }

  /**
   * Suspended Blue & White Hexagonal Acoustic Hanging Pendant Lamps
   */
  buildAcousticLighting() {
    // Suspended hexagonal acoustic lighting grid over dining zones
    const lampPositions = [
      { x: -3.5, z: 2.65 }, { x: -1.75, z: 2.65 }, { x: 1.75, z: 2.65 }, { x: 3.5, z: 2.65 },
      { x: -3.5, z: 5.35 }, { x: -1.75, z: 5.35 }, { x: 1.75, z: 5.35 }, { x: 3.5, z: 5.35 },
      { x: -3.5, z: 8.05 }, { x: -1.75, z: 8.05 }, { x: 1.75, z: 8.05 }, { x: 3.5, z: 8.05 }
    ];

    lampPositions.forEach((pos, idx) => {
      const lampGroup = new THREE.Group();
      lampGroup.position.set(pos.x, 2.50, pos.z);

      // Suspension cable from ceiling (2.80m ceiling height)
      const cableGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.50, 6);
      const cableMat = this.matDarkMetal;
      const cable = new THREE.Mesh(cableGeo, cableMat);
      cable.position.y = 0.25;
      lampGroup.add(cable);

      // Hexagonal outer acoustic panel
      const hexRadius = 0.42;
      const hexGeo = new THREE.CylinderGeometry(hexRadius, hexRadius, 0.08, 6);
      const hexMat = idx % 2 === 0 ? this.matLampBlue : this.matLampWhite;
      const hexMesh = new THREE.Mesh(hexGeo, hexMat);
      hexMesh.castShadow = true;
      lampGroup.add(hexMesh);

      // Inner warm LED diffuser
      const diffGeo = new THREE.CylinderGeometry(hexRadius * 0.72, hexRadius * 0.72, 0.02, 6);
      const diffMesh = new THREE.Mesh(diffGeo, this.matLampGlow);
      diffMesh.position.y = -0.045;
      lampGroup.add(diffMesh);

      // Soft downward pointlight for atmospheric dining hall illumination
      const downLight = new THREE.PointLight(0xffedd5, 0.35, 3.5);
      downLight.position.set(0, -0.15, 0);
      lampGroup.add(downLight);

      this.layerGroups.ceiling.add(lampGroup);
    });
  }

  /**
   * NTUST First Cafeteria Insignia Wall Emblem (1.80m x 0.15m x 1.80m)
   * Mounted on the South wall at Z = 11.12m
   */
  buildInsignia() {
    const emb = (CONFIG.diningHall && CONFIG.diningHall.emblem) ? CONFIG.diningHall.emblem : { x: 0, y: 1.90, z: 11.12, width: 1.80, depth: 0.15, height: 1.80 };
    const emblemGroup = new THREE.Group();
    emblemGroup.position.set(emb.x, emb.y, emb.z);

    // Hexagonal blue backing plaque (1.80m diameter, 0.15m depth)
    const plaqueRadius = emb.width / 2; // 0.90m
    const plaqueGeo = new THREE.CylinderGeometry(plaqueRadius, plaqueRadius, emb.depth, 6);
    plaqueGeo.rotateX(Math.PI / 2);
    const plaque = new THREE.Mesh(plaqueGeo, this.matLampBlue);
    emblemGroup.add(plaque);

    // Outer decorative gold/white bezel
    const rimGeo = new THREE.CylinderGeometry(plaqueRadius + 0.02, plaqueRadius + 0.02, emb.depth * 0.8, 6);
    rimGeo.rotateX(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.6, roughness: 0.3 });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    emblemGroup.add(rimMesh);

    // High-resolution canvas emblem texture
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, 1024, 1024);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 24;
    ctx.strokeRect(36, 36, 952, 952);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 96px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('國立臺灣科技大學', 512, 340);

    ctx.font = 'bold 120px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText('第一學生餐廳', 512, 512);

    ctx.font = '600 60px sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('NTUST 1st Cafeteria', 512, 670);

    const emblemTex = new THREE.CanvasTexture(canvas);
    const planeW = emb.width * 0.76;
    const emblemPlaneGeo = new THREE.PlaneGeometry(planeW, planeW);
    const emblemMesh = new THREE.Mesh(emblemPlaneGeo, new THREE.MeshBasicMaterial({ map: emblemTex, side: THREE.FrontSide }));
    emblemMesh.position.z = -emb.depth / 2 - 0.005; // Face North into the dining hall
    emblemGroup.add(emblemMesh);

    this.layerGroups.decorations.add(emblemGroup);
  }

  createTableLabelTexture(name, subText, borderColor = '#3b82f6') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 116, 16);
    ctx.fill();

    ctx.lineWidth = 4;
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 36px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 128, 52);

    ctx.fillStyle = '#64748b';
    ctx.font = '600 24px sans-serif';
    ctx.fillText(subText, 128, 92);

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    return texture;
  }

  // -------------------------------------------------------------
  // Public Seating & Dining API
  // -------------------------------------------------------------

  getTables() {
    return this.tables;
  }

  getTable(tableId) {
    return this.tables.find(t => t.id === tableId) || null;
  }

  getSeats() {
    return this.seats;
  }

  getVacantSeats() {
    return this.seats.filter(s => s.status === 'Available' || s.status === 'vacant');
  }

  getAvailableSeats() {
    return this.getVacantSeats();
  }

  /**
   * Step 9.4: Reserve a seat BEFORE walking to it (prevents duplicate seat claims!)
   */
  reserveSeat(seatId, studentId) {
    const seat = this.seats.find(s => s.id === seatId);
    if (!seat || (seat.status !== 'Available' && seat.status !== 'vacant')) return false;
    seat.status = 'Reserved';
    seat.studentId = studentId;
    if (seat.padMesh) {
      seat.padMesh.material.color.setHex(0x06b6d4); // Cyan for Reserved
      seat.padMesh.material.opacity = 0.30;
    }
    if (seat.tableTrayMesh) {
      seat.tableTrayMesh.visible = false; // Tray appears only when Occupied/Eating
    }
    return true;
  }

  /**
   * Mark seat as Occupied (seated & eating with tray on table)
   */
  occupySeat(seatId, studentId) {
    const seat = this.seats.find(s => s.id === seatId);
    if (!seat) return false;
    if (seat.status !== 'Available' && seat.status !== 'vacant' && !(seat.status === 'Reserved' && seat.studentId === studentId)) {
      return false;
    }
    seat.status = 'Occupied';
    seat.studentId = studentId;
    if (seat.padMesh) {
      seat.padMesh.material.color.setHex(0xf59e0b); // Amber for Occupied/Eating
      seat.padMesh.material.opacity = 0.35;
    }
    if (seat.tableTrayMesh) {
      seat.tableTrayMesh.visible = true;
    }
    return true;
  }

  /**
   * Backward-compatible alias for initial pre-occupied diners
   */
  assignSeat(seatId, studentId) {
    return this.occupySeat(seatId, studentId);
  }

  /**
   * Mark seat as Leaving (student standing up and stepping out to approach node)
   */
  setSeatLeaving(seatId) {
    const seat = this.seats.find(s => s.id === seatId);
    if (!seat) return false;
    seat.status = 'Leaving';
    if (seat.padMesh) {
      seat.padMesh.material.color.setHex(0xa855f7); // Purple for Leaving
      seat.padMesh.material.opacity = 0.28;
    }
    if (seat.tableTrayMesh) {
      seat.tableTrayMesh.visible = false; // Student picked up tray
    }
    return true;
  }

  releaseSeat(seatId) {
    const seat = this.seats.find(s => s.id === seatId);
    if (!seat) return false;
    seat.status = 'Available';
    seat.studentId = null;
    if (seat.padMesh) {
      seat.padMesh.material.color.setHex(0x3b82f6);
      seat.padMesh.material.opacity = 0.12;
    }
    if (seat.tableTrayMesh) {
      seat.tableTrayMesh.visible = false;
    }
    return true;
  }

  setSeatStatus(seatId, status) {
    const seat = this.seats.find(s => s.id === seatId);
    if (!seat) return;
    seat.status = status;
    if (seat.padMesh) {
      if (status === 'Occupied' || status === 'dining') seat.padMesh.material.color.setHex(0xf59e0b);
      else if (status === 'Reserved') seat.padMesh.material.color.setHex(0x06b6d4);
      else if (status === 'Leaving') seat.padMesh.material.color.setHex(0xa855f7);
      else seat.padMesh.material.color.setHex(0x3b82f6);
    }
    if (seat.tableTrayMesh) {
      seat.tableTrayMesh.visible = (status === 'Occupied' || status === 'dining' || status === 'occupied');
    }
  }

  setLayerVisibility(layerName, visible) {
    if (this.layerGroups[layerName]) {
      this.layerGroups[layerName].visible = visible;
    }
  }

  toggleLayer(layerName) {
    if (this.layerGroups[layerName]) {
      this.layerGroups[layerName].visible = !this.layerGroups[layerName].visible;
      return this.layerGroups[layerName].visible;
    }
    return true;
  }

  /**
   * Step 9.3/9.4: Clear all seat occupancy and tabletop trays cleanly (for Edit Mode)
   */
  clearAllSeatsAndTrays() {
    this.seats.forEach(seat => {
      seat.status = 'Available';
      seat.studentId = null;
      if (seat.padMesh) {
        seat.padMesh.material.color.setHex(0x3b82f6);
        seat.padMesh.material.opacity = 0.12;
      }
      if (seat.tableTrayMesh) {
        seat.tableTrayMesh.visible = false;
      }
    });
  }

  /**
   * Step 9.4: Recompute BOTH sitting worldPos AND open-aisle approachPos after moving/rotating/scaling tables
   */
  updateSeatWorldPositions() {
    this.tables.forEach(tbl => {
      const grp = tbl.group;
      if (!grp) return;
      grp.updateMatrixWorld(true);
      this.seats.forEach(seat => {
        if (seat.tableId === tbl.id) {
          const v = new THREE.Vector3(seat.localPos.x, seat.localPos.y, seat.localPos.z);
          v.applyMatrix4(grp.matrixWorld);
          seat.worldPos.copy(v);

          if (seat.localApproachPos && seat.approachPos) {
            const va = new THREE.Vector3(seat.localApproachPos.x, 0.0, seat.localApproachPos.z);
            va.applyMatrix4(grp.matrixWorld);
            va.y = 0.0;
            seat.approachPos.copy(va);
          }
        }
      });
    });
  }

  /**
   * Step 9.3: Transparent Walls Mode toggle (visual only, preserves collision)
   */
  setTransparentWalls(enabled) {
    if (this.perimeterWallMat) {
      this.perimeterWallMat.transparent = enabled;
      this.perimeterWallMat.opacity = enabled ? 0.25 : 1.0;
      this.perimeterWallMat.needsUpdate = true;
    }
  }
}
