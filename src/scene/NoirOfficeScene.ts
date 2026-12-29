import * as THREE from 'three';

export type CameraFocus = 'overview' | 'computer' | 'corkboard' | 'cabinet' | 'museum';

export interface NoirSceneCallbacks {
  onInteract: (target: 'computer' | 'corkboard' | 'cabinet' | 'museum') => void;
  onHoverLabel?: (label: string | null) => void;
}

const CAMERA_PRESETS: Record<CameraFocus, { pos: [number, number, number]; look: [number, number, number] }> = {
  overview: { pos: [0.2, 2.35, 5.1], look: [0, 1.35, -0.4] },
  computer: { pos: [-0.3, 1.75, 2.4], look: [-0.35, 1.28, 0.1] },
  corkboard: { pos: [-1.5, 2.1, 2.2], look: [-1.65, 1.95, -2.1] },
  cabinet: { pos: [2.2, 1.75, 2.55], look: [2.55, 1.2, -1.0] },
  museum: { pos: [1.35, 2.15, 2.1], look: [1.2, 1.15, 0.15] },
};

const ROOM_LABELS: Record<number, string> = {
  1: 'Vestíbulo',
  2: 'Sala Maya',
  3: 'Taller',
  4: 'Bóveda',
  5: 'Cuarto de cámaras',
};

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
 * - Desk, warm lamp, animated rain outside the window
 * - 3 clickable targets: computer (SQL editor), corkboard (evidence + red thread), filing cabinet (schema)
 * - Miniature 3D museum diorama lighting up the room related to each clue
 * - Smooth camera transitions & reduced-motion support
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
  private jadeSculpture: THREE.Mesh | null = null;
  private roomMeshes = new Map<number, THREE.Mesh>();
  private roomBeaconLight!: THREE.PointLight;
  private activeRoomId = 4;

  private corkboardGroup = new THREE.Group();
  private evidenceCount = 0;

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
    this.scene.fog = new THREE.FogExp2(0x070b12, 0.085);

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 40);
    this.camera.position.set(...CAMERA_PRESETS.overview.pos);
    this.camera.lookAt(this.currentLook);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.buildLights();
    this.buildRoomShell();
    this.buildDeskAndLamp();
    this.buildComputer();
    this.buildCorkboard();
    this.buildFilingCabinet();
    this.buildMuseumDiorama();
    this.buildWindowAndRain();

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('click', this.handleClick);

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
    const ambient = new THREE.AmbientLight(0x3a4c6e, 0.75);
    this.scene.add(ambient);

    // Cool moonlight through window
    const moon = new THREE.DirectionalLight(0x6da6e8, 0.85);
    moon.position.set(-4, 4.5, -1.5);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    this.scene.add(moon);

    // Warm noir desk lamp light
    const lampLight = new THREE.PointLight(0xffb85c, 4.2, 8, 1.5);
    lampLight.position.set(-1.35, 1.65, 0.35);
    lampLight.castShadow = true;
    this.scene.add(lampLight);

    // Subtle jade screen glow
    const screenGlow = new THREE.PointLight(0x4ee1a0, 1.1, 3.5, 2);
    screenGlow.position.set(-0.35, 1.38, 0.45);
    this.scene.add(screenGlow);

    // Beacon light for highlighted room in museum diorama
    this.roomBeaconLight = new THREE.PointLight(0x4ee1a0, 2.2, 2.2, 2);
    this.roomBeaconLight.position.set(1.2, 1.45, 0.15);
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
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), wallMat);
    backWall.position.set(0, 3, -2.5);
    backWall.receiveShadow = true;
    this.scene.add(backWall);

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

    // Desk top
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 1.6), woodMat);
    top.position.set(0.1, 0.96, 0.2);
    top.castShadow = true;
    top.receiveShadow = true;
    this.scene.add(top);

    // Desk pedestals
    const leftPed = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 1.4), darkWoodMat);
    leftPed.position.set(-1.35, 0.45, 0.2);
    leftPed.castShadow = true;
    this.scene.add(leftPed);

    const rightPed = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 1.4), darkWoodMat);
    rightPed.position.set(1.55, 0.45, 0.2);
    rightPed.castShadow = true;
    this.scene.add(rightPed);

    // Vintage banker's lamp
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc59a45, metalness: 0.6, roughness: 0.35 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.06, 8), brassMat);
    base.position.set(-1.38, 1.05, 0.32);
    this.scene.add(base);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6), brassMat);
    stem.position.set(-1.38, 1.33, 0.32);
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
    shade.position.set(-1.32, 1.62, 0.34);
    shade.rotation.z = -0.25;
    this.scene.add(shade);
  }

  private buildComputer(): void {
    const group = new THREE.Group();
    group.position.set(-0.35, 1.02, 0.15);

    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x252d3a, roughness: 0.55 });
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.35), chassisMat);
    stand.position.set(0, 0.04, 0);
    group.add(stand);

    const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.68, 0.48), chassisMat);
    monitor.position.set(0, 0.42, -0.05);
    monitor.castShadow = true;
    group.add(monitor);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.78, 0.5),
      new THREE.MeshStandardMaterial({
        color: 0x0b261e,
        emissive: 0x4ee1a0,
        emissiveIntensity: 0.65,
        roughness: 0.2,
      }),
    );
    screen.position.set(0, 0.42, 0.195);
    group.add(screen);

    const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.28), chassisMat);
    keyboard.position.set(0, 0.03, 0.38);
    group.add(keyboard);

    this.tagInteractable(group, 'computer', 'Computadora · Abrir Terminal SQL');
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

  private buildMuseumDiorama(): void {
    const group = new THREE.Group();
    group.position.set(1.2, 1.03, 0.15);

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.08, 1.05),
      new THREE.MeshStandardMaterial({ color: 0x1e2636, roughness: 0.6 }),
    );
    plinth.position.set(0, 0.04, 0);
    group.add(plinth);

    // 5 rooms matching seed.sql salas (1..5)
    const rooms: { id: number; pos: [number, number, number]; size: [number, number, number] }[] = [
      { id: 1, pos: [-0.38, 0.22, 0.22], size: [0.44, 0.26, 0.38] }, // Vestíbulo
      { id: 2, pos: [0.16, 0.22, 0.22], size: [0.52, 0.26, 0.38] }, // Sala Maya
      { id: 3, pos: [-0.38, 0.46, -0.18], size: [0.44, 0.22, 0.36] }, // Taller (piso 2)
      { id: 4, pos: [0.16, 0.2, -0.22], size: [0.42, 0.24, 0.36] }, // Bóveda (piso 0)
      { id: 5, pos: [0.52, 0.18, -0.22], size: [0.24, 0.2, 0.36] }, // Cuarto de cámaras (piso 0)
    ];

    for (const r of rooms) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x30415c,
        emissive: 0x0a141f,
        emissiveIntensity: 0.25,
        roughness: 0.5,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...r.size), mat);
      mesh.position.set(...r.pos);
      mesh.castShadow = true;
      group.add(mesh);
      this.roomMeshes.set(r.id, mesh);
    }

    // Faceted low-poly Jaguar de Jade crystal above the Bóveda
    this.jadeSculpture = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085, 0),
      new THREE.MeshStandardMaterial({
        color: 0x4ee1a0,
        emissive: 0x16a36e,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.2,
      }),
    );
    this.jadeSculpture.position.set(0.16, 0.46, -0.22);
    group.add(this.jadeSculpture);

    this.tagInteractable(group, 'museum', 'Maqueta del Museo · Salas del caso');
    this.scene.add(group);
    this.highlightRoom(4);
  }

  public highlightRoom(roomId?: number): void {
    this.activeRoomId = roomId ?? 4;
    this.roomMeshes.forEach((mesh, id) => {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (id === this.activeRoomId) {
        mat.color.setHex(0x4ee1a0);
        mat.emissive.setHex(0x28b57d);
        mat.emissiveIntensity = 0.85;
        const worldPos = new THREE.Vector3();
        mesh.getWorldPosition(worldPos);
        this.roomBeaconLight.position.set(worldPos.x, worldPos.y + 0.35, worldPos.z);
      } else {
        mat.color.setHex(0x30415c);
        mat.emissive.setHex(0x0a141f);
        mat.emissiveIntensity = 0.2;
      }
    });
  }

  public getHighlightedRoomLabel(): string {
    return ROOM_LABELS[this.activeRoomId] ?? 'Bóveda';
  }

  private buildWindowAndRain(): void {
    const winGroup = new THREE.Group();
    winGroup.position.set(1.25, 2.25, -2.44);

    // Night sky pane
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 1.8),
      new THREE.MeshBasicMaterial({ color: 0x0d1b30 }),
    );
    winGroup.add(glass);

    // Window frame & slats (noir blinds)
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.7 });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.1, 0.1), frameMat);
    topBar.position.set(0, 0.92, 0.04);
    winGroup.add(topBar);

    const botBar = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.1, 0.1), frameMat);
    botBar.position.set(0, -0.92, 0.04);
    winGroup.add(botBar);

    for (let i = 0; i < 6; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.03, 0.04), frameMat);
      slat.position.set(0, 0.72 - i * 0.26, 0.05);
      slat.rotation.x = 0.35;
      winGroup.add(slat);
    }

    // Animated rain streaks behind glass
    const dropCount = 70;
    const positions = new Float32Array(dropCount * 6);
    for (let i = 0; i < dropCount; i++) {
      const x = (Math.random() - 0.5) * 1.95;
      const y = (Math.random() - 0.5) * 1.65;
      positions[i * 6] = x;
      positions[i * 6 + 1] = y;
      positions[i * 6 + 2] = 0.02;
      positions[i * 6 + 3] = x - 0.03;
      positions[i * 6 + 4] = y - 0.14;
      positions[i * 6 + 5] = 0.02;
    }
    this.rainPositions = positions;
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.45,
    });
    this.rainDrops = new THREE.LineSegments(rainGeo, rainMat);
    winGroup.add(this.rainDrops);

    this.scene.add(winGroup);
  }

  private tagInteractable(
    root: THREE.Object3D,
    target: 'computer' | 'corkboard' | 'cabinet' | 'museum',
    label: string,
  ): void {
    root.traverse((obj) => {
      obj.userData.interactTarget = target;
      obj.userData.interactLabel = label;
    });
    this.interactables.push(root);
  }

  public focusCamera(focus: CameraFocus): void {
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

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.renderer) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, true);
    if (hits.length > 0 && hits[0].object.userData.interactLabel) {
      this.renderer.domElement.style.cursor = 'pointer';
      this.callbacks.onHoverLabel?.(String(hits[0].object.userData.interactLabel));
    } else {
      this.renderer.domElement.style.cursor = 'default';
      this.callbacks.onHoverLabel?.(null);
    }
  };

  private handleClick = (e: MouseEvent): void => {
    if (!this.renderer) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, true);
    if (hits.length > 0 && hits[0].object.userData.interactTarget) {
      const target = hits[0].object.userData.interactTarget as
        | 'computer'
        | 'corkboard'
        | 'cabinet'
        | 'museum';
      this.focusCamera(target);
      this.callbacks.onInteract(target);
    }
  };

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

    // Smooth camera lerp
    const lerpFactor = this.reducedMotion ? 1 : 0.08;
    this.camera.position.lerp(this.targetPos, lerpFactor);
    this.currentLook.lerp(this.targetLook, lerpFactor);
    this.camera.lookAt(this.currentLook);

    // Animate rain & subtle jade crystal rotation unless reducedMotion
    if (!this.reducedMotion) {
      if (this.jadeSculpture) {
        this.jadeSculpture.rotation.y += 0.015;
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

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.active = false;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    if (this.renderer) {
      this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
      this.renderer.domElement.removeEventListener('click', this.handleClick);
      this.renderer.dispose();
    }
  }
}
