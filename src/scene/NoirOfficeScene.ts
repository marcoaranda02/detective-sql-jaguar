import * as THREE from 'three';
import { NoirStreetExterior } from './NoirStreetExterior';

export type CameraFocus =
  | 'overview'
  | 'computer'
  | 'notebook'
  | 'printer'
  | 'briefcase'
  | 'window'
  | 'corkboard'
  | 'cabinet'
  | 'museum'
  | 'schema';

export interface MonitorScreenRect {
  left: number;
  top: number;
  width: number;
  height: number;
  visible: boolean;
}

export interface NoirSceneCallbacks {
  onInteract: (
    target:
      | 'computer'
      | 'corkboard'
      | 'cabinet'
      | 'museum'
      | 'schema'
      | 'notebook'
      | 'postit'
      | 'folder'
      | 'printer'
      | 'briefcase'
      | 'window'
      | 'encyclopedia'
      | 'radio'
      | 'mastery'
      | 'about',
  ) => void;
  onHoverLabel?: (label: string | null) => void;
  onKeyTyped?: () => void;
  onThunder?: () => void;
  onMonitorRect?: (rect: MonitorScreenRect) => void;
}

const CAMERA_PRESETS: Record<CameraFocus, { pos: [number, number, number]; look: [number, number, number] }> = {
  overview: { pos: [0.0, 2.48, 5.55], look: [0.0, 1.28, -0.25] },
  computer: { pos: [-0.38, 1.66, 2.12], look: [-0.38, 1.46, 0.14] },
  notebook: { pos: [-1.14, 1.84, 1.04], look: [-1.14, 1.04, 0.54] },
  printer: { pos: [-1.42, 1.85, 1.02], look: [-2.55, 1.24, -0.35] },
  briefcase: { pos: [1.42, 1.52, 1.88], look: [2.42, 0.72, 0.52] },
  window: { pos: [1.18, 2.24, -1.52], look: [1.28, 1.15, -12.5] },
  corkboard: { pos: [-1.5, 2.1, 2.2], look: [-1.65, 1.95, -2.1] },
  cabinet: { pos: [2.2, 1.75, 2.55], look: [2.55, 1.2, -1.0] },
  museum: { pos: [1.35, 2.02, 1.85], look: [1.22, 1.22, 0.12] },
  schema: { pos: [-1.85, 2.02, 3.05], look: [-2.95, 1.26, 1.35] },
};

const ROOM_LABELS: Record<number, string> = {
  1: 'Vestíbulo',
  2: 'Sala Maya',
  3: 'Taller',
  4: 'Bóveda',
  5: 'Cuarto de cámaras',
};

interface KeycapEntry {
  mesh: THREE.Mesh;
  baseY: number;
  pressedUntil: number;
}

export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    return false;
  }
}

/**
 * Low-poly noir detective office in Three.js with:
 * - Desk, warm banker's lamp, animated rain outside the Venetian blinds window
 * - Detailed CRT workstation + reactive mechanical 3D keyboard whose keycaps & chassis animate when typing
 * - Corkboard with pinned evidence cards & crimson thread
 * - Detailed architectural museum diorama (columns, Mayan frieze, vault door, laser beams, jade jaguar, CCTV wing)
 */
export class NoirOfficeScene {
  private container: HTMLElement;
  private callbacks: NoirSceneCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private rafId: number | null = null;
  private reducedMotion = false;
  private active = false;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private interactables: THREE.Object3D[] = [];

  private targetPos = new THREE.Vector3(...CAMERA_PRESETS.overview.pos);
  private targetLook = new THREE.Vector3(...CAMERA_PRESETS.overview.look);
  private currentLook = new THREE.Vector3(...CAMERA_PRESETS.overview.look);

  private rainDrops: THREE.LineSegments | null = null;
  private rainPositions: Float32Array | null = null;
  private jadeSculpture: THREE.Group | null = null;
  private roomMeshes = new Map<number, THREE.Mesh[]>();
  private roomBeaconLight!: THREE.PointLight;
  private activeRoomId = 4;

  // Reactive computer & keyboard state
  private keyboardGroup: THREE.Group | null = null;
  private keyboardBasePos = new THREE.Vector3(0, 0.035, 0.44);
  private keyboardRecoil = 0;
  private keyboardTiltZ = 0;
  private keycapMap = new Map<string, KeycapEntry>();
  private allKeycaps: KeycapEntry[] = [];
  private screenMat: THREE.MeshStandardMaterial | null = null;
  private screenMesh: THREE.Mesh | null = null;
  private lastMonitorRectKey = '';
  private screenPulse = 0;

  private corkboardGroup = new THREE.Group();
  private evidenceCount = 0;

  // 3D Dot-Matrix Printer & animated paper sheet state
  private printerPaperGroup: THREE.Group | null = null;
  private printerLedMat: THREE.MeshStandardMaterial | null = null;
  private printerHasPaper = false;
  private printerPaperProgress = 0;

  // 3D Relational Database Schema Diorama (animated FK data-pulse beads)
  private schemaPulses: {
    mesh: THREE.Mesh;
    curve: THREE.CatmullRomCurve3;
    speed: number;
    offset: number;
  }[] = [];

  // Physical overview drag-pan & reliable left-click selection state
  private overviewPanX = 0;
  private isPointerDown = false;
  private isDraggingPan = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragStartPanX = 0;
  private dragStartRotY = 0;

  // Interactive 360° turntable rotation & zoom for both 3D dioramas
  private museumTurntable: THREE.Group | null = null;
  private schemaTurntable: THREE.Group | null = null;
  private museumTargetRotY = 0;
  private schemaTargetRotY = 0;
  private dioramaZoomOffset = 0;

  // Hover glow highlight state for interactable 3D objects
  private hoveredRoot: THREE.Object3D | null = null;
  private hoverSavedEmissive = new Map<THREE.Mesh, { color: number; intensity: number }>();
  private hoverLight: THREE.PointLight | null = null;

  // Window blinds animation & exterior Noir street
  private activeFocus: CameraFocus = 'overview';
  private windowSlats: { mesh: THREE.Mesh; closedY: number; openY: number }[] = [];
  private blindsOpen = 0;
  private rainMat: THREE.LineBasicMaterial | null = null;
  private streetExterior: NoirStreetExterior | null = null;
  private lastFrameMs = 0;
  private startMs = 0;

  constructor(container: HTMLElement, callbacks: NoirSceneCallbacks, reducedMotion = false) {
    this.container = container;
    this.callbacks = callbacks;
    this.reducedMotion = reducedMotion;
  }

  public init(): boolean {
    if (!isWebGLAvailable()) {
      this.renderNoWebGLNotice();
      return false;
    }

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b12);
    this.scene.fog = new THREE.FogExp2(0x070b12, 0.078);

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 75);
    this.camera.position.set(...CAMERA_PRESETS.overview.pos);
    this.camera.lookAt(this.currentLook);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.buildLights();
    this.hoverLight = new THREE.PointLight(0x8ef5c6, 0, 2.6, 1.7);
    this.scene.add(this.hoverLight);
    this.buildRoomShell();
    this.buildDeskAndLamp();
    this.buildComputer();
    this.buildNotebook();
    this.buildEncyclopediaBook();
    this.buildVintageRadio();
    this.buildMasteryTrophy();
    this.buildOfficePlaque();
    this.buildMonitorPostIts();
    this.buildPrinter();
    this.buildBriefcase();
    this.buildCorkboard();
    this.buildFilingCabinet();
    this.buildMuseumDiorama();
    this.buildSchemaDiorama();
    this.buildWindowAndRain();

    // Exterior Film-Noir street visible through the open window aperture
    this.streetExterior = new NoirStreetExterior();
    this.scene.add(this.streetExterior.group);

    this.startMs = performance.now();
    this.lastFrameMs = this.startMs;

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleGlobalKeyDown);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: true });

    this.active = true;
    this.animate();
    return true;
  }

  private renderNoWebGLNotice(): void {
    this.container.innerHTML = `
      <div class="webgl-fallback" role="alert">
        <strong>Aviso:</strong> Tu navegador no tiene WebGL disponible. La escena 3D está desactivada, pero puedes jugar toda la campaña SQL sin limitaciones.
      </div>
    `;
  }

  private buildLights(): void {
    const ambient = new THREE.AmbientLight(0x41567a, 0.85);
    this.scene.add(ambient);

    const moon = new THREE.DirectionalLight(0x78b0f0, 0.95);
    moon.position.set(-4, 4.5, -1.5);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    this.scene.add(moon);

    const lampLight = new THREE.PointLight(0xffb85c, 4.2, 8, 1.5);
    lampLight.position.set(-1.35, 1.65, 0.35);
    lampLight.castShadow = true;
    this.scene.add(lampLight);

    const screenGlow = new THREE.PointLight(0x4ee1a0, 1.2, 3.5, 2);
    screenGlow.position.set(-0.35, 1.44, 0.5);
    this.scene.add(screenGlow);

    this.roomBeaconLight = new THREE.PointLight(0x4ee1a0, 2.4, 2.4, 2);
    this.roomBeaconLight.position.set(1.2, 1.55, 0.15);
    this.scene.add(this.roomBeaconLight);
  }

  private buildRoomShell(): void {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 10),
      new THREE.MeshStandardMaterial({ color: 0x16141a, roughness: 0.85 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x121926, roughness: 0.9 });

    // Back wall built in 4 segments around the real window opening (x: 0.20..2.30, y: 1.35..3.15)
    const backLeft = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 6), wallMat);
    backLeft.position.set(-2.9, 3, -2.5);
    backLeft.receiveShadow = true;
    this.scene.add(backLeft);

    const backRight = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 6), wallMat);
    backRight.position.set(4.15, 3, -2.5);
    backRight.receiveShadow = true;
    this.scene.add(backRight);

    const backBottom = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.35), wallMat);
    backBottom.position.set(1.25, 0.675, -2.5);
    backBottom.receiveShadow = true;
    this.scene.add(backBottom);

    const backTop = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.85), wallMat);
    backTop.position.set(1.25, 4.575, -2.5);
    backTop.receiveShadow = true;
    this.scene.add(backTop);

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-4.2, 3, 0);
    this.scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(4.2, 3, 0);
    this.scene.add(rightWall);
  }

  private buildDeskAndLamp(): void {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b271c, roughness: 0.72 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x261811, roughness: 0.8 });

    const top = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.12, 1.65), woodMat);
    top.position.set(0.15, 0.96, 0.2);
    top.castShadow = true;
    top.receiveShadow = true;
    this.scene.add(top);

    const leftPed = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 1.4), darkWoodMat);
    leftPed.position.set(-1.35, 0.45, 0.2);
    leftPed.castShadow = true;
    this.scene.add(leftPed);

    const rightPed = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 1.4), darkWoodMat);
    rightPed.position.set(1.65, 0.45, 0.2);
    rightPed.castShadow = true;
    this.scene.add(rightPed);

    // Vintage banker's lamp
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc59a45, metalness: 0.6, roughness: 0.35 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.06, 8), brassMat);
    base.position.set(-1.42, 1.05, 0.32);
    this.scene.add(base);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6), brassMat);
    stem.position.set(-1.42, 1.33, 0.32);
    this.scene.add(stem);

    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.22, 6),
      new THREE.MeshStandardMaterial({
        color: 0x1d7a55,
        emissive: 0x2c6e49,
        emissiveIntensity: 0.55,
        roughness: 0.4,
      }),
    );
    shade.position.set(-1.36, 1.62, 0.34);
    shade.rotation.z = -0.25;
    this.scene.add(shade);
  }

  /**
   * Detailed retro noir workstation:
   * - Horizontal desktop CPU unit with floppy slot & glowing power/HDD LEDs
   * - Recessed CRT bezel, ventilation slats, glowing jade terminal screen with code lines
   * - Mechanical 3D keyboard with individual keycaps that depress & glow when typing
   */
  private buildComputer(): void {
    const group = new THREE.Group();
    group.position.set(-0.38, 1.02, 0.14);

    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x2b3342, roughness: 0.5, metalness: 0.15 });
    const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x171d27, roughness: 0.65 });

    // 1. Desktop CPU base unit
    const cpuBox = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.16, 0.58), chassisMat);
    cpuBox.position.set(0, 0.08, -0.06);
    cpuBox.castShadow = true;
    group.add(cpuBox);

    // Floppy drive slot + eject button
    const floppyFace = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.065, 0.02), darkTrimMat);
    floppyFace.position.set(0.26, 0.085, 0.232);
    group.add(floppyFace);

    const floppySlot = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.012, 0.025),
      new THREE.MeshBasicMaterial({ color: 0x05080d }),
    );
    floppySlot.position.set(0.26, 0.09, 0.236);
    group.add(floppySlot);

    // Power & activity LEDs on CPU
    const powerLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.022, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x4ee1a0, emissive: 0x4ee1a0, emissiveIntensity: 1.2 }),
    );
    powerLed.position.set(-0.38, 0.085, 0.232);
    group.add(powerLed);

    const hddLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.022, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xf6c453, emissive: 0xf6c453, emissiveIntensity: 0.9 }),
    );
    hddLed.position.set(-0.32, 0.085, 0.232);
    group.add(hddLed);

    // Swivel monitor neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.09, 8), darkTrimMat);
    neck.position.set(0, 0.2, -0.06);
    group.add(neck);

    // 2. CRT Monitor shell + rear housing taper (sized for crisp embedded HTML terminal)
    const monitorFront = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.88, 0.34), chassisMat);
    monitorFront.position.set(0, 0.67, -0.03);
    monitorFront.castShadow = true;
    group.add(monitorFront);

    const monitorRear = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.66, 0.28), darkTrimMat);
    monitorRear.position.set(0, 0.67, -0.29);
    group.add(monitorRear);

    // Top ventilation louvers
    for (let i = 0; i < 5; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.015, 0.022), darkTrimMat);
      vent.position.set(0, 1.115, -0.14 + i * 0.05);
      group.add(vent);
    }

    // Recessed inner bezel frame around screen
    const bezelTop = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.055, 0.045), darkTrimMat);
    bezelTop.position.set(0, 1.055, 0.145);
    group.add(bezelTop);
    const bezelBot = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.065, 0.045), darkTrimMat);
    bezelBot.position.set(0, 0.275, 0.145);
    group.add(bezelBot);
    const bezelL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.83, 0.045), darkTrimMat);
    bezelL.position.set(-0.595, 0.67, 0.145);
    group.add(bezelL);
    const bezelR = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.83, 0.045), darkTrimMat);
    bezelR.position.set(0.595, 0.67, 0.145);
    group.add(bezelR);

    // Steampunk brass corner rivets & front nameplate on CRT bezel
    const brassRivetMat = new THREE.MeshStandardMaterial({
      color: 0xd4aa55,
      metalness: 0.75,
      roughness: 0.28,
    });
    const rivetCoords: [number, number][] = [
      [-0.59, 1.05],
      [0.59, 1.05],
      [-0.59, 0.28],
      [0.59, 0.28],
    ];
    rivetCoords.forEach(([rx, ry]) => {
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), brassRivetMat);
      rivet.position.set(rx, ry, 0.172);
      group.add(rivet);
    });
    const crtPlaque = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.028, 0.012), brassRivetMat);
    crtPlaque.position.set(-0.34, 0.275, 0.17);
    group.add(crtPlaque);

    // Monitor front control knobs & green power LED
    const knob1 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.026, 8), brassRivetMat);
    knob1.rotation.x = Math.PI / 2;
    knob1.position.set(0.46, 0.275, 0.17);
    group.add(knob1);
    const knob2 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.026, 8), brassRivetMat);
    knob2.rotation.x = Math.PI / 2;
    knob2.position.set(0.39, 0.275, 0.17);
    group.add(knob2);

    // Dark phosphor glass backing where the real HTML terminal projects pixel-perfectly
    this.screenMat = new THREE.MeshStandardMaterial({
      color: 0x050d0c,
      emissive: 0x164a38,
      emissiveIntensity: 0.42,
      roughness: 0.18,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.13, 0.72), this.screenMat);
    screen.position.set(0, 0.67, 0.146);
    group.add(screen);
    this.screenMesh = screen;

    // 3. Detailed Mechanical 3D Keyboard with individual reactive keycaps
    const kbGroup = new THREE.Group();
    kbGroup.position.copy(this.keyboardBasePos);
    kbGroup.rotation.x = 0.09; // Ergonomic typing tilt

    const kbBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.045, 0.34), chassisMat);
    kbBase.castShadow = true;
    kbGroup.add(kbBase);

    const kbWell = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.015, 0.28), darkTrimMat);
    kbWell.position.set(0, 0.022, 0.005);
    kbGroup.add(kbWell);

    // Keyboard indicator LEDs (top-right corner)
    for (let i = 0; i < 3; i++) {
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.016, 0.01, 0.012),
        new THREE.MeshStandardMaterial({
          color: i === 0 ? 0x4ee1a0 : 0x2c3b4f,
          emissive: i === 0 ? 0x4ee1a0 : 0x000000,
          emissiveIntensity: 0.8,
        }),
      );
      led.position.set(0.35 + i * 0.03, 0.028, -0.145);
      kbGroup.add(led);
    }

    // Individual QWERTY rows
    const rows = [
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'BACKSPACE'],
      ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
      ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'ENTER'],
      ['Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.'],
    ];

    const keyGeoNormal = new THREE.BoxGeometry(0.056, 0.028, 0.048);
    const keyGeoWide = new THREE.BoxGeometry(0.11, 0.028, 0.048);

    rows.forEach((rowKeys, rIdx) => {
      const z = -0.095 + rIdx * 0.056;
      const startX = -0.37 + rIdx * 0.02;
      let cursorX = startX;

      rowKeys.forEach((label) => {
        const isWide = label === 'ENTER' || label === 'BACKSPACE';
        const isAccent = label === 'ENTER';
        const mat = new THREE.MeshStandardMaterial({
          color: isAccent ? 0x1e5c45 : 0x3b4659,
          emissive: 0x000000,
          emissiveIntensity: 0,
          roughness: 0.45,
        });
        const keyMesh = new THREE.Mesh(isWide ? keyGeoWide : keyGeoNormal, mat);
        const w = isWide ? 0.11 : 0.056;
        const baseY = 0.036;
        keyMesh.position.set(cursorX + w / 2, baseY, z);
        kbGroup.add(keyMesh);

        const entry: KeycapEntry = { mesh: keyMesh, baseY, pressedUntil: 0 };
        this.keycapMap.set(label, entry);
        this.allKeycaps.push(entry);
        cursorX += w + 0.011;
      });
    });

    // Spacebar
    const spaceMat = new THREE.MeshStandardMaterial({
      color: 0x3b4659,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.45,
    });
    const spaceMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.028, 0.048), spaceMat);
    spaceMesh.position.set(-0.02, 0.036, 0.125);
    kbGroup.add(spaceMesh);
    const spaceEntry: KeycapEntry = { mesh: spaceMesh, baseY: 0.036, pressedUntil: 0 };
    this.keycapMap.set(' ', spaceEntry);
    this.keycapMap.set('SPACE', spaceEntry);
    this.allKeycaps.push(spaceEntry);

    this.keyboardGroup = kbGroup;
    group.add(kbGroup);

    // Vintage 2-button mouse beside keyboard
    const mouseBody = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.17), chassisMat);
    mouseBody.position.set(0.58, 0.02, 0.44);
    group.add(mouseBody);

    this.tagInteractable(group, 'computer', 'Computadora · Abrir Terminal SQL');
    this.scene.add(group);
  }

  /**
   * Triggers a physical depression + jade glow on the pressed 3D keycap
   * and a coordinated spring motion on the entire 3D keyboard chassis.
   */
  public triggerKeyPress(rawKey: string): void {
    const now = performance.now();
    const upper = rawKey.length === 1 ? rawKey.toUpperCase() : rawKey.toUpperCase();
    let entry = this.keycapMap.get(upper);
    if (!entry && this.allKeycaps.length > 0) {
      // Deterministic hash fallback for punctuation/special keys
      const hash = Array.from(upper).reduce((acc, c) => acc + c.charCodeAt(0), 0);
      entry = this.allKeycaps[hash % this.allKeycaps.length];
    }
    if (entry) {
      entry.pressedUntil = now + 170;
      const keyX = entry.mesh.position.x;
      this.keyboardRecoil = Math.min(0.022, this.keyboardRecoil + 0.014);
      this.keyboardTiltZ = THREE.MathUtils.clamp(-keyX * 0.09, -0.045, 0.045);
      this.screenPulse = 1;
    }
  }

  private handleGlobalKeyDown = (e: KeyboardEvent): void => {
    this.triggerKeyPress(e.key);
    if (!e.repeat && e.key.length === 1) {
      this.callbacks.onKeyTyped?.();
    }
  };

  /** 3D spiral detective notebook with fountain pen on the left of the keyboard. */
  private buildNotebook(): void {
    const nb = new THREE.Group();
    nb.position.set(-1.14, 1.03, 0.56);
    nb.rotation.y = 0.24;

    const cover = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.025, 0.48),
      new THREE.MeshStandardMaterial({ color: 0x3b2316, roughness: 0.78 }),
    );
    cover.castShadow = true;
    nb.add(cover);

    const pages = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.024, 0.44),
      new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.9 }),
    );
    pages.position.set(0.01, 0.014, 0);
    nb.add(pages);

    // Ruled lines on notebook page
    const lineMat = new THREE.MeshBasicMaterial({ color: 0x7c8ea6 });
    for (let i = 0; i < 6; i++) {
      const rule = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.006), lineMat);
      rule.rotation.x = -Math.PI / 2;
      rule.position.set(0.01, 0.027, -0.14 + i * 0.055);
      nb.add(rule);
    }

    // Metal spiral rings on left spine
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xb8c4d4, metalness: 0.7, roughness: 0.3 });
    for (let i = 0; i < 7; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 6, 8), ringMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(-0.17, 0.018, -0.18 + i * 0.06);
      nb.add(ring);
    }

    // Fountain pen resting diagonally on notebook
    const pen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 0.34, 6),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.4, roughness: 0.3 }),
    );
    pen.rotation.z = Math.PI / 2;
    pen.rotation.y = -0.35;
    pen.position.set(0.03, 0.036, 0.04);
    nb.add(pen);

    this.tagInteractable(nb, 'notebook', 'Libreta del Detective · Abrir misión actual');
    this.scene.add(nb);

    // 3D Manila Case Folder ("Expediente de Casos") beside the notebook for diegetic level navigation
    const folder = new THREE.Group();
    folder.position.set(-1.18, 1.03, -0.02);
    folder.rotation.y = -0.14;

    const manilaMat = new THREE.MeshStandardMaterial({ color: 0xc9a66b, roughness: 0.85 });
    const folderBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.34), manilaMat);
    folderBase.castShadow = true;
    folder.add(folderBase);

    const folderPaper = new THREE.Mesh(
      new THREE.BoxGeometry(0.37, 0.018, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xf7f1e3, roughness: 0.9 }),
    );
    folderPaper.position.set(0.01, 0.014, 0);
    folder.add(folderPaper);

    // Colored chapter divider tabs sticking out of the folder
    const tabColors = [0x4ee1a0, 0xf6c453, 0x7dd3fc, 0xf4a261, 0xe63946, 0xc084fc];
    tabColors.forEach((col, i) => {
      const tab = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.016, 0.04),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.18 }),
      );
      tab.position.set(-0.14 + i * 0.058, 0.016, -0.18);
      folder.add(tab);
    });

    this.tagInteractable(folder, 'folder', 'Expediente de Casos · Elegir capítulo o nivel');
    this.scene.add(folder);
  }

  /** 3 colorful low-poly Post-it hint notes stuck along the right bezel of the CRT monitor. */
  private buildMonitorPostIts(): void {
    const group = new THREE.Group();
    group.position.set(-0.38, 1.02, 0.14);

    const specs: { y: number; rotZ: number; color: number }[] = [
      { y: 0.92, rotZ: -0.07, color: 0xf6d55c },
      { y: 0.73, rotZ: 0.06, color: 0xf4a261 },
      { y: 0.54, rotZ: -0.05, color: 0x80ed99 },
    ];

    specs.forEach((s) => {
      const note = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.13, 0.008),
        new THREE.MeshStandardMaterial({
          color: s.color,
          emissive: s.color,
          emissiveIntensity: 0.12,
          roughness: 0.8,
        }),
      );
      note.position.set(0.68, s.y, 0.16);
      note.rotation.z = s.rotZ;
      note.rotation.y = -0.18;
      group.add(note);
    });

    this.tagInteractable(group, 'postit', 'Post-its · Ver pistas del nivel');
    this.scene.add(group);
  }

  /**
   * Physical 3D Steampunk / Dot-Matrix Printer on a wooden side stand.
   * When a query is printed, a green-bar paper sheet physically slides out of the slot.
   */
  private buildPrinter(): void {
    const group = new THREE.Group();
    group.position.set(-2.55, 0, -0.35);
    group.rotation.y = 0.42;

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x332218, roughness: 0.78 });
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a313d, roughness: 0.55, metalness: 0.25 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4aa55, metalness: 0.72, roughness: 0.3 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x121720, roughness: 0.7 });

    // Wooden printer stand
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.96, 0.72), woodMat);
    stand.position.set(0, 0.48, 0);
    stand.castShadow = true;
    stand.receiveShadow = true;
    group.add(stand);

    // Printer main body
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.26, 0.54), bodyMat);
    base.position.set(0, 1.09, 0);
    base.castShadow = true;
    group.add(base);

    // Dark paper slot & roller platen
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.62, 10), darkMat);
    roller.rotation.z = Math.PI / 2;
    roller.position.set(0, 1.24, -0.05);
    group.add(roller);

    // Brass manual paper-feed knob on the right side
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 8), brassMat);
    knob.rotation.z = Math.PI / 2;
    knob.position.set(0.42, 1.22, -0.05);
    group.add(knob);

    // Brass nameplate strip on front
    const frontStrip = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.035, 0.015), brassMat);
    frontStrip.position.set(-0.04, 1.12, 0.275);
    group.add(frontStrip);

    // Status LED (pulses amber/jade when a printout is waiting to be picked up)
    this.printerLedMat = new THREE.MeshStandardMaterial({
      color: 0x4ee1a0,
      emissive: 0x165e40,
      emissiveIntensity: 0.6,
    });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), this.printerLedMat);
    led.position.set(0.3, 1.12, 0.276);
    group.add(led);

    // Animated 3D printed sheet emerging from the roller
    const paperGroup = new THREE.Group();
    paperGroup.position.set(0, 1.24, 0.06);
    paperGroup.visible = false;

    const sheet = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.42, 0.008),
      new THREE.MeshStandardMaterial({ color: 0xecf7ea, roughness: 0.85 }),
    );
    sheet.position.set(0, 0.16, 0);
    sheet.rotation.x = 0.22;
    paperGroup.add(sheet);

    // Classic green-bar ink stripes on the 3D sheet
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0x62b587 });
    for (let i = 0; i < 6; i++) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.018), stripeMat);
      bar.position.set(0, 0.03 + i * 0.055, 0.008 + i * 0.012);
      bar.rotation.x = 0.22;
      paperGroup.add(bar);
    }

    group.add(paperGroup);
    this.printerPaperGroup = paperGroup;

    this.tagInteractable(group, 'printer', 'Impresora 3D · Recoger copia impresa');
    this.scene.add(group);
  }

  public triggerPrintPaper(): void {
    this.printerHasPaper = true;
    this.printerPaperProgress = this.reducedMotion ? 1 : 0.05;
    if (this.printerPaperGroup) {
      this.printerPaperGroup.visible = true;
    }
  }

  public clearPrintedPaper(): void {
    this.printerHasPaper = false;
    this.printerPaperProgress = 0;
    if (this.printerPaperGroup) {
      this.printerPaperGroup.visible = false;
    }
  }

  /**
   * Physical 3D Detective Leather & Brass Briefcase ("Portafolio") for storing printed queries.
   */
  private buildBriefcase(): void {
    const group = new THREE.Group();
    group.position.set(2.42, 0, 0.52);
    group.rotation.y = -0.45;

    const stoolMat = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.82 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x4e2a18, roughness: 0.65 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4aa55, metalness: 0.75, roughness: 0.28 });

    // Small side stool holding the briefcase at comfortable click height
    const stoolTop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.56), stoolMat);
    stoolTop.position.set(0, 0.48, 0);
    stoolTop.castShadow = true;
    group.add(stoolTop);
    const stoolBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.44), stoolMat);
    stoolBase.position.set(0, 0.22, 0);
    group.add(stoolBase);

    // Leather briefcase standing upright on the stool
    const caseBody = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.18), leatherMat);
    caseBody.position.set(0, 0.74, 0);
    caseBody.castShadow = true;
    group.add(caseBody);

    // Top handle
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.016, 6, 12, Math.PI), leatherMat);
    handle.position.set(0, 0.96, 0);
    group.add(handle);

    // Two brass clasps & corner trims
    [-0.18, 0.18].forEach((cx) => {
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.055, 0.025), brassMat);
      clasp.position.set(cx, 0.86, 0.095);
      group.add(clasp);
    });
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.69, 0.025, 0.19), brassMat);
    strap.position.set(0, 0.86, 0);
    group.add(strap);

    this.tagInteractable(group, 'briefcase', 'Portafolio 3D · Copias guardadas para reusar');
    this.scene.add(group);
  }

  private buildCorkboard(): void {
    const boardGroup = new THREE.Group();
    boardGroup.position.set(-1.65, 2.05, -2.42);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 1.45, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.8 }),
    );
    boardGroup.add(frame);

    const cork = new THREE.Mesh(
      new THREE.BoxGeometry(2.18, 1.28, 0.09),
      new THREE.MeshStandardMaterial({ color: 0x8b603b, roughness: 0.92 }),
    );
    boardGroup.add(cork);

    this.corkboardGroup.position.set(0, 0, 0.06);
    boardGroup.add(this.corkboardGroup);

    this.tagInteractable(boardGroup, 'corkboard', 'Tablero de corcho · Ver evidencias');
    this.scene.add(boardGroup);
    this.setEvidenceCount(0);
  }

  public setEvidenceCount(count: number): void {
    this.evidenceCount = Math.max(0, Math.min(count, 10));
    while (this.corkboardGroup.children.length > 0) {
      this.corkboardGroup.remove(this.corkboardGroup.children[0]);
    }

    const slots: [number, number][] = [
      [-0.82, 0.38],
      [-0.4, 0.42],
      [0.02, 0.34],
      [0.45, 0.4],
      [0.82, 0.32],
      [-0.75, -0.22],
      [-0.32, -0.18],
      [0.1, -0.26],
      [0.52, -0.18],
      [0.84, -0.28],
    ];

    const cardMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.85 });
    const pinMat = new THREE.MeshStandardMaterial({ color: 0xe63946, emissive: 0x7a121a, roughness: 0.3 });
    const linePoints: THREE.Vector3[] = [];

    const visibleCards = Math.max(1, this.evidenceCount);
    for (let i = 0; i < visibleCards; i++) {
      const [x, y] = slots[i];
      const card = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.012), cardMat);
      card.position.set(x, y, 0);
      card.rotation.z = ((i % 3) - 1) * 0.07;
      this.corkboardGroup.add(card);

      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), pinMat);
      pin.position.set(x, y + 0.09, 0.015);
      this.corkboardGroup.add(pin);

      linePoints.push(new THREE.Vector3(x, y + 0.09, 0.02));
    }

    if (linePoints.length > 1) {
      const threadGeo = new THREE.BufferGeometry().setFromPoints(linePoints);
      const threadMat = new THREE.LineBasicMaterial({ color: 0xe63946 });
      const thread = new THREE.Line(threadGeo, threadMat);
      this.corkboardGroup.add(thread);
    }
  }

  private buildFilingCabinet(): void {
    const group = new THREE.Group();
    group.position.set(2.65, 0, -1.25);
    group.rotation.y = -0.35;

    const metalMat = new THREE.MeshStandardMaterial({ color: 0x2c3645, metalness: 0.45, roughness: 0.5 });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xd4aa55, metalness: 0.7, roughness: 0.3 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.8, 0.8), metalMat);
    body.position.set(0, 0.9, 0);
    body.castShadow = true;
    group.add(body);

    for (let i = 0; i < 4; i++) {
      const y = 0.28 + i * 0.42;
      const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.36, 0.04), metalMat);
      drawer.position.set(0, y, 0.41);
      group.add(drawer);

      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.05), handleMat);
      handle.position.set(0, y + 0.04, 0.44);
      group.add(handle);
    }

    this.tagInteractable(group, 'cabinet', 'Archivero · Esquema de tablas y glosario');
    this.scene.add(group);
  }

  /**
   * Detailed architectural low-poly Museum Diorama (5 rooms matching seed.sql):
   * 1 Vestíbulo (classical columns, pediment roof, entrance stairs)
   * 2 Sala Maya (stepped roof frieze, arched windows, gold artifact pedestals)
   * 3 Taller (2nd floor mezzanine, sloped studio skylight)
   * 4 Bóveda (reinforced vault door with brass wheel, laser security grid, vitrine + low-poly Jaguar de Jade)
   * 5 Cuarto de cámaras (rooftop dish/antenna + glowing CCTV screens)
   */
  private buildMuseumDiorama(): void {
    const root = new THREE.Group();
    root.position.set(1.22, 1.02, 0.14);

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4aa55, metalness: 0.7, roughness: 0.28 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x38465a, metalness: 0.65, roughness: 0.35 });
    const stoneTrimMat = new THREE.MeshStandardMaterial({ color: 0x52647f, roughness: 0.62 });
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0x8fa0b5, roughness: 0.45 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
    });
    const warmWindowMat = new THREE.MeshStandardMaterial({
      color: 0xf6c453,
      emissive: 0xb07c20,
      emissiveIntensity: 0.68,
    });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x1e6b4a, roughness: 0.8 });

    // Stationary circular turntable ring base resting on desk
    const ringBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.84, 0.88, 0.032, 32),
      new THREE.MeshStandardMaterial({ color: 0x141923, roughness: 0.65, metalness: 0.25 }),
    );
    ringBase.position.set(0, 0.016, 0);
    root.add(ringBase);

    const brassRing = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.014, 8, 36), brassMat);
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.set(0, 0.032, 0);
    root.add(brassRing);

    // Rotating turntable assembly (spins 360° when dragged in museum focus)
    const group = new THREE.Group();
    this.museumTurntable = group;
    root.add(group);

    // Tiered diorama base plinth + engraved brass plaque
    const plinthLower = new THREE.Mesh(
      new THREE.BoxGeometry(1.54, 0.06, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x181f2c, roughness: 0.62 }),
    );
    plinthLower.position.set(0, 0.062, 0);
    group.add(plinthLower);

    const plinthUpper = new THREE.Mesh(
      new THREE.BoxGeometry(1.44, 0.04, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x243044, roughness: 0.52 }),
    );
    plinthUpper.position.set(0, 0.112, 0);
    group.add(plinthUpper);

    // Brass corner brackets on plinth
    for (const sx of [-0.75, 0.75]) {
      for (const sz of [-0.58, 0.58]) {
        const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 8), brassMat);
        stud.position.set(sx, 0.09, sz);
        group.add(stud);
      }
    }

    // Engraved museum brass plaque on front edge
    const plaqueCanvas = document.createElement('canvas');
    plaqueCanvas.width = 512;
    plaqueCanvas.height = 64;
    const pctx = plaqueCanvas.getContext('2d');
    if (pctx) {
      pctx.fillStyle = '#2a1f10';
      pctx.fillRect(0, 0, 512, 64);
      pctx.strokeStyle = '#d4aa55';
      pctx.lineWidth = 4;
      pctx.strokeRect(4, 4, 504, 56);
      pctx.fillStyle = '#f6d27a';
      pctx.font = 'bold 24px Georgia, serif';
      pctx.textAlign = 'center';
      pctx.textBaseline = 'middle';
      pctx.fillText('MUSEO PUERTO BRUMA · 5 SALAS (360°)', 256, 33);
    }
    const plaqueMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.062),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(plaqueCanvas) }),
    );
    plaqueMesh.position.set(0, 0.062, 0.602);
    group.add(plaqueMesh);

    const registerRoomMesh = (roomId: number, mesh: THREE.Mesh) => {
      const list = this.roomMeshes.get(roomId) ?? [];
      list.push(mesh);
      this.roomMeshes.set(roomId, list);
    };

    const makeRoomMat = () =>
      new THREE.MeshStandardMaterial({
        color: 0x334766,
        emissive: 0x0a141f,
        emissiveIntensity: 0.22,
        roughness: 0.48,
      });

    // Helper for miniature wing number badges around the plinth
    const addRoomBadge = (label: string, x: number, z: number, rotY = 0) => {
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 48;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0c131e';
        ctx.fillRect(0, 0, 160, 48);
        ctx.strokeStyle = '#d4aa55';
        ctx.lineWidth = 4;
        ctx.strokeRect(3, 3, 154, 42);
        ctx.fillStyle = '#f6d27a';
        ctx.font = 'bold 22px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 80, 25);
      }
      const badge = new THREE.Mesh(
        new THREE.PlaneGeometry(0.22, 0.065),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), side: THREE.DoubleSide }),
      );
      badge.position.set(x, 0.165, z);
      badge.rotation.y = rotY;
      group.add(badge);
    };

    const yOff = 0.032; // slight lift for turntable ring

    // --- SALA 1: VESTÍBULO (front-left, classical portico, grand stairs, columns, lanterns, red carpet) ---
    const mat1 = makeRoomMat();
    const vestBody = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.28, 0.4), mat1);
    vestBody.position.set(-0.4, 0.24 + yOff, 0.24);
    vestBody.castShadow = true;
    group.add(vestBody);
    registerRoomMesh(1, vestBody);

    // Entablature + classical triangular pediment roof
    const entablature = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.032, 0.46), marbleMat);
    entablature.position.set(-0.4, 0.39 + yOff, 0.24);
    group.add(entablature);

    const pediment = new THREE.Mesh(new THREE.ConeGeometry(0.37, 0.13, 4), stoneTrimMat);
    pediment.position.set(-0.4, 0.465 + yOff, 0.24);
    pediment.rotation.y = Math.PI / 4;
    group.add(pediment);

    // 4 classical columns with brass capitals & bases
    for (let i = 0; i < 4; i++) {
      const cx = -0.56 + i * 0.106;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.021, 0.25, 8), marbleMat);
      col.position.set(cx, 0.235 + yOff, 0.46);
      group.add(col);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.016, 0.048), brassMat);
      cap.position.set(cx, 0.365 + yOff, 0.46);
      group.add(cap);
    }

    // 3-tier marble entrance stairs + crimson velvet runner
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.46 - s * 0.03, 0.018, 0.045), marbleMat);
      step.position.set(-0.4, 0.105 + s * 0.015 + yOff, 0.53 - s * 0.026);
      group.add(step);
    }
    const carpet = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.008, 0.11),
      new THREE.MeshStandardMaterial({ color: 0x9b2226, roughness: 0.9 }),
    );
    carpet.position.set(-0.4, 0.125 + yOff, 0.495);
    group.add(carpet);

    // Glowing arched entrance door + twin warm brass lanterns
    const doorRecess = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.17, 0.02), warmWindowMat);
    doorRecess.position.set(-0.4, 0.19 + yOff, 0.445);
    group.add(doorRecess);
    for (const lx of [-0.49, -0.31]) {
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), warmWindowMat);
      lantern.position.set(lx, 0.26 + yOff, 0.455);
      group.add(lantern);
    }
    addRoomBadge('1 VESTÍBULO', -0.4, 0.54, 0);

    // --- SALA 2: SALA MAYA (front-right, 3-tier stepped temple cornice, gallery windows, planters) ---
    const mat2 = makeRoomMat();
    const mayaBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.42), mat2);
    mayaBody.position.set(0.18, 0.24 + yOff, 0.24);
    mayaBody.castShadow = true;
    group.add(mayaBody);
    registerRoomMesh(2, mayaBody);

    // Stepped Mayan roof frieze (3 tiers + brass trim + skylight)
    const frieze1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.48), stoneTrimMat);
    frieze1.position.set(0.18, 0.4 + yOff, 0.24);
    group.add(frieze1);
    const frieze2 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.048, 0.34), stoneTrimMat);
    frieze2.position.set(0.18, 0.444 + yOff, 0.24);
    group.add(frieze2);
    const frieze3 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.024, 0.24), brassMat);
    frieze3.position.set(0.18, 0.48 + yOff, 0.24);
    group.add(frieze3);
    const skylight2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.018, 0.2), glassMat);
    skylight2.position.set(0.18, 0.498 + yOff, 0.24);
    group.add(skylight2);

    // Front & side gallery windows with warm museum glow + stone mullions
    for (let i = 0; i < 3; i++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.02), warmWindowMat);
      win.position.set(0.0 + i * 0.18, 0.25 + yOff, 0.455);
      group.add(win);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.014, 0.032), marbleMat);
      sill.position.set(0.0 + i * 0.18, 0.18 + yOff, 0.46);
      group.add(sill);
    }
    for (let i = 0; i < 2; i++) {
      const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.12), warmWindowMat);
      sideWin.position.set(0.465, 0.25 + yOff, 0.14 + i * 0.2);
      group.add(sideWin);
    }

    // Courtyard planters with miniature low-poly shrubs
    for (const px of [-0.04, 0.42]) {
      const planter = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.045, 0.065), stoneTrimMat);
      planter.position.set(px, 0.12 + yOff, 0.5);
      group.add(planter);
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.038, 0), foliageMat);
      bush.position.set(px, 0.165 + yOff, 0.5);
      group.add(bush);
    }
    addRoomBadge('2 SALA MAYA', 0.22, 0.54, 0);

    // --- SALA 3: TALLER (upper mezzanine back-left with sloped glass skylight + mullions + iron rail) ---
    const mat3 = makeRoomMat();
    const tallerBase = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.38), stoneTrimMat);
    tallerBase.position.set(-0.4, 0.21 + yOff, -0.2);
    group.add(tallerBase);

    const tallerBody = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.24, 0.38), mat3);
    tallerBody.position.set(-0.4, 0.44 + yOff, -0.2);
    tallerBody.castShadow = true;
    group.add(tallerBody);
    registerRoomMesh(3, tallerBody);

    // Sloped studio skylight + 3 dark steel roof mullions
    const studioRoof = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.028, 0.4), glassMat);
    studioRoof.position.set(-0.4, 0.58 + yOff, -0.2);
    studioRoof.rotation.x = 0.14;
    group.add(studioRoof);
    for (const mx of [-0.56, -0.4, -0.24]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.034, 0.41), darkMetalMat);
      mullion.position.set(mx, 0.584 + yOff, -0.2);
      mullion.rotation.x = 0.14;
      group.add(mullion);
    }
    // Warm restoration studio window on back/side
    const tallerWin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.11, 0.22), warmWindowMat);
    tallerWin.position.set(-0.645, 0.44 + yOff, -0.2);
    group.add(tallerWin);
    addRoomBadge('3 TALLER', -0.4, -0.48, Math.PI);

    // --- SALA 4: BÓVEDA (back-center, armored ribs, spoked vault wheel, corner stanchions, detailed Jaguar de Jade) ---
    const mat4 = makeRoomMat();
    const vaultBody = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.26, 0.38), mat4);
    vaultBody.position.set(0.12, 0.23 + yOff, -0.22);
    vaultBody.castShadow = true;
    group.add(vaultBody);
    registerRoomMesh(4, vaultBody);

    // Armored vertical steel ribs on vault walls
    for (const rx of [-0.07, 0.31]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.265, 0.4), darkMetalMat);
      rib.position.set(rx, 0.23 + yOff, -0.22);
      group.add(rib);
    }

    // Circular armored vault door + brass spoked wheel
    const vaultDoor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.098, 0.098, 0.032, 16),
      darkMetalMat,
    );
    vaultDoor.rotation.x = Math.PI / 2;
    vaultDoor.position.set(0.12, 0.22 + yOff, -0.025);
    group.add(vaultDoor);

    const vaultWheel = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.01, 8, 16), brassMat);
    vaultWheel.position.set(0.12, 0.22 + yOff, -0.004);
    group.add(vaultWheel);
    for (let s = 0; s < 2; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.012, 0.012), brassMat);
      spoke.position.set(0.12, 0.22 + yOff, -0.004);
      spoke.rotation.z = (s * Math.PI) / 2;
      group.add(spoke);
    }

    // Glass vitrine case on top of Vault + 4 brass corner pillars + crimson laser grid
    const vitrine = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.27, 0.25), glassMat);
    vitrine.position.set(0.12, 0.495 + yOff, -0.22);
    group.add(vitrine);
    for (const vx of [0.0, 0.24]) {
      for (const vz of [-0.34, -0.1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.27, 6), brassMat);
        post.position.set(vx, 0.495 + yOff, vz);
        group.add(post);
      }
    }
    const vitrinePedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.05, 8), brassMat);
    vitrinePedestal.position.set(0.12, 0.39 + yOff, -0.22);
    group.add(vitrinePedestal);

    const laserMat = new THREE.LineBasicMaterial({ color: 0xff4d6d, transparent: true, opacity: 0.65 });
    const laserPts = [
      new THREE.Vector3(-0.08, 0.38 + yOff, -0.36),
      new THREE.Vector3(0.32, 0.56 + yOff, -0.08),
      new THREE.Vector3(0.32, 0.38 + yOff, -0.36),
      new THREE.Vector3(-0.08, 0.56 + yOff, -0.08),
    ];
    const lasers = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(laserPts), laserMat);
    lasers.raycast = () => {};
    group.add(lasers);

    // Upgraded detailed low-poly Jaguar de Jade figurine (body, head, snout, ears, golden eyes, tail)
    const jaguarGroup = new THREE.Group();
    const jadeMat = new THREE.MeshStandardMaterial({
      color: 0x4ee1a0,
      emissive: 0x16a36e,
      emissiveIntensity: 0.95,
      roughness: 0.16,
      metalness: 0.28,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xffdf70,
      emissive: 0xf6c453,
      emissiveIntensity: 1.6,
    });
    const jagBody = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), jadeMat);
    jagBody.scale.set(1.3, 0.85, 0.82);
    jaguarGroup.add(jagBody);

    const jagHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.044, 0), jadeMat);
    jagHead.position.set(0.066, 0.045, 0);
    jaguarGroup.add(jagHead);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.022, 0.026), jadeMat);
    snout.position.set(0.104, 0.036, 0);
    jaguarGroup.add(snout);

    for (const ez of [0.018, -0.018]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.028, 4), jadeMat);
      ear.position.set(0.062, 0.09, ez);
      jaguarGroup.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), eyeMat);
      eye.position.set(0.096, 0.052, ez * 0.9);
      jaguarGroup.add(eye);
    }

    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.08, 5), jadeMat);
    tail.position.set(-0.088, 0.022, 0);
    tail.rotation.z = 0.65;
    jaguarGroup.add(tail);

    jaguarGroup.position.set(0.12, 0.51 + yOff, -0.22);
    group.add(jaguarGroup);
    this.jadeSculpture = jaguarGroup;
    addRoomBadge('4 BÓVEDA', 0.12, -0.48, Math.PI);

    // --- SALA 5: CUARTO DE CÁMARAS (back-right, parapet, dual dishes, glowing CCTV monitors) ---
    const mat5 = makeRoomMat();
    const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.36), mat5);
    camBody.position.set(0.54, 0.21 + yOff, -0.22);
    camBody.castShadow = true;
    group.add(camBody);
    registerRoomMesh(5, camBody);

    // Rooftop parapet trim + glowing blue CCTV monitor strip on facade
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.024, 0.38), darkMetalMat);
    parapet.position.set(0.54, 0.33 + yOff, -0.22);
    group.add(parapet);

    const cctvScreenStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.075, 0.22),
      new THREE.MeshStandardMaterial({
        color: 0x56d8ff,
        emissive: 0x2299cc,
        emissiveIntensity: 0.95,
      }),
    );
    cctvScreenStrip.position.set(0.705, 0.22 + yOff, -0.22);
    group.add(cctvScreenStrip);

    // Rooftop antenna mast + dual security dishes + glowing red beacon
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.22, 6), darkMetalMat);
    mast.position.set(0.56, 0.44 + yOff, -0.24);
    group.add(mast);

    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.042, 10), marbleMat);
    dish.position.set(0.56, 0.51 + yOff, -0.22);
    dish.rotation.x = 0.7;
    group.add(dish);

    const dish2 = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.028, 8), brassMat);
    dish2.position.set(0.46, 0.38 + yOff, -0.14);
    dish2.rotation.z = -0.6;
    group.add(dish2);

    const cctvLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.019, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xff4d6d, emissive: 0xff4d6d, emissiveIntensity: 1.5 }),
    );
    cctvLed.position.set(0.56, 0.56 + yOff, -0.24);
    group.add(cctvLed);
    addRoomBadge('5 CÁMARAS', 0.56, -0.48, Math.PI);

    this.tagInteractable(root, 'museum', '🏛️ Maqueta del Museo · Clic para inspeccionar y rotar 360°');
    this.scene.add(root);
    this.highlightRoom(4);
  }

  /**
   * Second 3D Physical Diorama: Tangible Relational Database ("Maqueta BD")
   * Each SQL table is represented as a physical detective artifact on a 360° turntable:
   * - empleados (8): Open manila personnel dossier with 8 stacked employee ID cards + brass clip
   * - salas (5): Unrolled blue architectural museum blueprint + brass ruler
   * - accesos (10): Guardhouse logbook opened to 10 timestamp entries + fountain pen + rubber stamp
   * - llamadas (6): Noir reel-to-reel wiretap recorder + 6 pink call-log slips (double FK!)
   * - depositos (6): Stack of 6 perforated bank deposit receipts with "PAGADO" stamp + clip
   * Linked by physical brass pushpins, color-coded investigation strings, animated pulse beads,
   * and double-sided 1:N FK relation tags.
   */
  private buildSchemaDiorama(): void {
    const root = new THREE.Group();
    root.position.set(-2.95, 0, 1.35);
    root.rotation.y = 0.44;

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x221914, roughness: 0.72 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4aa55, metalness: 0.75, roughness: 0.26 });
    const feltMat = new THREE.MeshStandardMaterial({ color: 0x10221d, roughness: 0.88, metalness: 0.05 });
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xefe6cf, roughness: 0.85 });
    const manilaMat = new THREE.MeshStandardMaterial({ color: 0xc99c58, roughness: 0.78 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x2a3444, metalness: 0.65, roughness: 0.35 });

    // Stationary pedestal stand (height 0.92)
    const baseFoot = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.08, 0.86), woodMat);
    baseFoot.position.set(0, 0.04, 0);
    baseFoot.receiveShadow = true;
    root.add(baseFoot);

    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.8, 0.42), woodMat);
    pillar.position.set(0, 0.48, 0);
    pillar.castShadow = true;
    root.add(pillar);

    // Brass bearing collar + rotating turntable ring
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.055, 24), brassMat);
    collar.position.set(0, 0.89, 0);
    root.add(collar);

    const gearRing = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.018, 8, 28), brassMat);
    gearRing.rotation.x = Math.PI / 2;
    gearRing.position.set(0, 0.915, 0);
    root.add(gearRing);

    // Rotating 360° turntable evidence board
    const group = new THREE.Group();
    this.schemaTurntable = group;
    root.add(group);

    // Mahogany frame + dark detective baize felt mat (y = 0.955..1.03)
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.065, 1.38), woodMat);
    tableTop.position.set(0, 0.955, 0);
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    group.add(tableTop);

    const boardY = 1.005;
    const feltBoard = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.036, 1.24), feltMat);
    feltBoard.position.set(0, boardY, 0);
    group.add(feltBoard);

    // Brass border rails + 4 corner studs
    const railFB = new THREE.BoxGeometry(1.66, 0.024, 0.022);
    for (const rz of [-0.62, 0.62]) {
      const rail = new THREE.Mesh(railFB, brassMat);
      rail.position.set(0, boardY + 0.018, rz);
      group.add(rail);
    }
    const railLR = new THREE.BoxGeometry(0.022, 0.024, 1.26);
    for (const rx of [-0.82, 0.82]) {
      const rail = new THREE.Mesh(railLR, brassMat);
      rail.position.set(rx, boardY + 0.018, 0);
      group.add(rail);
    }
    for (const cx of [-0.82, 0.82]) {
      for (const cz of [-0.62, 0.62]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.065, 8), brassMat);
        post.position.set(cx, boardY + 0.032, cz);
        group.add(post);
      }
    }

    // Front & back brass plaques
    const plaqueCanvas = document.createElement('canvas');
    plaqueCanvas.width = 512;
    plaqueCanvas.height = 64;
    const pctx = plaqueCanvas.getContext('2d');
    if (pctx) {
      pctx.fillStyle = '#2a1f10';
      pctx.fillRect(0, 0, 512, 64);
      pctx.strokeStyle = '#d4aa55';
      pctx.lineWidth = 4;
      pctx.strokeRect(4, 4, 504, 56);
      pctx.fillStyle = '#f6d27a';
      pctx.font = 'bold 22px monospace';
      pctx.textAlign = 'center';
      pctx.textBaseline = 'middle';
      pctx.fillText('BASE DE DATOS FÍSICA · 5 DOCUMENTOS (360°)', 256, 33);
    }
    const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
    const plaqueFront = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.082),
      new THREE.MeshBasicMaterial({ map: plaqueTex }),
    );
    plaqueFront.position.set(0, 0.955, 0.692);
    group.add(plaqueFront);

    const plaqueBack = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.082),
      new THREE.MeshBasicMaterial({ map: plaqueTex }),
    );
    plaqueBack.position.set(0, 0.955, -0.692);
    plaqueBack.rotation.y = Math.PI;
    group.add(plaqueBack);

    // Warm overhead inspection lamp illuminating all 5 physical documents
    const schemaLight = new THREE.PointLight(0xffe6b3, 2.35, 3.8, 1.6);
    schemaLight.position.set(0, 2.02, 0.12);
    group.add(schemaLight);

    const surfaceY = boardY + 0.019;

    // Helper: double-sided upright evidence tag card perched on a brass pin above each artifact
    const addSchemaCard = (
      parent: THREE.Group,
      title: string,
      subtitle: string,
      lines: string[],
      cssColor: string,
      yPos: number,
    ) => {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.11, 6), brassMat);
      stand.position.set(0, yPos - 0.08, -0.14);
      parent.add(stand);

      const c = document.createElement('canvas');
      c.width = 360;
      c.height = 196;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0b121c';
        ctx.fillRect(0, 0, 360, 196);
        ctx.strokeStyle = cssColor;
        ctx.lineWidth = 6;
        ctx.strokeRect(4, 4, 352, 188);

        ctx.fillStyle = cssColor;
        ctx.fillRect(4, 4, 352, 46);
        ctx.fillStyle = '#071018';
        ctx.font = 'bold 24px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(title, 14, 28);

        ctx.fillStyle = '#9ec5e6';
        ctx.font = 'italic 16px sans-serif';
        ctx.fillText(subtitle, 14, 68);

        ctx.font = 'bold 18px monospace';
        lines.forEach((line, idx) => {
          ctx.fillStyle = line.includes('PK')
            ? '#f6c453'
            : line.includes('FK')
              ? '#7dd3fc'
              : '#e2ebf6';
          ctx.fillText(line, 14, 102 + idx * 30);
        });
      }
      const tex = new THREE.CanvasTexture(c);
      const front = new THREE.Mesh(
        new THREE.PlaneGeometry(0.41, 0.22),
        new THREE.MeshBasicMaterial({ map: tex }),
      );
      front.position.set(0, yPos + 0.06, -0.132);
      parent.add(front);

      const back = new THREE.Mesh(
        new THREE.PlaneGeometry(0.41, 0.22),
        new THREE.MeshBasicMaterial({ map: tex }),
      );
      back.position.set(0, yPos + 0.06, -0.148);
      back.rotation.y = Math.PI;
      parent.add(back);
    };

    const pinAnchors = new Map<string, THREE.Vector3>();

    // =========================================================================
    // 1. EMPLEADOS (8): Open Manila Personnel Dossier + 8 stacked ID Cards
    // =========================================================================
    const empGroup = new THREE.Group();
    empGroup.position.set(-0.48, surfaceY, -0.26);
    empGroup.rotation.y = 0.08;

    const folderBase = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.014, 0.36), manilaMat);
    folderBase.position.y = 0.007;
    empGroup.add(folderBase);

    const folderTab = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 0.05), manilaMat);
    folderTab.position.set(-0.12, 0.007, -0.2);
    empGroup.add(folderTab);

    // 8 physical stacked personnel sheets with slightly staggered angles
    for (let i = 0; i < 8; i++) {
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.008, 0.3), paperMat);
      sheet.position.set(0, 0.018 + i * 0.009, 0);
      sheet.rotation.y = ((i % 3) - 1) * 0.025;
      empGroup.add(sheet);
    }

    // Printed top personnel file sheet with silhouette portrait & columns
    const empCanvas = document.createElement('canvas');
    empCanvas.width = 256;
    empCanvas.height = 192;
    const ectx = empCanvas.getContext('2d');
    if (ectx) {
      ectx.fillStyle = '#f5ecd7';
      ectx.fillRect(0, 0, 256, 192);
      ectx.fillStyle = '#1b4332';
      ectx.fillRect(0, 0, 256, 34);
      ectx.fillStyle = '#ffffff';
      ectx.font = 'bold 18px monospace';
      ectx.fillText('FICHA DE EMPLEADOS (8)', 12, 23);
      // ID photo box
      ectx.fillStyle = '#2b3a4a';
      ectx.fillRect(14, 48, 56, 68);
      ectx.fillStyle = '#8fa4bd';
      ectx.beginPath();
      ectx.arc(42, 72, 13, 0, Math.PI * 2);
      ectx.fill();
      ectx.fillRect(24, 90, 36, 22);
      // Lines
      ectx.fillStyle = '#24292f';
      ectx.font = 'bold 13px monospace';
      ectx.fillText('ID: 1..8 (PK)', 82, 64);
      ectx.fillText('Ana Robles · Dir.', 82, 84);
      ectx.fillText('Elena Cruz · Cur.', 82, 102);
      ectx.fillText('Fabian O. · Tec.', 82, 120);
      ectx.fillStyle = '#6e4f28';
      ectx.fillText('salario | estatura_cm', 14, 152);
      ectx.strokeStyle = '#1b4332';
      ectx.lineWidth = 3;
      ectx.strokeRect(14, 162, 228, 18);
    }
    const empTopSheet = new THREE.Mesh(
      new THREE.PlaneGeometry(0.39, 0.29),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(empCanvas) }),
    );
    empTopSheet.rotation.x = -Math.PI / 2;
    empTopSheet.position.set(0, 0.088, 0);
    empGroup.add(empTopSheet);

    // Brass binder clip holding the personnel dossier
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.03), brassMat);
    clip.position.set(-0.14, 0.095, -0.14);
    empGroup.add(clip);

    addSchemaCard(
      empGroup,
      '📁 empleados (8)',
      'Expediente de personal',
      ['🔑 PK id (INT)', 'nombre, puesto', 'salario, estatura_cm'],
      '#4ee1a0',
      0.24,
    );
    group.add(empGroup);
    pinAnchors.set('empleados', new THREE.Vector3(-0.48, surfaceY + 0.095, -0.22));

    // =========================================================================
    // 2. SALAS (5): Unrolled Blue Architectural Museum Blueprint + Brass Ruler
    // =========================================================================
    const salasGroup = new THREE.Group();
    salasGroup.position.set(0.48, surfaceY, -0.26);
    salasGroup.rotation.y = -0.08;

    // Rolled blueprint edges on left & right
    const bpMat = new THREE.MeshStandardMaterial({ color: 0x163d6b, roughness: 0.75 });
    for (const rx of [-0.24, 0.24]) {
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.34, 12), bpMat);
      roll.rotation.x = Math.PI / 2;
      roll.position.set(rx, 0.026, 0);
      salasGroup.add(roll);
    }

    const bpCanvas = document.createElement('canvas');
    bpCanvas.width = 256;
    bpCanvas.height = 192;
    const bctx = bpCanvas.getContext('2d');
    if (bctx) {
      bctx.fillStyle = '#123663';
      bctx.fillRect(0, 0, 256, 192);
      bctx.strokeStyle = '#7dd3fc';
      bctx.lineWidth = 3;
      bctx.strokeRect(10, 10, 236, 172);
      // 5 museum rooms blueprint boxes
      bctx.strokeRect(22, 42, 72, 54);
      bctx.strokeRect(100, 42, 76, 54);
      bctx.strokeRect(182, 42, 52, 54);
      bctx.strokeRect(22, 106, 98, 60);
      bctx.strokeRect(126, 106, 108, 60);
      bctx.fillStyle = '#f6c453';
      bctx.font = 'bold 16px monospace';
      bctx.fillText('PLANO DE SALAS (5)', 18, 30);
      bctx.fillStyle = '#d8f1ff';
      bctx.font = 'bold 13px monospace';
      bctx.fillText('3 Taller', 28, 72);
      bctx.fillText('4 Boveda', 106, 72);
      bctx.fillText('5 Cam', 186, 72);
      bctx.fillText('1 Vestibulo', 30, 140);
      bctx.fillText('2 Sala Maya', 136, 140);
    }
    const bpSheet = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.33),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bpCanvas) }),
    );
    bpSheet.rotation.x = -Math.PI / 2;
    bpSheet.position.set(0, 0.014, 0);
    salasGroup.add(bpSheet);

    // Brass drafting ruler resting diagonally on blueprint
    const ruler = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.008, 0.036), brassMat);
    ruler.position.set(0.02, 0.02, 0.13);
    ruler.rotation.y = 0.18;
    salasGroup.add(ruler);

    addSchemaCard(
      salasGroup,
      '🗺️ salas (5)',
      'Plano arquitectónico',
      ['🔑 PK id (INT)', 'nombre (TEXT)', 'piso (0, 1, 2)'],
      '#f6c453',
      0.24,
    );
    group.add(salasGroup);
    pinAnchors.set('salas', new THREE.Vector3(0.48, surfaceY + 0.03, -0.22));

    // =========================================================================
    // 3. ACCESOS (10): Open Guardhouse Logbook + Fountain Pen + Rubber Stamp
    // =========================================================================
    const accGroup = new THREE.Group();
    accGroup.position.set(0.02, surfaceY, 0.24);

    // Hardcover logbook binding + 2 open pages
    const bookCover = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.026, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x1a314d, roughness: 0.7 }),
    );
    bookCover.position.y = 0.013;
    accGroup.add(bookCover);

    const logCanvas = document.createElement('canvas');
    logCanvas.width = 256;
    logCanvas.height = 192;
    const lctx = logCanvas.getContext('2d');
    if (lctx) {
      lctx.fillStyle = '#f3ebd8';
      lctx.fillRect(0, 0, 256, 192);
      lctx.fillStyle = '#c8bca0';
      lctx.fillRect(126, 0, 4, 192); // center spine crease
      lctx.fillStyle = '#0d47a1';
      lctx.font = 'bold 15px monospace';
      lctx.fillText('BITACORA ACCESOS', 10, 22);
      lctx.fillText('(10 REGISTROS)', 138, 22);
      lctx.fillStyle = '#263238';
      lctx.font = '12px monospace';
      for (let r = 0; r < 5; r++) {
        const y = 48 + r * 26;
        lctx.fillText(`#${r + 1} emp->sala`, 10, y);
        lctx.fillText(`#${r + 6} 22:1${r}:00`, 138, y);
        lctx.fillStyle = '#90caf9';
        lctx.fillRect(8, y + 6, 112, 1.5);
        lctx.fillRect(136, y + 6, 112, 1.5);
        lctx.fillStyle = '#263238';
      }
    }
    const logPages = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.022, 0.31),
      [
        paperMat,
        paperMat,
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(logCanvas) }),
        paperMat,
        paperMat,
        paperMat,
      ],
    );
    logPages.position.y = 0.036;
    accGroup.add(logPages);

    // Fountain pen + wooden rubber stamp beside logbook
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.24, 8), darkMetalMat);
    pen.rotation.z = Math.PI / 2;
    pen.rotation.y = 0.35;
    pen.position.set(0.05, 0.055, 0.14);
    accGroup.add(pen);

    const stampBase = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.024, 0.045), woodMat);
    stampBase.position.set(-0.18, 0.06, 0.13);
    accGroup.add(stampBase);
    const stampKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.04, 8), brassMat);
    stampKnob.position.set(-0.18, 0.09, 0.13);
    accGroup.add(stampKnob);

    addSchemaCard(
      accGroup,
      '📋 accesos (10)',
      'Bitácora de guardia',
      ['🔑 PK id (INT)', '🔗 FK empleado_id', '🔗 FK sala_id, fecha_hora'],
      '#56d8ff',
      0.24,
    );
    group.add(accGroup);
    pinAnchors.set('accesos', new THREE.Vector3(0.02, surfaceY + 0.055, 0.22));

    // =========================================================================
    // 4. LLAMADAS (6): Noir Wiretap Tape Recorder + 6 Pink Call-Log Tickets
    // =========================================================================
    const callGroup = new THREE.Group();
    callGroup.position.set(-0.56, surfaceY, 0.28);
    callGroup.rotation.y = 0.14;

    // Vintage reel-to-reel recorder box
    const recorder = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.24), darkMetalMat);
    recorder.position.set(-0.04, 0.035, -0.02);
    recorder.castShadow = true;
    callGroup.add(recorder);

    // Two spinning-style tape reels on top
    for (const rx of [-0.11, 0.03]) {
      const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.016, 14), brassMat);
      reel.position.set(rx, 0.078, -0.04);
      callGroup.add(reel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.022, 8), darkMetalMat);
      hub.position.set(rx, 0.08, -0.04);
      callGroup.add(hub);
    }

    // Stack of 6 pink telephone-switchboard call tickets beside recorder
    const slipMat = new THREE.MeshStandardMaterial({ color: 0xf7b2bd, roughness: 0.85 });
    for (let i = 0; i < 6; i++) {
      const slip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.008, 0.22), slipMat);
      slip.position.set(0.14, 0.008 + i * 0.009, 0.04);
      slip.rotation.y = ((i % 2) - 0.5) * 0.08;
      callGroup.add(slip);
    }
    const slipCanvas = document.createElement('canvas');
    slipCanvas.width = 160;
    slipCanvas.height = 192;
    const sctx = slipCanvas.getContext('2d');
    if (sctx) {
      sctx.fillStyle = '#ffd6de';
      sctx.fillRect(0, 0, 160, 192);
      sctx.fillStyle = '#9d174d';
      sctx.fillRect(0, 0, 160, 34);
      sctx.fillStyle = '#ffffff';
      sctx.font = 'bold 16px monospace';
      sctx.fillText('LLAMADAS (6)', 16, 23);
      sctx.fillStyle = '#3b0722';
      sctx.font = 'bold 14px monospace';
      sctx.fillText('ORIGEN -> DEST', 12, 62);
      sctx.fillText('21:55  45s', 12, 92);
      sctx.fillText('22:15  20s', 12, 118);
      sctx.fillText('23:05 180s', 12, 144);
      sctx.fillStyle = '#be123c';
      sctx.fillText('DOBLE FK EMP', 12, 174);
    }
    const topSlip = new THREE.Mesh(
      new THREE.PlaneGeometry(0.17, 0.21),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(slipCanvas) }),
    );
    topSlip.rotation.x = -Math.PI / 2;
    topSlip.position.set(0.14, 0.064, 0.04);
    callGroup.add(topSlip);

    addSchemaCard(
      callGroup,
      '☎️ llamadas (6)',
      'Cinta y tickets telefónicos',
      ['🔑 PK id (INT)', '🔗 FK origen_id', '🔗 FK destino_id, duracion'],
      '#ff6b81',
      0.24,
    );
    group.add(callGroup);
    pinAnchors.set('llamadas', new THREE.Vector3(-0.54, surfaceY + 0.085, 0.26));

    // =========================================================================
    // 5. DEPOSITOS (6): Stack of 6 Bank Deposit Receipts + "PAGADO" Stamp + Clip
    // =========================================================================
    const depGroup = new THREE.Group();
    depGroup.position.set(0.56, surfaceY, 0.28);
    depGroup.rotation.y = -0.14;

    // 6 staggered bank receipts / deposit slips
    for (let i = 0; i < 6; i++) {
      const receipt = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.008, 0.34), paperMat);
      receipt.position.set(0, 0.008 + i * 0.01, 0);
      receipt.rotation.y = ((i % 3) - 1) * 0.055;
      receipt.castShadow = true;
      depGroup.add(receipt);
    }

    const depCanvas = document.createElement('canvas');
    depCanvas.width = 220;
    depCanvas.height = 280;
    const dctx = depCanvas.getContext('2d');
    if (dctx) {
      dctx.fillStyle = '#faf5e8';
      dctx.fillRect(0, 0, 220, 280);
      dctx.fillStyle = '#4c1d95';
      dctx.fillRect(0, 0, 220, 42);
      dctx.fillStyle = '#ffffff';
      dctx.font = 'bold 18px monospace';
      dctx.fillText('RECIBOS BANCO (6)', 14, 27);
      dctx.fillStyle = '#1f2937';
      dctx.font = 'bold 15px monospace';
      dctx.fillText('2026-03-01  $52,000', 12, 74);
      dctx.fillText('2026-03-16 $250,000', 12, 102);
      dctx.fillText('2026-03-16  $80,000', 12, 130);
      dctx.fillStyle = '#6b21a8';
      dctx.fillText('FK: empleado_id', 12, 166);
      dctx.fillText('concepto: Asesoria', 12, 192);
      // Red "PAGADO" bank stamp
      dctx.save();
      dctx.translate(110, 236);
      dctx.rotate(-0.14);
      dctx.strokeStyle = '#dc2626';
      dctx.lineWidth = 4;
      dctx.strokeRect(-64, -20, 128, 38);
      dctx.fillStyle = '#dc2626';
      dctx.font = 'bold 22px monospace';
      dctx.textAlign = 'center';
      dctx.fillText('DEPOSITADO', 0, 7);
      dctx.restore();
    }
    const topReceipt = new THREE.Mesh(
      new THREE.PlaneGeometry(0.25, 0.33),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(depCanvas) }),
    );
    topReceipt.rotation.x = -Math.PI / 2;
    topReceipt.position.set(0, 0.069, 0);
    depGroup.add(topReceipt);

    // Metallic receipt spike / spindle beside receipts
    const spikeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.016, 12), brassMat);
    spikeBase.position.set(0.17, 0.008, 0.08);
    depGroup.add(spikeBase);
    const spikePin = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.007, 0.14, 6), brassMat);
    spikePin.position.set(0.17, 0.078, 0.08);
    depGroup.add(spikePin);

    addSchemaCard(
      depGroup,
      '🧾 depositos (6)',
      'Lista de recibos bancarios',
      ['🔑 PK id (INT)', '🔗 FK empleado_id', 'fecha, monto, concepto'],
      '#b388ff',
      0.24,
    );
    group.add(depGroup);
    pinAnchors.set('depositos', new THREE.Vector3(0.54, surfaceY + 0.075, 0.24));

    // =========================================================================
    // PHYSICAL INVESTIGATION STRINGS + BRASS PUSHPINS + 1:N FK RELATION TAGS
    // =========================================================================
    const fkLinks: {
      from: string;
      to: string;
      label: string;
      color: number;
      cssColor: string;
      arcHeight: number;
      lateral: number;
    }[] = [
      { from: 'empleados', to: 'accesos', label: '1:N empleado_id', color: 0x56d8ff, cssColor: '#56d8ff', arcHeight: 0.28, lateral: 0.0 },
      { from: 'salas', to: 'accesos', label: '1:N sala_id', color: 0xf6c453, cssColor: '#f6c453', arcHeight: 0.3, lateral: 0.0 },
      { from: 'empleados', to: 'llamadas', label: '1:N origen_id', color: 0xff6b81, cssColor: '#ff6b81', arcHeight: 0.24, lateral: -0.055 },
      { from: 'empleados', to: 'llamadas', label: '1:N destino_id', color: 0xff9aa8, cssColor: '#ff9aa8', arcHeight: 0.32, lateral: 0.055 },
      { from: 'empleados', to: 'depositos', label: '1:N empleado_id', color: 0xb388ff, cssColor: '#b388ff', arcHeight: 0.4, lateral: 0.02 },
    ];

    this.schemaPulses = [];
    fkLinks.forEach((link, idx) => {
      const a = pinAnchors.get(link.from);
      const b = pinAnchors.get(link.to);
      if (!a || !b) return;

      const start = a.clone();
      const end = b.clone();
      start.x += link.lateral;
      end.x += link.lateral;
      const mid = start.clone().lerp(end, 0.5);
      mid.y = Math.max(start.y, end.y) + link.arcHeight;

      // Colored detective pushpins anchored into both documents
      for (const pt of [start, end]) {
        const pinHead = new THREE.Mesh(
          new THREE.SphereGeometry(0.018, 8, 8),
          new THREE.MeshStandardMaterial({
            color: link.color,
            emissive: link.color,
            emissiveIntensity: 0.75,
            roughness: 0.3,
          }),
        );
        pinHead.position.set(pt.x, pt.y + 0.014, pt.z);
        group.add(pinHead);

        const pinNeedle = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.022, 6), brassMat);
        pinNeedle.position.set(pt.x, pt.y + 0.002, pt.z);
        group.add(pinNeedle);
      }

      const curve = new THREE.CatmullRomCurve3([start, mid, end]);
      const stringTube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 26, 0.0075, 6, false),
        new THREE.MeshStandardMaterial({
          color: link.color,
          emissive: link.color,
          emissiveIntensity: 0.75,
          roughness: 0.35,
        }),
      );
      group.add(stringTube);

      // Hanging 1:N FK relation tag at arc apex
      const badgeCanvas = document.createElement('canvas');
      badgeCanvas.width = 224;
      badgeCanvas.height = 44;
      const bctx2 = badgeCanvas.getContext('2d');
      if (bctx2) {
        bctx2.fillStyle = '#09101a';
        bctx2.fillRect(0, 0, 224, 44);
        bctx2.strokeStyle = link.cssColor;
        bctx2.lineWidth = 4;
        bctx2.strokeRect(2, 2, 220, 40);
        bctx2.fillStyle = link.cssColor;
        bctx2.font = 'bold 20px monospace';
        bctx2.textAlign = 'center';
        bctx2.textBaseline = 'middle';
        bctx2.fillText(link.label, 112, 23);
      }
      const apex = curve.getPoint(0.5);
      const badge = new THREE.Mesh(
        new THREE.PlaneGeometry(0.24, 0.048),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(badgeCanvas), side: THREE.DoubleSide }),
      );
      badge.position.set(apex.x, apex.y + 0.036, apex.z);
      group.add(badge);

      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(0.019, 8, 8),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: link.color,
          emissiveIntensity: 1.5,
        }),
      );
      bead.position.copy(curve.getPoint(0.25));
      group.add(bead);
      this.schemaPulses.push({
        mesh: bead,
        curve,
        speed: 0.28 + (idx % 3) * 0.06,
        offset: idx * 0.19,
      });
    });

    this.tagInteractable(root, 'schema', '🗄️ Mesa de Documentos BD · Clic para inspeccionar y rotar 360°');
    this.scene.add(root);
  }

  public highlightRoom(roomId?: number): void {
    this.activeRoomId = roomId ?? 4;
    this.roomMeshes.forEach((meshes, id) => {
      for (const mesh of meshes) {
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (id === this.activeRoomId) {
          mat.color.setHex(0x4ee1a0);
          mat.emissive.setHex(0x28b57d);
          mat.emissiveIntensity = 0.85;
          const worldPos = new THREE.Vector3();
          mesh.getWorldPosition(worldPos);
          this.roomBeaconLight.position.set(worldPos.x, worldPos.y + 0.36, worldPos.z);
        } else {
          mat.color.setHex(0x334766);
          mat.emissive.setHex(0x0a141f);
          mat.emissiveIntensity = 0.22;
        }
      }
    });
  }

  public getHighlightedRoomLabel(): string {
    return ROOM_LABELS[this.activeRoomId] ?? 'Bóveda';
  }

  private buildWindowAndRain(): void {
    const winGroup = new THREE.Group();
    winGroup.position.set(1.25, 2.25, -2.44);

    // Subtle translucent glass so the exterior noir street shines through clearly
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 1.8),
      new THREE.MeshStandardMaterial({
        color: 0x0d1b30,
        transparent: true,
        opacity: 0.14,
        roughness: 0.08,
        metalness: 0.2,
        depthWrite: false,
      }),
    );
    winGroup.add(glass);

    // Deep physical window frame & sill
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.7 });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.1, 0.24), frameMat);
    topBar.position.set(0, 0.92, -0.06);
    winGroup.add(topBar);

    const botBar = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.11, 0.28), frameMat);
    botBar.position.set(0, -0.92, -0.04);
    winGroup.add(botBar);

    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.9, 0.24), frameMat);
    leftBar.position.set(-1.09, 0, -0.06);
    winGroup.add(leftBar);

    const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.9, 0.24), frameMat);
    rightBar.position.set(1.09, 0, -0.06);
    winGroup.add(rightBar);

    // 6 Venetian blind slats that smoothly rise & flatten when looking out the window
    this.windowSlats = [];
    for (let i = 0; i < 6; i++) {
      const closedY = 0.72 - i * 0.26;
      const openY = 0.8 - i * 0.065;
      const slat = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.032, 0.05), frameMat);
      slat.position.set(0, closedY, 0.05);
      slat.rotation.x = 0.35;
      winGroup.add(slat);
      this.windowSlats.push({ mesh: slat, closedY, openY });
    }

    const dropCount = 75;
    const positions = new Float32Array(dropCount * 6);
    for (let i = 0; i < dropCount; i++) {
      const x = (Math.random() - 0.5) * 1.95;
      const y = (Math.random() - 0.5) * 1.65;
      positions[i * 6] = x;
      positions[i * 6 + 1] = y;
      positions[i * 6 + 2] = -0.18;
      positions[i * 6 + 3] = x - 0.03;
      positions[i * 6 + 4] = y - 0.14;
      positions[i * 6 + 5] = -0.18;
    }
    this.rainPositions = positions;
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.45,
    });
    this.rainDrops = new THREE.LineSegments(rainGeo, this.rainMat);
    winGroup.add(this.rainDrops);

    this.tagInteractable(winGroup, 'window', '🪟 Ventana · Asomarse a la calle noir');
    this.scene.add(winGroup);
  }

  /** Physical 3D leather-bound SQL Encyclopedia book propped on a brass easel on the front-left desk */
  private buildEncyclopediaBook(): void {
    const group = new THREE.Group();
    group.position.set(-1.52, 1.02, 0.76);
    group.rotation.y = 0.28;

    const coverMat = new THREE.MeshStandardMaterial({ color: 0x0f4d3a, roughness: 0.55, metalness: 0.12 });
    const pagesMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: 0.85 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4aa55, metalness: 0.72, roughness: 0.3 });

    // Small brass reading easel base
    const easelBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.018, 0.26), goldMat);
    easelBase.position.set(0, 0.009, 0.02);
    group.add(easelBase);

    // Tilted book sub-group so the embossed "MANUAL SQL" cover faces the camera cleanly
    const book = new THREE.Group();
    book.position.set(0, 0.14, 0.0);
    book.rotation.x = 0.82;

    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.072, 0.44), pagesMat);
    pages.position.set(0.01, 0.044, 0);
    book.add(pages);

    const botCover = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.014, 0.47), coverMat);
    botCover.position.set(0, 0.007, 0);
    botCover.castShadow = true;
    book.add(botCover);

    const topCover = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.014, 0.47), coverMat);
    topCover.position.set(0, 0.086, 0);
    topCover.castShadow = true;
    book.add(topCover);

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.094, 0.47), coverMat);
    spine.position.set(-0.174, 0.046, 0);
    book.add(spine);

    // Gold bookmark ribbon peeking out
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.006, 0.13), goldMat);
    ribbon.position.set(0.02, 0.045, 0.26);
    book.add(ribbon);

    // Embossed gold cover title
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 320;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f4d3a';
      ctx.fillRect(0, 0, 256, 320);
      ctx.strokeStyle = '#e5bd67';
      ctx.lineWidth = 8;
      ctx.strokeRect(14, 14, 228, 292);
      ctx.fillStyle = '#f6d27a';
      ctx.font = 'bold 36px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('MANUAL', 128, 112);
      ctx.fillText('SQL', 128, 158);
      ctx.font = 'bold 20px monospace';
      ctx.fillStyle = '#8ef5c6';
      ctx.fillText('ENCICLOPEDIA', 128, 218);
      ctx.fillText('GRATIS · 0 PTS', 128, 248);
    }
    const tex = new THREE.CanvasTexture(canvas);
    const labelPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.43),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    labelPlane.rotation.x = -Math.PI / 2;
    labelPlane.position.set(0.005, 0.094, 0);
    book.add(labelPlane);

    group.add(book);
    this.tagInteractable(group, 'encyclopedia', '📚 Manual SQL · Enciclopedia gratuita (0 pts)');
    this.scene.add(group);
  }

  /** Physical 3D 1940s Noir Radio on the back-left desk for Music, B&W Noir & Settings */
  private buildVintageRadio(): void {
    const group = new THREE.Group();
    group.position.set(-1.58, 1.02, -0.32);
    group.rotation.y = 0.34;

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x3a2014, roughness: 0.6 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4aa55, metalness: 0.72, roughness: 0.3 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.24), woodMat);
    body.position.set(0, 0.15, 0);
    body.castShadow = true;
    group.add(body);

    // Brass speaker grille slats
    for (let i = 0; i < 4; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.014, 0.018), brassMat);
      slat.position.set(0, 0.235 - i * 0.028, 0.122);
      group.add(slat);
    }

    // Glowing amber radio frequency dial
    const dialCanvas = document.createElement('canvas');
    dialCanvas.width = 256;
    dialCanvas.height = 64;
    const ctx = dialCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#2d1c08';
      ctx.fillRect(0, 0, 256, 64);
      ctx.strokeStyle = '#f6c453';
      ctx.lineWidth = 4;
      ctx.strokeRect(3, 3, 250, 58);
      ctx.fillStyle = '#ffd573';
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('FM NOIR · AJUSTES', 128, 33);
    }
    const dialTex = new THREE.CanvasTexture(dialCanvas);
    const dial = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.075),
      new THREE.MeshBasicMaterial({ map: dialTex }),
    );
    dial.position.set(0, 0.09, 0.122);
    group.add(dial);

    // Two brass tuning knobs
    for (const kx of [-0.14, 0.14]) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.026, 10), brassMat);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(kx, 0.038, 0.128);
      group.add(knob);
    }

    this.tagInteractable(group, 'radio', '📻 Radio Noir · Música, Blanco y Negro y Ajustes');
    this.scene.add(group);
  }

  /** Physical 3D Brass Detective Shield Plaque on desk for Mastery Map & Final Exam */
  private buildMasteryTrophy(): void {
    const group = new THREE.Group();
    group.position.set(0.38, 1.02, -0.44);
    group.rotation.y = -0.18;

    const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e1612, roughness: 0.65 });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd9b15c,
      emissive: 0x5c4110,
      emissiveIntensity: 0.35,
      metalness: 0.78,
      roughness: 0.25,
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.045, 0.16), baseMat);
    base.position.set(0, 0.0225, 0);
    base.castShadow = true;
    group.add(base);

    const shieldBack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.035), brassMat);
    shieldBack.position.set(0, 0.17, -0.01);
    shieldBack.rotation.x = -0.16;
    shieldBack.castShadow = true;
    group.add(shieldBack);

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#181410';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#f6c453';
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, 236, 236);
      ctx.fillStyle = '#f6c453';
      ctx.font = 'bold 54px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', 128, 92);
      ctx.font = 'bold 28px monospace';
      ctx.fillStyle = '#4ee1a0';
      ctx.fillText('DOMINIO', 128, 152);
      ctx.fillStyle = '#f6d27a';
      ctx.fillText('& EXAMEN', 128, 194);
    }
    const tex = new THREE.CanvasTexture(canvas);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.22),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    face.position.set(0, 0.172, 0.012);
    face.rotation.x = -0.16;
    group.add(face);

    this.tagInteractable(group, 'mastery', '🏆 Placa de Dominio · Mapa de habilidades y Examen');
    this.scene.add(group);
  }

  /** Physical 3D Brass Wall Plaque between Corkboard and Window for About / Acerca de */
  private buildOfficePlaque(): void {
    const group = new THREE.Group();
    group.position.set(-0.22, 2.26, -2.44);

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc59a45, metalness: 0.72, roughness: 0.32 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.04), brassMat);
    group.add(frame);

    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#141923';
      ctx.fillRect(0, 0, 384, 160);
      ctx.strokeStyle = '#d4aa55';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 368, 144);
      ctx.fillStyle = '#f6c453';
      ctx.font = 'bold 26px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('DETECTIVE SQL', 192, 58);
      ctx.fillStyle = '#9ec5e6';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('PUERTO BRUMA · 2026', 192, 95);
      ctx.fillStyle = '#4ee1a0';
      ctx.font = 'bold 17px monospace';
      ctx.fillText('[ ACERCA DEL JUEGO ]', 192, 130);
    }
    const tex = new THREE.CanvasTexture(canvas);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 0.28),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    face.position.z = 0.022;
    group.add(face);

    this.tagInteractable(group, 'about', '🪧 Placa de la Oficina · Acerca de Detective SQL');
    this.scene.add(group);
  }

  private tagInteractable(
    root: THREE.Object3D,
    target:
      | 'computer'
      | 'corkboard'
      | 'cabinet'
      | 'museum'
      | 'schema'
      | 'notebook'
      | 'postit'
      | 'folder'
      | 'printer'
      | 'briefcase'
      | 'window'
      | 'encyclopedia'
      | 'radio'
      | 'mastery'
      | 'about',
    label: string,
  ): void {
    root.traverse((obj) => {
      obj.userData.interactTarget = target;
      obj.userData.interactLabel = label;
      obj.userData.interactRoot = root;
    });
    this.interactables.push(root);
  }

  private setHoveredObject(root: THREE.Object3D | null): void {
    if (this.hoveredRoot === root) return;

    // Restore previous hovered object's materials
    if (this.hoveredRoot) {
      this.hoverSavedEmissive.forEach((saved, mesh) => {
        const mat = mesh.material;
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.emissive.setHex(saved.color);
          mat.emissiveIntensity = saved.intensity;
        }
      });
      this.hoverSavedEmissive.clear();
    }

    this.hoveredRoot = root;

    if (!root) {
      if (this.hoverLight) this.hoverLight.intensity = 0;
      return;
    }

    // Gently illuminate hovered interactable object
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (!(obj.material instanceof THREE.MeshStandardMaterial)) return;
      // Clone shared material once per mesh so hovering one object never lights up unrelated meshes
      if (!obj.userData.hoverMatCloned) {
        obj.material = obj.material.clone();
        obj.userData.hoverMatCloned = true;
      }
      const mat = obj.material as THREE.MeshStandardMaterial;
      const origColor = mat.emissive.getHex();
      const origIntensity = mat.emissiveIntensity;
      this.hoverSavedEmissive.set(obj, { color: origColor, intensity: origIntensity });

      if (origColor === 0x000000) {
        mat.emissive.setHex(0x2d6b56);
        mat.emissiveIntensity = 0.34;
      } else {
        mat.emissiveIntensity = Math.min(1.45, origIntensity + 0.32);
      }
    });

    if (this.hoverLight) {
      const box = new THREE.Box3().setFromObject(root);
      const center = new THREE.Vector3();
      box.getCenter(center);
      this.hoverLight.position.set(center.x, center.y + 0.42, center.z + 0.45);
      this.hoverLight.intensity = 1.65;
    }
  }

  public focusCamera(focus: CameraFocus): void {
    this.activeFocus = focus;
    this.setHoveredObject(null);
    this.dioramaZoomOffset = 0;
    if (focus === 'overview') {
      this.overviewPanX = 0;
    }
    const preset = CAMERA_PRESETS[focus];
    this.targetPos.set(...preset.pos);
    this.targetLook.set(...preset.look);
    if (this.reducedMotion && this.camera) {
      this.camera.position.copy(this.targetPos);
      this.currentLook.copy(this.targetLook);
      this.camera.lookAt(this.currentLook);
    }
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  private handleWheel = (e: WheelEvent): void => {
    if (this.activeFocus !== 'museum' && this.activeFocus !== 'schema') return;
    this.dioramaZoomOffset = THREE.MathUtils.clamp(
      this.dioramaZoomOffset + e.deltaY * 0.0007,
      -0.42,
      0.55,
    );
    const preset = CAMERA_PRESETS[this.activeFocus];
    const basePos = new THREE.Vector3(...preset.pos);
    const look = new THREE.Vector3(...preset.look);
    const dir = basePos.clone().sub(look).normalize();
    this.targetPos.copy(basePos).addScaledVector(dir, this.dioramaZoomOffset);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    this.isPointerDown = true;
    this.isDraggingPan = false;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragStartPanX = this.overviewPanX;
    if (this.activeFocus === 'museum') {
      this.dragStartRotY = this.museumTargetRotY;
    } else if (this.activeFocus === 'schema') {
      this.dragStartRotY = this.schemaTargetRotY;
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.isPointerDown || e.button !== 0) return;
    const dist = Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY);
    const wasDrag = this.isDraggingPan || dist > 12;
    this.isPointerDown = false;
    this.isDraggingPan = false;

    if (!wasDrag) {
      this.selectInteractableAt(e.clientX, e.clientY);
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.renderer) return;

    if (
      this.isPointerDown &&
      (this.activeFocus === 'overview' ||
        this.activeFocus === 'museum' ||
        this.activeFocus === 'schema')
    ) {
      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;
      const threshold = this.activeFocus === 'overview' ? 12 : 6;
      if (!this.isDraggingPan && Math.hypot(dx, dy) > threshold) {
        this.isDraggingPan = true;
        this.setHoveredObject(null);
        this.callbacks.onHoverLabel?.(null);
      }
      if (this.isDraggingPan) {
        if (this.activeFocus === 'overview') {
          this.overviewPanX = THREE.MathUtils.clamp(this.dragStartPanX - dx * 0.0045, -1.35, 1.35);
          const base = CAMERA_PRESETS.overview;
          this.targetPos.set(base.pos[0] + this.overviewPanX * 0.65, base.pos[1], base.pos[2]);
          this.targetLook.set(base.look[0] + this.overviewPanX * 1.15, base.look[1], base.look[2]);
        } else if (this.activeFocus === 'museum') {
          this.museumTargetRotY = this.dragStartRotY + dx * 0.011;
        } else if (this.activeFocus === 'schema') {
          this.schemaTargetRotY = this.dragStartRotY + dx * 0.011;
        }
        this.renderer.domElement.style.cursor = 'grabbing';
        return;
      }
    }

    if (this.activeFocus === 'museum' || this.activeFocus === 'schema') {
      this.renderer.domElement.style.cursor = 'grab';
      this.callbacks.onHoverLabel?.(null);
      this.setHoveredObject(null);
      return;
    }

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, true);
    if (hits.length > 0 && hits[0].object.userData.interactLabel) {
      this.renderer.domElement.style.cursor = 'pointer';
      this.callbacks.onHoverLabel?.(String(hits[0].object.userData.interactLabel));
      const root = (hits[0].object.userData.interactRoot as THREE.Object3D | undefined) ?? null;
      this.setHoveredObject(root);
    } else {
      this.renderer.domElement.style.cursor = this.activeFocus === 'overview' ? 'grab' : 'default';
      this.callbacks.onHoverLabel?.(null);
      this.setHoveredObject(null);
    }
  };

  private selectInteractableAt(clientX: number, clientY: number): void {
    if (!this.renderer) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, true);
    if (hits.length > 0 && hits[0].object.userData.interactTarget) {
      const target = hits[0].object.userData.interactTarget as
        | 'computer'
        | 'corkboard'
        | 'cabinet'
        | 'museum'
        | 'schema'
        | 'notebook'
        | 'postit'
        | 'folder'
        | 'printer'
        | 'briefcase'
        | 'window'
        | 'encyclopedia'
        | 'radio'
        | 'mastery'
        | 'about';
      this.setHoveredObject(null);
      if (target === 'postit' || target === 'folder') {
        this.focusCamera('computer');
      } else if (
        target === 'encyclopedia' ||
        target === 'radio' ||
        target === 'mastery' ||
        target === 'about'
      ) {
        // Keep current camera framing when opening diegetic desk/wall modals
      } else {
        this.focusCamera(target);
      }
      this.callbacks.onInteract(target);
    }
  }

  private handleResize = (): void => {
    if (!this.renderer || !this.camera) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private animate = (): void => {
    if (!this.active) return;
    this.rafId = window.requestAnimationFrame(this.animate);

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;
    const elapsedSec = (now - this.startMs) / 1000;

    // Smooth camera lerp + subtle noir breathing sway when looking out the window
    const lerpFactor = this.reducedMotion ? 1 : 0.08;
    this.camera.position.lerp(this.targetPos, lerpFactor);
    if (this.activeFocus === 'window' && !this.reducedMotion) {
      this.camera.position.x += Math.sin(elapsedSec * 0.55) * 0.0015;
      this.camera.position.y += Math.cos(elapsedSec * 0.42) * 0.001;
    }
    this.currentLook.lerp(this.targetLook, lerpFactor);
    this.camera.lookAt(this.currentLook);

    // Smooth 360° turntable rotation for both physical 3D dioramas
    const rotLerp = this.reducedMotion ? 1 : 0.14;
    if (this.museumTurntable) {
      this.museumTurntable.rotation.y +=
        (this.museumTargetRotY - this.museumTurntable.rotation.y) * rotLerp;
    }
    if (this.schemaTurntable) {
      this.schemaTurntable.rotation.y +=
        (this.schemaTargetRotY - this.schemaTurntable.rotation.y) * rotLerp;
    }

    // Dynamic fog density (clearer when looking out onto the noir street)
    if (this.scene.fog instanceof THREE.FogExp2) {
      const targetFog = this.activeFocus === 'window' ? 0.036 : 0.078;
      this.scene.fog.density += (targetFog - this.scene.fog.density) * (this.reducedMotion ? 1 : 0.08);
    }

    // Smoothly raise & flatten Venetian blinds when looking out the window
    const targetOpen = this.activeFocus === 'window' ? 1 : 0;
    this.blindsOpen += (targetOpen - this.blindsOpen) * (this.reducedMotion ? 1 : 0.09);
    for (const s of this.windowSlats) {
      s.mesh.position.y = THREE.MathUtils.lerp(s.closedY, s.openY, this.blindsOpen);
      s.mesh.rotation.x = THREE.MathUtils.lerp(0.35, 0.05, this.blindsOpen);
    }

    // Update exterior Noir street (neon flicker, pedestrians, passing cars, lightning)
    this.streetExterior?.update({
      dt,
      elapsedSec,
      reducedMotion: this.reducedMotion,
      isLookingOutWindow: this.activeFocus === 'window',
      scene: this.scene,
      rainMat: this.rainMat,
      onThunder: () => this.callbacks.onThunder?.(),
    });

    // Reactive 3D keyboard & individual keycap animation
    if (this.keyboardGroup) {
      if (!this.reducedMotion) {
        this.keyboardRecoil *= 0.82;
        this.keyboardTiltZ *= 0.82;
        this.keyboardGroup.position.y = this.keyboardBasePos.y - this.keyboardRecoil;
        this.keyboardGroup.rotation.z = this.keyboardTiltZ;
        this.keyboardGroup.rotation.x = 0.09 + this.keyboardRecoil * 2.2;
      } else {
        this.keyboardGroup.position.y = this.keyboardBasePos.y;
        this.keyboardGroup.rotation.z = 0;
        this.keyboardGroup.rotation.x = 0.09;
      }

      for (const entry of this.allKeycaps) {
        const isPressed = entry.pressedUntil > now;
        const targetY = isPressed ? entry.baseY - 0.015 : entry.baseY;
        entry.mesh.position.y += (targetY - entry.mesh.position.y) * 0.45;
        const mat = entry.mesh.material as THREE.MeshStandardMaterial;
        if (isPressed) {
          mat.emissive.setHex(0x4ee1a0);
          mat.emissiveIntensity = 0.95;
        } else if (mat.emissiveIntensity > 0.01) {
          mat.emissiveIntensity *= 0.78;
        }
      }
    }

    // Subtle CRT screen pulse when typing
    if (this.screenMat) {
      this.screenPulse *= 0.88;
      this.screenMat.emissiveIntensity = 0.62 + this.screenPulse * 0.28;
    }

    // Animate rain, jade jaguar rotation & 3D schema FK data-pulse beads unless reducedMotion
    if (!this.reducedMotion) {
      if (this.jadeSculpture) {
        this.jadeSculpture.rotation.y += 0.014;
      }
      for (const pulse of this.schemaPulses) {
        const t = (elapsedSec * pulse.speed + pulse.offset) % 1;
        pulse.mesh.position.copy(pulse.curve.getPoint(t));
      }
      if (this.rainDrops && this.rainPositions) {
        const pos = this.rainPositions;
        for (let i = 0; i < pos.length; i += 6) {
          pos[i + 1] -= 0.032;
          pos[i + 4] -= 0.032;
          if (pos[i + 1] < -0.82) {
            pos[i + 1] = 0.85;
            pos[i + 4] = 0.71;
          }
        }
        this.rainDrops.geometry.attributes.position.needsUpdate = true;
      }
    }

    // Animate 3D printer paper emerging from slot & pulsing LED when ready
    if (this.printerPaperGroup && this.printerHasPaper) {
      if (this.printerPaperProgress < 1) {
        this.printerPaperProgress = this.reducedMotion
          ? 1
          : Math.min(1, this.printerPaperProgress + 0.025);
      }
      this.printerPaperGroup.position.y = 1.06 + this.printerPaperProgress * 0.24;
      this.printerPaperGroup.scale.y = Math.max(0.15, this.printerPaperProgress);
    }
    if (this.printerLedMat) {
      if (this.printerHasPaper) {
        const pulse = this.reducedMotion ? 1.3 : 0.9 + Math.sin(now * 0.008) * 0.6;
        this.printerLedMat.color.setHex(0xf6c453);
        this.printerLedMat.emissive.setHex(0xf6c453);
        this.printerLedMat.emissiveIntensity = pulse;
      } else {
        this.printerLedMat.color.setHex(0x4ee1a0);
        this.printerLedMat.emissive.setHex(0x165e40);
        this.printerLedMat.emissiveIntensity = 0.55;
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.emitMonitorScreenRect();
  };

  private emitMonitorScreenRect(): void {
    if (!this.screenMesh || !this.callbacks.onMonitorRect || !this.renderer) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const halfW = 1.13 / 2;
    const halfH = 0.72 / 2;
    const tl = new THREE.Vector3(-halfW, halfH, 0);
    const br = new THREE.Vector3(halfW, -halfH, 0);
    this.screenMesh.localToWorld(tl);
    this.screenMesh.localToWorld(br);

    tl.project(this.camera);
    br.project(this.camera);

    const left = rect.left + ((tl.x + 1) / 2) * rect.width;
    const top = rect.top + ((1 - tl.y) / 2) * rect.height;
    const right = rect.left + ((br.x + 1) / 2) * rect.width;
    const bottom = rect.top + ((1 - br.y) / 2) * rect.height;
    const width = Math.max(0, right - left);
    const height = Math.max(0, bottom - top);
    const visible = width > 220 && height > 140 && tl.z < 1 && br.z < 1;

    const key = `${Math.round(left)}:${Math.round(top)}:${Math.round(width)}:${Math.round(height)}:${visible}`;
    if (key !== this.lastMonitorRectKey) {
      this.lastMonitorRectKey = key;
      this.callbacks.onMonitorRect({ left, top, width, height, visible });
    }
  }

  public dispose(): void {
    this.active = false;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleGlobalKeyDown);
    window.removeEventListener('pointerup', this.handlePointerUp);
    if (this.renderer) {
      this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
      this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
      this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
      this.renderer.dispose();
    }
  }
}
