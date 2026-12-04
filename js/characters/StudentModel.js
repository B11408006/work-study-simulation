/**
 * StudentModel.js - Semi-Realistic 3D University Student Character
 * Visual Style: Semi-realistic 3D Characters, Architectural Visualization Miniature People
 * Features:
 * - Uses real rigged & skinned GLTF/GLB human models (Male & Female university students)
 * - Skeletal animation driven by THREE.AnimationMixer (Walk, Idle, Locomotion)
 * - Preserves strict physical collision dimensions: Height 1.68m, Collision Radius 0.26m (Diameter 0.52m)
 * - College student outfits: casual T-shirts, hoodies, jackets, denim jeans, chinos, sneakers
 * - Double-strap college backpacks attached to Spine bones
 * - Cafeteria meal trays, bowls, and chopsticks attached to Hand bones
 * - Independent AI states: Walking, Slowing Down, Avoiding, Blocked, Queueing, Returning, Washing
 * - Deterministic priority & asymmetric courtesy yielding (keep-right & backoff rules)
 */

import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { CONFIG, GLOBAL_RNG } from '../config.js';

/**
 * Isolated deterministic appearance RNG to guarantee Fair Comparison Invariant:
 * Appearance variation is 100% decoupled from movement and behavioral decision RNG.
 */
function hashStringSeed(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

class AppearanceRNG {
  constructor(seed) {
    this.s = (seed | 0) || 1234567;
  }
  next() {
    this.s = (this.s * 1664525 + 1013904223) | 0;
    return ((this.s >>> 0) / 4294967296);
  }
  choice(arr) {
    return arr[Math.floor(this.next() * arr.length)];
  }
  bool(prob = 0.5) {
    return this.next() < prob;
  }
}

// Global texture cache for crisp, 60fps procedural clothing patterns & special student chest prints
const SHIRT_TEXTURE_CACHE = new Map();

function getShirtCanvasTexture(baseHex, patternType) {
  const key = `${baseHex}_${patternType}`;
  if (SHIRT_TEXTURE_CACHE.has(key)) return SHIRT_TEXTURE_CACHE.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Fill base cloth color
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  if (patternType === 'stripes') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    for (let y = 24; y < 512; y += 44) {
      ctx.fillRect(0, y, 512, 16);
    }
  } else if (patternType === 'plaid') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    for (let x = 0; x < 512; x += 48) ctx.fillRect(x, 0, 14, 512);
    for (let y = 0; y < 512; y += 48) ctx.fillRect(0, y, 512, 14);
    ctx.fillStyle = 'rgba(51, 65, 85, 0.14)';
    for (let x = 24; x < 512; x += 48) ctx.fillRect(x, 0, 6, 512);
    for (let y = 24; y < 512; y += 48) ctx.fillRect(0, y, 512, 6);
  } else if (patternType === 'floral') {
    const drawFlower = (cx, cy, r) => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (let a = 0; a < 5; a++) {
        const ang = (a * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, r * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    };
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5; col++) {
        drawFlower(52 + col * 102 + (row % 2) * 40, 56 + row * 98, 12);
      }
    }
  } else if (patternType === 'geometric') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 6; col++) {
        const cx = 42 + col * 86 + (row % 2) * 32;
        const cy = 44 + row * 82;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 16);
        ctx.lineTo(cx + 16, cy);
        ctx.lineTo(cx, cy + 16);
        ctx.lineTo(cx - 16, cy);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (patternType === 'cute_animal') {
    // Cute bear / bunny chest graphic centered on front chest (u = 0.5 -> x = 256)
    const cx = 256, cy = 220;
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath(); ctx.arc(cx - 34, cy - 34, 18, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 34, cy - 34, 18, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f2e26';
    ctx.beginPath(); ctx.arc(cx - 16, cy - 6, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 16, cy - 6, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx, cy + 8, 8, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath(); ctx.arc(cx - 26, cy + 8, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 26, cy + 8, 7, 0, Math.PI * 2); ctx.fill();
  } else if (patternType === 'sheep_emblem') {
    // Step 9.7 Special Character A (sheep_student): Cute fluffy white sheep centered on front chest (x = 256)
    const cx = 256, cy = 225;
    // Tiny legs
    ctx.fillStyle = '#4a3525';
    ctx.fillRect(cx - 32, cy + 36, 10, 26);
    ctx.fillRect(cx - 14, cy + 38, 10, 24);
    ctx.fillRect(cx + 8, cy + 38, 10, 24);
    ctx.fillRect(cx + 24, cy + 36, 10, 26);
    // Fluffy white wool cloud puffs
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#e7e5e4';
    ctx.lineWidth = 3;
    const puffs = [
      [0, -28, 30], [-30, -18, 28], [30, -18, 28],
      [-40, 8, 27], [40, 8, 27], [-22, 28, 26], [22, 28, 26], [0, 30, 28], [0, 2, 36]
    ];
    puffs.forEach(([px, py, pr]) => {
      ctx.beginPath();
      ctx.arc(cx + px, cy + py, pr, 0, Math.PI * 2);
      ctx.fill();
    });
    // Cute sheep face & floppy ears
    ctx.fillStyle = '#5c4033';
    ctx.beginPath(); ctx.ellipse(cx - 32, cy - 2, 16, 9, -0.45, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 32, cy - 2, 16, 9, 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx, cy + 4, 26, 22, 0, 0, Math.PI * 2); ctx.fill();
    // Top wool tuft on sheep head
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx - 8, cy - 18, 12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 8, cy - 18, 12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy - 22, 11, 0, Math.PI * 2); ctx.fill();
    // Bright eyes & cute smile
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx - 9, cy + 2, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 9, cy + 2, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#18181b';
    ctx.beginPath(); ctx.arc(cx - 9, cy + 2, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 9, cy + 2, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy + 10, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  } else if (patternType === 'leaf_emblem') {
    // Step 9.7 Special Character B (leaf_student): Cute fresh green leaf centered on front chest (x = 256)
    const cx = 256, cy = 225;
    // Curved stem
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy + 46);
    ctx.quadraticCurveTo(cx - 6, cy + 28, cx + 4, cy + 8);
    ctx.stroke();
    // Main lush leaf silhouette
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy + 32);
    ctx.bezierCurveTo(cx - 54, cy - 10, cx - 22, cy - 58, cx + 36, cy - 54);
    ctx.bezierCurveTo(cx + 52, cy + 4, cx + 18, cy + 44, cx - 12, cy + 32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Lighter leaf highlight half
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 24);
    ctx.bezierCurveTo(cx - 38, cy - 10, cx - 14, cy - 44, cx + 30, cy - 46);
    ctx.lineTo(cx - 8, cy + 24);
    ctx.closePath();
    ctx.fill();
    // Leaf veins
    ctx.strokeStyle = '#dcfce7';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 28);
    ctx.quadraticCurveTo(cx + 6, cy - 10, cx + 30, cy - 46);
    ctx.stroke();
    [[-2, 10, -20, -4], [6, -6, -8, -24], [14, -22, 4, -36], [4, 6, 22, 4], [12, -10, 28, -14]].forEach(([x1, y1, x2, y2]) => {
      ctx.beginPath();
      ctx.moveTo(cx + x1, cy + y1);
      ctx.lineTo(cx + x2, cy + y2);
      ctx.stroke();
    });
    // Tiny cute sprout leaf on stem
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx - 26, cy + 24, 14, 8, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  SHIRT_TEXTURE_CACHE.set(key, tex);
  return tex;
}

export class StudentModel {
  constructor(options = {}, assets = null) {
    this.id = options.id || ('student-' + Math.floor(GLOBAL_RNG.next() * 1e9).toString(36));
    this.characterId = options.characterId || null; // 'sheep_student' | 'leaf_student' | null (general student)
    this.type = options.type || 'A';

    // Appearance RNG decoupled from movement RNG (guarantees Fair Comparison & Fixed-Seed Reproducibility!)
    this.appRNG = new AppearanceRNG(hashStringSeed(this.id));

    this.gender = options.gender || (
      this.characterId === 'sheep_student' || this.characterId === 'leaf_student'
        ? 'female'
        : (this.appRNG.next() < 0.5 ? 'male' : 'female')
    );

    if (this.characterId === 'sheep_student') {
      // Step 9.7 Special Character A: Coffee brown shirt with cute sheep print, long straight hair + brow-level straight bangs
      this.hairstyle = 'sheep_long_bangs';
      this.clothingType = 't_shirt';
      this.clothingPattern = 'sheep_emblem';
      this.forcedClothHex = '#8B5E3C';
      this.forcedHairColor = 0x2a1d15;
      this.hasGlasses = false;
      this.accessoryType = 'backpack';
    } else if (this.characterId === 'leaf_student') {
      // Step 9.7 Special Character B: Light green shirt with cute leaf print, ponytail + curtain bangs (八字瀏海)
      this.hairstyle = 'leaf_ponytail_curtain';
      this.clothingType = 'long_sleeve';
      this.clothingPattern = 'leaf_emblem';
      this.forcedClothHex = '#A7D7A9';
      this.forcedHairColor = 0x3b281c;
      this.hasGlasses = false;
      this.accessoryType = 'crossbody_bag';
    } else {
      // Step 9.7 Item 7.1: 9 diverse non-occluding hairstyles & diverse macaron clothing silhouettes + patterns
      const generalHairstyles = [
        'short_crop', 'medium_bob', 'long_straight', 'wavy', 'ponytail',
        'bun', 'straight_bangs', 'curtain_bangs', 'side_part'
      ];
      this.hairstyle = options.hairstyle || this.appRNG.choice(generalHairstyles);
      this.clothingType = options.clothingType || this.appRNG.choice([
        't_shirt', 'long_sleeve', 'crewneck', 'hoodie'
      ]);
      this.clothingPattern = options.clothingPattern || this.appRNG.choice([
        'solid', 'solid', 'stripes', 'plaid', 'floral', 'geometric', 'cute_animal'
      ]);
      this.forcedClothHex = null;
      this.forcedHairColor = null;
      this.hasGlasses = options.hasGlasses !== undefined ? options.hasGlasses : this.appRNG.bool(0.28);
      this.accessoryType = options.accessoryType || (this.appRNG.bool(0.62) ? 'backpack' : (this.appRNG.bool(0.45) ? 'crossbody_bag' : 'none'));
    }

    // Deterministic priority for traffic conflict resolution (seeded, never Math.random!)
    this.priority = options.priority !== undefined ? options.priority : (
      Math.floor(GLOBAL_RNG.next() * 1000) + (this.type === 'B' || options.isExiting ? 2000 : 0)
    );

    // Props: cafeteria tray, bowl, or takeout box
    this.hasTray = options.hasTray !== undefined ? options.hasTray : (this.type === 'D' || GLOBAL_RNG.next() < 0.45);
    this.propType = options.propType || (this.hasTray ? (GLOBAL_RNG.next() < 0.6 ? 'tray' : 'bowl') : 'none');
    this.hasBackpack = this.accessoryType === 'backpack';

    // Physical spatial dimensions (Strictly preserved: height 1.68m, radius 0.26m)
    this.radius = CONFIG.student.radius || 0.26;
    this.targetHeight = CONFIG.student.height || 1.68;
    this.walkSpeed = options.walkSpeed || (CONFIG.student.walkingSpeed * (0.92 + GLOBAL_RNG.next() * 0.18));
    this.currentSpeed = this.walkSpeed;
    this.targetSpeed = this.walkSpeed;

    // Spatial coordinates & orientation
    this.position = new THREE.Vector3(options.x || 0, options.y || 0, options.z || 0);
    this.velocity = new THREE.Vector3();
    this.facingAngle = options.facingAngle || 0;
    this.targetAngle = this.facingAngle;

    // Behavioral state machine
    this.behaviorState = 'Walking';
    this.animationState = 'walking';

    // Step 9.1 Explicit 7-State Classification
    this.classifiedState = 'Normal Walking';
    this.lastDisplacementPos = new THREE.Vector3(options.x || 0, options.y || 0, options.z || 0);
    this.zeroDisplacementTimer = 0;
    this.hasNearbyCrowd = false;

    // 6 Mutually Exclusive Time Categories
    this.timeNormalWalk = 0;
    this.timeDetourWalk = 0;
    this.timeCourtesyWait = 0;
    this.timeBlockedCongestion = 0;
    this.timeQueueing = 0;
    this.timeServing = 0;

    // Yielding & Deadlock Resolution States
    this.yieldState = 'none';
    this.yieldTimer = 0;
    this.blockedTimer = 0;
    this.totalBlockedDuration = 0;
    this.waitingTime = 0;
    this.queueWaitingTime = 0;
    this.totalDistanceWalked = 0;
    this.blockedReason = 'none';
    this.blockedBy = null; // ID of agent or obstacle blocking

    // Avoidance direction latching to prevent rapid oscillation
    this.avoidanceLatchSide = 0; // -1 for left, 1 for right
    this.avoidanceLatchTimer = 0;

    // Deadlock relief waypoint hold
    this.reliefHoldTimer = 0;
    this.reliefWaypoint = null;
    this.hasAlternativePath = false;
    this.hasActiveConflict = false;

    // Navigation and waypoints
    this.waypoints = options.waypoints ? [...options.waypoints] : [];
    this.currentWaypointIndex = 0;
    this.isCompleted = false;
    this.currentFacilityId = null;

    // Three.js Scene Root
    this.mesh = new THREE.Group();
    this.mesh.position.copy(this.position);

    // Build or instance the skinned GLB character
    this.mixer = null;
    this.walkAction = null;
    this.idleAction = null;
    this.propMesh = null;
    this.isProcedural = false;
    this.walkCycle = this.appRNG.next() * Math.PI * 2;

    // Step 9.7: Always render our upgraded procedural macaron characters (ensures all 9 hairstyles, shirt patterns, sheep_student & leaf_student display accurately!)
    this.buildProceduralModel();

    // Debug circle & state badge
    this.debugCircle = null;
    this.debugLabel = null;
  }

  buildProceduralModel() {
    this.isProcedural = true;
    const rng = this.appRNG;

    // Palette of Macaron student tops/clothing colors (Step 8 & Step 9.7 Soft Macaron Palette)
    const macaronClothingHex = [
      '#F3B8C1', // 蜜桃粉
      '#F5E3A3', // 奶油黃
      '#B5DDCC', // 薄荷綠
      '#B5D5EB', // 天空藍
      '#C9BCE8', // 薰衣草紫
      '#F4C5AA', // 蜜桃橘
      '#E5D8C6', // 燕麥米
      '#B9C5D5'  // 霧灰藍
    ];
    const clothHex = this.forcedClothHex || rng.choice(macaronClothingHex);
    const clothColor = new THREE.Color(clothHex);
    const innerColor = rng.choice([0xffffff, 0xfaf8f5, 0xf0fdf4, 0xf8fafc, 0xfdf4ff]);

    // Hair colors: Natural black, dark brown, light brown
    const hairPalette = [
      0x1a1a1a, // 自然黑
      0x242424, // 柔黑
      0x3d2b1f, // 深棕
      0x4a3525, // 深栗棕
      0x6b4423, // 淺棕
      0x7a5230  // 淺茶棕
    ];
    const hairColor = this.forcedHairColor !== null ? this.forcedHairColor : rng.choice(hairPalette);

    // Pants: Gray, beige, denim blue, dark gray
    const pantsPalette = [
      0x718096, // 灰色
      0x64748b, // 石板灰
      0xd7ccc8, // 米色
      0xe5d8c6, // 燕麥米
      0x4a6572, // 牛仔藍
      0x3b536b, // 深牛仔藍
      0x374151, // 深灰色
      0x334155  // 炭灰色
    ];
    const pantsColor = rng.choice(pantsPalette);

    // Shoes: White, off-white, light gray
    const shoeUpperPalette = [
      0xffffff, // 純白
      0xfaf8f5, // 米白
      0xf3efe6, // 象牙白
      0xe2e8f0, // 淺灰
      0xd8dee9  // 淺霧灰
    ];
    const shoeUpperColor = rng.choice(shoeUpperPalette);

    // Backpacks & Accessories: Soft and harmonious matching colors
    const backpackPalette = [
      0xb5c4b1, // 柔和灰綠
      0xc8b8a6, // 柔和奶茶
      0x9fa8a3, // 莫蘭迪綠灰
      0xa7bbc7, // 柔和灰藍
      0xd3c5b4, // 柔和米褐
      0x8fa4ae, // 霧藍灰
      0xbbb5af  // 溫暖淺灰
    ];
    this.backpackColor = rng.choice(backpackPalette);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xffdfd3, roughness: 0.55 });
    const clothSolidMat = new THREE.MeshStandardMaterial({ color: clothColor, roughness: 0.65 });
    const shirtTex = (this.clothingPattern && this.clothingPattern !== 'solid')
      ? getShirtCanvasTexture(clothHex, this.clothingPattern)
      : null;
    const torsoMat = shirtTex
      ? new THREE.MeshStandardMaterial({ map: shirtTex, roughness: 0.65 })
      : clothSolidMat;
    const clothMat = clothSolidMat;
    const innerMat = new THREE.MeshStandardMaterial({ color: innerColor, roughness: 0.7 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.78 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.8 });
    const shoeSoleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
    const shoeUpperMat = new THREE.MeshStandardMaterial({ color: shoeUpperColor, roughness: 0.5 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });

    const root = new THREE.Group();

    // ==========================================
    // 1. Torso & Diverse Clothing Styles (Cylinder rotated Math.PI so UV u=0.5 faces +Z front chest cleanly!)
    // ==========================================
    const torsoHeight = 0.65;
    const torsoY = 1.05;

    if (this.clothingType === 't_shirt') {
      const teeGeo = new THREE.CylinderGeometry(0.19, 0.21, torsoHeight, 18);
      teeGeo.rotateY(Math.PI);
      const tee = new THREE.Mesh(teeGeo, torsoMat);
      tee.position.y = torsoY;
      tee.castShadow = true;
      root.add(tee);

      const colGeo = new THREE.TorusGeometry(0.12, 0.015, 8, 16);
      colGeo.rotateX(Math.PI / 2);
      const collar = new THREE.Mesh(colGeo, clothMat);
      collar.position.set(0, torsoY + torsoHeight / 2, 0);
      root.add(collar);

    } else if (this.clothingType === 'long_sleeve') {
      const lsGeo = new THREE.CylinderGeometry(0.195, 0.215, torsoHeight, 18);
      lsGeo.rotateY(Math.PI);
      const ls = new THREE.Mesh(lsGeo, torsoMat);
      ls.position.y = torsoY;
      ls.castShadow = true;
      root.add(ls);

      const colGeo = new THREE.TorusGeometry(0.122, 0.016, 8, 16);
      colGeo.rotateX(Math.PI / 2);
      const collar = new THREE.Mesh(colGeo, clothMat);
      collar.position.set(0, torsoY + torsoHeight / 2, 0);
      root.add(collar);

    } else if (this.clothingType === 'crewneck') {
      const swGeo = new THREE.CylinderGeometry(0.20, 0.22, torsoHeight, 18);
      swGeo.rotateY(Math.PI);
      const sw = new THREE.Mesh(swGeo, torsoMat);
      sw.position.y = torsoY;
      sw.castShadow = true;
      root.add(sw);

      const hemGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.05, 16);
      const hem = new THREE.Mesh(hemGeo, trimMat);
      hem.position.set(0, torsoY - torsoHeight / 2 + 0.025, 0);
      root.add(hem);

    } else {
      // hoodie: collegiate hoodie with kangaroo front pocket & back hood
      const hoodTorsoGeo = new THREE.CylinderGeometry(0.21, 0.23, torsoHeight, 18);
      hoodTorsoGeo.rotateY(Math.PI);
      const hoodTorso = new THREE.Mesh(hoodTorsoGeo, torsoMat);
      hoodTorso.position.y = torsoY;
      hoodTorso.castShadow = true;
      root.add(hoodTorso);

      const pouchGeo = new THREE.BoxGeometry(0.22, 0.14, 0.05);
      const pouch = new THREE.Mesh(pouchGeo, clothMat);
      pouch.position.set(0, torsoY - 0.14, 0.195);
      pouch.castShadow = true;
      root.add(pouch);

      const backHoodGeo = new THREE.SphereGeometry(0.14, 12, 10, 0, Math.PI);
      backHoodGeo.rotateX(Math.PI / 4);
      const backHood = new THREE.Mesh(backHoodGeo, clothMat);
      backHood.position.set(0, torsoY + 0.26, -0.15);
      root.add(backHood);
    }

    // ==========================================
    // 2. Head, Clear Facial Features & 9 Non-Occluding Hairstyles (Zero Face Clipping!)
    // ==========================================
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.54, 0);

    // Cute stylized face sphere shifted slightly forward (+0.02)
    const faceGeo = new THREE.SphereGeometry(0.18, 20, 20);
    const face = new THREE.Mesh(faceGeo, skinMat);
    face.position.set(0, 0, 0.02);
    headGroup.add(face);

    // Clear Eyes + Catchlights (y = +0.008)
    const eyeGeo = new THREE.SphereGeometry(0.020, 10, 10);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x18181b });
    const shineGeo = new THREE.SphereGeometry(0.006, 6, 6);
    const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [-0.060, 0.060].forEach(ex => {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 0.008, 0.186);
      headGroup.add(eye);
      const shine = new THREE.Mesh(shineGeo, shineMat);
      shine.position.set(ex + 0.006, 0.014, 0.201);
      headGroup.add(shine);
    });

    // Subtle Eyebrows (y = +0.048 — all bangs sit cleanly above +0.072!)
    const browGeo = new THREE.BoxGeometry(0.042, 0.008, 0.008);
    const browMat = new THREE.MeshBasicMaterial({ color: hairColor });
    [-0.060, 0.060].forEach((bx, idx) => {
      const brow = new THREE.Mesh(browGeo, browMat);
      brow.position.set(bx, 0.048, 0.184);
      brow.rotation.z = idx === 0 ? 0.08 : -0.08;
      headGroup.add(brow);
    });

    // Subtle Nose (y = -0.018) & Warm Smile (y = -0.056) & Soft Cheek Blush
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.010, 8, 8), new THREE.MeshStandardMaterial({ color: 0xf4c4b4, roughness: 0.6 }));
    nose.position.set(0, -0.018, 0.196);
    headGroup.add(nose);

    const mouthGeo = new THREE.TorusGeometry(0.022, 0.0045, 6, 12, Math.PI);
    mouthGeo.rotateZ(Math.PI);
    const mouth = new THREE.Mesh(mouthGeo, new THREE.MeshBasicMaterial({ color: 0xc26767 }));
    mouth.position.set(0, -0.048, 0.184);
    headGroup.add(mouth);

    const blushMat = new THREE.MeshBasicMaterial({ color: 0xfda4af, transparent: true, opacity: 0.45 });
    [-0.092, 0.092].forEach(cx => {
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), blushMat);
      blush.scale.set(1.2, 0.65, 0.35);
      blush.position.set(cx, -0.025, 0.168);
      headGroup.add(blush);
    });

    // Glasses option
    if (this.hasGlasses) {
      const glassesGroup = new THREE.Group();
      glassesGroup.position.set(0, 0.008, 0.200);
      const rimMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.8, roughness: 0.2 });
      const rimGeo = new THREE.TorusGeometry(0.036, 0.005, 8, 16);
      const leftRim = new THREE.Mesh(rimGeo, rimMat);
      leftRim.position.x = -0.060;
      glassesGroup.add(leftRim);
      const rightRim = new THREE.Mesh(rimGeo, rimMat);
      rightRim.position.x = 0.060;
      glassesGroup.add(rightRim);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.006, 0.006), rimMat);
      glassesGroup.add(bridge);
      headGroup.add(glassesGroup);
    }

    // Hair Group — ALL caps shifted back (-0.024 Z) & tilted up so ZERO hair ever covers eyes, nose, or clips through face/body!
    const hairGroup = new THREE.Group();
    const addCrownCap = (rad = 0.194, thetaLen = Math.PI * 0.52) => {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(rad, 18, 16, 0, Math.PI * 2, 0, thetaLen), hairMat);
      cap.position.set(0, 0.026, -0.024);
      cap.rotation.x = -0.14; // Tilts front hairline cleanly UP above eyebrows while covering back of head!
      hairGroup.add(cap);
      // Back-of-head hair shell (only back hemisphere so it never touches face!)
      const backShell = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.98, 16, 14, Math.PI, Math.PI, 0, Math.PI * 0.78), hairMat);
      backShell.position.set(0, 0.010, -0.024);
      hairGroup.add(backShell);
    };

    const addStraightBangs = () => {
      // Brow-level straight bangs (齊瀏海): bottom edge at y = +0.068, cleanly ABOVE eyebrows (+0.048) & eyes (+0.008)!
      const bangGeo = new THREE.CylinderGeometry(0.186, 0.188, 0.056, 16, 1, true, -0.68, 1.36);
      const bang = new THREE.Mesh(bangGeo, hairMat);
      bang.position.set(0, 0.096, 0.012);
      hairGroup.add(bang);
    };

    const addCurtainBangs = () => {
      // Softly parted curtain bangs (八字瀏海) framing outer temples cleanly away from eyes & eyebrows!
      const bGeo = new THREE.CapsuleGeometry(0.026, 0.075, 4, 8);
      const lBang = new THREE.Mesh(bGeo, hairMat);
      lBang.position.set(-0.112, 0.068, 0.145);
      lBang.rotation.set(0.15, 0.25, -0.42);
      hairGroup.add(lBang);
      const rBang = new THREE.Mesh(bGeo, hairMat);
      rBang.position.set(0.112, 0.068, 0.145);
      rBang.rotation.set(0.15, -0.25, 0.42);
      hairGroup.add(rBang);
    };

    const addLongBackHair = (len = 0.38) => {
      // Cleanly behind head/shoulders (z = -0.165) so never clips body or face!
      const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.25, len, 0.065), hairMat);
      backHair.position.set(0, -0.14, -0.165);
      backHair.castShadow = true;
      hairGroup.add(backHair);
      // Soft side strands behind cheeks (z = -0.02, |x| = 0.175)
      [-0.172, 0.172].forEach(sx => {
        const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, len * 0.70, 8), hairMat);
        strand.position.set(sx, -0.08, -0.03);
        hairGroup.add(strand);
      });
    };

    const addPonytail = () => {
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.012, 6, 12), clothMat);
      tie.position.set(0, 0.07, -0.195);
      hairGroup.add(tie);
      const tailGeo = new THREE.CylinderGeometry(0.044, 0.024, 0.30, 10);
      tailGeo.rotateX(Math.PI / 5.5);
      const tail = new THREE.Mesh(tailGeo, hairMat);
      tail.position.set(0, -0.05, -0.265);
      tail.castShadow = true;
      hairGroup.add(tail);
    };

    if (this.hairstyle === 'sheep_long_bangs') {
      // Special Character A (sheep_student): Long hair + brow-level straight bangs (clear eyes & face!)
      addCrownCap(0.196, Math.PI * 0.54);
      addStraightBangs();
      addLongBackHair(0.40);
    } else if (this.hairstyle === 'leaf_ponytail_curtain') {
      // Special Character B (leaf_student): Ponytail + curtain bangs (八字瀏海, clear eyes & face!)
      addCrownCap(0.194, Math.PI * 0.52);
      addCurtainBangs();
      addPonytail();
    } else if (this.hairstyle === 'short_crop') {
      addCrownCap(0.193, Math.PI * 0.50);
    } else if (this.hairstyle === 'medium_bob') {
      addCrownCap(0.196, Math.PI * 0.54);
      addLongBackHair(0.24);
    } else if (this.hairstyle === 'long_straight') {
      addCrownCap(0.196, Math.PI * 0.54);
      addLongBackHair(0.40);
    } else if (this.hairstyle === 'wavy') {
      addCrownCap(0.198, Math.PI * 0.52);
      for (let w = -2; w <= 2; w++) {
        const curl = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), hairMat);
        curl.position.set(w * 0.068, 0.135 + Math.cos(w) * 0.015, 0.08 - Math.abs(w) * 0.025);
        hairGroup.add(curl);
      }
      addLongBackHair(0.32);
    } else if (this.hairstyle === 'ponytail') {
      addCrownCap(0.194, Math.PI * 0.52);
      addPonytail();
    } else if (this.hairstyle === 'bun') {
      addCrownCap(0.194, Math.PI * 0.52);
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), hairMat);
      bun.position.set(0, 0.225, -0.065);
      hairGroup.add(bun);
    } else if (this.hairstyle === 'straight_bangs') {
      addCrownCap(0.195, Math.PI * 0.53);
      addStraightBangs();
      addLongBackHair(0.28);
    } else if (this.hairstyle === 'curtain_bangs') {
      addCrownCap(0.195, Math.PI * 0.52);
      addCurtainBangs();
      addLongBackHair(0.30);
    } else {
      // side_part: clean asymmetrical side sweep strictly above forehead
      addCrownCap(0.195, Math.PI * 0.52);
      const sweep = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.12, 4, 8), hairMat);
      sweep.position.set(0.035, 0.105, 0.150);
      sweep.rotation.set(0.12, 0, Math.PI / 2 - 0.24);
      hairGroup.add(sweep);
    }
    headGroup.add(hairGroup);
    root.add(headGroup);

    // ==========================================
    // 3. Legs & Chunky Sneakers
    // ==========================================
    const legGeo = new THREE.CylinderGeometry(0.06, 0.055, 0.52, 12);
    const soleGeo = new THREE.BoxGeometry(0.11, 0.045, 0.22);
    const upperGeo = new THREE.BoxGeometry(0.10, 0.06, 0.19);

    this.leftLegGroup = new THREE.Group();
    this.leftLegGroup.position.set(-0.11, 0.72, 0);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.y = -0.22;
    leftLeg.castShadow = true;
    this.leftLegGroup.add(leftLeg);
    const leftSole = new THREE.Mesh(soleGeo, shoeSoleMat);
    leftSole.position.set(0, -0.46, 0.03);
    leftSole.castShadow = true;
    this.leftLegGroup.add(leftSole);
    const leftUpper = new THREE.Mesh(upperGeo, shoeUpperMat);
    leftUpper.position.set(0, -0.41, 0.02);
    this.leftLegGroup.add(leftUpper);
    root.add(this.leftLegGroup);

    this.rightLegGroup = new THREE.Group();
    this.rightLegGroup.position.set(0.11, 0.72, 0);
    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.y = -0.22;
    rightLeg.castShadow = true;
    this.rightLegGroup.add(rightLeg);
    const rightSole = new THREE.Mesh(soleGeo, shoeSoleMat);
    rightSole.position.set(0, -0.46, 0.03);
    rightSole.castShadow = true;
    this.rightLegGroup.add(rightSole);
    const rightUpper = new THREE.Mesh(upperGeo, shoeUpperMat);
    rightUpper.position.set(0, -0.41, 0.02);
    this.rightLegGroup.add(rightUpper);
    root.add(this.rightLegGroup);

    // ==========================================
    // 4. Arms (T-shirt vs Long Sleeve)
    // ==========================================
    const isShortSleeve = this.clothingType === 't_shirt';
    const armGeo = new THREE.CylinderGeometry(0.055, 0.05, 0.48, 10);

    this.leftArmGroup = new THREE.Group();
    this.leftArmGroup.position.set(-0.24, 1.30, 0);
    const leftArm = new THREE.Mesh(armGeo, isShortSleeve ? skinMat : clothMat);
    leftArm.position.y = -0.20;
    leftArm.castShadow = true;
    this.leftArmGroup.add(leftArm);
    if (isShortSleeve) {
      // Short sleeve cap on upper shoulder
      const sleeveCapGeo = new THREE.CylinderGeometry(0.065, 0.06, 0.16, 10);
      const sleeveCap = new THREE.Mesh(sleeveCapGeo, clothMat);
      sleeveCap.position.y = -0.06;
      this.leftArmGroup.add(sleeveCap);
    }
    root.add(this.leftArmGroup);

    this.rightArmGroup = new THREE.Group();
    this.rightArmGroup.position.set(0.24, 1.30, 0);
    const rightArm = new THREE.Mesh(armGeo, isShortSleeve ? skinMat : clothMat);
    rightArm.position.y = -0.20;
    rightArm.castShadow = true;
    this.rightArmGroup.add(rightArm);
    if (isShortSleeve) {
      const sleeveCapGeo = new THREE.CylinderGeometry(0.065, 0.06, 0.16, 10);
      const sleeveCap = new THREE.Mesh(sleeveCapGeo, clothMat);
      sleeveCap.position.y = -0.06;
      this.rightArmGroup.add(sleeveCap);
    }
    root.add(this.rightArmGroup);

    // ==========================================
    // 5. Backpack or Crossbody Bag
    // ==========================================
    if (this.accessoryType === 'backpack') {
      const packGeo = new THREE.BoxGeometry(0.26, 0.34, 0.14);
      const packMat = new THREE.MeshStandardMaterial({ color: this.backpackColor || 0xb5c4b1, roughness: 0.65 });
      const pack = new THREE.Mesh(packGeo, packMat);
      pack.position.set(0, 1.15, -0.22);
      pack.castShadow = true;
      root.add(pack);

      const pocketGeo = new THREE.BoxGeometry(0.22, 0.16, 0.05);
      const pocket = new THREE.Mesh(pocketGeo, packMat);
      pocket.position.set(0, 1.08, -0.30);
      root.add(pocket);

    } else if (this.accessoryType === 'crossbody_bag') {
      const bagGeo = new THREE.BoxGeometry(0.18, 0.20, 0.08);
      const bagColor = rng.choice([0x8d6e63, 0xa1887f, 0x78909c, 0x90a4ae, 0xa7bbc7]);
      const bagMat = new THREE.MeshStandardMaterial({ color: bagColor, roughness: 0.6 });
      const bag = new THREE.Mesh(bagGeo, bagMat);
      bag.position.set(0.20, 0.95, 0.04);
      bag.castShadow = true;
      root.add(bag);

      // Diagonal chest strap
      const strapGeo = new THREE.BoxGeometry(0.035, 0.50, 0.015);
      strapGeo.rotateZ(Math.PI / 4);
      const strap = new THREE.Mesh(strapGeo, bagMat);
      strap.position.set(0, 1.18, 0.17);
      root.add(strap);
    }

    // ==========================================
    // 6. Cafeteria Meal Prop (Tray / Bowl)
    // ==========================================
    if (this.hasTray) {
      const propGroup = new THREE.Group();
      propGroup.position.set(0.18, 1.0, 0.28);
      const trayGeo = new THREE.BoxGeometry(0.36, 0.02, 0.26);
      const trayMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.35 });
      const tray = new THREE.Mesh(trayGeo, trayMat);
      tray.castShadow = true;
      propGroup.add(tray);

      const bowlGeo = new THREE.CylinderGeometry(0.06, 0.04, 0.05, 12);
      const bowlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
      const bowl = new THREE.Mesh(bowlGeo, bowlMat);
      bowl.position.set(-0.06, 0.035, 0.02);
      propGroup.add(bowl);

      root.add(propGroup);
      this.propMesh = propGroup;
    }

    this.avatarRoot = root;
    this.mesh.add(root);
  }

  buildFromGLTF(assets) {
    const isMale = this.gender === 'male';
    const variant = this.appRNG.next() < 0.5 ? '1' : '2';
    const templateKey = isMale ? `male_${variant}` : `female_${variant}`;
    const template = assets.templates[templateKey] || assets.templates['male_1'];

    if (!template) return;

    // Clone skinned mesh hierarchy cleanly using Three.js SkeletonUtils
    this.avatarRoot = SkeletonUtils.clone(template.scene);
    this.avatarRoot.traverse(child => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        // Ensure materials have natural soft lighting
        if (child.material) {
          child.material = child.material.clone();
          child.material.roughness = Math.max(0.5, child.material.roughness || 0.6);
        }
      }
    });

    // Compute bounding box and scale to exact 1.68m height
    const bbox = new THREE.Box3().setFromObject(this.avatarRoot);
    const modelHeight = bbox.max.y - bbox.min.y;
    const scale = modelHeight > 0.1 ? (this.targetHeight / modelHeight) : 1.0;

    this.avatarRoot.scale.setScalar(scale);
    // Align base to Y=0
    this.avatarRoot.position.y = -bbox.min.y * scale;

    this.mesh.add(this.avatarRoot);

    // Setup AnimationMixer with retargeted Walk and Idle clips
    if (assets.walkClip && assets.idleClip) {
      this.mixer = new THREE.AnimationMixer(this.avatarRoot);
      this.walkAction = this.mixer.clipAction(assets.walkClip);
      this.idleAction = this.mixer.clipAction(assets.idleClip);

      this.walkAction.play();
      this.idleAction.play();
      this.idleAction.setEffectiveWeight(0.0);
      this.walkAction.setEffectiveWeight(1.0);
    }

    // Attach Accessories to Bones
    this.attachAccessories(this.avatarRoot, scale);
  }

  attachAccessories(root, scale) {
    // 1. Double-strap Backpack attached to Spine2 or Spine
    if (this.hasBackpack) {
      const spineBone = root.getObjectByName('Spine2') || root.getObjectByName('Spine1') || root.getObjectByName('Spine');
      if (spineBone) {
        const packGroup = new THREE.Group();
        packGroup.position.set(0, 0.05, -0.16);

        const packGeo = new THREE.BoxGeometry(0.24, 0.32, 0.14);
        const packColors = [0x0f172a, 0x1e3a8a, 0x334155, 0x14532d, 0x7c2d12];
        const packMat = new THREE.MeshStandardMaterial({
          color: packColors[Math.floor(this.appRNG.next() * packColors.length)],
          roughness: 0.7
        });
        const packMesh = new THREE.Mesh(packGeo, packMat);
        packMesh.castShadow = true;
        packGroup.add(packMesh);

        // Pocket
        const pocketGeo = new THREE.BoxGeometry(0.20, 0.16, 0.05);
        const pocket = new THREE.Mesh(pocketGeo, packMat);
        pocket.position.set(0, -0.06, -0.08);
        packGroup.add(pocket);

        spineBone.add(packGroup);
      }
    }

    // 2. Cafeteria Meal Prop attached to RightHand bone
    if (this.hasTray) {
      const handBone = root.getObjectByName('RightHand');
      if (handBone) {
        const propContainer = new THREE.Group();
        propContainer.position.set(0.05, -0.05, 0.12);
        propContainer.rotation.set(Math.PI / 2, 0, 0);

        if (this.propType === 'tray') {
          // Cafeteria tray with plate & chopsticks
          const trayGeo = new THREE.BoxGeometry(0.36, 0.016, 0.26);
          const trayMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.4 });
          const tray = new THREE.Mesh(trayGeo, trayMat);
          tray.castShadow = true;
          propContainer.add(tray);

          const bowlGeo = new THREE.CylinderGeometry(0.06, 0.038, 0.045, 12);
          const bowlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
          const bowl = new THREE.Mesh(bowlGeo, bowlMat);
          bowl.position.set(-0.06, 0.03, 0.02);
          propContainer.add(bowl);

          const chopGeo = new THREE.BoxGeometry(0.18, 0.005, 0.008);
          const chopMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.5 });
          const chops = new THREE.Mesh(chopGeo, chopMat);
          chops.position.set(0.06, 0.015, -0.04);
          chops.rotation.y = 0.2;
          propContainer.add(chops);
        } else {
          // Noodle bowl or meal box
          const bowlGeo = new THREE.CylinderGeometry(0.08, 0.05, 0.07, 12);
          const bowlMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
          const bowl = new THREE.Mesh(bowlGeo, bowlMat);
          bowl.castShadow = true;
          propContainer.add(bowl);
        }

        handBone.add(propContainer);
        this.propMesh = propContainer;
      }
    }
  }

  dropProp(stage = 'all') {
    this.hasTray = false;
    if (this.propMesh) {
      this.propMesh.visible = false;
    }
  }

  pickUpTray() {
    this.hasTray = true;
    if (this.propMesh) {
      this.propMesh.visible = true;
    } else {
      // Create prop on demand if student didn't spawn with one
      if (this.avatarRoot) {
        const propGroup = new THREE.Group();
        propGroup.position.set(0.18, 1.0, 0.28);
        const trayGeo = new THREE.BoxGeometry(0.36, 0.02, 0.26);
        const trayMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.35 });
        const tray = new THREE.Mesh(trayGeo, trayMat);
        tray.castShadow = true;
        propGroup.add(tray);

        const bowlGeo = new THREE.CylinderGeometry(0.06, 0.04, 0.05, 12);
        const bowlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
        const bowl = new THREE.Mesh(bowlGeo, bowlMat);
        bowl.position.set(-0.06, 0.035, 0.02);
        propGroup.add(bowl);

        this.avatarRoot.add(propGroup);
        this.propMesh = propGroup;
      }
    }
  }

  setSeated(seated, facingAngle = 0) {
    this.isSeated = seated;
    if (seated) {
      this.animationState = 'dining';
      this.facingAngle = facingAngle;
      this.mesh.rotation.y = facingAngle;
      if (this.propMesh) {
        this.propMesh.visible = false;
      }
      this.hasTray = false;
      if (this.leftLegGroup) {
        this.leftLegGroup.rotation.x = -Math.PI / 2;
        this.leftLegGroup.position.y = 0.50;
      }
      if (this.rightLegGroup) {
        this.rightLegGroup.rotation.x = -Math.PI / 2;
        this.rightLegGroup.position.y = 0.50;
      }
      if (this.leftArmGroup) this.leftArmGroup.rotation.x = -0.55;
      if (this.rightArmGroup) this.rightArmGroup.rotation.x = -0.55;
    } else {
      this.animationState = 'walking';
      if (this.leftLegGroup) {
        this.leftLegGroup.rotation.x = 0;
        this.leftLegGroup.position.y = 0.72;
      }
      if (this.rightLegGroup) {
        this.rightLegGroup.rotation.x = 0;
        this.rightLegGroup.position.y = 0.72;
      }
      if (this.leftArmGroup) this.leftArmGroup.rotation.x = 0;
      if (this.rightArmGroup) this.rightArmGroup.rotation.x = 0;
    }
  }

  /**
   * Set Behavioral State
   */
  setBehaviorState(newState) {
    if (this.behaviorState === newState) return;
    this.behaviorState = newState;

    if (newState === 'Walking' || newState === 'WALKING_TO_EXIT' || newState === 'ASCENDING_STAIRS' || newState === 'Leaving' || newState === 'Slowing Down' || newState === 'Avoiding' || newState === 'Walking Downstairs' || newState === 'Walking to Seat' || newState === 'Walking to Return Area' || newState === 'Walking Upstairs') {
      this.animationState = 'walking';
      if (this.walkAction && this.idleAction) {
        this.walkAction.setEffectiveWeight(1.0);
        this.idleAction.setEffectiveWeight(0.0);
      }
    } else if (newState === 'Queueing' || newState === 'Blocked') {
      this.animationState = 'waiting';
      if (this.walkAction && this.idleAction) {
        this.walkAction.setEffectiveWeight(0.0);
        this.idleAction.setEffectiveWeight(1.0);
      }
    } else if (newState === 'Returning' || newState === 'Washing Hands' || newState === 'SERVICE_COMPLETED' || newState === 'Returning Items') {
      this.animationState = 'action';
      if (this.walkAction && this.idleAction) {
        this.walkAction.setEffectiveWeight(0.0);
        this.idleAction.setEffectiveWeight(0.5);
      }
    } else if (newState === 'Eating' || newState === 'Sitting Down') {
      this.animationState = 'dining';
      if (this.walkAction && this.idleAction) {
        this.walkAction.setEffectiveWeight(0.0);
        this.idleAction.setEffectiveWeight(0.2);
      }
    } else if (newState === 'EXIT_REACHED' || newState === 'DESPAWNED' || newState === 'Exited') {
      this.animationState = 'waiting';
      if (this.walkAction && this.idleAction) {
        this.walkAction.setEffectiveWeight(0.0);
        this.idleAction.setEffectiveWeight(0.0);
      }
    }
  }

  /**
   * Fixed-Timestep Deterministic Physics & State Update (called ONLY from StudentManager.fixedPhysicsTick at 60 Hz)
   * Decoupled 100% from rendering frame rate and playback speed multiplier!
   */
  updatePhysics(dt) {
    // 1. Smooth speed interpolation (strictly fixed dt)
    const speedLerpRate = 8.0;
    this.currentSpeed += (this.targetSpeed - this.currentSpeed) * Math.min(1.0, dt * speedLerpRate);

    // Step 9.4: Sliding-window (1.5s) net displacement tracker — immune to micro-jitter resets!
    const isIntentionallyStationary = this.isSeated ||
      this.behaviorState === 'Eating' ||
      this.behaviorState === 'Sitting Down' ||
      this.behaviorState === 'Returning' ||
      this.behaviorState === 'Washing Hands' ||
      this.behaviorState === 'Queueing';

    if (isIntentionallyStationary) {
      this.zeroDisplacementTimer = 0;
      this._dispWindowTimer = 0;
      this.lastDisplacementPos.copy(this.position);
    } else {
      this._dispWindowTimer = (this._dispWindowTimer || 0) + dt;
      if (this._dispWindowTimer >= 1.5) {
        const netDisp = Math.hypot(this.position.x - this.lastDisplacementPos.x, this.position.z - this.lastDisplacementPos.z);
        if (netDisp < 0.22) {
          this.zeroDisplacementTimer += this._dispWindowTimer;
        } else {
          this.zeroDisplacementTimer = 0;
        }
        this.lastDisplacementPos.copy(this.position);
        this._dispWindowTimer = 0;
      }
    }

    // Timers (strictly fixed dt)
    if (this.avoidanceLatchTimer > 0) this.avoidanceLatchTimer -= dt;
    if (this.reliefHoldTimer > 0) this.reliefHoldTimer -= dt;
    if (!this.isSeated && this.behaviorState !== 'Eating' && this.behaviorState !== 'Sitting Down' &&
        this.behaviorState !== 'Returning' && this.behaviorState !== 'Washing Hands' &&
        (this.behaviorState === 'Queueing' || (this.currentSpeed < 0.15 && this.targetSpeed < 0.15))) {
      this._queueStoppedTimer = (this._queueStoppedTimer || 0) + dt;
    } else {
      this._queueStoppedTimer = 0;
    }

    // 2. Track waiting time across mutually exclusive categories (Dining seated students are NEVER Congestion Delay!)
    if (this.isCompleted || this._isDespawned) {
      this.classifiedState = 'Completed';
    } else if (this.isSeated || this.behaviorState === 'Eating' || this.behaviorState === 'Sitting Down') {
      this.classifiedState = 'Dining';
    } else if (this.behaviorState === 'Returning' || this.behaviorState === 'Washing Hands' || this.behaviorState === 'SERVICE_COMPLETED') {
      this.timeServing += dt;
      this.classifiedState = 'Serving';
    } else if (this.behaviorState === 'Queueing') {
      this.timeQueueing += dt;
      this.queueWaitingTime += dt;
      this.waitingTime += dt;
      this.classifiedState = 'Queueing';
    } else if (this.currentSpeed < 0.15) {
      if (this.yieldState !== 'none') {
        this.timeCourtesyWait += dt;
        this.waitingTime += dt;
        this.classifiedState = 'Yielding';
      } else {
        this.timeBlockedCongestion += dt;
        this.totalBlockedDuration += dt;
        this.waitingTime += dt;
        if (this.zeroDisplacementTimer > 15.0 && !this.hasNearbyCrowd) {
          this.classifiedState = 'Navigation Error';
        } else {
          this.classifiedState = 'Congestion Delay';
        }
      }
    } else {
      if (this.behaviorState === 'Avoiding' || this.behaviorState === 'Slowing Down' || this.yieldState !== 'none') {
        this.timeDetourWalk += dt;
        this.classifiedState = 'Yielding';
      } else {
        this.timeNormalWalk += dt;
        this.classifiedState = 'Normal Walking';
      }
    }
  }

  /**
   * Pure Rendering / Visual Animation Sync (zero mutation of physics, timers, or metrics!)
   */
  updateVisuals(delta) {
    // 1. Sync mesh position to physical coordinates
    const posY = this.isSeated ? this.position.y - 0.22 : this.position.y;
    this.mesh.position.set(this.position.x, posY, this.position.z);
    this.mesh.rotation.y = this.facingAngle;

    if (this.isSeated && this.avatarRoot) {
      this.avatarRoot.position.y = Math.sin(Date.now() * 0.003) * 0.008;
    }

    // 2. Update Animation (Skeletal Mixer or Procedural Limbs)
    if (this.mixer) {
      // Adjust walking playback speed to match actual ground speed
      if (this.animationState === 'walking' && this.walkAction) {
        const speedRatio = Math.max(0.2, this.currentSpeed / this.walkSpeed);
        this.walkAction.timeScale = speedRatio * 1.05;
      }
      this.mixer.update(delta);
    } else if (this.isProcedural) {
      if (this.animationState === 'walking' && this.currentSpeed > 0.05) {
        this.walkCycle += delta * (this.currentSpeed * 6.5);
        const legAngle = Math.sin(this.walkCycle) * 0.45;
        const armAngle = Math.sin(this.walkCycle) * 0.35;
        if (this.leftLegGroup) this.leftLegGroup.rotation.x = legAngle;
        if (this.rightLegGroup) this.rightLegGroup.rotation.x = -legAngle;
        if (this.leftArmGroup) this.leftArmGroup.rotation.x = -armAngle;
        if (this.rightArmGroup && !this.hasTray) this.rightArmGroup.rotation.x = armAngle;
      } else {
        // Return smoothly to idle stance
        if (this.leftLegGroup) this.leftLegGroup.rotation.x *= 0.85;
        if (this.rightLegGroup) this.rightLegGroup.rotation.x *= 0.85;
        if (this.leftArmGroup) this.leftArmGroup.rotation.x *= 0.85;
        if (this.rightArmGroup && !this.hasTray) this.rightArmGroup.rotation.x *= 0.85;
      }
    }

    // 3. Update Debug Circle & Label if active
    if (this.debugCircle) {
      this.debugCircle.position.set(this.position.x, this.position.y + 0.02, this.position.z);
      if (this.behaviorState === 'Blocked') {
        this.debugCircle.material.color.setHex(0xef4444);
      } else if (this.behaviorState === 'Queueing') {
        this.debugCircle.material.color.setHex(0xf59e0b);
      } else if (this.behaviorState === 'Avoiding') {
        this.debugCircle.material.color.setHex(0x8b5cf6);
      } else if (this.behaviorState === 'Slowing Down') {
        this.debugCircle.material.color.setHex(0xeab308);
      } else if (this.behaviorState === 'ASCENDING_STAIRS') {
        this.debugCircle.material.color.setHex(0x06b6d4); // Cyan for ascending stairs
      } else if (this.behaviorState === 'WALKING_TO_EXIT') {
        this.debugCircle.material.color.setHex(0x3b82f6); // Blue for walking to exit
      } else if (this.behaviorState === 'SERVICE_COMPLETED') {
        this.debugCircle.material.color.setHex(0xa855f7); // Purple for service completed
      } else {
        this.debugCircle.material.color.setHex(0x10b981); // Emerald green for walking
      }
    }

    if (this.debugLabel) {
      this.debugLabel.position.set(this.position.x, this.position.y + 1.95, this.position.z);
      this._debugTick = (this._debugTick || 0) + 1;
      if (this._debugTick % 10 === 0 || this._lastStateText !== this.behaviorState) {
        this._lastStateText = this.behaviorState;
        this.updateDebugLabelCanvas();
        this.updateDebugPathLine();
      }
    }
  }

  /**
   * Backward-compatible combined update
   */
  update(delta) {
    this.updatePhysics(delta);
    this.updateVisuals(delta);
  }

  updateDebugPathLine() {
    if (!this.debugPathLine || !this.debugPathLine.visible) return;
    if (this.isSeated || !this.waypoints || this.currentWaypointIndex >= this.waypoints.length) {
      this.debugPathLine.geometry.setFromPoints([]);
      return;
    }
    const pts = [new THREE.Vector3(this.position.x, this.position.y + 0.12, this.position.z)];
    for (let i = this.currentWaypointIndex; i < Math.min(this.waypoints.length, this.currentWaypointIndex + 8); i++) {
      const w = this.waypoints[i];
      if (w && w.x !== undefined && w.z !== undefined) {
        pts.push(new THREE.Vector3(w.x, (w.y || 0) + 0.12, w.z));
      }
    }
    this.debugPathLine.geometry.setFromPoints(pts);
  }

  getCurrentTargetName() {
    if (!this.waypoints || this.currentWaypointIndex >= this.waypoints.length) return 'Exit';
    const wp = this.waypoints[this.currentWaypointIndex];
    if (wp.facilityId) return `Fac #${wp.facilityId}`;
    if (wp.side) return `Stair ${wp.side}`;
    if (wp.type) return wp.type;
    return `WP ${this.currentWaypointIndex}`;
  }

  updateDebugLabelCanvas() {
    if (!this.debugLabelCanvas) {
      this.debugLabelCanvas = document.createElement('canvas');
      this.debugLabelCanvas.width = 300;
      this.debugLabelCanvas.height = 96;
    }
    const ctx = this.debugLabelCanvas.getContext('2d');
    ctx.clearRect(0, 0, 300, 96);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
    ctx.beginPath();
    ctx.roundRect(4, 4, 292, 88, 10);
    ctx.fill();
    ctx.strokeStyle = this.behaviorState === 'Blocked' ? '#ef4444' : (this.behaviorState === 'Queueing' ? '#f59e0b' : '#38bdf8');
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const cleanId = typeof this.id === 'string' ? this.id.replace('student-', '') : this.id;
    ctx.fillText(`#${cleanId} (${this.type}) | ${this.behaviorState}`, 14, 12);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px sans-serif';
    ctx.fillText(`V:${this.currentSpeed.toFixed(2)} | Stag:${this.zeroDisplacementTimer.toFixed(1)}s | Replan:${this.replanCount || 0}`, 14, 40);

    const blk = this.blockedBy ? `Blk:#${String(this.blockedBy).replace('student-', '')}` : (this.blockedReason && this.blockedReason !== 'none' ? `Why:${this.blockedReason}` : 'Clear');
    ctx.fillText(`Next:${this.getCurrentTargetName()} | ${blk}`, 14, 66);

    if (this.debugLabel && this.debugLabel.material.map) {
      this.debugLabel.material.map.needsUpdate = true;
    }
  }

  setDebugMode(enable, scene) {
    if (enable) {
      if (!this.debugCircle) {
        const ringGeo = new THREE.RingGeometry(this.radius * 0.92, this.radius * 1.05, 24);
        ringGeo.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x10b981,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.75
        });
        this.debugCircle = new THREE.Mesh(ringGeo, ringMat);
        scene.add(this.debugCircle);
      }
      this.debugCircle.visible = true;

      if (!this.debugLabel) {
        this.updateDebugLabelCanvas();
        const tex = new THREE.CanvasTexture(this.debugLabelCanvas);
        const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true });
        this.debugLabel = new THREE.Sprite(spriteMat);
        this.debugLabel.scale.set(1.1, 0.35, 1);
        scene.add(this.debugLabel);
      }
      this.debugLabel.visible = true;

      if (!this.debugPathLine) {
        const lineGeo = new THREE.BufferGeometry();
        const lineMat = new THREE.LineBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.8 });
        this.debugPathLine = new THREE.Line(lineGeo, lineMat);
        scene.add(this.debugPathLine);
      }
      this.debugPathLine.visible = true;
      this.updateDebugPathLine();
    } else {
      if (this.debugCircle) this.debugCircle.visible = false;
      if (this.debugLabel) this.debugLabel.visible = false;
      if (this.debugPathLine) this.debugPathLine.visible = false;
    }
  }

  destroy(scene) {
    if (this.debugCircle) {
      scene.remove(this.debugCircle);
      if (this.debugCircle.geometry) this.debugCircle.geometry.dispose();
      if (this.debugCircle.material) this.debugCircle.material.dispose();
      this.debugCircle = null;
    }
    if (this.debugLabel) {
      scene.remove(this.debugLabel);
      if (this.debugLabel.material.map) this.debugLabel.material.map.dispose();
      if (this.debugLabel.material) this.debugLabel.material.dispose();
      this.debugLabel = null;
    }
    if (this.debugPathLine) {
      scene.remove(this.debugPathLine);
      if (this.debugPathLine.geometry) this.debugPathLine.geometry.dispose();
      if (this.debugPathLine.material) this.debugPathLine.material.dispose();
      this.debugPathLine = null;
    }
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
    }
    scene.remove(this.mesh);
  }
}
