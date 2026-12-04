/**
 * SceneManager.js - Three.js scene setup, lighting, camera control, and floor environment
 * Creates a clean architectural cutaway miniature style.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CONFIG } from '../config.js';
import { Facilities } from './Facilities.js';
import { DiningTableManager } from './DiningTableManager.js';

export class SceneManager {
  constructor(canvasContainer) {
    this.container = canvasContainer;
    this.width = canvasContainer.clientWidth || window.innerWidth;
    this.height = canvasContainer.clientHeight || window.innerHeight;

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.facilities = null;
    this.diningTableManager = null;

    this.init();
  }

  init() {
    // 1. Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(CONFIG.theme.bg);
    this.scene.fog = new THREE.FogExp2(CONFIG.theme.bg, 0.015);

    // 2. Camera (Perspective angled for architectural isometric feel)
    const aspect = this.width / this.height;
    this.camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 100);
    this.setIsometricView();

    // 3. WebGL Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.container.appendChild(this.renderer.domElement);

    // 4. OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05; // Prevent dipping beneath floor
    this.controls.minDistance = 3.5;
    this.controls.maxDistance = 25;
    // Strictly anchor rotation center to the real study area physical center (0, 0.2, 0)
    this.controls.target.set(0, 0.2, 0);

    // 5. Lighting
    this.setupLighting();

    // 6. Base Architecture (Floors & Cutaway low walls)
    this.buildBaseEnvironment();

    // 7. Facilities
    this.facilities = new Facilities(this.scene);
    this.facilities.buildAll();

    // 8. Interior Dining Hall & Seating Layout Manager
    this.diningTableManager = new DiningTableManager(this.scene);

    // Step 9.2: Billboard Facility Label Controls & Camera Collision Prevention
    this.labelScale = 1.0;
    this.labelHeightOffset = 0.0;
    this.labelMaxDistance = 35.0;
    this.labelsVisible = true;
    this.selectedOnlyLabels = false;
    this.selectedLabelTarget = null;

    // 9. Event Listeners
    window.addEventListener('resize', () => this.onResize());
    if (window.ResizeObserver && this.container) {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
    document.addEventListener('fullscreenchange', () => this.onResize());

    // Step 9.4: Keyboard Camera Navigation in Normal / Presentation Mode (ignored in Edit Mode or form inputs)
    window.addEventListener('keydown', (e) => {
      if (this.controls && !this.controls.enabled) return;
      if (window.app?.freeEditor?.is3DEditMode) return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;

      const step = e.shiftKey ? 1.4 : 0.65;
      const key = e.key;
      if (key === 'ArrowUp') {
        e.preventDefault();
        this.panCameraByArrows(step, 0);
      } else if (key === 'ArrowDown') {
        e.preventDefault();
        this.panCameraByArrows(-step, 0);
      } else if (key === 'ArrowLeft') {
        e.preventDefault();
        this.panCameraByArrows(0, -step);
      } else if (key === 'ArrowRight') {
        e.preventDefault();
        this.panCameraByArrows(0, step);
      } else if (key === 'q' || key === 'Q') {
        e.preventDefault();
        this.orbitCameraAzimuth(-0.10);
      } else if (key === 'e' || key === 'E') {
        e.preventDefault();
        this.orbitCameraAzimuth(0.10);
      } else if (key === 'Home') {
        e.preventDefault();
        this.resetCamera();
      }
    });

    this._parentWorldQuat = new THREE.Quaternion();
  }

  setupLighting() {
    // Soft Ambient Light
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.80);
    this.scene.add(ambientLight);

    // Campus Sunlight (Key Directional Light with Soft Shadows)
    const sunLight = new THREE.DirectionalLight(0xfff8eb, 1.25);
    sunLight.position.set(8, 18, 10);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 45;
    sunLight.shadow.camera.left = -12;
    sunLight.shadow.camera.right = 12;
    sunLight.shadow.camera.top = 12;
    sunLight.shadow.camera.bottom = -12;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.radius = 2.5;
    this.scene.add(sunLight);

    // Soft Fill Light (Sky / Ground Hemisphere)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0xf3f4f6, 0.45);
    hemiLight.position.set(0, 18, 0);
    this.scene.add(hemiLight);
  }

  createArchitecturalTileTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');

    // Base grout mortar seam
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 1024, 1024);

    const tileSize = 128; // 8x8 tile grid
    const grout = 4;      // 4px grout line

    for (let x = 0; x < 1024; x += tileSize) {
      for (let y = 0; y < 1024; y += tileSize) {
        // Natural light variation between individual ceramic tiles
        const variation = (Math.sin(x * 17.3 + y * 31.7) * 0.5 + 0.5) * 8 - 4;
        const r = 242 + Math.floor(variation);
        const g = 244 + Math.floor(variation);
        const b = 246 + Math.floor(variation);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(x + grout / 2, y + grout / 2, tileSize - grout, tileSize - grout);

        // Subtle fine fleck ceramic surface
        ctx.fillStyle = 'rgba(71, 85, 105, 0.035)';
        for (let i = 0; i < 25; i++) {
          const fx = x + grout + Math.random() * (tileSize - grout * 2);
          const fy = y + grout + Math.random() * (tileSize - grout * 2);
          ctx.fillRect(fx, fy, 2, 2);
        }
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2.5);
    return tex;
  }

  /**
   * Base Floor & Cutaway Open Walls for Entire Reconstructed Environment
   * Covers corridor, left/right 6.30m stairs, and 12.00m x 10.00m dining hall
   */
  buildBaseEnvironment() {
    this.editableArchitecture = {};
    const totalW = 21.0; // Encompasses X: -10.5m to +10.5m (Stairs + 1m Top Platforms to +/-10.40m)
    const totalD = 14.0; // Encompasses Z: -2.0m to +12.0m (Dining hall to Z=11.20m)
    const centerZ = 4.8; // Center of the unified site

    // Step 9.7: Editable Main Plinth & Base Floor Group
    const baseFloorGroup = new THREE.Group();
    baseFloorGroup.position.set(0, 0, centerZ);
    baseFloorGroup.userData = {
      objectId: 'floor-corridor',
      baseDims: { length: totalW, width: totalD, height: 0.30 }
    };

    // Ground Platform (Miniature architectural plinth)
    const plinthGeo = new THREE.BoxGeometry(totalW, 0.3, totalD);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.7
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.set(0, -0.15, 0);
    plinth.receiveShadow = true;
    baseFloorGroup.add(plinth);

    // Cafeteria Main Ceramic Tile Floor (Corridor & Stair Transitions)
    const tileTexture = this.createArchitecturalTileTexture();
    tileTexture.repeat.set(10, 7);
    const floorGeo = new THREE.PlaneGeometry(totalW - 0.2, totalD - 0.2);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: tileTexture,
      roughness: 0.75,
      metalness: 0.02
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, 0.001, 0);
    floor.receiveShadow = true;
    baseFloorGroup.add(floor);
    this.scene.add(baseFloorGroup);
    this.editableArchitecture['floor-corridor'] = baseFloorGroup;

    // Editable Recycling Area & Corridor Floor Zone (6.20m x 2.50m)
    const recFloorGroup = new THREE.Group();
    recFloorGroup.position.set(0, 0.002, 0.0);
    recFloorGroup.userData = {
      objectId: 'floor-recycling',
      baseDims: { length: 6.20, width: 2.50, height: 0.02 }
    };
    const corridorGeo = new THREE.PlaneGeometry(6.20, 2.50);
    corridorGeo.rotateX(-Math.PI / 2);
    const corridorMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.09,
      roughness: 0.8
    });
    const corridorMesh = new THREE.Mesh(corridorGeo, corridorMat);
    corridorMesh.receiveShadow = true;
    recFloorGroup.add(corridorMesh);
    this.scene.add(recFloorGroup);
    this.editableArchitecture['floor-recycling'] = recFloorGroup;

    // Low Cutaway Architectural Perimeter Walls (Half-height for open viewing)
    this.buildCutawayWalls();
  }

  buildCutawayWalls() {
    this.cutawayWallMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.5,
      transparent: false,
      opacity: 1.0
    });
    const wallMat = this.cutawayWallMat;
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xC0D696, // Light Green accent
      roughness: 0.3
    });

    const createWallSegment = (wallId, w, h, d, x, y, z) => {
      const grp = new THREE.Group();
      grp.position.set(x, 0, z);
      grp.userData = {
        objectId: wallId,
        baseDims: { length: w, width: d, height: h }
      };

      const geo = new THREE.BoxGeometry(w, h, d);
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.position.set(0, h / 2, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      grp.add(mesh);

      // Accent wall capping
      const capGeo = new THREE.BoxGeometry(w + 0.02, 0.04, d + 0.02);
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(0, h + 0.02, 0);
      grp.add(cap);

      this.scene.add(grp);
      this.editableArchitecture[wallId] = grp;
      return grp;
    };

    const wallH = 0.55;
    const wallY = wallH / 2;
    const topZ = -1.35; // Behind top recycling stations (at Z = -0.84m)

    // Top wall behind recycling area
    createWallSegment('wall-arch-north', 6.4, wallH, 0.15, 0, wallY, topZ);

    // Partition walls flanking the 1.80m main cafeteria entrance doors
    createWallSegment('wall-arch-south-left', 2.15, wallH, 0.15, -2.00, wallY, 1.12);
    createWallSegment('wall-arch-south-right', 1.40, wallH, 0.15, 1.62, wallY, 1.12);
  }

  /**
   * Step 9.8 Item 2.2: Link all 3 floor areas (Main/Corridor Floor, Recycling Floor, Dining Floor)
   * seamlessly to Left & Right stair lengths and top platforms without moving any furniture or facilities.
   * Each floor group remains independently editable in the Scene Editor.
   */
  syncFloorsToStairs() {
    const leftStair = CONFIG.stairs?.left;
    const rightStair = CONFIG.stairs?.right;
    if (!leftStair || !rightStair) return;

    const getStairExtentsX = (cfg, side) => {
      const halfD = (cfg.depth || 6.30) / 2;
      const topD = cfg.topLandingDepth || 1.00;
      const dir = side === 'left' ? -1 : 1;
      const innerX = cfg.centerX - dir * halfD; // Low end meeting corridor/recycling zone
      const outerX = cfg.centerX + dir * (halfD + topD); // Outer edge of top platform
      return {
        minX: Math.min(innerX, outerX),
        maxX: Math.max(innerX, outerX),
        innerX,
        outerX
      };
    };

    const lExt = getStairExtentsX(leftStair, 'left');
    const rExt = getStairExtentsX(rightStair, 'right');

    // 1. Main / Corridor Floor (floor-corridor): seamlessly spans outer edges of both stairs + top platforms
    const mainFloor = this.editableArchitecture?.['floor-corridor'];
    if (mainFloor) {
      const baseLen = mainFloor.userData?.baseDims?.length || 21.0;
      const minX = Math.min(-6.15, lExt.minX - 0.10);
      const maxX = Math.max(6.15, rExt.maxX + 0.10);
      const targetLen = Math.max(12.30, maxX - minX);
      mainFloor.position.x = Number(((minX + maxX) / 2).toFixed(3));
      mainFloor.scale.x = Number((targetLen / baseLen).toFixed(4));
    }

    // 2. Recycling Area Floor (floor-recycling): meets Left & Right stair mouths cleanly with zero gap & zero overlap
    const recFloor = this.editableArchitecture?.['floor-recycling'];
    if (recFloor) {
      const baseLen = recFloor.userData?.baseDims?.length || 6.20;
      const innerLeft = Math.min(-2.90, lExt.innerX);
      const innerRight = Math.max(2.90, rExt.innerX);
      const recLen = Math.max(4.00, innerRight - innerLeft);
      recFloor.position.x = Number(((innerLeft + innerRight) / 2).toFixed(3));
      recFloor.scale.x = Number((recLen / baseLen).toFixed(4));
    }

    // 3. Dining Hall Floor (floor-dining): stays flush at Z = 1.20 joining the corridor/recycling floor
    //    and aligns cleanly within the main plinth without moving ANY tables, benches, or partitions!
    const diningFloor = this.diningTableManager?.editableArchitecture?.['floor-dining'];
    if (diningFloor) {
      const baseLen = diningFloor.userData?.baseDims?.length || 12.0;
      const baseW = diningFloor.userData?.baseDims?.width || 10.0;
      const diningDepth = baseW * Math.abs(diningFloor.scale.z || 1);
      diningFloor.position.z = Number((1.20 + diningDepth / 2).toFixed(3));
      // Keep dining floor width at least 12.0m (tables span X ∈ [-5.75, +5.75]) and cleanly centered
      if (diningFloor.scale.x < 1.0) {
        diningFloor.scale.x = 1.0;
      }
      if (mainFloor) {
        const mainHalfW = ((mainFloor.userData?.baseDims?.length || 21.0) * Math.abs(mainFloor.scale.x || 1)) / 2;
        const dinHalfW = (baseLen * Math.abs(diningFloor.scale.x || 1)) / 2;
        if (dinHalfW > mainHalfW) {
          diningFloor.scale.x = Number(((mainHalfW * 2) / baseLen).toFixed(4));
        }
      }
    }
  }

  /**
   * 1. 3D Overview / Reset Camera (Centered stably at unified physical scene origin)
   */
  set3DOverview() {
    this.resetCamera();
  }

  resetCamera() {
    this.camera.position.set(0, 13.5, 13.0);
    if (this.controls) {
      this.controls.target.set(0, 0.4, 3.2);
      this.controls.update();
    }
  }

  setIsometricView() {
    this.resetCamera();
  }

  updateRotationCenter(x = 0, y = 0.4, z = 3.2) {
    if (this.controls) {
      this.controls.target.set(x, y, z);
      this.controls.update();
    }
  }

  setCameraView(viewName) {
    switch (viewName) {
      case 'overview':
      case 'default':
        this.resetCamera();
        break;
      case 'top':
        this.setTopView();
        break;
      case 'left':
      case 'leftStair':
        this.setLeftStairView();
        break;
      case 'right':
      case 'rightStair':
        this.setRightStairView();
        break;
      case 'recycling':
        this.setRecyclingView();
        break;
      case 'sink':
        this.setSinkView();
        break;
      case 'dining':
      case 'diningHall':
        this.setDiningView();
        break;
      default:
        this.resetCamera();
    }
  }

  /**
   * 2. Top-Down View
   */
  setTopView() {
    this.camera.position.set(0, 18.5, 3.5);
    if (this.controls) {
      this.controls.target.set(0, 0, 3.5);
      this.controls.update();
    }
  }

  /**
   * 3. Left Staircase Focus (Run 6.30m, Rise 2.89m)
   */
  setLeftStairView() {
    const leftCfg = CONFIG.stairs.left;
    this.camera.position.set(leftCfg.centerX, 5.0, -3.8);
    if (this.controls) {
      this.controls.target.set(leftCfg.centerX, 1.2, 0.36);
      this.controls.update();
    }
  }

  /**
   * 4. Right Staircase Focus (Run 6.30m, Rise 2.89m)
   */
  setRightStairView() {
    const rightCfg = CONFIG.stairs.right;
    this.camera.position.set(rightCfg.centerX, 5.0, -3.8);
    if (this.controls) {
      this.controls.target.set(rightCfg.centerX, 1.2, 0.36);
      this.controls.update();
    }
  }

  /**
   * 5. Recycling Area Focus (11 Stations, 5.78m)
   */
  setRecyclingView() {
    this.camera.position.set(0, 2.5, 0.40);
    if (this.controls) {
      this.controls.target.set(0, 0.65, -0.84);
      this.controls.update();
    }
  }

  /**
   * 6. Handwashing Sink Focus
   */
  setSinkView() {
    const sinkCfg = CONFIG.sink;
    this.camera.position.set(sinkCfg.x, 3.2, sinkCfg.z + 2.8);
    if (this.controls) {
      this.controls.target.set(sinkCfg.x, 0.5, sinkCfg.z);
      this.controls.update();
    }
  }

  /**
   * 7. Interior Dining Hall & Seating Focus (56 Seats)
   */
  setDiningView() {
    this.camera.position.set(0, 7.8, 12.5);
    if (this.controls) {
      this.controls.target.set(0, 0.5, 6.2);
      this.controls.update();
    }
  }

  /**
   * Dynamically update sink location
   */
  updateSinkPosition(x, z) {
    CONFIG.sink.x = x;
    CONFIG.sink.z = z;
    CONFIG.sink.userStandX = x;
    CONFIG.sink.userStandZ = z - 0.40;
    CONFIG.currentParameters.layout.sinkX = x;
    CONFIG.currentParameters.layout.sinkZ = z;

    if (this.facilities && this.facilities.facilityObjects) {
      const sinkObj = this.facilities.facilityObjects.find(f => f.type === 'sink');
      if (sinkObj && sinkObj.group) {
        sinkObj.group.position.set(x, 0, z);
      }
    }
  }

  onResize() {
    if (!this.container || !this.renderer || !this.camera) return;
    const rect = this.container.getBoundingClientRect();
    const w = rect.width || this.container.clientWidth || window.innerWidth;
    const h = rect.height || this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;

    this.width = w;
    this.height = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.renderer.domElement) {
      this.renderer.domElement.style.width = '100%';
      this.renderer.domElement.style.height = '100%';
    }
  }

  /**
   * Continuously synchronize WebGL renderer & camera aspect during CSS sidebar transitions
   * Guarantees zero stretching, distortion, or lateral camera drift
   */
  smoothResizeDuringTransition(durationMs = 300) {
    const start = performance.now();
    const step = () => {
      this.onResize();
      if (performance.now() - start < durationMs) {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  }

  recenterCamera() {
    this.onResize();
    if (this.controls) {
      this.controls.target.set(0, 0.4, 3.2);
    }
    this.resetCamera();
  }

  /**
   * Step 9.4: Smooth horizontal camera pan driven by Arrow keys (forward/backward/left/right)
   */
  panCameraByArrows(forwardAmt = 0, rightAmt = 0) {
    if (!this.camera || !this.controls) return;
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() < 0.0001) forward.set(0, 0, -1);
    forward.normalize();

    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const delta = new THREE.Vector3()
      .addScaledVector(forward, forwardAmt)
      .addScaledVector(right, rightAmt);

    // Clamp target inside generous scene bounds so camera never drifts off into infinity
    const nextTargetX = Math.max(-14, Math.min(14, this.controls.target.x + delta.x));
    const nextTargetZ = Math.max(-8, Math.min(18, this.controls.target.z + delta.z));
    const appliedDx = nextTargetX - this.controls.target.x;
    const appliedDz = nextTargetZ - this.controls.target.z;

    this.controls.target.x += appliedDx;
    this.controls.target.z += appliedDz;
    this.camera.position.x += appliedDx;
    this.camera.position.z += appliedDz;
    this.controls.update();
  }

  /**
   * Step 9.4: Rotate camera horizontally around current OrbitControls.target (Q / E keys)
   */
  orbitCameraAzimuth(deltaRad = 0.08) {
    if (!this.camera || !this.controls) return;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const cosA = Math.cos(deltaRad);
    const sinA = Math.sin(deltaRad);
    const nx = offset.x * cosA - offset.z * sinA;
    const nz = offset.x * sinA + offset.z * cosA;
    offset.x = nx;
    offset.z = nz;
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }

  /**
   * Toggle visual-only transparent wall mode across cutaway, dining perimeter & custom walls
   * Never alters physical collisions or navigation
   */
  setTransparentWalls(enabled) {
    this.transparentWallsMode = !!enabled;
    if (this.cutawayWallMat) {
      this.cutawayWallMat.transparent = this.transparentWallsMode;
      this.cutawayWallMat.opacity = this.transparentWallsMode ? 0.25 : 1.0;
      this.cutawayWallMat.needsUpdate = true;
    }
    if (this.diningTableManager) {
      this.diningTableManager.setTransparentWalls(this.transparentWallsMode);
    }
    if (this.wallManager) {
      this.wallManager.setTransparentMode(this.transparentWallsMode);
    }
    const btnMain = document.getElementById('btn-toggle-transparent-walls');
    if (btnMain) btnMain.classList.toggle('active', this.transparentWallsMode);
    const btnEd = document.getElementById('btn-free-transparent-walls');
    if (btnEd) btnEd.classList.toggle('active', this.transparentWallsMode);
  }

  billboardMesh(lbl) {
    if (!lbl || !lbl.visible) return;
    if (lbl.parent) {
      lbl.parent.getWorldQuaternion(this._parentWorldQuat);
      lbl.quaternion.copy(this._parentWorldQuat.invert().multiply(this.camera.quaternion));
    } else {
      lbl.quaternion.copy(this.camera.quaternion);
    }
  }

  render() {
    if (this.controls) this.controls.update();

    // Prevent camera from dipping beneath floor or low walls
    if (this.camera && this.camera.position.y < 0.35) {
      this.camera.position.y = 0.35;
    }

    // Billboard every visible registered & dynamic facility label without overriding per-object visibility settings
    if (this.labelSettingsManager) {
      const registered = this.labelSettingsManager.getAllRegisteredMeshes();
      for (let i = 0; i < registered.length; i++) {
        this.billboardMesh(registered[i]);
      }
    }
    if (this.facilities && this.facilities.labels) {
      for (let i = 0; i < this.facilities.labels.length; i++) {
        this.billboardMesh(this.facilities.labels[i]);
      }
    }
    if (!this.labelSettingsManager && this.diningTableManager && this.diningTableManager.tables) {
      for (let i = 0; i < this.diningTableManager.tables.length; i++) {
        this.billboardMesh(this.diningTableManager.tables[i]?.labelMesh);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  setLabelsVisible(visible) {
    this.labelsVisible = visible;
    if (this.labelSettingsManager) {
      this.labelSettingsManager.setMasterVisible(visible);
    }
  }

  setLabelScale(scale) {
    this.labelScale = Math.max(0.5, Math.min(2.5, scale));
  }

  setLabelHeightOffset(offset) {
    this.labelHeightOffset = offset;
  }

  setLabelMaxDistance(dist) {
    this.labelMaxDistance = dist;
  }

  setSelectedOnlyLabels(selectedOnly, target = null) {
    this.selectedOnlyLabels = selectedOnly;
    this.selectedLabelTarget = target;
  }
}
