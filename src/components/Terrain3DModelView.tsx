import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Sun,
  Waves,
} from 'lucide-react';
import { TamilNaduRiverId, TamilNaduRiverProfile } from '../data/tamilNaduRivers';
import { AppLanguage } from '../types/disaster';
import { getRiverAlertTier } from '../utils/floodIntelligence';
import { StatusBadge } from './StatusBadge';

type CameraPresetId = 'overview' | 'shelter' | 'gauge' | 'boat';
type SceneMoodId = 'dusk' | 'daylight' | 'thermal';

interface CameraPreset {
  id: CameraPresetId;
  label: string;
  labelTa: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'overview',
    label: 'Basin Overview',
    labelTa: 'ஆற்றுப் படுகை',
    position: [15.5, 11.2, 16.5],
    target: [0, 1.1, 0],
  },
  {
    id: 'shelter',
    label: 'Food & Relief Shelter',
    labelTa: 'உணவு & நிவாரண முகாம்',
    position: [8.8, 5.2, 8.6],
    target: [4.8, 2.1, -1.2],
  },
  {
    id: 'gauge',
    label: 'River Gauge Tower',
    labelTa: 'நீர்மட்ட கோபுரம்',
    position: [4.2, 4.4, 7.2],
    target: [-0.8, 1.8, 2.2],
  },
  {
    id: 'boat',
    label: 'Rescue Boat',
    labelTa: 'மீட்புப் படகு',
    position: [4.8, 3.3, 6.2],
    target: [0.3, 0.9, 0.2],
  },
];

interface Terrain3DModelViewProps {
  tnRiver: TamilNaduRiverProfile;
  tnRiverProfiles?: TamilNaduRiverProfile[];
  onSelectTnRiver?: (riverId: TamilNaduRiverId) => void;
  onAdjustTnRiverLevel: (riverId: TamilNaduRiverId, nextLevelMeters: number) => void;
  villageName: string;
  shelterCapacityOpen?: number;
  language?: AppLanguage;
  heightClass?: string;
  compact?: boolean;
}

export const Terrain3DModelView: React.FC<Terrain3DModelViewProps> = ({
  tnRiver,
  tnRiverProfiles,
  onSelectTnRiver,
  onAdjustTnRiverLevel,
  villageName,
  shelterCapacityOpen = 240,
  language = 'en',
  heightClass = 'h-[430px] sm:h-[520px]',
  compact = false,
}) => {
  const isTa = language === 'ta';
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [sceneMood, setSceneMood] = useState<SceneMoodId>('dusk');
  const [controlsOpen, setControlsOpen] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  const tier = getRiverAlertTier(tnRiver.gauge);

  // Normalized 3D water elevation computed from active river gauge
  const waterWorldY = useMemo(() => {
    const base = tnRiver.gauge.warningLevelMeters - 1.2;
    const span = Math.max(1.5, tnRiver.gauge.dangerLevelMeters + 1.8 - base);
    const ratio = THREE.MathUtils.clamp(
      (tnRiver.gauge.currentLevelMeters - base) / span,
      0.08,
      1.15
    );
    // Maps smoothly from riverbed (-0.35) up toward bank crest (+1.45)
    return Number((-0.35 + ratio * 1.75).toFixed(3));
  }, [tnRiver.gauge]);

  // Mutable ref bridge so Three.js animation loop reads fresh props without recreating WebGLRenderer
  const liveSceneStateRef = useRef({
    waterWorldY,
    tier,
    sceneMood,
    nearbyVillages: tnRiver.nearbyVillages,
    presetTrigger: {
      active: false,
      pos: new THREE.Vector3(...CAMERA_PRESETS[0].position),
      target: new THREE.Vector3(...CAMERA_PRESETS[0].target),
    },
  });

  liveSceneStateRef.current.waterWorldY = waterWorldY;
  liveSceneStateRef.current.tier = tier;
  liveSceneStateRef.current.sceneMood = sceneMood;
  liveSceneStateRef.current.nearbyVillages = tnRiver.nearbyVillages;

  const triggerPreset = (preset: CameraPreset) => {
    setActivePreset(preset.id);
    liveSceneStateRef.current.presetTrigger = {
      active: true,
      pos: new THREE.Vector3(...preset.position),
      target: new THREE.Vector3(...preset.target),
    };
  };

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    let animId = 0;
    let timeoutId = 0;
    let disposed = false;

    const geometriesToDispose: THREE.BufferGeometry[] = [];
    const materialsToDispose: THREE.Material[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometriesToDispose.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materialsToDispose.push(m);
      return m;
    };

    try {
      const width = Math.max(300, mount.clientWidth || 800);
      const height = Math.max(260, mount.clientHeight || 460);

      // Probe hardware vs software WebGL before configuring renderer options
      const probeCanvas = document.createElement('canvas');
      const probeGl = (
        probeCanvas.getContext('webgl2') ||
        probeCanvas.getContext('webgl') ||
        probeCanvas.getContext('experimental-webgl')
      ) as WebGLRenderingContext | WebGL2RenderingContext | null;

      if (!probeGl) {
        setWebglError('WebGL is unavailable in this browser session.');
        return;
      }

      let isSoftwareGl = false;
      const debugExt = probeGl.getExtension('WEBGL_debug_renderer_info');
      if (debugExt) {
        const rendererStr = String(
          probeGl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || ''
        );
        isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
          rendererStr
        );
      }

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
      );
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      mount.innerHTML = '';
      mount.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setWebglError('3D WebGL context paused — reload view to restore.');
      };
      const handleContextRestored = () => {
        setWebglError(null);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener(
        'webglcontextrestored',
        handleContextRestored
      );

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#07111f');
      scene.fog = new THREE.Fog('#07111f', 26, 62);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envRT = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      roomEnv.dispose();
      pmrem.dispose();

      const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
      camera.position.set(...CAMERA_PRESETS[0].position);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...CAMERA_PRESETS[0].target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.maxPolarAngle = Math.PI * 0.46;
      controls.minDistance = 4.5;
      controls.maxDistance = 32;
      controls.update();

      controls.addEventListener('start', () => {
        liveSceneStateRef.current.presetTrigger.active = false;
      });

      // Lighting
      const hemiLight = new THREE.HemisphereLight('#7dd3fc', '#1e293b', 0.85);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight('#fef3c7', 2.0);
      keyLight.position.set(14, 18, 12);
      if (!isSoftwareGl) {
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(1024, 1024);
        keyLight.shadow.camera.near = 2;
        keyLight.shadow.camera.far = 48;
        const d = 14;
        keyLight.shadow.camera.left = -d;
        keyLight.shadow.camera.right = d;
        keyLight.shadow.camera.top = d;
        keyLight.shadow.camera.bottom = -d;
        keyLight.shadow.bias = -0.0005;
      }
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight('#38bdf8', 0.75);
      rimLight.position.set(-12, 8, -10);
      scene.add(rimLight);

      const shelterWarmLight = new THREE.PointLight('#fbbf24', 3.4, 9, 1.5);
      shelterWarmLight.position.set(4.8, 3.0, -1.2);
      scene.add(shelterWarmLight);

      // 1. Sculpted River Valley Terrain Base
      const terrainGeo = trackGeo(new THREE.PlaneGeometry(26, 22, 48, 42));
      terrainGeo.rotateX(-Math.PI / 2);
      const posAttr = terrainGeo.attributes.position;
      const colors: number[] = [];

      const getBankHeightAt = (x: number, z: number): number => {
        const riverCurveCenter = Math.sin(z * 0.22) * 1.4 - 1.2;
        const distFromChannel = Math.abs(x - riverCurveCenter);
        if (distFromChannel < 2.1) {
          return -0.75 + (distFromChannel / 2.1) * 0.35;
        }
        if (distFromChannel < 4.5) {
          const t = (distFromChannel - 2.1) / 2.4;
          return -0.4 + t * 1.3;
        }
        // Higher ground on East bank (shelter side) and gentle rise on West bank (villages)
        const base = x > 0 ? 1.05 : 0.78;
        return base + Math.sin(x * 0.35) * 0.08 + Math.cos(z * 0.3) * 0.06;
      };

      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vz = posAttr.getZ(i);
        const vy = getBankHeightAt(vx, vz);
        posAttr.setY(i, vy);

        const c = new THREE.Color();
        if (vy < -0.1) {
          c.set('#3f3428'); // wet silt riverbed
        } else if (vy < 0.75) {
          c.set('#3d5a3b'); // low bank grass
        } else {
          c.set('#2c4a34'); // higher agricultural bank
        }
        colors.push(c.r, c.g, c.b);
      }
      terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      terrainGeo.computeVertexNormals();

      const terrainMat = trackMat(
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.92,
          metalness: 0.04,
        })
      );
      const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
      terrainMesh.receiveShadow = !isSoftwareGl;
      scene.add(terrainMesh);

      // Subtle earth plinth skirt underneath terrain for clean 3D diorama cutaway look
      const plinthGeo = trackGeo(new THREE.BoxGeometry(26, 1.4, 22));
      const plinthMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#1e293b',
          roughness: 0.85,
          metalness: 0.12,
        })
      );
      const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
      plinthMesh.position.set(0, -1.45, 0);
      scene.add(plinthMesh);

      // Elevated Approach Road on East Bank leading to Food & Relief Shelter
      const roadGeo = trackGeo(new THREE.BoxGeometry(1.7, 0.12, 18));
      const roadMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#334155',
          roughness: 0.82,
          metalness: 0.08,
        })
      );
      const roadMesh = new THREE.Mesh(roadGeo, roadMat);
      roadMesh.position.set(8.6, 1.08, 0);
      roadMesh.receiveShadow = !isSoftwareGl;
      scene.add(roadMesh);

      // 2. Dynamic Flood Water Surface
      const waterGeo = trackGeo(new THREE.PlaneGeometry(25.8, 21.8, 36, 32));
      waterGeo.rotateX(-Math.PI / 2);
      const waterMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#0284c7',
          emissive: '#082f49',
          emissiveIntensity: 0.35,
          roughness: 0.25,
          metalness: 0.35,
          transparent: true,
          opacity: 0.86,
        })
      );
      const waterMesh = new THREE.Mesh(waterGeo, waterMat);
      waterMesh.position.set(0, waterWorldY, 0);
      scene.add(waterMesh);

      // 3. Elevated Concrete Food & Relief Shelter (10-part composite THREE.Group)
      const shelterGroup = new THREE.Group();
      const shelterGroundY = getBankHeightAt(4.8, -1.2);
      shelterGroup.position.set(4.8, shelterGroundY, -1.2);

      const concreteMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#cbd5e1',
          roughness: 0.78,
          metalness: 0.08,
        })
      );
      const darkSteelMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#334155',
          roughness: 0.42,
          metalness: 0.72,
        })
      );
      const roofBlueMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#0284c7',
          roughness: 0.38,
          metalness: 0.45,
        })
      );
      const wallLightMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#e2e8f0',
          roughness: 0.72,
          metalness: 0.05,
        })
      );
      const tankCyanMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#06b6d4',
          roughness: 0.32,
          metalness: 0.25,
        })
      );
      const orangeCrateMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#f97316',
          roughness: 0.55,
          metalness: 0.12,
        })
      );
      const warmGlowMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#fef08a',
          emissive: '#f59e0b',
          emissiveIntensity: 1.6,
          roughness: 0.3,
        })
      );

      // Part 1: Foundation plinth
      const foundation = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(4.4, 0.28, 3.2)),
        concreteMat
      );
      foundation.position.y = 0.1;
      foundation.castShadow = !isSoftwareGl;
      foundation.receiveShadow = !isSoftwareGl;
      shelterGroup.add(foundation);

      // Part 2: 8 reinforced concrete stilts lifting camp above flood crest
      const stiltGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 1.05, 10));
      const stiltCoords: [number, number][] = [
        [-1.85, -1.25],
        [-0.6, -1.25],
        [0.6, -1.25],
        [1.85, -1.25],
        [-1.85, 1.25],
        [-0.6, 1.25],
        [0.6, 1.25],
        [1.85, 1.25],
      ];
      stiltCoords.forEach(([sx, sz]) => {
        const stilt = new THREE.Mesh(stiltGeo, concreteMat);
        stilt.position.set(sx, 0.7, sz);
        stilt.castShadow = !isSoftwareGl;
        shelterGroup.add(stilt);
      });

      // Part 3: Elevated Deck Floor Slab
      const deckSlab = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(4.5, 0.22, 3.3)),
        concreteMat
      );
      deckSlab.position.y = 1.28;
      deckSlab.castShadow = !isSoftwareGl;
      deckSlab.receiveShadow = !isSoftwareGl;
      shelterGroup.add(deckSlab);

      // Part 4: Main Shelter Hall Enclosure + Community Kitchen Wing
      const hallBody = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(3.4, 1.45, 2.5)),
        wallLightMat
      );
      hallBody.position.set(-0.25, 2.1, 0);
      hallBody.castShadow = !isSoftwareGl;
      shelterGroup.add(hallBody);

      // Part 5: Pitched Corrugated Roof (2 angled slopes + ridge cap)
      const roofLeft = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(4.2, 0.12, 1.85)),
        roofBlueMat
      );
      roofLeft.position.set(-0.2, 3.02, -0.78);
      roofLeft.rotation.x = 0.26;
      roofLeft.castShadow = !isSoftwareGl;
      shelterGroup.add(roofLeft);

      const roofRight = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(4.2, 0.12, 1.85)),
        roofBlueMat
      );
      roofRight.position.set(-0.2, 3.02, 0.78);
      roofRight.rotation.x = -0.26;
      roofRight.castShadow = !isSoftwareGl;
      shelterGroup.add(roofRight);

      // Part 6: Access Ramp from approach road
      const ramp = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.1, 0.14, 1.0)),
        concreteMat
      );
      ramp.position.set(2.95, 0.7, 0.6);
      ramp.rotation.z = -0.52;
      ramp.castShadow = !isSoftwareGl;
      shelterGroup.add(ramp);

      // Part 7: Twin Drinking Water Tanks on Side Platform
      const tankGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.72, 14));
      [-0.65, 0.15].forEach((tz) => {
        const tank = new THREE.Mesh(tankGeo, tankCyanMat);
        tank.position.set(1.75, 1.75, tz);
        tank.castShadow = !isSoftwareGl;
        shelterGroup.add(tank);
      });

      // Part 8: Stacked Emergency Food & Ration Crates on Porch
      const crateGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.32, 0.42));
      [
        [1.55, 1.55, 0.95],
        [1.98, 1.55, 0.95],
        [1.76, 1.87, 0.95],
      ].forEach(([cx, cy, cz]) => {
        const crate = new THREE.Mesh(crateGeo, orangeCrateMat);
        crate.position.set(cx, cy, cz);
        crate.castShadow = !isSoftwareGl;
        shelterGroup.add(crate);
      });

      // Part 9: Solar Floodlight Mast + Beacon
      const solarMast = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 2.2, 8)),
        darkSteelMat
      );
      solarMast.position.set(-2.05, 2.45, 1.35);
      shelterGroup.add(solarMast);

      const solarPanel = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.55, 0.05, 0.38)),
        darkSteelMat
      );
      solarPanel.position.set(-2.05, 3.55, 1.35);
      solarPanel.rotation.x = 0.45;
      shelterGroup.add(solarPanel);

      const mastLamp = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.11, 10, 10)),
        warmGlowMat
      );
      mastLamp.position.set(-2.05, 3.35, 1.2);
      shelterGroup.add(mastLamp);

      // Part 10: Illuminated Porch Strips
      const windowStrip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.4, 0.28, 2.54)),
        warmGlowMat
      );
      windowStrip.position.set(-0.25, 2.15, 0);
      shelterGroup.add(windowStrip);

      scene.add(shelterGroup);

      // 4. River Gauge Sensor Tower (5-part composite THREE.Group)
      const gaugeGroup = new THREE.Group();
      gaugeGroup.position.set(-0.8, -0.55, 2.2);

      const pierMesh = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.32, 0.4, 1.2, 12)),
        concreteMat
      );
      pierMesh.position.y = 0.55;
      gaugeGroup.add(pierMesh);

      const gaugePole = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.07, 0.09, 2.9, 10)),
        darkSteelMat
      );
      gaugePole.position.y = 2.0;
      gaugeGroup.add(gaugePole);

      const gaugeScaleBand = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 1.1, 10)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: '#f8fafc',
            roughness: 0.4,
          })
        )
      );
      gaugeScaleBand.position.y = 1.65;
      gaugeGroup.add(gaugeScaleBand);

      const beaconMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#ef4444',
          emissive: '#ef4444',
          emissiveIntensity: 1.8,
          roughness: 0.25,
        })
      );
      const gaugeBeacon = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.18, 12, 12)),
        beaconMat
      );
      gaugeBeacon.position.y = 3.55;
      gaugeGroup.add(gaugeBeacon);

      const gaugeSolar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.6, 0.05, 0.42)),
        roofBlueMat
      );
      gaugeSolar.position.set(0.28, 3.1, 0);
      gaugeSolar.rotation.z = -0.4;
      gaugeGroup.add(gaugeSolar);

      scene.add(gaugeGroup);

      // 5. Inflatable Rescue Boat (6-part composite THREE.Group)
      const boatGroup = new THREE.Group();
      boatGroup.position.set(0.3, waterWorldY + 0.08, 0.2);
      boatGroup.rotation.y = 0.32;

      const boatOrangeMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#ea580c',
          roughness: 0.42,
          metalness: 0.15,
        })
      );
      const boatDeckMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#1e293b',
          roughness: 0.65,
          metalness: 0.25,
        })
      );

      const pontoonGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 1.45, 10));
      pontoonGeo.rotateX(Math.PI / 2);
      [-0.36, 0.36].forEach((bx) => {
        const pontoon = new THREE.Mesh(pontoonGeo, boatOrangeMat);
        pontoon.position.set(bx, 0.1, 0);
        boatGroup.add(pontoon);
      });

      const bowNose = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.32, 12)),
        boatOrangeMat
      );
      bowNose.position.set(0, 0.1, 0.72);
      boatGroup.add(bowNose);

      const boatDeck = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.68, 0.1, 1.42)),
        boatDeckMat
      );
      boatDeck.position.set(0, 0.06, 0);
      boatGroup.add(boatDeck);

      const motor = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.22, 0.38, 0.26)),
        darkSteelMat
      );
      motor.position.set(0, 0.16, -0.78);
      boatGroup.add(motor);

      const boatCargo = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.38, 0.26, 0.42)),
        tankCyanMat
      );
      boatCargo.position.set(0, 0.22, 0.15);
      boatGroup.add(boatCargo);

      scene.add(boatGroup);

      // 6. Nearby Rural Village Houses on West Bank (sync count & risk color)
      const housePositions: [number, number][] = [
        [-5.2, -5.8],
        [-6.1, -1.6],
        [-4.9, 2.1],
        [-7.2, 5.4],
        [-8.8, -3.4],
      ];
      const houseGroups: {
        group: THREE.Group;
        roofMat: THREE.MeshStandardMaterial;
        groundY: number;
      }[] = [];

      const wallMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#f1f5f9',
          roughness: 0.78,
          metalness: 0.04,
        })
      );

      housePositions.forEach(([hx, hz]) => {
        const hy = getBankHeightAt(hx, hz);
        const hg = new THREE.Group();
        hg.position.set(hx, hy, hz);

        const hPlinth = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.5, 0.22, 1.3)),
          concreteMat
        );
        hPlinth.position.y = 0.08;
        hg.add(hPlinth);

        const hBody = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.3, 0.85, 1.1)),
          wallMat
        );
        hBody.position.y = 0.6;
        hBody.castShadow = !isSoftwareGl;
        hg.add(hBody);

        const hRoofMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: '#b45309',
            roughness: 0.62,
            metalness: 0.12,
          })
        );
        const hRoof = new THREE.Mesh(
          trackGeo(new THREE.ConeGeometry(1.06, 0.6, 4)),
          hRoofMat
        );
        hRoof.position.y = 1.32;
        hRoof.rotation.y = Math.PI / 4;
        hRoof.castShadow = !isSoftwareGl;
        hg.add(hRoof);

        scene.add(hg);
        houseGroups.push({ group: hg, roofMat: hRoofMat, groundY: hy });
      });

      const handleResize = () => {
        if (!mount || !renderer) return;
        const w = Math.max(300, mount.clientWidth);
        const h = Math.max(260, mount.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      const resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(mount);

      let prevTime = performance.now();
      const clock = new THREE.Clock();

      const updateDynamicScene = (dt: number, elapsed: number) => {
        const state = liveSceneStateRef.current;

        // Smooth water level rise/fall
        waterMesh.position.y = THREE.MathUtils.damp(
          waterMesh.position.y,
          state.waterWorldY,
          5,
          dt
        );

        // Boat floats cleanly at active water elevation
        boatGroup.position.y =
          waterMesh.position.y + 0.08 + Math.sin(elapsed * 2.1) * 0.035;
        boatGroup.rotation.z = Math.sin(elapsed * 1.6) * 0.03;

        // Water & beacon colors respond to Danger / Warning / Normal or Thermal mood
        if (state.sceneMood === 'thermal') {
          scene.background = new THREE.Color('#090d16');
          if (scene.fog instanceof THREE.Fog) scene.fog.color.set('#090d16');
          waterMat.color.set(state.tier === 'Danger' ? '#dc2626' : '#f97316');
          waterMat.emissive.set(state.tier === 'Danger' ? '#7f1d1d' : '#7c2d12');
          waterMat.emissiveIntensity = 0.65;
          hemiLight.intensity = 0.55;
          keyLight.intensity = 1.1;
        } else if (state.sceneMood === 'daylight') {
          scene.background = new THREE.Color('#cfe4f7');
          if (scene.fog instanceof THREE.Fog) scene.fog.color.set('#cfe4f7');
          waterMat.color.set(
            state.tier === 'Danger'
              ? '#0369a1'
              : state.tier === 'Warning'
                ? '#0284c7'
                : '#0ea5e9'
          );
          waterMat.emissive.set('#082f49');
          waterMat.emissiveIntensity = 0.16;
          hemiLight.intensity = 1.25;
          keyLight.intensity = 2.4;
        } else {
          scene.background = new THREE.Color('#07111f');
          if (scene.fog instanceof THREE.Fog) scene.fog.color.set('#07111f');
          waterMat.color.set(
            state.tier === 'Danger'
              ? '#0284c7'
              : state.tier === 'Warning'
                ? '#0369a1'
                : '#0ea5e9'
          );
          waterMat.emissive.set('#082f49');
          waterMat.emissiveIntensity = 0.35;
          hemiLight.intensity = 0.85;
          keyLight.intensity = 2.0;
        }

        if (state.tier === 'Danger') {
          beaconMat.color.set('#ef4444');
          beaconMat.emissive.set('#ef4444');
        } else if (state.tier === 'Warning') {
          beaconMat.color.set('#f59e0b');
          beaconMat.emissive.set('#f59e0b');
        } else {
          beaconMat.color.set('#10b981');
          beaconMat.emissive.set('#10b981');
        }

        // Update village house roof color based on flood exposure
        houseGroups.forEach((hg, idx) => {
          const nv = state.nearbyVillages[idx];
          const floodedByWater = waterMesh.position.y > hg.groundY + 0.18;
          if (nv?.floodStatus === 'Inundated' || floodedByWater) {
            hg.roofMat.color.set('#dc2626');
          } else if (nv?.floodStatus === 'Cut Off') {
            hg.roofMat.color.set('#d97706');
          } else {
            hg.roofMat.color.set('#b45309');
          }
        });

        // Smooth camera preset damp
        if (state.presetTrigger.active && controls) {
          camera.position.lerp(state.presetTrigger.pos, 1 - Math.exp(-5 * dt));
          controls.target.lerp(state.presetTrigger.target, 1 - Math.exp(-5 * dt));
          if (
            camera.position.distanceTo(state.presetTrigger.pos) < 0.05 &&
            controls.target.distanceTo(state.presetTrigger.target) < 0.05
          ) {
            state.presetTrigger.active = false;
          }
        }
      };

      const afterDraw = (fn: () => void) => {
        if (!renderer) return;
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          if (!sync) {
            timeoutId = window.setTimeout(fn, 80);
            return;
          }
          gl.flush();
          const poll = () => {
            if (disposed) {
              gl.deleteSync(sync);
              return;
            }
            const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (status === gl.SIGNALED) {
              gl.deleteSync(sync);
              timeoutId = window.setTimeout(fn, 80);
            } else {
              timeoutId = window.setTimeout(poll, 16);
            }
          };
          timeoutId = window.setTimeout(poll, 80);
        } else {
          timeoutId = window.setTimeout(fn, 80);
        }
      };

      const tick = () => {
        if (disposed || !renderer || !controls) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
        prevTime = now;

        updateDynamicScene(dt, clock.getElapsedTime());
        controls.update();
        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          animId = requestAnimationFrame(tick);
        }
      };

      tick();

      return () => {
        disposed = true;
        cancelAnimationFrame(animId);
        clearTimeout(timeoutId);
        resizeObserver.disconnect();
        if (renderer) {
          renderer.domElement.removeEventListener(
            'webglcontextlost',
            handleContextLost
          );
          renderer.domElement.removeEventListener(
            'webglcontextrestored',
            handleContextRestored
          );
        }
        controls?.dispose();
        geometriesToDispose.forEach((g) => g.dispose());
        materialsToDispose.forEach((m) => m.dispose());
        envRT?.dispose();
        renderer?.dispose();
      };
    } catch {
      setWebglError('Unable to initialize 3D Basin WebGL viewer.');
      return () => {
        disposed = true;
        cancelAnimationFrame(animId);
        clearTimeout(timeoutId);
      };
    }
  }, []);

  const minSlider = Number((tnRiver.gauge.warningLevelMeters - 1.2).toFixed(2));
  const maxSlider = Number((tnRiver.gauge.dangerLevelMeters + 1.8).toFixed(2));

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden tp-card-3d">
      {/* Top 3D Bar */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Box className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {isTa
                ? `3D ஆற்றுப் படுகை & நிவாரண முகாம் மாதிரி — ${tnRiver.name}`
                : `3D River Basin, Flood Level & Food Shelter Model — ${tnRiver.name}`}
            </h2>
            <StatusBadge
              label={`${tnRiver.gauge.currentLevelMeters.toFixed(2)}m · ${tier}`}
              tone={
                tier === 'Danger'
                  ? 'Critical'
                  : tier === 'Warning'
                    ? 'High'
                    : 'Clear'
              }
            />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 truncate">
            {villageName} · {shelterCapacityOpen.toLocaleString()} elevated shelter beds open · Drag to orbit, scroll to zoom
          </p>
        </div>

        {/* River Selector inside 3D view */}
        {tnRiverProfiles && onSelectTnRiver && (
          <div className="flex flex-wrap items-center gap-1.5">
            {tnRiverProfiles.map((r) => {
              const active = r.id === tnRiver.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onSelectTnRiver(r.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'bg-cyan-600 border-cyan-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {r.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Interactive WebGL Canvas + Single Collapsible Bottom Dock */}
      <div className={`relative w-full ${heightClass} bg-slate-950 overflow-hidden`}>
        {webglError ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-slate-300">
            <Waves className="w-9 h-9 text-cyan-400 mb-2" />
            <p className="text-sm font-semibold">{webglError}</p>
            <p className="text-xs text-slate-400 mt-1">
              2D GIS mapping and river telemetry remain active across all views.
            </p>
          </div>
        ) : (
          <div ref={canvasMountRef} className="w-full h-full" />
        )}

        {/* Top-left compact telemetry tag (no blur over WebGL) */}
        <div className="pointer-events-none absolute top-3 left-3 px-3 py-1.5 rounded-md bg-slate-950/90 border border-slate-700 text-[11px] text-slate-200 font-mono-tabular">
          {tnRiver.name} · Level {tnRiver.gauge.currentLevelMeters.toFixed(2)}m / Danger{' '}
          {tnRiver.gauge.dangerLevelMeters.toFixed(2)}m ·{' '}
          {
            tnRiver.nearbyVillages.filter(
              (v) => v.floodStatus === 'Inundated' || v.floodStatus === 'Cut Off'
            ).length
          }{' '}
          villages at risk
        </div>

        {/* Single Collapsible Bottom Control Dock (no backdrop-blur over WebGL) */}
        <div className="absolute inset-x-3 bottom-3 flex flex-col items-stretch">
          <div className="flex justify-end mb-1.5">
            <button
              type="button"
              onClick={() => setControlsOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold bg-slate-900 border border-slate-700 text-slate-100 rounded-md hover:bg-slate-800 cursor-pointer"
            >
              {controlsOpen ? (
                <>
                  <ChevronDown className="w-3.5 h-3.5 text-cyan-400" />
                  {isTa ? 'கட்டுப்பாடுகளை மறை' : 'Hide 3D Controls'}
                </>
              ) : (
                <>
                  <ChevronUp className="w-3.5 h-3.5 text-cyan-400" />
                  {isTa ? 'கட்டுப்பாடுகளைக் காட்டு' : 'Show 3D Controls'}
                </>
              )}
            </button>
          </div>

          {controlsOpen && (
            <div className="bg-slate-950/95 border border-slate-700 rounded-lg p-3 space-y-2.5 text-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Camera Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 mr-1">
                    <Camera className="w-3.5 h-3.5 text-cyan-400" />
                    {compact ? 'Cam:' : 'Camera:'}
                  </span>
                  {CAMERA_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => triggerPreset(preset)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded border cursor-pointer transition-colors ${
                        activePreset === preset.id
                          ? 'bg-cyan-600 border-cyan-500 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {isTa ? preset.labelTa : preset.label}
                    </button>
                  ))}
                </div>

                {/* 3D Atmosphere Mode */}
                <div className="flex flex-wrap items-center gap-1">
                  <Sun className="w-3.5 h-3.5 text-amber-400 mr-1" />
                  {(
                    [
                      { id: 'dusk', label: 'Monsoon Dusk' },
                      { id: 'daylight', label: 'Daylight' },
                      { id: 'thermal', label: 'Thermal Risk' },
                    ] as Array<{ id: SceneMoodId; label: string }>
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setSceneMood(mode.id)}
                      className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer transition-colors ${
                        sceneMood === mode.id
                          ? 'bg-slate-100 border-white text-slate-950'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Real-Time Flood Level Slider synced with Basin Telemetry */}
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-800">
                <label
                  htmlFor={`3d-level-${tnRiver.id}`}
                  className="text-[11px] font-medium text-slate-300 whitespace-nowrap"
                >
                  {isTa ? 'நீர்மட்ட உயர்வு (Demo):' : '3D Flood Level (Demo):'}
                </label>
                <input
                  id={`3d-level-${tnRiver.id}`}
                  type="range"
                  min={minSlider}
                  max={maxSlider}
                  step={0.05}
                  value={tnRiver.gauge.currentLevelMeters}
                  onChange={(e) =>
                    onAdjustTnRiverLevel(tnRiver.id, Number(e.target.value))
                  }
                  className="flex-1 min-w-[140px] accent-cyan-400 cursor-pointer"
                />
                <span className="text-xs font-bold font-mono-tabular text-cyan-300 whitespace-nowrap">
                  {tnRiver.gauge.currentLevelMeters.toFixed(2)} m
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onAdjustTnRiverLevel(
                        tnRiver.id,
                        tnRiver.gauge.currentLevelMeters + 0.35
                      )
                    }
                    className="px-2 py-1 text-[11px] font-medium bg-red-600 hover:bg-red-700 text-white rounded cursor-pointer"
                  >
                    +0.35m Surge
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onAdjustTnRiverLevel(
                        tnRiver.id,
                        tnRiver.gauge.baselineLevelMeters
                      )
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
