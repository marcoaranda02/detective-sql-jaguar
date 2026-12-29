import * as THREE from 'three';

interface Pedestrian {
  group: THREE.Group;
  speed: number;
  dir: 1 | -1;
  phase: number;
}

interface NoirCar {
  group: THREE.Group;
  dir: 1 | -1;
  laneZ: number;
  speed: number;
  active: boolean;
}

export interface StreetUpdateContext {
  dt: number;
  elapsedSec: number;
  reducedMotion: boolean;
  isLookingOutWindow: boolean;
  scene: THREE.Scene;
  rainMat: THREE.LineBasicMaterial | null;
  onThunder?: () => void;
}

/**
 * Exterior Film-Noir Street built per `director-cinematografico` lighting & camera spec:
 * - Office's own vertical Neon Sign ("DETECTIVE") outside the right window frame with ballast flicker
 * - Wet specular asphalt, reflective puddles, sidewalks, 8 silhouette buildings with warm windows
 * - 4 streetlamps with lightweight AdditiveBlending volumetric cones + 1 shared street PointLight
 * - 4 trenchcoat & fedora pedestrians (2 with umbrellas) walking along both sidewalks
 * - Random passing 1940s noir cars with volumetric headlight cones & recycled PointLights
 * - Random double-flash lightning + storm-blue sky silhouette + delayed thunder callback
 */
export class NoirStreetExterior {
  public readonly group = new THREE.Group();

  private neonSignLight!: THREE.PointLight;
  private neonTubeMat!: THREE.MeshStandardMaterial;
  private lightningLight!: THREE.DirectionalLight;
  private carHeadLight!: THREE.PointLight;
  private carTailLight!: THREE.PointLight;
  private antennaLedMat: THREE.MeshStandardMaterial | null = null;

  private pedestrians: Pedestrian[] = [];
  private cars: NoirCar[] = [];
  private nextCarIn = 3.5;

  private lightningElapsed = -1;
  private nextLightningIn = 9.0;
  private thunderPending = false;
  private thunderDelay = 0;

  private readonly baseSkyColor = new THREE.Color(0x070b12);
  private readonly stormSkyColor = new THREE.Color(0x233856);
  private readonly tempSkyColor = new THREE.Color();

  constructor() {
    this.buildOfficeNeonSign();
    this.buildStreetAndPuddles();
    this.buildBuildings();
    this.buildStreetLamps();
    this.buildPedestrians();
    this.buildCarsAndLights();
    this.buildLightningLight();
  }

  private buildOfficeNeonSign(): void {
    const signGroup = new THREE.Group();
    signGroup.position.set(2.56, 2.34, -2.92);
    signGroup.rotation.y = -0.34;

    const bracketMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, metalness: 0.6, roughness: 0.5 });
    const bTop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.04), bracketMat);
    bTop.position.set(-0.22, 0.45, 0.14);
    signGroup.add(bTop);
    const bBot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.04), bracketMat);
    bBot.position.set(-0.22, -0.45, 0.14);
    signGroup.add(bBot);

    const casing = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 1.38, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x10141d, roughness: 0.6 }),
    );
    signGroup.add(casing);

    // Neon border frame (magenta noir + jade accent)
    this.neonTubeMat = new THREE.MeshStandardMaterial({
      color: 0xff4d79,
      emissive: 0xff2e63,
      emissiveIntensity: 1.65,
      roughness: 0.2,
    });
    const borderL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 1.34, 0.16), this.neonTubeMat);
    borderL.position.set(-0.22, 0, 0);
    signGroup.add(borderL);
    const borderR = new THREE.Mesh(new THREE.BoxGeometry(0.032, 1.34, 0.16), this.neonTubeMat);
    borderR.position.set(0.22, 0, 0);
    signGroup.add(borderR);

    const jadeAccent = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.045, 0.16),
      new THREE.MeshStandardMaterial({
        color: 0x4ee1a0,
        emissive: 0x4ee1a0,
        emissiveIntensity: 1.4,
      }),
    );
    jadeAccent.position.set(0, -0.66, 0);
    signGroup.add(jadeAccent);

    // Vertical CanvasTexture "DETECTIVE" lettering on front & side faces
    const tex = createNeonSignTexture();
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xff2e63,
      emissiveMap: tex,
      emissiveIntensity: 1.35,
      roughness: 0.3,
    });
    const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 1.24), faceMat);
    frontFace.position.set(0, 0.02, 0.075);
    signGroup.add(frontFace);

    const backFace = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 1.24), faceMat);
    backFace.rotation.y = Math.PI;
    backFace.position.set(0, 0.02, -0.075);
    signGroup.add(backFace);

    this.group.add(signGroup);

    // Shared neon PointLight casting crimson-pink glow on window sill, blinds & rain
    this.neonSignLight = new THREE.PointLight(0xff2e63, 2.3, 8.2, 1.7);
    this.neonSignLight.position.set(2.26, 2.32, -2.68);
    this.group.add(this.neonSignLight);
  }

  private buildStreetAndPuddles(): void {
    const roadY = -2.4;

    // Wet specular asphalt (MeshPhongMaterial for crisp cheap reflections)
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 9.6),
      new THREE.MeshPhongMaterial({
        color: 0x0b1019,
        specular: 0x7cb3e8,
        shininess: 105,
      }),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(1.25, roadY, -10.5);
    this.group.add(road);

    // Reflective puddles on wet asphalt
    const puddleMat = new THREE.MeshPhongMaterial({
      color: 0x080d16,
      specular: 0xd8b4fe,
      shininess: 160,
      transparent: true,
      opacity: 0.72,
    });
    const puddles: [number, number, number, number][] = [
      [-2.8, -9.2, 1.7, 0.9],
      [0.6, -11.4, 2.1, 1.0],
      [3.9, -9.5, 1.6, 0.85],
      [-0.5, -8.3, 1.3, 0.7],
      [6.2, -12.1, 1.9, 0.9],
    ];
    puddles.forEach(([px, pz, sx, sz]) => {
      const p = new THREE.Mesh(new THREE.CircleGeometry(1, 10), puddleMat);
      p.rotation.x = -Math.PI / 2;
      p.scale.set(sx, sz, 1);
      p.position.set(px, roadY + 0.008, pz);
      this.group.add(p);
    });

    // Dashed center road stripes
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0x566173 });
    for (let i = -4; i <= 5; i++) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.12), stripeMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(i * 3.1, roadY + 0.01, -10.5);
      this.group.add(dash);
    }

    // Elevated sidewalks (near & far)
    const walkMat = new THREE.MeshStandardMaterial({ color: 0x161c28, roughness: 0.55 });
    const nearWalk = new THREE.Mesh(new THREE.BoxGeometry(42, 0.24, 2.2), walkMat);
    nearWalk.position.set(1.25, roadY + 0.12, -5.5);
    this.group.add(nearWalk);

    const farWalk = new THREE.Mesh(new THREE.BoxGeometry(42, 0.24, 2.6), walkMat);
    farWalk.position.set(1.25, roadY + 0.12, -15.6);
    this.group.add(farWalk);
  }

  private buildBuildings(): void {
    const roadY = -2.4;
    const bldMat = new THREE.MeshStandardMaterial({ color: 0x0a0f18, roughness: 0.85 });
    const corniceMat = new THREE.MeshStandardMaterial({ color: 0x141d2e, roughness: 0.7 });

    const specs: { x: number; z: number; w: number; h: number; d: number }[] = [
      { x: -10.5, z: -20.5, w: 4.4, h: 11.5, d: 4.5 },
      { x: -6.0, z: -19.2, w: 4.2, h: 9.2, d: 4.0 },
      { x: -1.6, z: -20.0, w: 4.6, h: 13.0, d: 4.8 },
      { x: 3.1, z: -18.8, w: 4.2, h: 10.4, d: 4.2 },
      { x: 7.4, z: -20.4, w: 4.5, h: 12.2, d: 4.6 },
      { x: 11.8, z: -19.5, w: 4.3, h: 8.8, d: 4.2 },
      { x: -14.8, z: -21.0, w: 4.2, h: 10.0, d: 4.5 },
      { x: 15.8, z: -21.2, w: 4.4, h: 11.0, d: 4.5 },
    ];

    const winColors = [0xf6c453, 0xd97706, 0x93c5fd];
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    specs.forEach((b, idx) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), bldMat);
      mesh.position.set(b.x, roadY + b.h / 2, b.z);
      this.group.add(mesh);

      const cornice = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.25, 0.22, b.d + 0.25), corniceMat);
      cornice.position.set(b.x, roadY + b.h + 0.1, b.z);
      this.group.add(cornice);

      // Lit apartment windows (~26% lit)
      const cols = Math.floor(b.w / 0.95);
      const rows = Math.floor((b.h - 2.0) / 1.15);
      const frontZ = b.z + b.d / 2 + 0.02;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (rand() < 0.26) {
            const col = winColors[Math.floor(rand() * winColors.length)];
            const wMesh = new THREE.Mesh(
              new THREE.PlaneGeometry(0.42, 0.56),
              new THREE.MeshBasicMaterial({ color: col }),
            );
            const wx = b.x - ((cols - 1) * 0.95) / 2 + c * 0.95;
            const wy = roadY + 2.0 + r * 1.15;
            wMesh.position.set(wx, wy, frontZ);
            this.group.add(wMesh);
          }
        }
      }

      // Rooftop water tower on building 2 & blinking red antenna on building 3
      if (idx === 2) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.3, 8), corniceMat);
        tank.position.set(b.x + 0.8, roadY + b.h + 1.1, b.z);
        this.group.add(tank);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.45, 8), corniceMat);
        cap.position.set(b.x + 0.8, roadY + b.h + 1.95, b.z);
        this.group.add(cap);
      }
      if (idx === 3) {
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 2.2, 6), corniceMat);
        mast.position.set(b.x - 0.6, roadY + b.h + 1.2, b.z);
        this.group.add(mast);
        this.antennaLedMat = new THREE.MeshStandardMaterial({
          color: 0xff3b5c,
          emissive: 0xff3b5c,
          emissiveIntensity: 1.5,
        });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), this.antennaLedMat);
        led.position.set(b.x - 0.6, roadY + b.h + 2.32, b.z);
        this.group.add(led);
      }
    });

    // Distant noir storefront signs across the street (cool cyan + warm amber depth contrast)
    const farSign1 = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    farSign1.position.set(-1.6, roadY + 2.6, -17.52);
    this.group.add(farSign1);

    const farSign2 = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.42),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    );
    farSign2.position.set(7.4, roadY + 2.8, -18.02);
    this.group.add(farSign2);
  }

  private buildStreetLamps(): void {
    const roadY = -2.4;
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1a2230, metalness: 0.5, roughness: 0.5 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffcf7d });
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xffc870,
      transparent: true,
      opacity: 0.085,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const coneGeo = new THREE.ConeGeometry(1.55, 3.8, 12, 1, true);

    const lamps: { x: number; z: number; armDirZ: number }[] = [
      { x: -4.2, z: -14.8, armDirZ: 1 },
      { x: 1.4, z: -14.8, armDirZ: 1 },
      { x: 6.8, z: -14.8, armDirZ: 1 },
      { x: -2.0, z: -6.2, armDirZ: -1 },
    ];

    lamps.forEach((l) => {
      const g = new THREE.Group();
      g.position.set(l.x, roadY, l.z);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 3.9, 6), poleMat);
      pole.position.set(0, 1.95, 0);
      g.add(pole);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.72), poleMat);
      arm.position.set(0, 3.86, l.armDirZ * 0.34);
      g.add(arm);

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), bulbMat);
      bulb.position.set(0, 3.78, l.armDirZ * 0.66);
      g.add(bulb);

      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(0, 1.9, l.armDirZ * 0.66);
      g.add(cone);

      this.group.add(g);
    });

    // Single shared warm street PointLight for specular highlights on wet asphalt
    const streetLight = new THREE.PointLight(0xffb85c, 4.5, 19, 1.6);
    streetLight.position.set(1.4, 0.9, -12.2);
    this.group.add(streetLight);
  }

  private buildPedestrians(): void {
    const coatMat = new THREE.MeshStandardMaterial({ color: 0x111722, roughness: 0.85 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0x2e3748, roughness: 0.7 });
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x090d14, roughness: 0.8 });
    const umbMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

    const configs: { x: number; z: number; dir: 1 | -1; speed: number; umbrella: boolean; phase: number }[] = [
      { x: -6.5, z: -14.6, dir: 1, speed: 0.95, umbrella: true, phase: 0.2 },
      { x: 5.0, z: -15.2, dir: -1, speed: 0.82, umbrella: false, phase: 1.7 },
      { x: 0.8, z: -14.8, dir: 1, speed: 1.15, umbrella: true, phase: 3.1 },
      { x: 3.2, z: -6.1, dir: -1, speed: 0.9, umbrella: false, phase: 4.5 },
    ];

    configs.forEach((cfg) => {
      const p = new THREE.Group();
      const coat = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.15, 6), coatMat);
      coat.position.set(0, 0.58, 0);
      p.add(coat);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), headMat);
      head.position.set(0, 1.24, 0);
      p.add(head);

      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 8), hatMat);
      brim.position.set(0, 1.32, 0);
      p.add(brim);

      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 8), hatMat);
      crown.position.set(0, 1.38, 0);
      p.add(crown);

      if (cfg.umbrella) {
        const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.18, 7), umbMat);
        canopy.position.set(cfg.dir * 0.08, 1.62, 0);
        canopy.rotation.z = -cfg.dir * 0.15;
        p.add(canopy);
      }

      p.position.set(cfg.x, -2.28, cfg.z);
      this.group.add(p);
      this.pedestrians.push({ group: p, speed: cfg.speed, dir: cfg.dir, phase: cfg.phase });
    });
  }

  private buildCarsAndLights(): void {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x121824,
      metalness: 0.55,
      roughness: 0.28,
    });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x07090d, roughness: 0.9 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff4d6 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1e3c });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff0c8,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const lanes: { dir: 1 | -1; z: number }[] = [
      { dir: 1, z: -8.6 },
      { dir: -1, z: -12.4 },
    ];

    lanes.forEach((lane) => {
      const car = new THREE.Group();
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.52, 1.15), bodyMat);
      chassis.position.set(0, 0.42, 0);
      car.add(chassis);

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.44, 1.02), bodyMat);
      cabin.position.set(-0.1, 0.88, 0);
      car.add(cabin);

      const wheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.16, 8);
      [
        [-0.82, -0.56],
        [0.82, -0.56],
        [-0.82, 0.56],
        [0.82, 0.56],
      ].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, 0.22, wz);
        car.add(w);
      });

      // Headlights + volumetric headlight cones (front is +X in local car space)
      [-0.36, 0.36].forEach((lz) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.18), headMat);
        hl.position.set(1.31, 0.46, lz);
        car.add(hl);

        const beam = new THREE.Mesh(new THREE.ConeGeometry(0.68, 5.2, 10, 1, true), beamMat);
        beam.rotation.z = Math.PI / 2 + 0.1;
        beam.position.set(3.85, 0.36, lz);
        car.add(beam);

        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.18), tailMat);
        tl.position.set(-1.31, 0.46, lz);
        car.add(tl);
      });

      if (lane.dir === -1) {
        car.rotation.y = Math.PI;
      }
      car.position.set(lane.dir === 1 ? -19 : 21, -2.4, lane.z);
      car.visible = false;
      this.group.add(car);

      this.cars.push({
        group: car,
        dir: lane.dir,
        laneZ: lane.z,
        speed: 10,
        active: false,
      });
    });

    // Recycled car PointLights (zero runtime light creation)
    this.carHeadLight = new THREE.PointLight(0xfff0c8, 0, 13, 1.7);
    this.group.add(this.carHeadLight);

    this.carTailLight = new THREE.PointLight(0xff1e3c, 0, 6.5, 2.0);
    this.group.add(this.carTailLight);
  }

  private buildLightningLight(): void {
    this.lightningLight = new THREE.DirectionalLight(0xcfe4ff, 0);
    this.lightningLight.position.set(-5, 11, -24);
    this.group.add(this.lightningLight);
  }

  public update(ctx: StreetUpdateContext): void {
    const { dt, elapsedSec, reducedMotion, scene, rainMat, onThunder } = ctx;

    // 1. Office Neon Sign deterministic ballast flicker
    const wave = 0.92 + 0.05 * Math.sin(elapsedSec * 7.3) + 0.03 * Math.sin(elapsedSec * 19.1);
    const cycle = elapsedSec % 6.5;
    const dip = (cycle > 6.18 && cycle < 6.26) || (cycle > 6.32 && cycle < 6.37) ? 0.32 : 1.0;
    const neonFactor = reducedMotion ? 1.0 : wave * dip;
    this.neonSignLight.intensity = 2.3 * neonFactor;
    this.neonTubeMat.emissiveIntensity = 1.65 * neonFactor;

    // Rooftop antenna blink
    if (this.antennaLedMat) {
      this.antennaLedMat.emissiveIntensity = reducedMotion
        ? 1.2
        : Math.sin(elapsedSec * 2.8) > 0.2
          ? 1.8
          : 0.2;
    }

    if (reducedMotion) {
      this.lightningLight.intensity = 0;
      scene.background = this.baseSkyColor;
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(this.baseSkyColor);
      return;
    }

    // 2. Pedestrians strolling under streetlights
    for (const p of this.pedestrians) {
      p.group.position.x += p.dir * p.speed * dt;
      if (p.dir === 1 && p.group.position.x > 16) p.group.position.x = -13;
      if (p.dir === -1 && p.group.position.x < -13) p.group.position.x = 16;
      p.group.position.y = -2.28 + Math.abs(Math.sin(elapsedSec * 5.4 + p.phase)) * 0.045;
    }

    // 3. Random passing noir cars
    const activeCar = this.cars.find((c) => c.active);
    if (activeCar) {
      activeCar.group.position.x += activeCar.dir * activeCar.speed * dt;
      const cx = activeCar.group.position.x;
      this.carHeadLight.position.set(cx + activeCar.dir * 2.6, -1.65, activeCar.laneZ);
      this.carHeadLight.intensity = 7.0;
      this.carTailLight.position.set(cx - activeCar.dir * 1.6, -1.8, activeCar.laneZ);
      this.carTailLight.intensity = 2.8;

      if ((activeCar.dir === 1 && cx > 21) || (activeCar.dir === -1 && cx < -19)) {
        activeCar.active = false;
        activeCar.group.visible = false;
        this.carHeadLight.intensity = 0;
        this.carTailLight.intensity = 0;
        this.nextCarIn = 5.5 + Math.random() * 6.5;
      }
    } else {
      this.nextCarIn -= dt;
      if (this.nextCarIn <= 0) {
        const pick = this.cars[Math.floor(Math.random() * this.cars.length)];
        pick.active = true;
        pick.speed = 8.5 + Math.random() * 4.0;
        pick.group.position.x = pick.dir === 1 ? -19 : 21;
        pick.group.visible = true;
      }
    }

    // 4. Random double-flash lightning + storm sky + delayed thunder
    if (this.lightningElapsed >= 0) {
      this.lightningElapsed += dt;
      const e = this.lightningElapsed;
      let flash = 0;
      if (e < 0.05) {
        flash = (e / 0.05) * 0.7;
      } else if (e < 0.11) {
        flash = 0.7 - ((e - 0.05) / 0.06) * 0.56;
      } else if (e < 0.17) {
        flash = 0.14 + ((e - 0.11) / 0.06) * 0.86;
      } else if (e < 0.85) {
        const u = (e - 0.17) / 0.68;
        flash = Math.pow(1 - u, 2.7);
      } else {
        this.lightningElapsed = -1;
        flash = 0;
      }

      this.lightningLight.intensity = flash * 2.6;
      this.tempSkyColor.copy(this.baseSkyColor).lerp(this.stormSkyColor, flash);
      scene.background = this.tempSkyColor;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(this.tempSkyColor);
      }
      if (rainMat) {
        rainMat.opacity = 0.45 + flash * 0.35;
      }
    } else {
      this.nextLightningIn -= dt;
      if (this.nextLightningIn <= 0) {
        this.lightningElapsed = 0;
        this.nextLightningIn = 13 + Math.random() * 12;
        this.thunderPending = true;
        this.thunderDelay = 0.42 + Math.random() * 0.4;
      }
    }

    if (this.thunderPending) {
      this.thunderDelay -= dt;
      if (this.thunderDelay <= 0) {
        this.thunderPending = false;
        onThunder?.();
      }
    }
  }
}

function createNeonSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c0f18';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#ff2e63';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 112, 368);

    ctx.fillStyle = '#ff6b93';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const letters = ['D', 'E', 'T', 'E', 'C', 'T', 'I', 'V', 'E'];
    letters.forEach((ch, idx) => {
      ctx.fillText(ch, 64, 42 + idx * 37);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
