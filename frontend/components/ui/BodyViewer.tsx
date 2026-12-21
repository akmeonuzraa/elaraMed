"use client";

/**
 * Corps humain 3D (Three.js / WebGL) : volumes procéduraux cliquables,
 * un par zone de l'API. Remplaçable plus tard par un GLB anatomique :
 * il suffira de nommer chaque mesh avec la valeur de zone.
 *
 * Usage (page.tsx) :
 *   const BodyViewer = dynamic(() => import("../components/BodyViewer"), { ssr: false });
 *   <BodyViewer value={zone} onChange={setZone} />
 *
 * onChange reçoit null quand l'utilisateur clique à nouveau sur la zone active.
 */

import { Suspense, useEffect, useState } from "react";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { AnatomyModel, type LayerVisibility } from "open-anatomy-3d-react";
import "open-anatomy-3d-react/styles.css";
import {
  BODY_ZONES,
  MULTI_ZONES,
  ZONE_COVERAGE,
  ZONE_LABELS_FR,
  isBodyZone,
  type BodyZone,
} from "../../lib/zones";
import {
  ANATOMY_ATTRIBUTION,
  structuresForZone,
  VIEW_SYSTEMS,
  zoneForStructure,
  type BodySex,
  type BodyView,
} from "../../lib/bodyMapping";

type Layer = "os" | "muscles" | "nerfs";
type Vec3 = [number, number, number];

type Shape =
  | { kind: "sphere"; r: number }
  | { kind: "capsule"; r: number; len: number }
  | { kind: "cyl"; rt: number; rb: number; h: number }
  | { kind: "box"; size: Vec3 };

type Part = { zone: BodyZone; pos: Vec3; shape: Shape; scale?: Vec3 };

// Symétrie gauche / droite pour les zones paires.
const pair = (zone: BodyZone, x: number, y: number, z: number, shape: Shape): Part[] => [
  { zone, pos: [-x, y, z], shape },
  { zone, pos: [x, y, z], shape },
];

// Unités ≈ mètres, personne debout d'environ 1,8 m, face à +Z.
const PARTS: Part[] = [
  { zone: "head", pos: [0, 1.68, 0], shape: { kind: "sphere", r: 0.11 }, scale: [0.9, 1.1, 1] },
  { zone: "cervical", pos: [0, 1.54, 0], shape: { kind: "cyl", rt: 0.045, rb: 0.05, h: 0.1 } },
  ...pair("shoulder", 0.2, 1.45, 0, { kind: "sphere", r: 0.065 }),
  { zone: "thoracic", pos: [0, 1.28, 0], shape: { kind: "cyl", rt: 0.17, rb: 0.14, h: 0.3 }, scale: [1, 1, 0.62] },
  { zone: "lumbar", pos: [0, 1.03, 0], shape: { kind: "cyl", rt: 0.14, rb: 0.13, h: 0.2 }, scale: [1, 1, 0.65] },
  { zone: "sacral", pos: [0, 0.93, -0.07], shape: { kind: "sphere", r: 0.06 } },
  { zone: "pelvis", pos: [0, 0.87, 0], shape: { kind: "cyl", rt: 0.15, rb: 0.16, h: 0.14 }, scale: [1, 1, 0.7] },
  ...pair("upper limb", 0.27, 1.3, 0, { kind: "capsule", r: 0.045, len: 0.2 }),
  ...pair("upper limb", 0.28, 1.05, 0, { kind: "capsule", r: 0.04, len: 0.2 }),
  ...pair("wrist", 0.285, 0.9, 0, { kind: "sphere", r: 0.04 }),
  ...pair("wrist", 0.285, 0.83, 0, { kind: "sphere", r: 0.045 }),
  ...pair("hip", 0.15, 0.82, 0, { kind: "sphere", r: 0.075 }),
  ...pair("lower limb", 0.11, 0.65, 0, { kind: "capsule", r: 0.075, len: 0.2 }),
  ...pair("knee", 0.1, 0.46, 0, { kind: "sphere", r: 0.06 }),
  ...pair("lower limb", 0.1, 0.26, 0, { kind: "capsule", r: 0.05, len: 0.25 }),
  ...pair("ankle", 0.1, 0.07, 0, { kind: "sphere", r: 0.045 }),
  ...pair("ankle", 0.1, 0.03, 0.05, { kind: "box", size: [0.08, 0.05, 0.18] }),
];

const LAYER_STYLE: Record<Layer, { color: string; rough: number; label: string }> = {
  os: { color: "#e6dcc3", rough: 0.55, label: "Os" },
  muscles: { color: "#b24a3f", rough: 0.7, label: "Muscles" },
  nerfs: { color: "#d9b93d", rough: 0.4, label: "Nerfs" },
};

const ACCENT = "#0fa3a3";
const HOVER = "#7fd6d6";

function Geometry({ shape }: { shape: Shape }) {
  switch (shape.kind) {
    case "sphere":
      return <sphereGeometry args={[shape.r, 32, 24]} />;
    case "capsule":
      return <capsuleGeometry args={[shape.r, shape.len, 8, 20]} />;
    case "cyl":
      return <cylinderGeometry args={[shape.rt, shape.rb, shape.h, 32]} />;
    case "box":
      return <boxGeometry args={shape.size} />;
  }
}

function BodyPart({
  part, layer, selected, hovered, onHover, onPick,
}: {
  part: Part;
  layer: Layer;
  selected: boolean;
  hovered: boolean;
  onHover: (z: BodyZone | null) => void;
  onPick: (z: BodyZone) => void;
}) {
  const style = LAYER_STYLE[layer];
  const color = selected ? ACCENT : hovered ? HOVER : style.color;
  return (
    <mesh
      name={part.zone}
      position={part.pos}
      scale={part.scale}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        onHover(part.zone);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        onHover(null);
        document.body.style.cursor = "";
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        if (e.delta > 4) return; // c'était une rotation, pas un clic
        onPick(part.zone);
      }}
    >
      <Geometry shape={part.shape} />
      <meshStandardMaterial
        color={color}
        roughness={style.rough}
        metalness={0.05}
        emissive={selected ? ACCENT : "#000000"}
        emissiveIntensity={selected ? 0.35 : 0}
      />
    </mesh>
  );
}

/** Catches .glb load/decode errors so the procedural fallback can take over. */
class GlbErrorBoundary extends (require("react") as typeof import("react")).Component<
  { children: React.ReactNode; onError: () => void },
  { failed: boolean }
> {
  constructor(props: { children: React.ReactNode; onError: () => void }) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export type BodyKind = BodySex | "child";

const VIEW_LABELS_FR: Record<BodyView, string> = {
  general: "Général",
  nervous: "Nerveux",
  muscle: "Musculaire",
};

/** Layer visibility record for open-anatomy-3d-react from an ElaraMed view. */
function layersForView(view: BodyView): LayerVisibility {
  const all = ["skin", "skeleton", "muscles", "organs", "vessels", "nerves", "joints"];
  const shown = VIEW_SYSTEMS[view];
  return Object.fromEntries(all.map((s) => [s, shown.includes(s)])) as LayerVisibility;
}

export default function BodyViewer({
  value,
  onChange,
  kind = "female",
  onKindChange,
  view = "general",
  onViewChange,
}: {
  value: BodyZone | null;
  onChange: (zone: BodyZone | null) => void;
  kind?: BodyKind;
  onKindChange?: (kind: BodyKind) => void;
  view?: BodyView;
  onViewChange?: (view: BodyView) => void;
}) {
  const [layer, setLayer] = useState<Layer>("os");
  const [hover, setHover] = useState<BodyZone | null>(null);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [glbFailed, setGlbFailed] = useState(false);
  const [internalKind, setInternalKind] = useState<BodyKind>("female");
  const [internalView, setInternalView] = useState<BodyView>("general");
  const effectiveKind = onKindChange ? kind : internalKind;
  const setKind = onKindChange ?? setInternalKind;
  const effectiveView = onViewChange ? view : internalView;
  const setView = onViewChange ?? setInternalView;

  useEffect(() => setWebgl(hasWebGL()), []);
  useEffect(() => { setGlbFailed(false); }, [effectiveKind, effectiveView]);

  const selectedSet = new Set<BodyZone>(value ? ZONE_COVERAGE[value] : []);
  const toggle = (z: BodyZone) => onChange(z === value ? null : z);
  const useGlb = webgl === true && effectiveKind !== "child" && !glbFailed;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-500">Corps :</span>
        {([["female", "Femme"], ["male", "Homme"], ["child", "Enfant"]] as [BodyKind, string][]).map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={effectiveKind === k}
            onClick={() => setKind(k)}
            className={`rounded-full border px-3 py-1 ${effectiveKind === k ? "border-teal-600 bg-teal-600 text-white" : "border-slate-300 bg-white"}`}
          >
            {label}
          </button>
        ))}
        <span className="text-slate-500 ml-2">Vue :</span>
        {(Object.keys(VIEW_LABELS_FR) as BodyView[]).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={effectiveView === v}
            onClick={() => setView(v)}
            className={`rounded-full border px-3 py-1 ${effectiveView === v ? "border-teal-600 bg-teal-600 text-white" : "border-slate-300 bg-white"}`}
          >
            {VIEW_LABELS_FR[v]}
          </button>
        ))}
      </div>
      {effectiveKind === "child" && (
        <p className="text-xs text-slate-600">
          Corps d&apos;enfant : modèle 3D en attente d&apos;une source licenciée — le schéma ci-dessous et la liste restent utilisables.
        </p>
      )}
      <div
        className="relative h-[460px] w-full overflow-hidden rounded-xl bg-slate-100"
        role="group"
        aria-label="Corps humain en 3D : cliquez sur la zone douloureuse"
      >
        {webgl === false && (
          <p className="p-6 text-sm text-slate-600">
            L&apos;affichage 3D n&apos;est pas disponible sur cet appareil. Choisissez la
            zone dans la liste ci-dessous.
          </p>
        )}
        {useGlb ? (
          <Canvas camera={{ position: [0, 1.05, 3.4], fov: 35 }} dpr={[1, 2]}>
            <ambientLight intensity={0.7} />
            <directionalLight position={[2, 4, 3]} intensity={1.1} />
            <directionalLight position={[-3, 2, -2]} intensity={0.35} />
            <Suspense fallback={null}>
              <GlbErrorBoundary onError={() => setGlbFailed(true)}>
                <AnatomyModel
                  sex={effectiveKind as BodySex}
                  url={`/models/anatomy-${effectiveKind}.glb`}
                  layers={layersForView(effectiveView)}
                  highlightedKeys={new Set(value ? structuresForZone(value) : [])}
                  onHover={(key) => setHover(zoneForStructure(key))}
                  onSelect={(key) => {
                    const zone = zoneForStructure(key);
                    if (zone) toggle(zone);
                  }}
                />
              </GlbErrorBoundary>
            </Suspense>
            <OrbitControls
              target={[0, 0.95, 0]}
              enablePan={false}
              minDistance={1.8}
              maxDistance={5}
              minPolarAngle={0.5}
              maxPolarAngle={Math.PI - 0.5}
            />
          </Canvas>
        ) : webgl && (
          <Canvas camera={{ position: [0, 1.05, 3.4], fov: 35 }} dpr={[1, 2]}>
            <ambientLight intensity={0.7} />
            <directionalLight position={[2, 4, 3]} intensity={1.1} />
            <directionalLight position={[-3, 2, -2]} intensity={0.35} />
            <group>
              {PARTS.map((p, i) => (
                <BodyPart
                  key={i}
                  part={p}
                  layer={layer}
                  selected={selectedSet.has(p.zone)}
                  hovered={hover === p.zone}
                  onHover={setHover}
                  onPick={toggle}
                />
              ))}
            </group>
            <OrbitControls
              target={[0, 0.95, 0]}
              enablePan={false}
              minDistance={1.8}
              maxDistance={5}
              minPolarAngle={0.5}
              maxPolarAngle={Math.PI - 0.5}
            />
          </Canvas>
        )}
        {hover && (
          <div className="pointer-events-none absolute left-3 top-3 rounded-md bg-slate-900/85 px-3 py-1.5 text-sm text-white">
            {ZONE_LABELS_FR[hover]}
          </div>
        )}
        {!useGlb && <div className="absolute bottom-3 left-3 flex items-center gap-1 rounded-lg bg-white/90 p-1 text-sm shadow">
          <span className="px-2 text-slate-500">Calque d&apos;affichage</span>
          {(Object.keys(LAYER_STYLE) as Layer[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLayer(l)}
              aria-pressed={layer === l}
              className={`rounded-md px-2.5 py-1 ${
                layer === l ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-200"
              }`}
            >
              {LAYER_STYLE[l].label}
            </button>
          ))}
        </div>}
      </div>
      {useGlb && (
        <p className="text-[11px] leading-snug text-slate-500">{ANATOMY_ATTRIBUTION}</p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {MULTI_ZONES.map((z) => (
          <button
            key={z}
            type="button"
            onClick={() => toggle(z)}
            aria-pressed={value === z}
            className={`rounded-full border px-3 py-1 text-sm ${
              value === z
                ? "border-teal-600 bg-teal-600 text-white"
                : "border-slate-300 text-slate-700 hover:bg-slate-100"
            }`}
          >
            {ZONE_LABELS_FR[z]}
          </button>
        ))}
      </div>

      <label className="block text-sm text-slate-700">
        Zone douloureuse
        <select
          className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2"
          value={value ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            onChange(isBodyZone(v) ? v : null);
          }}
        >
          <option value="">Choisir une zone…</option>
          {BODY_ZONES.map((z) => (
            <option key={z} value={z}>
              {ZONE_LABELS_FR[z]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}