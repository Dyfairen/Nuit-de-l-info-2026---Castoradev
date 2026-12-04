import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { CasinoGameId } from "../../data/types";

export interface CasinoScene3DProps {
  focusedGame: CasinoGameId | null;
  onSelectGame: (game: CasinoGameId) => void;
  onNearGameChange?: (game: CasinoGameId | null) => void;
  /** Commandes impératives depuis le HUD (ex. téléportation vers une zone ou vue salle). */
  teleportRequest?: { target: CasinoGameId | "overview"; seq: number } | null;
  /** Déclenche une animation 3D sur les rouleaux ou la roue pendant un tirage. */
  spinningGame?: CasinoGameId | null;
}

interface ZoneConfig {
  id: CasinoGameId;
  label: string;
  subtitle: string;
  position: THREE.Vector3;
  standPosition: THREE.Vector3;
  standYaw: number;
  cameraFocusPos: THREE.Vector3;
  cameraFocusLookAt: THREE.Vector3;
  accentHex: string;
}

const ZONES: Record<CasinoGameId, ZoneConfig> = {
  slot: {
    id: "slot",
    label: "Machine à sous",
    subtitle: "Unique : Jackpot Doré",
    position: new THREE.Vector3(-5.8, 0, -1.6),
    standPosition: new THREE.Vector3(-3.3, 1.68, -0.4),
    standYaw: 1.12,
    cameraFocusPos: new THREE.Vector3(-3.65, 1.65, -0.65),
    cameraFocusLookAt: new THREE.Vector3(-5.8, 1.55, -1.6),
    accentHex: "#f59e0b",
  },
  blackjack: {
    id: "blackjack",
    label: "Table de Blackjack",
    subtitle: "Unique : As de l'Ombre",
    position: new THREE.Vector3(0, 0, -5.4),
    standPosition: new THREE.Vector3(0, 1.68, -2.2),
    standYaw: 0,
    cameraFocusPos: new THREE.Vector3(0, 1.95, -2.55),
    cameraFocusLookAt: new THREE.Vector3(0, 0.92, -5.2),
    accentHex: "#34d399",
  },
  roulette: {
    id: "roulette",
    label: "Roulette Américaine (00)",
    subtitle: "Unique : Double Zéro",
    position: new THREE.Vector3(5.8, 0, -1.6),
    standPosition: new THREE.Vector3(3.3, 1.68, -0.4),
    standYaw: -1.12,
    cameraFocusPos: new THREE.Vector3(3.55, 2.05, -0.55),
    cameraFocusLookAt: new THREE.Vector3(5.8, 0.95, -1.6),
    accentHex: "#f87171",
  },
};

const OVERVIEW_POS = new THREE.Vector3(0, 1.68, 6.2);
const OVERVIEW_YAW = 0;
const OVERVIEW_PITCH = -0.05;

function createCarpetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Fond velours bordeaux profond
  ctx.fillStyle = "#3a0b16";
  ctx.fillRect(0, 0, 512, 512);

  // Motifs losanges Art Déco dorés & émeraude
  ctx.strokeStyle = "rgba(245, 185, 66, 0.28)";
  ctx.lineWidth = 3;
  const step = 64;
  for (let y = 0; y <= 512; y += step) {
    for (let x = 0; x <= 512; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y - 24);
      ctx.lineTo(x + 24, y);
      ctx.lineTo(x, y + 24);
      ctx.lineTo(x - 24, y);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = "rgba(16, 85, 62, 0.25)";
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNeonSignTexture(title: string, subtitle: string, borderHex: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 224;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#090d1a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Bordure néon lumineuse
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 10;
  ctx.shadowColor = borderHex;
  ctx.shadowBlur = 20;
  ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

  ctx.shadowBlur = 14;
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 44px Montserrat, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(title, canvas.width / 2, 98);

  ctx.shadowBlur = 0;
  ctx.fillStyle = "#fde68a";
  ctx.font = "600 26px Montserrat, system-ui, sans-serif";
  ctx.fillText(subtitle, canvas.width / 2, 158);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSlotReelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#fffbeb";
  ctx.fillRect(0, 0, 256, 512);

  const symbols = ["777", "👑", "💎", "⚛️", "🚀", "★"];
  const colors = ["#dc2626", "#d97706", "#0284c7", "#7c3aed", "#059669", "#b45309"];
  const cellH = 512 / symbols.length;

  symbols.forEach((sym, i) => {
    const y = i * cellH;
    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 4;
    ctx.strokeRect(8, y + 4, 240, cellH - 8);
    ctx.fillStyle = colors[i];
    ctx.font = "900 48px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(sym, 128, y + cellH / 2);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBlackjackFeltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#064e3b";
  ctx.fillRect(0, 0, 1024, 512);

  ctx.strokeStyle = "rgba(251, 191, 36, 0.7)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(512, 40, 390, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.fillStyle = "rgba(254, 243, 199, 0.85)";
  ctx.font = "800 36px Montserrat, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("BLACKJACK · LE CROUPIER S'ARRÊTE À 17", 512, 235);

  ctx.font = "700 24px Montserrat, sans-serif";
  ctx.fillStyle = "#fcd34d";
  ctx.fillText("MISE EN CARTES", 512, 290);

  // 3 cercles de mise
  [-210, 0, 210].forEach((dx) => {
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(512 + dx, 375, 42, 0, Math.PI * 2);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRouletteWheelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const cx = 256;
  const cy = 256;
  const pockets = 38;
  const slice = (Math.PI * 2) / pockets;

  for (let i = 0; i < pockets; i++) {
    const start = i * slice;
    const end = start + slice;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 240, start, end);
    ctx.closePath();
    if (i === 0 || i === 19) ctx.fillStyle = "#059669";
    else ctx.fillStyle = i % 2 === 0 ? "#b91c1c" : "#111827";
    ctx.fill();
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, 130, 0, Math.PI * 2);
  ctx.fillStyle = "#78350f";
  ctx.fill();
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 8;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRouletteTableFeltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#065f46";
  ctx.fillRect(0, 0, 1024, 512);

  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 5;
  ctx.strokeRect(24, 24, 976, 464);

  // Cases 0 et 00
  ctx.fillStyle = "#047857";
  ctx.fillRect(44, 44, 96, 204);
  ctx.fillRect(44, 260, 96, 204);
  ctx.strokeRect(44, 44, 96, 204);
  ctx.strokeRect(44, 260, 96, 204);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 42px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("0", 92, 146);
  ctx.fillText("00", 92, 362);

  // Grille 12 x 3
  const cellW = 70;
  const cellH = 110;
  for (let col = 0; col < 12; col++) {
    for (let row = 0; row < 3; row++) {
      const num = col * 3 + (3 - row);
      const x = 148 + col * cellW;
      const y = 44 + row * cellH;
      const isRed = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36].includes(num);
      ctx.fillStyle = isRed ? "#991b1b" : "#111827";
      ctx.fillRect(x, y, cellW, cellH);
      ctx.strokeRect(x, y, cellW, cellH);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 24px sans-serif";
      ctx.fillText(String(num), x + cellW / 2, y + cellH / 2);
    }
  }

  // Bandeau chances simples
  ctx.fillStyle = "#022c22";
  ctx.fillRect(148, 386, 840, 78);
  ctx.strokeRect(148, 386, 840, 78);
  ctx.fillStyle = "#fde68a";
  ctx.font = "700 24px Montserrat, sans-serif";
  ctx.fillText("ROUGE   ·   NOIR   ·   PAIR   ·   IMPAIR   ·   0 / 00", 568, 425);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function tagInteractive(obj: THREE.Object3D, gameId: CasinoGameId): void {
  obj.traverse((child) => {
    child.userData.gameId = gameId;
  });
}

export default function CasinoScene3D({
  focusedGame,
  onSelectGame,
  onNearGameChange,
  teleportRequest,
  spinningGame,
}: CasinoScene3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  const callbacksRef = useRef({ onSelectGame, onNearGameChange });
  const focusedGameRef = useRef<CasinoGameId | null>(focusedGame);
  const spinningGameRef = useRef<CasinoGameId | null>(spinningGame ?? null);

  useEffect(() => {
    callbacksRef.current = { onSelectGame, onNearGameChange };
  }, [onSelectGame, onNearGameChange]);

  useEffect(() => {
    focusedGameRef.current = focusedGame;
  }, [focusedGame]);

  useEffect(() => {
    spinningGameRef.current = spinningGame ?? null;
  }, [spinningGame]);

  const cameraRigRef = useRef<{
    pos: THREE.Vector3;
    yaw: number;
    pitch: number;
    autoMoveTarget: THREE.Vector3 | null;
    autoYawTarget: number | null;
  }>({
    pos: OVERVIEW_POS.clone(),
    yaw: OVERVIEW_YAW,
    pitch: OVERVIEW_PITCH,
    autoMoveTarget: null,
    autoYawTarget: null,
  });

  // Téléportation demandée par le HUD
  useEffect(() => {
    if (!teleportRequest) return;
    const rig = cameraRigRef.current;
    if (teleportRequest.target === "overview") {
      rig.autoMoveTarget = OVERVIEW_POS.clone();
      rig.autoYawTarget = OVERVIEW_YAW;
      rig.pitch = OVERVIEW_PITCH;
      return;
    }
    const zone = ZONES[teleportRequest.target];
    rig.autoMoveTarget = zone.standPosition.clone();
    rig.autoYawTarget = zone.standYaw;
    rig.pitch = -0.1;
  }, [teleportRequest]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const interactiveTargets: THREE.Object3D[] = [];
    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#070913");
    scene.fog = new THREE.FogExp2("#070913", 0.036);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    const camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 60);
    camera.rotation.order = "YXZ";

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.domElement.tabIndex = -1;
    container.appendChild(renderer.domElement);

    // ——— Éclairage luxueux & tamisé ———
    const ambient = new THREE.AmbientLight("#b9c6e8", 0.48);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight("#ffe8b3", "#1a0912", 0.55);
    scene.add(hemi);

    const chandelierLight = new THREE.PointLight("#ffcf70", 38, 22, 1.6);
    chandelierLight.position.set(0, 5.1, 0);
    chandelierLight.castShadow = true;
    scene.add(chandelierLight);

    // Spotlights sur les 3 zones de jeu
    (Object.values(ZONES) as ZoneConfig[]).forEach((z) => {
      const spot = new THREE.SpotLight(z.accentHex, 42, 16, Math.PI / 4, 0.55, 1.4);
      spot.position.set(z.position.x, 5.2, z.position.z + 0.8);
      spot.target.position.copy(z.position);
      scene.add(spot);
      scene.add(spot.target);
    });

    // ——— Sol en tapis de casino ———
    const carpetTex = track(createCarpetTexture());
    const floorGeo = track(new THREE.PlaneGeometry(24, 24));
    const floorMat = track(
      new THREE.MeshStandardMaterial({
        map: carpetTex,
        roughness: 0.88,
        metalness: 0.08,
      })
    );
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    floorMesh.userData.walkableFloor = true;
    scene.add(floorMesh);
    interactiveTargets.push(floorMesh);

    // ——— Murs & Colonnes Art Déco ———
    const wallMat = track(
      new THREE.MeshStandardMaterial({
        color: "#111629",
        roughness: 0.65,
        metalness: 0.25,
      })
    );
    const goldMat = track(
      new THREE.MeshStandardMaterial({
        color: "#f5b841",
        roughness: 0.28,
        metalness: 0.88,
        emissive: "#78350f",
        emissiveIntensity: 0.25,
      })
    );
    const neonGoldMat = track(
      new THREE.MeshStandardMaterial({
        color: "#fde68a",
        emissive: "#f59e0b",
        emissiveIntensity: 1.5,
      })
    );

    const wallSpecs = [
      { pos: [0, 3.2, -10.5] as const, size: [24, 6.4, 0.4] as const },
      { pos: [0, 3.2, 10.5] as const, size: [24, 6.4, 0.4] as const },
      { pos: [-11.5, 3.2, 0] as const, size: [0.4, 6.4, 21.5] as const },
      { pos: [11.5, 3.2, 0] as const, size: [0.4, 6.4, 21.5] as const },
    ];
    wallSpecs.forEach((w) => {
      const geo = track(new THREE.BoxGeometry(w.size[0], w.size[1], w.size[2]));
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.position.set(w.pos[0], w.pos[1], w.pos[2]);
      scene.add(mesh);
    });

    // Plafond & Lustre central
    const ceilingGeo = track(new THREE.PlaneGeometry(24, 24));
    const ceilingMat = track(new THREE.MeshStandardMaterial({ color: "#090c18", roughness: 0.9 }));
    const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceiling.position.y = 6.3;
    ceiling.rotation.x = Math.PI / 2;
    scene.add(ceiling);

    // Corniches néon dorées
    const trimBack = new THREE.Mesh(track(new THREE.BoxGeometry(22.4, 0.1, 0.12)), neonGoldMat);
    trimBack.position.set(0, 5.6, -10.25);
    scene.add(trimBack);

    const chandelierGroup = new THREE.Group();
    chandelierGroup.position.set(0, 5.2, 0);
    const ring1 = new THREE.Mesh(track(new THREE.TorusGeometry(1.5, 0.06, 12, 48)), goldMat);
    ring1.rotation.x = Math.PI / 2;
    const ring2 = new THREE.Mesh(track(new THREE.TorusGeometry(0.9, 0.05, 12, 36)), neonGoldMat);
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = -0.35;
    chandelierGroup.add(ring1, ring2);
    scene.add(chandelierGroup);

    // Colonnes latérales
    const colGeo = track(new THREE.CylinderGeometry(0.32, 0.38, 6.2, 16));
    [
      [-9.8, 3.1, -8.5],
      [9.8, 3.1, -8.5],
      [-9.8, 3.1, 4.5],
      [9.8, 3.1, 4.5],
    ].forEach(([x, y, z]) => {
      const col = new THREE.Mesh(colGeo, wallMat);
      col.position.set(x, y, z);
      const band = new THREE.Mesh(track(new THREE.TorusGeometry(0.36, 0.04, 8, 24)), neonGoldMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(x, 4.6, z);
      scene.add(col, band);
    });

    // ——— Particules dorées flottantes ———
    const particleCount = 120;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 1] = 0.6 + Math.random() * 4.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 16;
    }
    const particleGeo = track(new THREE.BufferGeometry());
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particleMat = track(
      new THREE.PointsMaterial({ color: "#fde68a", size: 0.06, transparent: true, opacity: 0.55 })
    );
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // ——— ZONE 1 : MACHINE À SOUS ———
    const slotGroup = new THREE.Group();
    slotGroup.position.copy(ZONES.slot.position);
    slotGroup.rotation.y = 0.65;

    const crimsonMetal = track(new THREE.MeshStandardMaterial({ color: "#7f1d1d", roughness: 0.35, metalness: 0.55 }));
    const darkMetal = track(new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.4, metalness: 0.7 }));
    const pedestal = new THREE.Mesh(track(new THREE.BoxGeometry(1.7, 0.9, 1.3)), darkMetal);
    pedestal.position.y = 0.45;
    pedestal.castShadow = true;

    const body = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 1.5, 1.05)), crimsonMetal);
    body.position.y = 1.65;
    body.castShadow = true;

    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(1.58, 0.9, 1.1)), goldMat);
    frame.position.set(0, 1.72, 0.02);

    const screenBack = new THREE.Mesh(track(new THREE.BoxGeometry(1.24, 0.64, 0.1)), darkMetal);
    screenBack.position.set(0, 1.72, 0.54);

    // 3 rouleaux cylindriques animés
    const reelTex = track(createSlotReelTexture());
    const reelMat = track(new THREE.MeshStandardMaterial({ map: reelTex, roughness: 0.3 }));
    const reelGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 24));
    const reels: THREE.Mesh[] = [];
    [-0.36, 0, 0.36].forEach((rx) => {
      const reel = new THREE.Mesh(reelGeo, reelMat);
      reel.rotation.z = Math.PI / 2;
      reel.position.set(rx, 1.72, 0.58);
      slotGroup.add(reel);
      reels.push(reel);
    });

    // Levier chromé
    const leverGroup = new THREE.Group();
    leverGroup.position.set(0.84, 1.58, 0.1);
    const leverShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.035, 0.75, 12)), goldMat);
    leverShaft.position.y = 0.36;
    const leverKnob = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 16, 16)), crimsonMetal);
    leverKnob.position.y = 0.74;
    leverGroup.add(leverShaft, leverKnob);
    slotGroup.add(leverGroup);

    // Couronne lumineuse au sommet
    const crown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.45, 0.38, 16)), neonGoldMat);
    crown.position.y = 2.6;

    // Panneau néon Machine à sous
    const slotSignTex = track(createNeonSignTexture("MACHINE À SOUS", "4 Uniques Légendaires · Mises en coins", "#f59e0b"));
    const slotSignMat = track(new THREE.MeshBasicMaterial({ map: slotSignTex }));
    const slotSign = new THREE.Mesh(track(new THREE.PlaneGeometry(2.6, 0.76)), slotSignMat);
    slotSign.position.set(0, 3.45, 0);

    slotGroup.add(pedestal, body, frame, screenBack, crown, slotSign);
    tagInteractive(slotGroup, "slot");
    scene.add(slotGroup);
    interactiveTargets.push(slotGroup);

    // ——— ZONE 2 : TABLE DE BLACKJACK ———
    const bjGroup = new THREE.Group();
    bjGroup.position.copy(ZONES.blackjack.position);

    const woodMat = track(new THREE.MeshStandardMaterial({ color: "#451a03", roughness: 0.45, metalness: 0.2 }));
    const bjBase = new THREE.Mesh(track(new THREE.CylinderGeometry(1.15, 1.3, 0.85, 24)), woodMat);
    bjBase.position.y = 0.425;
    bjBase.castShadow = true;

    const bjRim = new THREE.Mesh(track(new THREE.CylinderGeometry(2.05, 2.05, 0.18, 32)), woodMat);
    bjRim.position.y = 0.92;
    bjRim.castShadow = true;

    const bjFeltTex = track(createBlackjackFeltTexture());
    const bjFeltMat = track(new THREE.MeshStandardMaterial({ map: bjFeltTex, roughness: 0.85 }));
    const bjFelt = new THREE.Mesh(track(new THREE.CylinderGeometry(1.88, 1.88, 0.04, 32)), bjFeltMat);
    bjFelt.position.y = 1.01;

    // Sabot de cartes & tas sur la table
    const shoe = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.18, 0.45)), darkMetal);
    shoe.position.set(0.95, 1.12, -0.35);
    shoe.rotation.y = -0.35;

    const deckMat = track(new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.5 }));
    const cardStack = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.08, 0.22)), deckMat);
    cardStack.position.set(-0.2, 1.07, -0.2);

    // Tabourets velours
    [-1.4, 0, 1.4].forEach((sx, idx) => {
      const stool = new THREE.Group();
      const sz = idx === 1 ? 1.85 : 1.45;
      stool.position.set(sx, 0, sz);
      const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.08, 0.65, 12)), goldMat);
      leg.position.y = 0.325;
      const seat = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.26, 0.12, 20)), crimsonMetal);
      seat.position.y = 0.68;
      stool.add(leg, seat);
      bjGroup.add(stool);
    });

    const bjSignTex = track(createNeonSignTexture("BLACKJACK 21", "4 Uniques Légendaires · Croupier à 17", "#34d399"));
    const bjSignMat = track(new THREE.MeshBasicMaterial({ map: bjSignTex }));
    const bjSign = new THREE.Mesh(track(new THREE.PlaneGeometry(3.0, 0.86)), bjSignMat);
    bjSign.position.set(0, 3.35, -0.2);

    bjGroup.add(bjBase, bjRim, bjFelt, shoe, cardStack, bjSign);
    tagInteractive(bjGroup, "blackjack");
    scene.add(bjGroup);
    interactiveTargets.push(bjGroup);

    // ——— ZONE 3 : ROULETTE AMÉRICAINE (00) ———
    const roulGroup = new THREE.Group();
    roulGroup.position.copy(ZONES.roulette.position);
    roulGroup.rotation.y = -0.65;

    const roulTableBase = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.86, 1.65)), woodMat);
    roulTableBase.position.y = 0.43;
    roulTableBase.castShadow = true;

    const roulFeltTex = track(createRouletteTableFeltTexture());
    const roulFeltMat = track(new THREE.MeshStandardMaterial({ map: roulFeltTex, roughness: 0.85 }));
    const roulFelt = new THREE.Mesh(track(new THREE.BoxGeometry(2.15, 0.05, 1.38)), roulFeltMat);
    roulFelt.position.set(0.45, 0.89, 0);

    // Cuve de la roulette américaine
    const bowlOuter = new THREE.Mesh(track(new THREE.CylinderGeometry(0.72, 0.78, 0.24, 32)), woodMat);
    bowlOuter.position.set(-0.98, 0.96, 0);

    const wheelTex = track(createRouletteWheelTexture());
    const wheelMat = track(new THREE.MeshStandardMaterial({ map: wheelTex, roughness: 0.35, metalness: 0.2 }));
    const rouletteRotor = new THREE.Mesh(track(new THREE.CylinderGeometry(0.58, 0.58, 0.06, 36)), wheelMat);
    rouletteRotor.position.set(-0.98, 1.07, 0);

    const turret = new THREE.Mesh(track(new THREE.ConeGeometry(0.14, 0.24, 16)), goldMat);
    turret.position.set(-0.98, 1.2, 0);

    const ivoryBall = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.045, 14, 14)),
      track(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.15 }))
    );
    ivoryBall.position.set(-0.98, 1.12, 0.46);

    const roulSignTex = track(createNeonSignTexture("ROULETTE AMÉRICAINE 00", "4 Uniques Légendaires · 38 numéros", "#f87171"));
    const roulSignMat = track(new THREE.MeshBasicMaterial({ map: roulSignTex }));
    const roulSign = new THREE.Mesh(track(new THREE.PlaneGeometry(3.0, 0.86)), roulSignMat);
    roulSign.position.set(0, 3.35, 0);

    roulGroup.add(roulTableBase, roulFelt, bowlOuter, rouletteRotor, turret, ivoryBall, roulSign);
    tagInteractive(roulGroup, "roulette");
    scene.add(roulGroup);
    interactiveTargets.push(roulGroup);

    // ——— Points d'intérêt Street View au sol ———
    const waypointMeshes: Array<{ mesh: THREE.Mesh; pos: THREE.Vector3; gameId?: CasinoGameId; yaw?: number }> = [];
    const waypointGeo = track(new THREE.RingGeometry(0.32, 0.48, 32));
    const waypointSpecs: Array<{ pos: THREE.Vector3; color: string; gameId?: CasinoGameId; yaw?: number }> = [
      { pos: new THREE.Vector3(0, 0.02, 2.5), color: "#38bdf8" },
      { pos: new THREE.Vector3(-3.3, 0.02, -0.4), color: "#f59e0b", gameId: "slot", yaw: ZONES.slot.standYaw },
      { pos: new THREE.Vector3(0, 0.02, -2.2), color: "#34d399", gameId: "blackjack", yaw: ZONES.blackjack.standYaw },
      { pos: new THREE.Vector3(3.3, 0.02, -0.4), color: "#f87171", gameId: "roulette", yaw: ZONES.roulette.standYaw },
    ];
    waypointSpecs.forEach((wp) => {
      const mat = track(
        new THREE.MeshBasicMaterial({ color: wp.color, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
      );
      const ring = new THREE.Mesh(waypointGeo, mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(wp.pos);
      ring.userData.waypoint = wp;
      scene.add(ring);
      interactiveTargets.push(ring);
      waypointMeshes.push({ mesh: ring, pos: wp.pos, gameId: wp.gameId, yaw: wp.yaw });
    });

    // ——— Entrées Clavier (ZQSD / WASD / Flèches / E) & Souris (Drag look + Raycast click) ———
    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      const k = e.key.toLowerCase();
      keys.add(k);

      if ((k === "e" || k === "enter") && !focusedGameRef.current) {
        const rig = cameraRigRef.current;
        for (const z of Object.values(ZONES)) {
          if (rig.pos.distanceTo(z.position) < 4.2) {
            callbacksRef.current.onSelectGame(z.id);
            break;
          }
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    let isDragging = false;
    let dragDistance = 0;
    let lastX = 0;
    let lastY = 0;
    const pointerNdc = new THREE.Vector2();
    const raycaster = new THREE.Raycaster();

    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragDistance = 0;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointerNdc(e.clientX, e.clientY);

      if (isDragging && !focusedGameRef.current) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        dragDistance += Math.abs(dx) + Math.abs(dy);
        lastX = e.clientX;
        lastY = e.clientY;

        const rig = cameraRigRef.current;
        rig.autoYawTarget = null;
        rig.yaw += dx * 0.0042;
        rig.pitch = THREE.MathUtils.clamp(rig.pitch + dy * 0.0032, -0.55, 0.55);
        return;
      }

      if (focusedGameRef.current) {
        setHoveredLabel(null);
        renderer.domElement.style.cursor = "default";
        return;
      }

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactiveTargets, true);
      let foundLabel: string | null = null;
      for (const hit of hits) {
        const gId = hit.object.userData.gameId as CasinoGameId | undefined;
        if (gId) {
          foundLabel = `${ZONES[gId].label} — Cliquer pour jouer`;
          break;
        }
        if (hit.object.userData.waypoint) {
          const wp = hit.object.userData.waypoint as { gameId?: CasinoGameId };
          foundLabel = wp.gameId ? `Avancer vers ${ZONES[wp.gameId].label}` : "Avancer au centre de la salle";
          break;
        }
      }
      setHoveredLabel(foundLabel);
      renderer.domElement.style.cursor = foundLabel ? "pointer" : "grab";
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasClick = isDragging && dragDistance < 8;
      isDragging = false;
      if (!wasClick || focusedGameRef.current) return;

      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactiveTargets, true);
      for (const hit of hits) {
        const gId = hit.object.userData.gameId as CasinoGameId | undefined;
        if (gId) {
          callbacksRef.current.onSelectGame(gId);
          return;
        }
        if (hit.object.userData.waypoint) {
          const wp = hit.object.userData.waypoint as { pos: THREE.Vector3; yaw?: number };
          cameraRigRef.current.autoMoveTarget = new THREE.Vector3(wp.pos.x, 1.68, wp.pos.z);
          if (typeof wp.yaw === "number") cameraRigRef.current.autoYawTarget = wp.yaw;
          return;
        }
        if (hit.object.userData.walkableFloor) {
          const targetX = THREE.MathUtils.clamp(hit.point.x, -9.2, 9.2);
          const targetZ = THREE.MathUtils.clamp(hit.point.z, -8.2, 8.8);
          cameraRigRef.current.autoMoveTarget = new THREE.Vector3(targetX, 1.68, targetZ);
          return;
        }
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 320);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    // ——— Boucle d'animation (sobre : pause en arrière-plan, raycast ciblé et throttling sous modale) ———
    const clock = new THREE.Clock();
    const forwardVec = new THREE.Vector3();
    const rightVec = new THREE.Vector3();
    const lookMatrix = new THREE.Matrix4();
    const targetQuat = new THREE.Quaternion();
    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lastNearGame: CasinoGameId | null = null;
    let rafId = 0;
    let lastFocusedIdleRenderAt = 0;

    const animate = () => {
      if (document.visibilityState === "hidden") {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const rig = cameraRigRef.current;
      const activeFocus = focusedGameRef.current;
      const activeSpin = spinningGameRef.current;
      const reduceMotion = reducedMotionQuery.matches;

      // Lorsque l'utilisateur joue dans une modale 2D sans spin 3D et que la caméra est posée,
      // on réduit la cadence WebGL à ~15 FPS (économie GPU/batterie ~75 %).
      if (activeFocus && !activeSpin) {
        const zone = ZONES[activeFocus];
        const settled = camera.position.distanceToSquared(zone.cameraFocusPos) < 0.0004;
        if (settled && elapsed - lastFocusedIdleRenderAt < 1 / 15) {
          return;
        }
        lastFocusedIdleRenderAt = elapsed;
      }

      // Animations d'ambiance (désactivées si prefers-reduced-motion: reduce)
      if (!reduceMotion) {
        chandelierGroup.rotation.y = elapsed * 0.15;
        particles.rotation.y = elapsed * 0.03;
      }

      // Rouleaux machine à sous + levier
      if (activeSpin === "slot") {
        reels[0].rotation.x += dt * 16;
        reels[1].rotation.x += dt * 20;
        reels[2].rotation.x += dt * 24;
        leverGroup.rotation.x = THREE.MathUtils.lerp(leverGroup.rotation.x, 0.75, 0.18);
      } else if (!reduceMotion) {
        reels.forEach((r, idx) => {
          r.rotation.x += dt * (0.25 + idx * 0.08);
        });
        leverGroup.rotation.x = THREE.MathUtils.lerp(leverGroup.rotation.x, 0, 0.1);
      }

      // Cylindre & bille de roulette
      if (activeSpin === "roulette" || !reduceMotion) {
        const roulSpeed = activeSpin === "roulette" ? 7.5 : 0.75;
        rouletteRotor.rotation.y += dt * roulSpeed;
        const ballAngle = -elapsed * (activeSpin === "roulette" ? 9.5 : 1.1);
        const ballRadius = activeSpin === "roulette" ? 0.49 : 0.44;
        ivoryBall.position.set(
          -0.98 + Math.cos(ballAngle) * ballRadius,
          1.12,
          Math.sin(ballAngle) * ballRadius
        );
      }

      // Pulsation des marqueurs au sol
      if (!reduceMotion) {
        waypointMeshes.forEach((wp, i) => {
          const s = 1 + Math.sin(elapsed * 2.8 + i) * 0.08;
          wp.mesh.scale.set(s, s, 1);
        });
      }

      if (activeFocus) {
        // Zoom cinématique fluide sur la table/machine sélectionnée
        const zone = ZONES[activeFocus];
        camera.position.lerp(zone.cameraFocusPos, reduceMotion ? 1 : 0.09);
        lookMatrix.lookAt(camera.position, zone.cameraFocusLookAt, camera.up);
        targetQuat.setFromRotationMatrix(lookMatrix);
        camera.quaternion.slerp(targetQuat, reduceMotion ? 1 : 0.09);
      } else {
        // Déplacement libre 1ère personne (ZQSD / WASD / Flèches)
        const moveForward =
          (keys.has("z") || keys.has("w") || keys.has("arrowup") ? 1 : 0) -
          (keys.has("s") || keys.has("arrowdown") ? 1 : 0);
        const moveStrafe = (keys.has("d") ? 1 : 0) - (keys.has("q") || keys.has("a") ? 1 : 0);
        const turnInput = (keys.has("arrowleft") ? 1 : 0) - (keys.has("arrowright") ? 1 : 0);

        if (turnInput !== 0) {
          rig.autoYawTarget = null;
          rig.yaw += turnInput * dt * 1.9;
        }

        if (moveForward !== 0 || moveStrafe !== 0) {
          rig.autoMoveTarget = null;
          forwardVec.set(-Math.sin(rig.yaw), 0, -Math.cos(rig.yaw));
          rightVec.set(Math.cos(rig.yaw), 0, -Math.sin(rig.yaw));
          const speed = 4.6 * dt;
          rig.pos.addScaledVector(forwardVec, moveForward * speed);
          rig.pos.addScaledVector(rightVec, moveStrafe * speed);
        } else if (rig.autoMoveTarget) {
          rig.pos.lerp(rig.autoMoveTarget, 0.08);
          if (rig.pos.distanceTo(rig.autoMoveTarget) < 0.08) {
            rig.autoMoveTarget = null;
          }
        }

        if (rig.autoYawTarget !== null) {
          rig.yaw = THREE.MathUtils.lerp(rig.yaw, rig.autoYawTarget, 0.08);
          if (Math.abs(rig.yaw - rig.autoYawTarget) < 0.01) {
            rig.autoYawTarget = null;
          }
        }

        // Limites de la salle et évitement simple des tables
        rig.pos.x = THREE.MathUtils.clamp(rig.pos.x, -9.8, 9.8);
        rig.pos.z = THREE.MathUtils.clamp(rig.pos.z, -8.5, 9.0);
        rig.pos.y = 1.68;

        for (const z of Object.values(ZONES)) {
          const dx = rig.pos.x - z.position.x;
          const dz = rig.pos.z - z.position.z;
          const dist = Math.hypot(dx, dz);
          const minDist = z.id === "slot" ? 1.85 : 2.55;
          if (dist < minDist && dist > 0.001) {
            rig.pos.x = z.position.x + (dx / dist) * minDist;
            rig.pos.z = z.position.z + (dz / dist) * minDist;
          }
        }

        camera.position.lerp(rig.pos, 0.25);
        camera.rotation.set(rig.pitch, rig.yaw, 0, "YXZ");

        // Détection de proximité pour l'invite HUD
        let nearest: CasinoGameId | null = null;
        let bestDist = 4.2;
        for (const z of Object.values(ZONES)) {
          const d = rig.pos.distanceTo(z.position);
          if (d < bestDist) {
            bestDist = d;
            nearest = z.id;
          }
        }
        if (nearest !== lastNearGame) {
          lastNearGame = nearest;
          callbacksRef.current.onNearGameChange?.(nearest);
        }
      }

      renderer.render(scene, camera);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (rafId === 0) {
        clock.getDelta();
        rafId = requestAnimationFrame(animate);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    if (document.visibilityState !== "hidden") {
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      if (rafId !== 0) cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);

      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Salle de Casino 3D interactive. Utilisez les boutons de navigation du bandeau supérieur pour accéder directement à la Machine à sous, au Blackjack ou à la Roulette, ou déplacez-vous avec ZQSD et les flèches."
      className="tw:relative tw:h-full tw:w-full tw:select-none tw:overflow-hidden"
    >
      {hoveredLabel && !focusedGame && (
        <div
          className="tw:pointer-events-none tw:absolute tw:left-1/2 tw:top-16 tw:z-20 -tw:translate-x-1/2 tw:rounded-full tw:border tw:border-amber-400/60 tw:bg-black/80 tw:px-4 tw:py-1.5 tw:text-xs tw:font-bold tw:text-amber-200 tw:shadow-lg tw:backdrop-blur-md"
          role="status"
        >
          {hoveredLabel}
        </div>
      )}
    </div>
  );
}
