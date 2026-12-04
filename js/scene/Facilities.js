/**
 * Facilities.js - Procedural 3D models for all cafeteria facilities
 * Strictly follows NTUST 1st Cafeteria hand-drawn layout and real-world photos.
 */

import * as THREE from 'three';
import { CONFIG } from '../config.js';

export class Facilities {
  constructor(scene) {
    this.scene = scene;
    this.facilityObjects = [];
    this.stationZones = [];
    this.labels = [];
    this.stairGroups = { left: null, right: null };
    this.stairSignMeshes = { left: null, right: null };
    this.stairArrowGroups = { left: null, right: null };
    this.stairCenterDividerGroups = { left: null, right: null };
    this.recyclingStationGroups = {};
    this.recyclingSignMeshes = {};
    this.initialSlotXPositions = null;
    this.beforeSinkGroup = null;
    this.afterBStationGroups = {};
    this.afterBSinkGroups = {};
    this.afterBStationSignMeshes = {};
    this.afterBSinkSignMeshes = {};
    this.editableStairParts = {};
    this.topPlatformNorthParapets = { left: null, right: null };
    this.topPlatformNorthRailings = { left: null, right: null };

    this.createMaterials();
  }

  createMaterials() {
    this.matStainless = new THREE.MeshStandardMaterial({
      color: 0xd8dde3,
      metalness: 0.75,
      roughness: 0.25
    });

    this.matDarkMetal = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.6,
      roughness: 0.35
    });

    this.matPorcelain = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.15,
      metalness: 0.1
    });

    this.matMirror = new THREE.MeshStandardMaterial({
      color: 0xcde0e9,
      metalness: 0.9,
      roughness: 0.1
    });

    // Real-world industrial blue plastic crate material (from user photo)
    this.matBlueCrate = new THREE.MeshStandardMaterial({
      color: 0x005bbb,
      roughness: 0.35,
      metalness: 0.05
    });

    this.matBlueCrateDark = new THREE.MeshStandardMaterial({
      color: 0x004494,
      roughness: 0.4
    });

    // Real-world industrial green plastic crate material (from user photo)
    this.matGreenCrate = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.35,
      metalness: 0.05
    });

    this.matGreenCrateDark = new THREE.MeshStandardMaterial({
      color: 0x14532d,
      roughness: 0.4
    });

    // Natural light oak wood for sorting cabinet & furniture
    this.matWoodCabinet = new THREE.MeshStandardMaterial({
      color: 0xc8ad8d,
      roughness: 0.6,
      metalness: 0.05
    });

    this.matWoodCabinetTrim = new THREE.MeshStandardMaterial({
      color: 0xa88d6d,
      roughness: 0.55
    });

    // Transparent glass doors
    this.matGlassDoor = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
      metalness: 0.15
    });

    // Brushed silver aluminum / stainless steel
    this.matSilverFrame = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.8,
      roughness: 0.2
    });

    // Side tile wall material for stairs
    this.matTileWall = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.65,
      metalness: 0.05
    });
  }

  /**
   * Helper to create crisp Chinese 2D canvas label texture
   */
  createTextTexture(text, subText = '', bgColor = '#ffffff', textColor = '#1f2937', accentColor = '#C0D696') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(8, 8, 496, 240, 24);
    ctx.fill();

    ctx.lineWidth = 8;
    ctx.strokeStyle = accentColor;
    ctx.stroke();

    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.roundRect(12, 12, 488, 36, [18, 18, 0, 0]);
    ctx.fill();

    ctx.fillStyle = textColor;
    ctx.font = 'bold 58px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 128);

    if (subText) {
      ctx.fillStyle = '#64748b';
      ctx.font = '600 32px "Noto Sans TC", "Segoe UI", sans-serif';
      ctx.fillText(subText, 256, 195);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    return texture;
  }

  buildAll() {
    this.buildStairs();
    this.buildTopRecyclingStations();
    this.buildHandwashingSink();
    this.buildAfterBFacilities();
    this.buildMainEntrance();
    this.buildFloorMarkings();
  }

  /**
   * Left and Right Bi-directional Stairs with independent 360-degree rotation
   * Reconstructed based on Step 9 Exact Real-world Specifications:
   * - Stair width: 2.40m
   * - Flight 1: 5 steps (depth 0.30m, rise 0.17m, total length 1.50m, total rise 0.85m)
   * - Intermediate landing platform: 1.20m length at Y=0.85m
   * - Flight 2: 12 steps (depth 0.30m, rise 0.17m, total length 3.60m, total rise 2.04m)
   * - Total horizontal length: 6.30m | Total vertical rise: 2.89m
   * - Handrail height: 0.90m
   * - Grey ceramic tile side walls, silver stainless steel handrails, anti-slip metal base plate
   */
  buildStairs() {
    this.stairGroups = this.stairGroups || {};
    ['left', 'right'].forEach((side) => {
      this.buildSingleStair(side);
    });
  }

  /**
   * Step 9.3: Dynamic single staircase builder & live rebuilder
   * Automatically adapts to modified centerX, centerZ, rotationDeg, width, depth, height, and step counts
   */
  rebuildStair(side) {
    if (this.stairGroups && this.stairGroups[side]) {
      const oldGroup = this.stairGroups[side];
      if (this.stairSignMeshes && this.stairSignMeshes[side]) {
        const oldIdx = this.labels.indexOf(this.stairSignMeshes[side]);
        if (oldIdx !== -1) this.labels.splice(oldIdx, 1);
      }
      this.scene.remove(oldGroup);
      this.facilityObjects = this.facilityObjects.filter(f => !(f.type === 'stairs' && f.side === side));
    }
    this.buildSingleStair(side);
    if (CONFIG.currentParameters) {
      if (this.setStairCenterDivider) {
        this.setStairCenterDivider(!!CONFIG.currentParameters.stairCenterDivider);
      }
      if (CONFIG.currentParameters.oneWayStairs && this.setStairDirectionVisuals) {
        const mode = CONFIG.currentParameters.oneWayStairs[side] || 'bidirectional';
        this.setStairDirectionVisuals(side, mode);
      }
    }
    const isAfterB = !!(CONFIG.isAfterBLayout && CONFIG.isAfterBLayout());
    if (this.topPlatformNorthParapets?.[side]) {
      this.topPlatformNorthParapets[side].visible = !isAfterB;
    }
    if (this.topPlatformNorthRailings?.[side]) {
      this.topPlatformNorthRailings[side].visible = !isAfterB;
    }
    if (this.syncAfterBTopSinksToStairs) {
      this.syncAfterBTopSinksToStairs();
    }
    if (window.app && window.app.labelSettingsManager) {
      window.app.labelSettingsManager.refreshDynamicLabel(`stairs-${side}`, this.stairSignMeshes[side]);
    }
  }

  buildSingleStair(side) {
      const cfg = CONFIG.stairs[side];
      const stairGroup = new THREE.Group();
      stairGroup.position.set(cfg.centerX, 0, cfg.centerZ);
      stairGroup.rotation.set(0, (cfg.rotationDeg || 0) * (Math.PI / 180), 0);

      const f1Steps = cfg.flight1Steps || 5;
      const f2Steps = cfg.flight2Steps || 12;
      const rawStepDepth = cfg.stepDepth || 0.30;
      const rawLandingLen = cfg.landingLength || 1.20;
      const rawTotalRun = f1Steps * rawStepDepth + rawLandingLen + f2Steps * rawStepDepth;
      const runScale = (cfg.depth && rawTotalRun > 0) ? (cfg.depth / rawTotalRun) : 1.0;

      const stepDepth = rawStepDepth * runScale;
      const effF1Len = f1Steps * stepDepth;
      const effLandingLen = rawLandingLen * runScale;
      const effF2Len = f2Steps * stepDepth;

      const totalH = cfg.height || 2.89;
      const totalSteps = f1Steps + f2Steps;
      const stepRise = totalSteps > 0 ? (totalH / totalSteps) : 0.17;
      const landingH = f1Steps * stepRise;
      const halfDepth = (cfg.depth || 6.30) / 2;
      const f1EndZ = -halfDepth + effF1Len;
      const f2StartZ = f1EndZ + effLandingLen;
      const midLandingZ = (f1EndZ + f2StartZ) / 2;
      const stairW = cfg.width || 2.40;

      // Step & Treads Materials
      const sMat1 = new THREE.MeshStandardMaterial({ color: 0xd8dde6, roughness: 0.6 });
      const sMat2 = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });
      const stripMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.25 });

      // 0. Anti-Slip Metal Base Plate (防滑金屬板 at stair entrance)
      const basePlateGeo = new THREE.BoxGeometry(stairW * 0.98, 0.015, 0.40);
      const basePlateMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.3 });
      const basePlate = new THREE.Mesh(basePlateGeo, basePlateMat);
      basePlate.position.set(0, 0.0075, -halfDepth - 0.20);
      basePlate.receiveShadow = true;
      stairGroup.add(basePlate);

      // 1. Flight 1 Steps
      for (let i = 0; i < f1Steps; i++) {
        const stepZ = -halfDepth + (i + 0.5) * stepDepth;
        const currentH = (i + 1) * stepRise;

        const sGeo = new THREE.BoxGeometry(stairW * 0.96, currentH, stepDepth * 0.96);
        const sMesh = new THREE.Mesh(sGeo, i % 2 === 0 ? sMat1 : sMat2);
        sMesh.position.set(0, currentH / 2, stepZ);
        sMesh.castShadow = true;
        sMesh.receiveShadow = true;
        stairGroup.add(sMesh);

        // Anti-slip safety tread nosing
        const stripGeo = new THREE.BoxGeometry(stairW * 0.94, 0.012, 0.04);
        const stripMesh = new THREE.Mesh(stripGeo, stripMat);
        stripMesh.position.set(0, currentH + 0.006, stepZ - stepDepth * 0.44);
        stairGroup.add(stripMesh);
      }

      // 2. Intermediate Landing Platform (Step 9.7: Independently editable in Scene Editor)
      const midLandingGroup = new THREE.Group();
      midLandingGroup.position.set(0, landingH / 2, midLandingZ);
      const midLandingGeo = new THREE.BoxGeometry(stairW * 0.96, landingH, effLandingLen);
      const midLandingMat = new THREE.MeshStandardMaterial({ color: 0xcdd3de, roughness: 0.65 });
      const midLanding = new THREE.Mesh(midLandingGeo, midLandingMat);
      midLanding.castShadow = true;
      midLanding.receiveShadow = true;
      midLandingGroup.add(midLanding);
      midLandingGroup.userData = {
        objectId: `platform-${side}-mid`,
        baseDims: { length: effLandingLen, width: stairW * 0.96, height: landingH }
      };
      stairGroup.add(midLandingGroup);
      this.editableStairParts[`platform-${side}-mid`] = midLandingGroup;

      // 3. Flight 2 Steps
      for (let j = 0; j < f2Steps; j++) {
        const stepZ = f2StartZ + (j + 0.5) * stepDepth;
        const currentH = landingH + (j + 1) * stepRise;

        const sGeo = new THREE.BoxGeometry(stairW * 0.96, currentH, stepDepth * 0.96);
        const sMesh = new THREE.Mesh(sGeo, j % 2 === 0 ? sMat1 : sMat2);
        sMesh.position.set(0, currentH / 2, stepZ);
        sMesh.castShadow = true;
        sMesh.receiveShadow = true;
        stairGroup.add(sMesh);

        // Anti-slip safety tread nosing
        const stripGeo = new THREE.BoxGeometry(stairW * 0.94, 0.012, 0.04);
        const stripMesh = new THREE.Mesh(stripGeo, stripMat);
        stripMesh.position.set(0, currentH + 0.006, stepZ - stepDepth * 0.44);
        stairGroup.add(stripMesh);
      }

      // 4. Step 9.7: Elevated 1.00m Flat Top Landing Platform (Independently editable in Scene Editor!)
      const topLandingDepth = cfg.topLandingDepth || 1.00;
      const topLandingGroup = new THREE.Group();
      topLandingGroup.position.set(0, totalH / 2, halfDepth + topLandingDepth / 2);
      const topLandingGeo = new THREE.BoxGeometry(stairW, totalH, topLandingDepth);
      const topLandingMat = new THREE.MeshStandardMaterial({ color: 0xd8dde6, roughness: 0.62 });
      const topLanding = new THREE.Mesh(topLandingGeo, topLandingMat);
      topLanding.castShadow = true;
      topLanding.receiveShadow = true;
      topLandingGroup.add(topLanding);
      topLandingGroup.userData = {
        objectId: `platform-${side}-top`,
        side,
        baseDims: { length: topLandingDepth, width: stairW, height: totalH }
      };
      stairGroup.add(topLandingGroup);
      this.editableStairParts[`platform-${side}-top`] = topLandingGroup;

      // 5. Authentic Grey Ceramic Tile Side Walls (Step 9.7: Each side wall wrapped as independently editable group!)
      const wallThick = 0.15;
      const wallH = 0.90;
      const wallSides = [
        { wx: -stairW / 2 - wallThick / 2, isNorth: side === 'left' },
        { wx: stairW / 2 + wallThick / 2, isNorth: side === 'right' }
      ];
      wallSides.forEach(({ wx, isNorth }) => {
        const wallId = `wall-stair-${side}-${isNorth ? 'north' : 'south'}`;
        const sideWallGroup = new THREE.Group();
        sideWallGroup.position.set(wx, 0, 0);

        const f1Wall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH + landingH * 0.5, effF1Len), this.matTileWall);
        f1Wall.position.set(0, (wallH + landingH * 0.5) / 2, -halfDepth + effF1Len / 2);
        f1Wall.castShadow = true;
        sideWallGroup.add(f1Wall);

        const landWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH + landingH, effLandingLen), this.matTileWall);
        landWall.position.set(0, (wallH + landingH) / 2, midLandingZ);
        landWall.castShadow = true;
        sideWallGroup.add(landWall);

        // Flight 2 side wall (stops cleanly at halfDepth on North side so After B Top Sink opens smoothly onto top platform!)
        const f2WallLen = isNorth ? effF2Len : (effF2Len + topLandingDepth);
        const f2Wall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH + totalH, f2WallLen), this.matTileWall);
        f2Wall.position.set(0, (wallH + totalH) / 2, f2StartZ + f2WallLen / 2);
        f2Wall.castShadow = true;
        sideWallGroup.add(f2Wall);

        if (isNorth) {
          // Separate top-platform North parapet (visible in Before, hidden in After B where Top Sink sits flush!)
          const parapet = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH + totalH, topLandingDepth), this.matTileWall);
          parapet.position.set(0, (wallH + totalH) / 2, halfDepth + topLandingDepth / 2);
          parapet.castShadow = true;
          parapet.visible = !(CONFIG.isAfterBLayout && CONFIG.isAfterBLayout());
          sideWallGroup.add(parapet);
          this.topPlatformNorthParapets[side] = parapet;
        }

        sideWallGroup.userData = {
          objectId: wallId,
          baseDims: { length: (cfg.depth || 6.30) + topLandingDepth, width: wallThick, height: wallH + totalH }
        };
        stairGroup.add(sideWallGroup);
        this.editableStairParts[wallId] = sideWallGroup;
      });

      // 6. Step 9.8: Wall-Mounted Silver Stainless Steel Handrails (Height: 0.90m)
      // Strictly clamped within stair & top platform bounds (zero protrusion past stairs or into corridor/recycling!)
      // On the North edge of the top platform, top-platform handrail is hidden in After B so it NEVER blocks Top Sinks!
      const isAfterBNow = !!(CONFIG.isAfterBLayout && CONFIG.isAfterBLayout());
      const railInsetBottom = 0.06;
      const railInsetTop = 0.06;
      const r1StartZ = -halfDepth + railInsetBottom;
      const r1Run = Math.max(0.10, f1EndZ - r1StartZ);
      const r1StartY = (railInsetBottom / Math.max(0.01, effF1Len)) * landingH;
      const r1Rise = Math.max(0.01, landingH - r1StartY);
      const r1Len = Math.sqrt(r1Run * r1Run + r1Rise * r1Rise);

      const f2Rise = Math.max(0.01, totalH - landingH);
      const r2Len = Math.sqrt(effF2Len * effF2Len + f2Rise * f2Rise);
      const rTopLen = Math.max(0.10, topLandingDepth - railInsetTop);

      [
        { hx: -stairW / 2 + 0.05, isNorth: side === 'left' },
        { hx: stairW / 2 - 0.05, isNorth: side === 'right' }
      ].forEach(({ hx, isNorth }) => {
        const railMat = this.matSilverFrame;
        const addCap = (parent, x, y, z) => {
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.027, 10, 10), railMat);
          cap.position.set(x, y, z);
          parent.add(cap);
        };
        const addBracket = (parent, bz, bH) => {
          const bracketGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8);
          bracketGeo.rotateZ(Math.PI / 2);
          const bracket = new THREE.Mesh(bracketGeo, railMat);
          bracket.position.set(hx > 0 ? hx + 0.04 : hx - 0.04, bH, bz);
          parent.add(bracket);
        };

        // Flight 1 handrail (strictly inside Flight 1: r1StartZ -> f1EndZ)
        const r1Geo = new THREE.CylinderGeometry(0.025, 0.025, r1Len, 10);
        const r1 = new THREE.Mesh(r1Geo, railMat);
        r1.position.set(hx, (r1StartY + landingH) / 2 + 0.90, (r1StartZ + f1EndZ) / 2);
        r1.rotation.x = Math.atan2(r1Run, r1Rise);
        stairGroup.add(r1);
        addCap(stairGroup, hx, r1StartY + 0.90, r1StartZ);
        addCap(stairGroup, hx, landingH + 0.90, f1EndZ);

        // Mid landing horizontal handrail (f1EndZ -> f2StartZ)
        const rMidGeo = new THREE.CylinderGeometry(0.025, 0.025, effLandingLen, 10);
        rMidGeo.rotateX(Math.PI / 2);
        const rMid = new THREE.Mesh(rMidGeo, railMat);
        rMid.position.set(hx, landingH + 0.90, midLandingZ);
        stairGroup.add(rMid);
        addCap(stairGroup, hx, landingH + 0.90, f2StartZ);

        // Flight 2 handrail (f2StartZ -> halfDepth, terminates cleanly at top of Flight 2)
        const r2Geo = new THREE.CylinderGeometry(0.025, 0.025, r2Len, 10);
        const r2 = new THREE.Mesh(r2Geo, railMat);
        r2.position.set(hx, landingH + f2Rise / 2 + 0.90, f2StartZ + effF2Len / 2);
        r2.rotation.x = Math.atan2(effF2Len, f2Rise);
        stairGroup.add(r2);
        addCap(stairGroup, hx, totalH + 0.90, halfDepth);

        // Wall brackets along Flight 1, Mid Landing, and Flight 2 (stopping cleanly at halfDepth)
        [r1StartZ + 0.09, f1EndZ, f2StartZ, halfDepth - 0.04].forEach((bz) => {
          let bH = 0.90;
          if (bz >= f2StartZ) bH = landingH + ((bz - f2StartZ) / Math.max(0.01, effF2Len)) * f2Rise + 0.90;
          else if (bz >= f1EndZ) bH = landingH + 0.90;
          else bH = ((bz - (-halfDepth)) / Math.max(0.01, effF1Len)) * landingH + 0.90;
          addBracket(stairGroup, bz, bH);
        });

        // Top Platform horizontal handrail (halfDepth -> halfDepth + topLandingDepth - railInsetTop)
        // Wrapped separately so North side opens cleanly in After B where Top Sinks sit flush!
        const topRailGroup = new THREE.Group();
        const rTopGeo = new THREE.CylinderGeometry(0.025, 0.025, rTopLen, 10);
        rTopGeo.rotateX(Math.PI / 2);
        const rTop = new THREE.Mesh(rTopGeo, railMat);
        rTop.position.set(hx, totalH + 0.90, halfDepth + rTopLen / 2);
        topRailGroup.add(rTop);
        addCap(topRailGroup, hx, totalH + 0.90, halfDepth + rTopLen);
        addBracket(topRailGroup, halfDepth + Math.max(0.12, rTopLen - 0.08), totalH + 0.90);

        if (isNorth) {
          topRailGroup.visible = !isAfterBNow;
          this.topPlatformNorthRailings[side] = topRailGroup;
        }
        stairGroup.add(topRailGroup);
      });

      // 6.5 Step 9.6/9.8: Lower-Flight-ONLY Central Divider Handrail (After B: strictly inside Flight 1; Upper Flight OPEN)
      const dividerGroup = new THREE.Group();
      const divMat = this.matSilverFrame;
      const divPostMat = this.matDarkMetal;

      // Helper to compute lower-flight surface elevation at local Z
      const surfaceY = (lz) => {
        if (lz <= -halfDepth) return 0;
        if (lz < f1EndZ) return ((lz - (-halfDepth)) / Math.max(0.01, effF1Len)) * landingH;
        return landingH;
      };

      const divStartZ = -halfDepth + 0.06;
      const divEndZ = f1EndZ - 0.04;
      const divRun = Math.max(0.10, divEndZ - divStartZ);
      const divStartY = surfaceY(divStartZ);
      const divEndY = surfaceY(divEndZ);
      const divRise = Math.max(0.01, divEndY - divStartY);
      const c1Len = Math.sqrt(divRun * divRun + divRise * divRise);

      // Top & mid rails along local X = 0 strictly inside LOWER FLIGHT (divStartZ -> divEndZ)
      [0.90, 0.48].forEach((railH, rIdx) => {
        const rad = rIdx === 0 ? 0.028 : 0.018;
        const c1 = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, c1Len, 10), divMat);
        c1.position.set(0, (divStartY + divEndY) / 2 + railH, (divStartZ + divEndZ) / 2);
        c1.rotation.x = Math.atan2(divRun, divRise);
        c1.castShadow = true;
        dividerGroup.add(c1);

        // Smooth rounded end caps at bottom & mid-landing transition
        [divStartZ, divEndZ].forEach((capZ) => {
          const cap = new THREE.Mesh(new THREE.SphereGeometry(rad * 1.15, 10, 10), divMat);
          cap.position.set(0, surfaceY(capZ) + railH, capZ);
          dividerGroup.add(cap);
        });
      });

      // Vertical stanchion posts anchored onto LOWER FLIGHT steps ONLY (3 posts; Mid Landing & Upper Flight have NO divider!)
      const postZs = [
        divStartZ + 0.02,
        (divStartZ + divEndZ) * 0.5,
        divEndZ - 0.02
      ];
      postZs.forEach((pz) => {
        const baseY = surfaceY(pz);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.92, 10), divPostMat);
        post.position.set(0, baseY + 0.46, pz);
        post.castShadow = true;
        dividerGroup.add(post);
      });

      dividerGroup.visible = !!(CONFIG.currentParameters && CONFIG.currentParameters.stairCenterDivider);
      stairGroup.add(dividerGroup);
      this.stairCenterDividerGroups[side] = dividerGroup;

      // Directional indicator arrows
      this.stairArrowGroups[side] = this.createStairArrowIndicators(stairGroup, stairW, -halfDepth, halfDepth);

      // Overhead Signboard
      const title = side === 'left' ? '左側樓梯' : '右側樓梯';
      const sub = `雙向通行 (寬${stairW.toFixed(2)}m 總長${(cfg.depth || 6.30).toFixed(2)}m 爬升${totalH.toFixed(2)}m)`;
      const signTex = this.createTextTexture(title, sub, '#ffffff', '#1e293b', '#64748b');
      const signGeo = new THREE.PlaneGeometry(1.20, 0.32);
      const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, side: THREE.FrontSide });
      const signMesh = new THREE.Mesh(signGeo, signMat);
      signMesh.position.set(0, 2.30, -halfDepth - 0.05);
      signMesh.userData = { labelId: `stairs-${side}`, baseY: 2.30 };
      stairGroup.add(signMesh);
      this.labels.push(signMesh);
      this.stairSignMeshes[side] = signMesh;

      this.scene.add(stairGroup);
      this.stairGroups[side] = stairGroup;
      this.facilityObjects.push({ type: 'stairs', side, object: stairGroup });
  }

  setStairRotation(side, angleDeg) {
    if (this.stairGroups && this.stairGroups[side]) {
      this.stairGroups[side].rotation.y = angleDeg * (Math.PI / 180);
      CONFIG.updateStairRotation(side, angleDeg);
    }
  }

  setSinkPosition(x, z) {
    CONFIG.sink.x = x;
    CONFIG.sink.z = z;
    CONFIG.sink.userStandX = x;
    CONFIG.sink.userStandZ = z - 0.40;
    if (CONFIG.currentParameters && CONFIG.currentParameters.layout) {
      CONFIG.currentParameters.layout.sinkX = x;
      CONFIG.currentParameters.layout.sinkZ = z;
    }
    const sinkObj = this.facilityObjects.find(f => f.type === 'sink');
    if (sinkObj) {
      sinkObj.x = x;
      sinkObj.z = z;
      sinkObj.interactionX = x;
      sinkObj.interactionZ = z - 0.40;
      if (sinkObj.group) {
        sinkObj.group.position.set(x, 0, z);
      }
    }
  }

  /**
   * Reorder 11 Recycling Stations along 5.78m recycling line
   * Step 9.5: Preserves exact initial slot X coordinates so untouched tableware crates never shift!
   */
  reorderRecyclingStations(orderArray) {
    if (!orderArray || orderArray.length !== 11) return;
    const slotXPositions = (this.initialSlotXPositions && this.initialSlotXPositions.length === 11)
      ? this.initialSlotXPositions
      : [-2.60, -2.08, -1.56, -1.04, -0.52, 0.00, 0.52, 1.04, 1.56, 2.08, 2.60];

    orderArray.forEach((stId, slotIdx) => {
      const targetX = slotXPositions[slotIdx];

      // 1. Update in CONFIG.recyclingStations
      const configSt = CONFIG.recyclingStations.find(s => s.id === stId);
      if (configSt) {
        configSt.x = targetX;
      }

      // 2. Update in this.facilityObjects and 3D group position
      const facObj = this.facilityObjects.find(f => f.id === stId);
      if (facObj) {
        facObj.x = targetX;
        facObj.interactionX = targetX;
        if (facObj.group) {
          facObj.group.position.x = targetX;
        }
      }
      if (this.recyclingStationGroups && this.recyclingStationGroups[stId]) {
        this.recyclingStationGroups[stId].position.x = targetX;
      }
    });

    console.log('[Facilities] Reordered recycling stations:', orderArray);
  }

  /**
   * Step 9.6: Toggle lower-flight-only central stair divider railing (After B: South Down/Entry, North Up/Exit; Before: no divider)
   */
  setStairCenterDivider(enabled) {
    const isDivided = !!enabled;
    ['left', 'right'].forEach(side => {
      if (this.stairCenterDividerGroups && this.stairCenterDividerGroups[side]) {
        this.stairCenterDividerGroups[side].visible = isDivided;
      }
      const arrows = this.stairArrowGroups?.[side];
      const signMesh = this.stairSignMeshes?.[side];
      const sideName = side === 'left' ? '左側樓梯' : '右側樓梯';
      if (arrows) {
        arrows.enterMesh.visible = true;
        arrows.enterChevron.visible = true;
        arrows.exitMesh.visible = true;
        arrows.exitChevron.visible = true;
        if (isDivided) {
          // Step 9.6: BOTH stairs have SOUTH (+Z) = Down/Entry, NORTH (-Z) = Up/Exit
          // Left (270 deg): world Z = +lx -> South = +laneX, North = -laneX
          // Right (90 deg): world Z = -lx -> South = -laneX, North = +laneX
          const laneX = Math.min(arrows.width * 0.24, 0.56);
          const enterLx = side === 'left' ? +laneX : -laneX;
          const exitLx = side === 'left' ? -laneX : +laneX;
          arrows.enterMesh.position.x = enterLx;
          arrows.enterChevron.position.x = enterLx;
          arrows.exitMesh.position.x = exitLx;
          arrows.exitChevron.position.x = exitLx;
        } else {
          arrows.enterMesh.position.x = -arrows.width * 0.22;
          arrows.enterChevron.position.x = -arrows.width * 0.22;
          arrows.exitMesh.position.x = arrows.width * 0.22;
          arrows.exitChevron.position.x = arrows.width * 0.22;
        }
      }
      if (signMesh) {
        signMesh.material.map = isDivided
          ? this.createTextTexture(`${sideName} — 下半階分流`, '南側下樓進入 ⬇ ｜ 北側上樓離場 ⬆', '#ffffff', '#0f172a', '#0284c7')
          : this.createTextTexture(sideName, '雙向通行 (無中央欄杆)', '#ffffff', '#1e293b', '#64748b');
        signMesh.material.needsUpdate = true;
      }
    });
  }

  createStairArrowIndicators(parent, width, zLow, zHigh) {
    const arrowGroup = new THREE.Group();

    const makeArrowShape = (w, len) => {
      const shape = new THREE.Shape();
      shape.moveTo(0, len / 2);
      shape.lineTo(w / 2, 0);
      shape.lineTo(w / 4, 0);
      shape.lineTo(w / 4, -len / 2);
      shape.lineTo(-w / 4, -len / 2);
      shape.lineTo(-w / 4, 0);
      shape.lineTo(-w / 2, 0);
      shape.closePath();
      return shape;
    };

    // Entering arrow cone & ground chevron pointing North (walking down stairs to Y=0)
    const enterCone = new THREE.ConeGeometry(0.12, 0.24, 4);
    enterCone.rotateX(-Math.PI / 2);
    enterCone.rotateY(Math.PI);
    const enterMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.85 });
    const enterMesh = new THREE.Mesh(enterCone, enterMat);
    enterMesh.position.set(-width * 0.22, 0.08, zLow + 0.35);
    arrowGroup.add(enterMesh);

    const enterChevronGeo = new THREE.ShapeGeometry(makeArrowShape(0.24, 0.35));
    enterChevronGeo.rotateX(-Math.PI / 2);
    enterChevronGeo.rotateY(Math.PI);
    const enterChevron = new THREE.Mesh(enterChevronGeo, new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
    enterChevron.position.set(-width * 0.22, 0.015, zLow + 0.35);
    arrowGroup.add(enterChevron);

    // Leaving arrow cone & ground chevron pointing South (walking up stairs to Y=0.72)
    const exitCone = new THREE.ConeGeometry(0.12, 0.24, 4);
    exitCone.rotateX(-Math.PI / 2);
    const exitMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.85 });
    const exitMesh = new THREE.Mesh(exitCone, exitMat);
    exitMesh.position.set(width * 0.22, 0.08, zLow + 0.35);
    arrowGroup.add(exitMesh);

    const exitChevronGeo = new THREE.ShapeGeometry(makeArrowShape(0.24, 0.35));
    exitChevronGeo.rotateX(-Math.PI / 2);
    const exitChevron = new THREE.Mesh(exitChevronGeo, new THREE.MeshBasicMaterial({ color: 0x3b82f6, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
    exitChevron.position.set(width * 0.22, 0.015, zLow + 0.35);
    arrowGroup.add(exitChevron);

    parent.add(arrowGroup);
    return { arrowGroup, enterMesh, enterChevron, exitMesh, exitChevron, width, zLow, zHigh };
  }

  updateStairDirectionMode(side, mode) {
    if (!this.stairSignMeshes || !this.stairArrowGroups) return;
    const signMesh = this.stairSignMeshes[side];
    const arrows = this.stairArrowGroups[side];
    if (!signMesh || !arrows) return;

    const sideName = side === 'left' ? '左側階梯' : '右側階梯';

    if (mode === 'entry_only') {
      arrows.enterMesh.visible = true;
      arrows.enterMesh.position.x = 0;
      arrows.enterChevron.visible = true;
      arrows.enterChevron.position.x = 0;
      arrows.exitMesh.visible = false;
      arrows.exitChevron.visible = false;

      signMesh.material.map = this.createTextTexture(
        `${sideName} — 單向入口`,
        '僅供進入餐廳 (Entry Only ⬇)',
        '#ffffff',
        '#065f46',
        '#10b981'
      );
      signMesh.material.needsUpdate = true;

    } else if (mode === 'exit_only') {
      arrows.enterMesh.visible = false;
      arrows.enterChevron.visible = false;
      arrows.exitMesh.visible = true;
      arrows.exitMesh.position.x = 0;
      arrows.exitChevron.visible = true;
      arrows.exitChevron.position.x = 0;

      signMesh.material.map = this.createTextTexture(
        `${sideName} — 單向出口`,
        '僅供離場上樓 (Exit Only ⬆)',
        '#ffffff',
        '#1e3a8a',
        '#3b82f6'
      );
      signMesh.material.needsUpdate = true;

    } else {
      arrows.enterMesh.visible = true;
      arrows.enterMesh.position.x = -arrows.width * 0.22;
      arrows.enterChevron.visible = true;
      arrows.enterChevron.position.x = -arrows.width * 0.22;
      arrows.exitMesh.visible = true;
      arrows.exitMesh.position.x = arrows.width * 0.22;
      arrows.exitChevron.visible = true;
      arrows.exitChevron.position.x = arrows.width * 0.22;

      signMesh.material.map = this.createTextTexture(
        sideName,
        '雙向通行 (可360°旋轉)',
        '#ffffff',
        '#1e293b',
        '#64748b'
      );
      signMesh.material.needsUpdate = true;
    }
  }

  /**
   * Top 11 Recycling Facilities - Strictly Ordered Left to Right
   * Reconstructed based on NTUST 1st Cafeteria real-world photos:
   * - Stations 4, 5, 6, 7: Connected 4-Unit Natural Oak Wood Sorting Cabinet with upper tray-resting shelf
   * - Stations 1, 2, 3, 8, 9, 10, 11: Authentic Taiwanese Blue & Green Plastic Crates on Mobile Dollies
   */
  buildTopRecyclingStations() {
    this.recyclingStationGroups = {};
    const stations = CONFIG.recyclingStations;
    const totalStations = stations.length;
    const leftBound = -2.6;
    const rightBound = 2.6;
    const stepX = (rightBound - leftBound) / (totalStations - 1);
    const zPos = -CONFIG.scene.corridorDepth / 2 - 0.25;

    this.initialSlotXPositions = [];

    stations.forEach((st, idx) => {
      const xPos = leftBound + idx * stepX;
      this.initialSlotXPositions.push(xPos);
      st.x = xPos;
      st.z = zPos;

      const group = new THREE.Group();
      group.position.set(xPos, 0, zPos);
      this.recyclingStationGroups[st.id] = group;

      let model;
      if (st.container === 'wooden_cabinet') {
        // Connected 4-unit natural wood sorting cabinet
        model = this.createWoodenCabinetUnit(st);
      } else {
        // Tableware recycling: authentic blue & green plastic crates on mobile 4-wheel dollies
        model = this.createPlasticCrateModel(st);
      }
      group.add(model);

      // Floating Chinese Numbered Signboard (Compact pill format)
      const signTex = this.createTextTexture(
        `${st.id}. ${st.name}`,
        st.enName,
        '#ffffff',
        '#0f172a',
        st.container === 'wooden_cabinet' ? (st.color || '#d97706') : (st.color || '#005bbb')
      );
      const signGeo = new THREE.PlaneGeometry(0.44, 0.16);
      const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, side: THREE.FrontSide });
      const signMesh = new THREE.Mesh(signGeo, signMat);
      const signBaseY = st.container === 'wooden_cabinet' ? 1.48 : 1.25;
      signMesh.position.set(0, signBaseY, 0.05);
      signMesh.userData = { labelId: `station-${st.id}`, baseY: signBaseY };
      group.add(signMesh);
      this.labels.push(signMesh);
      this.recyclingSignMeshes[st.id] = signMesh;

      // Step 9.7 Item 4: Extra vertical signboard pole above recycling area removed (labels remain intact & toggleable)

      // Student Standing Footprint Interaction Zone in front of facility
      const footprintGeo = new THREE.PlaneGeometry(0.45, 0.45);
      footprintGeo.rotateX(-Math.PI / 2);
      const footprintColor = st.container === 'wooden_cabinet' ? (st.color || 0xd97706) : (st.color || 0x005bbb);
      const footprintMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(footprintColor),
        transparent: true,
        opacity: 0.25,
        depthWrite: false
      });
      const footprint = new THREE.Mesh(footprintGeo, footprintMat);
      footprint.position.set(0, 0.005, 0.42);
      group.add(footprint);

      this.scene.add(group);
      this.facilityObjects.push({
        id: st.id,
        name: st.name,
        type: st.type,
        category: st.category,
        x: xPos,
        z: zPos,
        interactionX: xPos,
        interactionZ: zPos + 0.42,
        group: group
      });
    });
  }

  /**
   * Procedural Natural Oak Wood Sorting Cabinet Unit (Stations 4, 5, 6, 7)
   * Matches cafeteria photo: wood cabinet body, top chute opening with stainless liner,
   * raised backboard with upper horizontal tray-resting shelf, caster wheels underneath.
   */
  createWoodenCabinetUnit(st) {
    const cabGroup = new THREE.Group();
    // Exact measured dimensions: Single cabinet 0.6875m W x 0.72m D x 0.95m H (4 units = 2.75m total)
    const w = 0.6875;
    const d = 0.72;
    const h = 0.95;

    // 1. Main Oak Wood Cabinet Body
    const bodyGeo = new THREE.BoxGeometry(w, h, d);
    const body = new THREE.Mesh(bodyGeo, this.matWoodCabinet);
    body.position.y = h / 2 + 0.06; // Raised 6cm for caster wheels
    body.castShadow = true;
    body.receiveShadow = true;
    cabGroup.add(body);

    // Front door seams / grooves for realistic cabinet look
    const seamGeo = new THREE.BoxGeometry(w * 0.92, 0.008, 0.01);
    const seam = new THREE.Mesh(seamGeo, this.matWoodCabinetTrim);
    seam.position.set(0, 0.42, d / 2 + 0.005);
    cabGroup.add(seam);

    // 2. Base Caster Wheels (4 wheels)
    const casterMat = this.matDarkMetal;
    [[-w / 2 + 0.08, -d / 2 + 0.08], [w / 2 - 0.08, -d / 2 + 0.08], [-w / 2 + 0.08, d / 2 - 0.08], [w / 2 - 0.08, d / 2 - 0.08]].forEach(([cx, cz]) => {
      const wheelGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.024, 10);
      wheelGeo.rotateZ(Math.PI / 2);
      const wheel = new THREE.Mesh(wheelGeo, casterMat);
      wheel.position.set(cx, 0.03, cz);
      cabGroup.add(wheel);
    });

    // 3. Top Disposal Opening / Stainless Steel Chute Liner
    const chuteGeo = new THREE.BoxGeometry(w * 0.70, 0.04, d * 0.50);
    const chute = new THREE.Mesh(chuteGeo, this.matStainless);
    chute.position.set(0, h + 0.06, 0.02);
    cabGroup.add(chute);

    const holeGeo = new THREE.BoxGeometry(w * 0.56, 0.05, d * 0.38);
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const hole = new THREE.Mesh(holeGeo, holeMat);
    hole.position.set(0, h + 0.07, 0.02);
    cabGroup.add(hole);

    // 4. Raised Backboard with Top Shelf for Trays (Authentic Cafeteria feature)
    const backH = 0.48;
    const backGeo = new THREE.BoxGeometry(w, backH, 0.03);
    const back = new THREE.Mesh(backGeo, this.matWoodCabinet);
    back.position.set(0, h + 0.06 + backH / 2, -d / 2 + 0.015);
    back.castShadow = true;
    cabGroup.add(back);

    // Top horizontal tray-resting shelf
    const shelfGeo = new THREE.BoxGeometry(w, 0.025, 0.28);
    const shelf = new THREE.Mesh(shelfGeo, this.matWoodCabinet);
    shelf.position.set(0, h + 0.06 + backH, -d / 2 + 0.14);
    shelf.castShadow = true;
    cabGroup.add(shelf);

    // Shelf edge retention lip
    const shelfLipGeo = new THREE.BoxGeometry(w, 0.03, 0.015);
    const shelfLip = new THREE.Mesh(shelfLipGeo, this.matWoodCabinetTrim);
    shelfLip.position.set(0, h + 0.06 + backH + 0.015, -d / 2 + 0.28);
    cabGroup.add(shelfLip);

    // Empty tray resting on the top shelf
    const trayGeo = new THREE.BoxGeometry(w * 0.85, 0.018, 0.24);
    const trayMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 });
    const tray = new THREE.Mesh(trayGeo, trayMat);
    tray.position.set(0, h + 0.06 + backH + 0.02, -d / 2 + 0.14);
    cabGroup.add(tray);

    // 5. Front Category Signboard on Cabinet Face
    const labelTex = this.createTextTexture(st.name, st.enName, '#f8fafc', '#0f172a', st.color || '#3b82f6');
    const labelGeo = new THREE.PlaneGeometry(0.42, 0.18);
    const labelMat = new THREE.MeshBasicMaterial({ map: labelTex });
    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.set(0, h * 0.62, d / 2 + 0.006);
    cabGroup.add(labelMesh);

    return cabGroup;
  }

  /**
   * Procedural Authentic Taiwanese Plastic Crate on Mobile Dolly (Stations 1, 2, 3, 8, 9, 10, 11)
   * Supports Blue / Green colors and 1-tier / 2-tier stacking.
   */
  createPlasticCrateModel(st) {
    const group = new THREE.Group();
    // Measured dimensions: Single crate 0.60m W x 0.40m D x 0.30m H, Dolly platform 0.65m W x 0.45m D x 0.10m H
    const w = 0.60;
    const d = 0.40;
    const h = 0.30;

    const isGreen = st.container === 'green_crate' || st.color === '#16a34a' || st.type === 'chopsticks';
    const crateMat = isGreen ? this.matGreenCrate : this.matBlueCrate;
    const crateDarkMat = isGreen ? this.matGreenCrateDark : this.matBlueCrateDark;

    // 1. Mobile 4-Wheel Flatbed Dolly Platform (0.65m x 0.45m x 0.10m)
    const dollyW = 0.65;
    const dollyD = 0.45;
    const dollyH = 0.10;
    const wheelR = 0.035;
    const wheelY = wheelR;

    const dollyGeo = new THREE.BoxGeometry(dollyW, dollyH, dollyD);
    const dollyMat = this.matDarkMetal;
    const dolly = new THREE.Mesh(dollyGeo, dollyMat);
    dolly.position.y = wheelR * 2 + dollyH / 2;
    dolly.castShadow = true;
    group.add(dolly);

    // Dolly Corner Bumpers
    [[-dollyW / 2, -dollyD / 2], [dollyW / 2, -dollyD / 2], [-dollyW / 2, dollyD / 2], [dollyW / 2, dollyD / 2]].forEach(([cx, cz]) => {
      const bumperGeo = new THREE.BoxGeometry(0.035, dollyH + 0.02, 0.035);
      const bumper = new THREE.Mesh(bumperGeo, this.matStainless);
      bumper.position.set(cx, wheelR * 2 + dollyH / 2, cz);
      group.add(bumper);
    });

    // 4 Swivel Wheels
    [[-dollyW / 2 + 0.06, -dollyD / 2 + 0.06], [dollyW / 2 - 0.06, -dollyD / 2 + 0.06], [-dollyW / 2 + 0.06, dollyD / 2 - 0.06], [dollyW / 2 - 0.06, dollyD / 2 - 0.06]].forEach(([wx, wz]) => {
      const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.022, 10);
      wheelGeo.rotateZ(Math.PI / 2);
      const wheel = new THREE.Mesh(wheelGeo, this.matDarkMetal);
      wheel.position.set(wx, wheelR, wz);
      group.add(wheel);
    });

    // Ergonomic stand / riser for optimal working height matching target 0.65m (left) and 0.85m (right)
    const targetHeight = (st.id && st.id >= 8) ? 0.85 : 0.65;
    const tiers = st.crateTier || 1;
    const totalCrateH = tiers * h;
    const standH = Math.max(0.04, targetHeight - (wheelR * 2 + dollyH) - totalCrateH);

    const standGeo = new THREE.BoxGeometry(w * 0.96, standH, d * 0.96);
    const standMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });
    const stand = new THREE.Mesh(standGeo, standMat);
    stand.position.y = wheelR * 2 + dollyH + standH / 2;
    stand.castShadow = true;
    group.add(stand);

    // 2. Build Single or Double Stacked Crates (0.60 x 0.40 x 0.30m)
    const baseY = wheelR * 2 + dollyH + standH;

    for (let t = 0; t < tiers; t++) {
      const crateGroup = this.buildSingleCrateMesh(w, d, h, crateMat, crateDarkMat);
      crateGroup.position.y = baseY + t * h;
      group.add(crateGroup);

      // Populate tableware contents in top crate
      if (t === tiers - 1) {
        this.populateCrateContents(crateGroup, st, w, d, h);
      }
    }

    return group;
  }

  buildSingleCrateMesh(w, d, h, mat, darkMat) {
    const crateGroup = new THREE.Group();
    const wallThick = 0.02;

    // Bottom Base
    const baseGeo = new THREE.BoxGeometry(w, wallThick, d);
    const base = new THREE.Mesh(baseGeo, mat);
    base.position.y = wallThick / 2;
    base.castShadow = true;
    crateGroup.add(base);

    // Front & Back Walls
    const fbGeo = new THREE.BoxGeometry(w, h, wallThick);
    const front = new THREE.Mesh(fbGeo, mat);
    front.position.set(0, h / 2, d / 2 - wallThick / 2);
    front.castShadow = true;
    crateGroup.add(front);

    const back = new THREE.Mesh(fbGeo, mat);
    back.position.set(0, h / 2, -d / 2 + wallThick / 2);
    back.castShadow = true;
    crateGroup.add(back);

    // Left & Right Walls
    const lrGeo = new THREE.BoxGeometry(wallThick, h, d - wallThick * 2);
    const left = new THREE.Mesh(lrGeo, mat);
    left.position.set(-w / 2 + wallThick / 2, h / 2, 0);
    left.castShadow = true;
    crateGroup.add(left);

    const right = new THREE.Mesh(lrGeo, mat);
    right.position.set(w / 2 - wallThick / 2, h / 2, 0);
    right.castShadow = true;
    crateGroup.add(right);

    // Top Rim Lip
    const rimGeo = new THREE.BoxGeometry(w + 0.025, 0.02, d + 0.025);
    const rim = new THREE.Mesh(rimGeo, darkMat);
    rim.position.y = h;
    rim.castShadow = true;
    crateGroup.add(rim);

    // Vertical Reinforcing Ribs on Sides
    [-0.14, -0.07, 0.0, 0.07, 0.14].forEach(rx => {
      const ribGeo = new THREE.BoxGeometry(0.015, h - 0.02, 0.012);
      const fRib = new THREE.Mesh(ribGeo, darkMat);
      fRib.position.set(rx, h / 2, d / 2 + 0.006);
      crateGroup.add(fRib);

      const bRib = new THREE.Mesh(ribGeo, darkMat);
      bRib.position.set(rx, h / 2, -d / 2 - 0.006);
      crateGroup.add(bRib);
    });

    [-0.08, 0.0, 0.08].forEach(rz => {
      const ribGeo = new THREE.BoxGeometry(0.012, h - 0.02, 0.015);
      const lRib = new THREE.Mesh(ribGeo, darkMat);
      lRib.position.set(-w / 2 - 0.006, h / 2, rz);
      crateGroup.add(lRib);

      const rRib = new THREE.Mesh(ribGeo, darkMat);
      rRib.position.set(w / 2 + 0.006, h / 2, rz);
      crateGroup.add(rRib);
    });

    // Side Handle Grips
    [-w / 2 - 0.008, w / 2 + 0.008].forEach(hx => {
      const handleGeo = new THREE.BoxGeometry(0.018, 0.03, 0.10);
      const handle = new THREE.Mesh(handleGeo, darkMat);
      handle.position.set(hx, h * 0.72, 0);
      crateGroup.add(handle);
    });

    return crateGroup;
  }

  /**
   * Fill blue/green crate with corresponding utensils/bowls/trays
   */
  populateCrateContents(parent, st, w, d, h) {
    if (st.type === 'spoon') {
      // Silver spoons laid inside crate
      for (let i = 0; i < 14; i++) {
        const spoonGroup = new THREE.Group();
        const bowlGeo = new THREE.SphereGeometry(0.025, 8, 8);
        const bowl = new THREE.Mesh(bowlGeo, this.matStainless);
        bowl.scale.set(1.2, 0.4, 0.8);
        spoonGroup.add(bowl);

        const handleGeo = new THREE.CylinderGeometry(0.004, 0.005, 0.12, 6);
        handleGeo.rotateZ(Math.PI / 2);
        const handle = new THREE.Mesh(handleGeo, this.matStainless);
        handle.position.x = -0.06;
        spoonGroup.add(handle);

        spoonGroup.position.set((Math.random() - 0.5) * (w * 0.65), 0.03 + (i * 0.006), (Math.random() - 0.5) * (d * 0.6));
        spoonGroup.rotation.y = (Math.random() - 0.5) * 1.5;
        parent.add(spoonGroup);
      }

    } else if (st.type === 'chopsticks') {
      // Dark/Wooden chopsticks inside crate
      const chopMat = new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.6 });
      for (let i = 0; i < 24; i++) {
        const stickGeo = new THREE.CylinderGeometry(0.003, 0.002, 0.22, 6);
        stickGeo.rotateZ(Math.PI / 2);
        const stick = new THREE.Mesh(stickGeo, chopMat);
        stick.position.set((Math.random() - 0.5) * (w * 0.6), 0.03 + (i * 0.004), (Math.random() - 0.5) * (d * 0.6));
        stick.rotation.y = (Math.random() - 0.5) * 0.5;
        parent.add(stick);
      }

    } else if (st.type === 'tray') {
      // Stacked flat cafeteria trays inside crate
      for (let i = 0; i < 6; i++) {
        const trayGeo = new THREE.BoxGeometry(w * 0.88, 0.015, d * 0.85);
        const trayMat = new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0x0284c7 : 0x0ea5e9,
          roughness: 0.3
        });
        const tray = new THREE.Mesh(trayGeo, trayMat);
        tray.position.set(0, 0.02 + i * 0.018, 0);
        tray.castShadow = true;
        parent.add(tray);
      }

    } else if (st.type === 'small_bowl') {
      // Stacks of small white ceramic/melamine bowls
      const bowlRadius = 0.065;
      const bowlGeo = new THREE.CylinderGeometry(bowlRadius, bowlRadius * 0.6, 0.05, 12, 1, true);

      [[-0.10, -0.06], [0.0, -0.06], [0.10, -0.06], [-0.10, 0.06], [0.0, 0.06], [0.10, 0.06]].forEach(([bx, bz]) => {
        for (let l = 0; l < 4; l++) {
          const bowl = new THREE.Mesh(bowlGeo, this.matPorcelain);
          bowl.position.set(bx, 0.03 + l * 0.025, bz);
          bowl.castShadow = true;
          parent.add(bowl);
        }
      });

    } else if (st.type === 'large_bowl') {
      // Stacks of large noodle/soup bowls
      const bowlRadius = 0.088;
      const bowlGeo = new THREE.CylinderGeometry(bowlRadius, bowlRadius * 0.55, 0.065, 14, 1, true);

      [[-0.09, 0], [0.09, 0]].forEach(([bx, bz]) => {
        for (let l = 0; l < 4; l++) {
          const bowl = new THREE.Mesh(bowlGeo, this.matPorcelain);
          bowl.position.set(bx, 0.04 + l * 0.03, bz);
          bowl.castShadow = true;
          parent.add(bowl);
        }
      });
    }
  }

  /**
   * Handwashing Sink (洗手台) - Bottom right near right stairs
   * Reconstructed based on NTUST Cafeteria photo:
   * - Stainless rectangular basin on tubular metal frame with lower shelf
   * - Chrome faucet facing North into corridor
   * - Soap dispenser & wall-mounted rectangular mirror
   */
  buildHandwashingSink() {
    const cfg = CONFIG.sink;
    const sinkGroup = new THREE.Group();
    sinkGroup.position.set(cfg.x, 0, cfg.z);

    // Exact measured dimensions: Sink 0.60m W x 0.50m D x 0.85m H, Mirror 0.45m W x 0.02m D x 0.65m H
    // Positioned 0.15m from the edge of the right stairs
    const halfW = cfg.width / 2;
    const halfD = cfg.depth / 2;
    const topH = 0.08;
    const legH = cfg.height - topH;

    // 1. Tubular Metal Stand Frame (4 Silver Legs)
    const legRadius = 0.016;
    [[-halfW + 0.035, -halfD + 0.035], [halfW - 0.035, -halfD + 0.035], [-halfW + 0.035, halfD - 0.035], [halfW - 0.035, halfD - 0.035]].forEach(([lx, lz]) => {
      const legGeo = new THREE.CylinderGeometry(legRadius, legRadius, legH, 10);
      const leg = new THREE.Mesh(legGeo, this.matSilverFrame);
      leg.position.set(lx, legH / 2, lz);
      leg.castShadow = true;
      sinkGroup.add(leg);
    });

    // Lower storage slatted shelf
    const shelfGeo = new THREE.BoxGeometry(cfg.width * 0.88, 0.02, cfg.depth * 0.85);
    const shelf = new THREE.Mesh(shelfGeo, this.matSilverFrame);
    shelf.position.set(0, 0.22, 0);
    sinkGroup.add(shelf);

    // 2. Stainless Steel Basin Top (0.60 x 0.50 x 0.85m total height)
    const topGeo = new THREE.BoxGeometry(cfg.width, topH, cfg.depth);
    const top = new THREE.Mesh(topGeo, this.matStainless);
    top.position.y = legH + topH / 2;
    top.castShadow = true;
    sinkGroup.add(top);

    // Recessed Inner Basin (Facing North: z = -0.04)
    const basinGeo = new THREE.BoxGeometry(cfg.width * 0.75, 0.16, cfg.depth * 0.68);
    const basin = new THREE.Mesh(basinGeo, this.matStainless);
    basin.position.set(0, cfg.height - 0.08, -0.02);
    sinkGroup.add(basin);

    // Simulated Water
    const waterGeo = new THREE.PlaneGeometry(cfg.width * 0.70, cfg.depth * 0.62);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65, roughness: 0.1 });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.position.set(0, cfg.height - 0.06, -0.02);
    sinkGroup.add(water);

    // 3. Chrome Gooseneck Faucet
    const faucetGroup = new THREE.Group();
    faucetGroup.position.set(0, cfg.height, 0.12);

    const stemGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.20, 10);
    const stem = new THREE.Mesh(stemGeo, this.matSilverFrame);
    stem.position.y = 0.10;
    faucetGroup.add(stem);

    const spoutGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.14, 8);
    spoutGeo.rotateX(-Math.PI / 3);
    const spout = new THREE.Mesh(spoutGeo, this.matSilverFrame);
    spout.position.set(0, 0.20, -0.04);
    faucetGroup.add(spout);
    sinkGroup.add(faucetGroup);

    // Soap Dispenser
    const soapGeo = new THREE.CylinderGeometry(0.030, 0.030, 0.14, 10);
    const soapMat = new THREE.MeshStandardMaterial({ color: 0x6ee7b7, roughness: 0.2 });
    const soap = new THREE.Mesh(soapGeo, soapMat);
    soap.position.set(cfg.width * 0.32, cfg.height + 0.07, 0.08);
    sinkGroup.add(soap);

    // 4. Mirror (0.45m W x 0.02m D x 0.65m H) mounted behind sink
    const mirrorW = cfg.mirrorWidth || 0.45;
    const mirrorH = cfg.mirrorHeight || 0.65;
    const mirrorD = cfg.mirrorDepth || 0.02;
    const mirrorCenterY = cfg.height + mirrorH / 2 + 0.10;

    const mirrorFrameGeo = new THREE.BoxGeometry(mirrorW + 0.04, mirrorH + 0.04, mirrorD + 0.015);
    const mirrorFrame = new THREE.Mesh(mirrorFrameGeo, this.matSilverFrame);
    mirrorFrame.position.set(0, mirrorCenterY, halfD + mirrorD / 2);
    mirrorFrame.castShadow = true;
    sinkGroup.add(mirrorFrame);

    const mirrorGlassGeo = new THREE.BoxGeometry(mirrorW, mirrorH, mirrorD);
    const mirrorGlass = new THREE.Mesh(mirrorGlassGeo, this.matMirror);
    mirrorGlass.position.set(0, mirrorCenterY, halfD);
    sinkGroup.add(mirrorGlass);

    // Signboard overhead
    const signTex = this.createTextTexture('洗手台', 'Handwashing Sink', '#ffffff', '#0f172a', '#38bdf8');
    const signGeo = new THREE.PlaneGeometry(0.52, 0.20);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, side: THREE.FrontSide });
    const signMesh = new THREE.Mesh(signGeo, signMat);
    const sinkSignY = mirrorCenterY + mirrorH / 2 + 0.18;
    signMesh.position.set(0, sinkSignY, halfD);
    signMesh.userData = { labelId: 'sink', baseY: sinkSignY };
    sinkGroup.add(signMesh);
    this.labels.push(signMesh);
    this.sinkSignMesh = signMesh;

    // Standing Footprint Zone on North side of sink
    const queueGeo = new THREE.PlaneGeometry(0.55, 0.50);
    queueGeo.rotateX(-Math.PI / 2);
    const queueMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25 });
    const queueArea = new THREE.Mesh(queueGeo, queueMat);
    queueArea.position.set(0, 0.005, -halfD - 0.20);
    sinkGroup.add(queueArea);

    this.scene.add(sinkGroup);
    this.beforeSinkGroup = sinkGroup;
    this.facilityObjects.push({
      type: 'sink',
      name: '洗手台',
      x: cfg.x,
      z: cfg.z,
      interactionX: cfg.userStandX,
      interactionZ: cfg.userStandZ,
      group: sinkGroup
    });
  }

  /**
   * Step 9.6: Build After B Reorganized North-Side Tableware Crates (Left 4 + Right 4) & Dual North Sinks (Left + Right)
   * Kept hidden in Before layout so Before remains 100% untouched!
   */
  buildAfterBFacilities() {
    const ab = CONFIG.afterBConfig;
    if (!ab) return;

    this.afterBStationGroups = {};
    this.afterBSinkGroups = {};

    // 1. Build 8 symmetric tableware crates (101..104 Left, 105..108 Right) — NO overhead poles (Step 9.7 Item 4)!
    ab.stations.filter(st => st.container !== 'wooden_cabinet').forEach((st) => {
      const group = new THREE.Group();
      group.position.set(st.x, 0, st.z);

      const model = this.createPlasticCrateModel(st);
      model.rotation.y = Math.PI / 2;
      model.scale.set(0.92, 1.0, 0.86);
      group.add(model);

      // Compact floating overhead signboard (no vertical pole)
      const signTex = this.createTextTexture(st.name, st.enName, '#ffffff', '#0f172a', st.color || '#005bbb');
      const signGeo = new THREE.PlaneGeometry(0.36, 0.14);
      const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, side: THREE.FrontSide });
      const signMesh = new THREE.Mesh(signGeo, signMat);
      signMesh.position.set(0, 1.24, 0.05);
      signMesh.userData = { labelId: `station-ab-${st.id}`, baseY: 1.24, layoutHidden: true };
      signMesh.visible = false;
      group.add(signMesh);
      this.labels.push(signMesh);
      this.afterBStationSignMeshes[st.id] = signMesh;

      const fpGeo = new THREE.PlaneGeometry(0.36, 0.40);
      fpGeo.rotateX(-Math.PI / 2);
      const fp = new THREE.Mesh(fpGeo, new THREE.MeshBasicMaterial({
        color: new THREE.Color(st.color || '#005bbb'),
        transparent: true,
        opacity: 0.22,
        depthWrite: false
      }));
      fp.position.set(0, 0.005, 0.48);
      group.add(fp);

      group.visible = false;
      this.scene.add(group);
      this.afterBStationGroups[st.id] = group;
    });

    // 2. Step 9.7 Item 3: Build Dual Stair-Top Sinks beside Left & Right 1.00m Top Platforms (Y = 2.89m)
    Object.values(ab.sinks).forEach((sCfg) => {
      const sinkY = sCfg.y || 2.89;
      const sinkGroup = new THREE.Group();
      sinkGroup.position.set(sCfg.x, sinkY, sCfg.z);
      sinkGroup.rotation.y = Math.PI; // Mirror on outer North side (-Z), faucet & basin face South (+Z) toward Top Platform!

      // Supporting flat deck extension beneath top-platform sink matching stair platform material & height
      const deckW = 0.86;
      const deckD = 0.58;
      const deckSlab = new THREE.Mesh(
        new THREE.BoxGeometry(deckW, sinkY, deckD),
        new THREE.MeshStandardMaterial({ color: 0xd8dde6, roughness: 0.62 })
      );
      deckSlab.position.set(0, -sinkY / 2, 0.02);
      deckSlab.castShadow = true;
      deckSlab.receiveShadow = true;
      sinkGroup.add(deckSlab);

      // Backing low tile wall behind top-platform mirror
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(deckW, 1.85, 0.08), this.matTileWall);
      backWall.position.set(0, 0.925, (sCfg.depth / 2) + 0.05);
      backWall.castShadow = true;
      sinkGroup.add(backWall);

      const halfW = sCfg.width / 2;
      const halfD = sCfg.depth / 2;
      const topH = 0.08;
      const legH = sCfg.height - topH;

      const legRadius = 0.015;
      [[-halfW + 0.035, -halfD + 0.035], [halfW - 0.035, -halfD + 0.035], [-halfW + 0.035, halfD - 0.035], [halfW - 0.035, halfD - 0.035]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(legRadius, legRadius, legH, 10), this.matSilverFrame);
        leg.position.set(lx, legH / 2, lz);
        leg.castShadow = true;
        sinkGroup.add(leg);
      });

      const shelf = new THREE.Mesh(new THREE.BoxGeometry(sCfg.width * 0.88, 0.02, sCfg.depth * 0.85), this.matSilverFrame);
      shelf.position.set(0, 0.22, 0);
      sinkGroup.add(shelf);

      const top = new THREE.Mesh(new THREE.BoxGeometry(sCfg.width, topH, sCfg.depth), this.matStainless);
      top.position.y = legH + topH / 2;
      top.castShadow = true;
      sinkGroup.add(top);

      const basin = new THREE.Mesh(new THREE.BoxGeometry(sCfg.width * 0.75, 0.16, sCfg.depth * 0.68), this.matStainless);
      basin.position.set(0, sCfg.height - 0.08, -0.02);
      sinkGroup.add(basin);

      const waterGeo = new THREE.PlaneGeometry(sCfg.width * 0.70, sCfg.depth * 0.62);
      waterGeo.rotateX(-Math.PI / 2);
      const water = new THREE.Mesh(waterGeo, new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65, roughness: 0.1 }));
      water.position.set(0, sCfg.height - 0.06, -0.02);
      sinkGroup.add(water);

      // Chrome Gooseneck Faucet
      const faucetGroup = new THREE.Group();
      faucetGroup.position.set(0, sCfg.height, 0.12);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.20, 10), this.matSilverFrame);
      stem.position.y = 0.10;
      faucetGroup.add(stem);
      const spoutGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.14, 8);
      spoutGeo.rotateX(-Math.PI / 3);
      const spout = new THREE.Mesh(spoutGeo, this.matSilverFrame);
      spout.position.set(0, 0.20, -0.04);
      faucetGroup.add(spout);
      sinkGroup.add(faucetGroup);

      // Soap Dispenser
      const soap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0x6ee7b7, roughness: 0.2 }));
      soap.position.set(sCfg.width * 0.30, sCfg.height + 0.07, 0.08);
      sinkGroup.add(soap);

      // Wall-mounted Mirror on North back edge
      const mirrorW = sCfg.mirrorWidth || 0.45;
      const mirrorH = sCfg.mirrorHeight || 0.65;
      const mirrorD = sCfg.mirrorThickness || 0.02;
      const mirrorCenterY = sCfg.height + mirrorH / 2 + 0.10;

      const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(mirrorW + 0.04, mirrorH + 0.04, mirrorD + 0.015), this.matSilverFrame);
      mirrorFrame.position.set(0, mirrorCenterY, halfD + mirrorD / 2);
      mirrorFrame.castShadow = true;
      sinkGroup.add(mirrorFrame);

      const mirrorGlass = new THREE.Mesh(new THREE.BoxGeometry(mirrorW, mirrorH, mirrorD), this.matMirror);
      mirrorGlass.position.set(0, mirrorCenterY, halfD);
      sinkGroup.add(mirrorGlass);

      // Overhead Signboard
      const signTex = this.createTextTexture(sCfg.name, sCfg.enName, '#ffffff', '#0f172a', '#0284c7');
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.54, 0.20),
        new THREE.MeshBasicMaterial({ map: signTex, transparent: true, side: THREE.FrontSide })
      );
      const sinkSignY = mirrorCenterY + mirrorH / 2 + 0.18;
      signMesh.position.set(0, sinkSignY, halfD);
      signMesh.userData = { labelId: sCfg.id, baseY: sinkSignY, layoutHidden: true };
      signMesh.visible = false;
      sinkGroup.add(signMesh);
      this.labels.push(signMesh);
      this.afterBSinkSignMeshes[sCfg.id] = signMesh;

      // Standing Footprint Zone on South (corridor) side of sink
      const queueGeo = new THREE.PlaneGeometry(0.50, 0.45);
      queueGeo.rotateX(-Math.PI / 2);
      const queueArea = new THREE.Mesh(queueGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25, depthWrite: false }));
      queueArea.position.set(0, 0.005, -halfD - 0.22);
      sinkGroup.add(queueArea);

      sinkGroup.visible = false;
      this.scene.add(sinkGroup);
      this.afterBSinkGroups[sCfg.id] = sinkGroup;
    });
  }

  /**
   * Step 9.8: Keep After B stair-top sinks aligned flush with Left & Right stair top platforms
   * whenever stair length (depth) or topLandingDepth changes.
   */
  syncAfterBTopSinksToStairs() {
    if (!CONFIG.afterBConfig?.sinks || !this.afterBSinkGroups) return;
    ['left', 'right'].forEach((side) => {
      const sinkKey = side === 'left' ? 'sink_left' : 'sink_right';
      const sCfg = CONFIG.afterBConfig.sinks[sinkKey];
      const grp = this.afterBSinkGroups[sinkKey];
      const stCfg = CONFIG.stairs[side];
      if (!sCfg || !grp || !stCfg) return;

      const signDir = side === 'left' ? -1 : 1;
      const topDepth = stCfg.topLandingDepth || 1.00;
      const topCenterX = stCfg.centerX + signDir * ((stCfg.depth || 6.30) / 2 + topDepth / 2);
      const topY = stCfg.height || 2.89;
      const northSinkZ = (stCfg.centerZ || 0) - (stCfg.width || 2.40) / 2 - (sCfg.depth || 0.50) / 2;

      sCfg.x = Number(topCenterX.toFixed(3));
      sCfg.y = Number(topY.toFixed(3));
      sCfg.z = Number(northSinkZ.toFixed(3));
      sCfg.userStandX = sCfg.x;
      sCfg.userStandY = sCfg.y;
      sCfg.userStandZ = Number((northSinkZ + 0.53).toFixed(3));

      grp.position.set(sCfg.x, sCfg.y, sCfg.z);
    });
  }

  /**
   * Step 9.6 / 9.8: Switch cleanly between Before (11 stations + South-East Sink) and After B (12 symmetric stations + ONLY Dual Stair-Top Sinks)
   */
  applyLayoutMode(layoutId) {
    const isAfterB = layoutId === 'afterB';

    // 1. Toggle Before-only tableware crates (1,2,3, 8,9,10,11) and Before South-East Ground-Floor Sink
    [1, 2, 3, 8, 9, 10, 11].forEach((id) => {
      if (this.recyclingStationGroups && this.recyclingStationGroups[id]) {
        this.recyclingStationGroups[id].visible = !isAfterB;
      }
      if (this.recyclingSignMeshes && this.recyclingSignMeshes[id]) {
        this.recyclingSignMeshes[id].userData.layoutHidden = isAfterB;
        if (isAfterB) this.recyclingSignMeshes[id].visible = false;
      }
    });
    if (this.beforeSinkGroup) {
      this.beforeSinkGroup.visible = !isAfterB;
    }
    if (this.sinkSignMesh) {
      this.sinkSignMesh.userData.layoutHidden = isAfterB;
      if (isAfterB) this.sinkSignMesh.visible = false;
    }

    // 2. Toggle After B tableware crates (101..108), After B Stair-Top Sinks (ONLY sinks in After B!),
    //    and North Top-Platform Parapet + Handrail openings so railings NEVER block Top Sinks!
    Object.entries(this.afterBStationGroups || {}).forEach(([stId, grp]) => {
      grp.visible = isAfterB;
      const lbl = this.afterBStationSignMeshes?.[stId];
      if (lbl) {
        lbl.userData.layoutHidden = !isAfterB;
        lbl.visible = isAfterB && (this.labelsVisible !== false);
      }
    });
    Object.entries(this.afterBSinkGroups || {}).forEach(([sId, grp]) => {
      grp.visible = isAfterB;
      const lbl = this.afterBSinkSignMeshes?.[sId];
      if (lbl) {
        lbl.userData.layoutHidden = !isAfterB;
        lbl.visible = isAfterB && (this.labelsVisible !== false);
      }
    });
    ['left', 'right'].forEach((side) => {
      if (this.topPlatformNorthParapets?.[side]) {
        this.topPlatformNorthParapets[side].visible = !isAfterB;
      }
      if (this.topPlatformNorthRailings?.[side]) {
        this.topPlatformNorthRailings[side].visible = !isAfterB;
      }
    });

    // 3. Position & Label Central 4 Wooden Sorting Cabinets
    if (isAfterB && CONFIG.afterBConfig) {
      // Step 9.6 / 9.7 After B Order (Left -> Right): 塑膠 (#6) -> 一般垃圾 (#4) -> 廚餘 (#7) -> 紙類 (#5)
      const abCabs = CONFIG.afterBConfig.stations.filter(s => s.container === 'wooden_cabinet');
      abCabs.forEach((st) => {
        const grp = this.recyclingStationGroups?.[st.id];
        if (grp) {
          grp.visible = true;
          grp.position.x = st.x;
          grp.scale.set(0.87, 1.0, 1.0); // Spacious 0.60m pitch (-0.90, -0.30, +0.30, +0.90)
        }
        const signMesh = this.recyclingSignMeshes?.[st.id];
        if (signMesh) {
          signMesh.userData.layoutHidden = false;
          signMesh.material.map = this.createTextTexture(st.name, st.enName, '#ffffff', '#0f172a', st.color || '#d97706');
          signMesh.material.needsUpdate = true;
          signMesh.scale.set(1.14, 1.0, 1.0);
        }
      });
    } else {
      // Restore Before layout 100% identically!
      const slotXPositions = (this.initialSlotXPositions && this.initialSlotXPositions.length === 11)
        ? this.initialSlotXPositions
        : [-2.60, -2.08, -1.56, -1.04, -0.52, 0.00, 0.52, 1.04, 1.56, 2.08, 2.60];

      CONFIG.recyclingStations.forEach((st, idx) => {
        const targetX = slotXPositions[idx];
        st.x = targetX;
        const grp = this.recyclingStationGroups?.[st.id];
        if (grp) {
          grp.visible = true;
          grp.position.x = targetX;
          grp.scale.set(1.0, 1.0, 1.0);
        }
        const signMesh = this.recyclingSignMeshes?.[st.id];
        if (signMesh) {
          signMesh.userData.layoutHidden = false;
          if (st.container === 'wooden_cabinet') {
            signMesh.material.map = this.createTextTexture(`${st.id}. ${st.name}`, st.enName, '#ffffff', '#0f172a', st.color || '#d97706');
            signMesh.material.needsUpdate = true;
            signMesh.scale.set(1.0, 1.0, 1.0);
          }
        }
      });
    }

    // 4. Sync LabelSettingsManager so hidden-layout sink/station labels are never shown
    if (window.app?.labelSettingsManager?.applyAllLabels) {
      window.app.labelSettingsManager.applyAllLabels();
    }
  }

  /**
   * Main Cafeteria Double-Leaf Glass Doors with Silver Frame & Pull Handles
   * Net clear width 1.80m (2 x 0.90m leaves), height 2.10m
   */
  buildMainEntrance() {
    const cfg = CONFIG.entrance;
    const group = new THREE.Group();
    group.position.set(cfg.x, 0, cfg.z);

    const doorW = cfg.width; // 1.80m net width
    const doorH = cfg.height; // 2.10m
    const leafW = cfg.singleLeafWidth || 0.90; // 0.90m per leaf

    // 1. Ground Threshold Plate
    const plateGeo = new THREE.BoxGeometry(doorW, 0.02, 0.14);
    const plate = new THREE.Mesh(plateGeo, this.matSilverFrame);
    plate.position.y = 0.01;
    plate.receiveShadow = true;
    group.add(plate);

    // 2. Outer Portal Frame (Left, Right, Lintel)
    const postGeo = new THREE.BoxGeometry(0.06, doorH, 0.10);
    [-doorW / 2, doorW / 2].forEach((cx) => {
      const post = new THREE.Mesh(postGeo, this.matSilverFrame);
      post.position.set(cx, doorH / 2, 0);
      post.castShadow = true;
      group.add(post);
    });

    const lintelGeo = new THREE.BoxGeometry(doorW + 0.06, 0.08, 0.12);
    const lintel = new THREE.Mesh(lintelGeo, this.matSilverFrame);
    lintel.position.set(0, doorH + 0.04, 0);
    group.add(lintel);

    // Step 9.2: Double-Leaf Glass Doors default swung open 90 degrees to both sides
    // Center divider mullion removed to keep 1.80m clear passage completely unobstructed
    const glassLeafW = leafW - 0.04; // 0.86m glass width
    const glassLeafH = doorH - 0.06; // 2.04m glass height

    // Left Leaf (hinged at X = -doorW / 2, swung open 90 deg into interior)
    const leftHinge = new THREE.Group();
    leftHinge.position.set(-doorW / 2, 0, 0);
    leftHinge.rotation.y = Math.PI / 2; // Swung open 90 deg into interior (along +Z)

    const leftGlassGeo = new THREE.BoxGeometry(glassLeafW, glassLeafH, 0.015);
    const leftGlass = new THREE.Mesh(leftGlassGeo, this.matGlassDoor);
    leftGlass.position.set(glassLeafW / 2, glassLeafH / 2 + 0.03, 0);
    leftHinge.add(leftGlass);

    const sashTopL = new THREE.Mesh(new THREE.BoxGeometry(glassLeafW, 0.04, 0.035), this.matSilverFrame);
    sashTopL.position.set(glassLeafW / 2, glassLeafH + 0.01, 0);
    leftHinge.add(sashTopL);

    const sashBotL = new THREE.Mesh(new THREE.BoxGeometry(glassLeafW, 0.08, 0.035), this.matSilverFrame);
    sashBotL.position.set(glassLeafW / 2, 0.04, 0);
    leftHinge.add(sashBotL);

    const handleL = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.65, 10), this.matStainless);
    handleL.position.set(glassLeafW * 0.85, 1.0, 0.035);
    leftHinge.add(handleL);

    group.add(leftHinge);

    // Right Leaf (hinged at X = +doorW / 2, swung open -90 deg into interior)
    const rightHinge = new THREE.Group();
    rightHinge.position.set(doorW / 2, 0, 0);
    rightHinge.rotation.y = -Math.PI / 2; // Swung open -90 deg into interior (along +Z)

    const rightGlassGeo = new THREE.BoxGeometry(glassLeafW, glassLeafH, 0.015);
    const rightGlass = new THREE.Mesh(rightGlassGeo, this.matGlassDoor);
    rightGlass.position.set(-glassLeafW / 2, glassLeafH / 2 + 0.03, 0);
    rightHinge.add(rightGlass);

    const sashTopR = new THREE.Mesh(new THREE.BoxGeometry(glassLeafW, 0.04, 0.035), this.matSilverFrame);
    sashTopR.position.set(-glassLeafW / 2, glassLeafH + 0.01, 0);
    rightHinge.add(sashTopR);

    const sashBotR = new THREE.Mesh(new THREE.BoxGeometry(glassLeafW, 0.08, 0.035), this.matSilverFrame);
    sashBotR.position.set(-glassLeafW / 2, 0.04, 0);
    rightHinge.add(sashBotR);

    const handleR = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.65, 10), this.matStainless);
    handleR.position.set(-glassLeafW * 0.85, 1.0, 0.035);
    rightHinge.add(handleR);

    group.add(rightHinge);

    // 4. Red Fire Extinguisher Cabinet mounted near door
    const feGeo = new THREE.BoxGeometry(0.24, 0.52, 0.16);
    const feMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
    const feBox = new THREE.Mesh(feGeo, feMat);
    feBox.position.set(-cfg.width / 2 - 0.22, 0.65, 0);
    feBox.castShadow = true;
    group.add(feBox);

    const feSignGeo = new THREE.PlaneGeometry(0.18, 0.12);
    const feSignTex = this.createTextTexture('滅火器', 'FIRE EXT.', '#ffffff', '#ef4444', '#ef4444');
    const feSign = new THREE.Mesh(feSignGeo, new THREE.MeshBasicMaterial({ map: feSignTex }));
    feSign.position.set(-cfg.width / 2 - 0.22, 0.65, 0.085);
    group.add(feSign);

    // 5. Overhead Bilingual Entrance Signboard
    const signTex = this.createTextTexture(
      '第一學生餐廳出入口',
      'Cafeteria Main Entrance / Exit (雙向通行)',
      '#ffffff',
      '#0f172a',
      '#C0D696'
    );
    const signGeo = new THREE.PlaneGeometry(2.2, 0.48);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, side: THREE.DoubleSide });
    const signMesh = new THREE.Mesh(signGeo, signMat);
    signMesh.position.set(0, 2.45, 0);
    signMesh.userData = { labelId: 'entrance', baseY: 2.45 };
    group.add(signMesh);
    this.labels.push(signMesh);
    this.entranceSignMesh = signMesh;

    this.createEntranceFlowIndicators(group, cfg.width);

    this.scene.add(group);
    this.facilityObjects.push({
      type: 'entrance',
      name: '第一學生餐廳出入口',
      x: cfg.x,
      z: cfg.z,
      interactionX: cfg.x,
      interactionZ: cfg.z - 0.3,
      group: group
    });
  }

  createEntranceFlowIndicators(parent, width) {
    const flowGroup = new THREE.Group();
    flowGroup.position.set(0, 0.02, 0);

    // Green arrow entering
    const enterCone = new THREE.ConeGeometry(0.14, 0.28, 4);
    enterCone.rotateX(-Math.PI / 2);
    const enterMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.8 });
    const enterMesh = new THREE.Mesh(enterCone, enterMat);
    enterMesh.position.set(-width * 0.25, 0.01, 0);
    flowGroup.add(enterMesh);

    // Red arrow exiting
    const leaveCone = new THREE.ConeGeometry(0.14, 0.28, 4);
    leaveCone.rotateX(Math.PI / 2);
    const leaveMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.8 });
    const leaveMesh = new THREE.Mesh(leaveCone, leaveMat);
    leaveMesh.position.set(width * 0.25, 0.01, 0);
    flowGroup.add(leaveMesh);

    parent.add(flowGroup);
  }

  buildFloorMarkings() {
    const halfDepth = CONFIG.scene.corridorDepth / 2;
    const borderMat = new THREE.LineDashedMaterial({
      color: 0x94a3b8,
      dashSize: 0.2,
      gapSize: 0.15,
      transparent: true,
      opacity: 0.4
    });

    [-halfDepth, halfDepth].forEach((bz) => {
      const points = [
        new THREE.Vector3(-2.8, 0.005, bz),
        new THREE.Vector3(2.8, 0.005, bz)
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(points);
      const line = new THREE.Line(geo, borderMat);
      line.computeLineDistances();
      this.scene.add(line);
    });
  }

  setLabelsVisible(visible) {
    this.labelsVisible = visible;
    this.labels.forEach(lbl => {
      if (lbl) lbl.visible = visible && !lbl.userData?.layoutHidden;
    });
  }

  toggleLabels() {
    const nextVis = this.labelsVisible === false ? true : false;
    this.setLabelsVisible(nextVis);
    return nextVis;
  }
}
