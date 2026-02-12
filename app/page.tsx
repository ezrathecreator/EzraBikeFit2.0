"use client";

import React, { useEffect, useMemo, useState } from "react";

type Bike = {
  id: string;
  name: string;
  size: string;

  stackMm: number;
  reachMm: number;
  htaDeg: number;

  staDeg: number; // seat tube angle
  seatTubeLengthMm: number;
};

type Setup = {
  spacerMm: number;
  stemLengthMm: number;
  stemAngleDeg: number; // real stem convention: relative to perpendicular-to-steerer

  saddleHeightMm: number; // Option A: BB -> saddle top measured ALONG seat tube axis
};

type Target = { xMm: number; yMm: number };

const LS_KEYS = {
  bikes: "bfc_bikes_v4",
  bikeAId: "bfc_bikeAId_v4",
  bikeBId: "bfc_bikeBId_v4",
  setupA: "bfc_setupA_v4",
  setupB: "bfc_setupB_v4",
  targetState: "bfc_target_state_v4",
};

function uid() {
  return Math.random().toString(36).slice(2, 10);
}
function clampNum(n: number, min: number, max: number) {
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}
function degToRad(deg: number) {
  return (deg * Math.PI) / 180;
}

/**
 * Coordinate system:
 *  - BB = (0,0)
 *  - +X forward, +Y up
 *
 * Stem convention:
 *  thetaSteererDeg = 180 - HTA (steerer points up/back)
 *  thetaPerpDeg    = thetaSteererDeg - 90 (forward-ish)
 *  thetaStemDeg    = thetaPerpDeg + stemAngleDeg
 */
function computeBarXY(bike: Bike, setup: Setup) {
  const x0 = bike.reachMm;
  const y0 = bike.stackMm;

  const hta = degToRad(bike.htaDeg);
  const ux = -Math.cos(hta);
  const uy = Math.sin(hta);

  const xs = setup.spacerMm * ux;
  const ys = setup.spacerMm * uy;

  const thetaSteererDeg = 180 - bike.htaDeg;
  const thetaStemDeg = (thetaSteererDeg - 90) + setup.stemAngleDeg;
  const thetaStem = degToRad(thetaStemDeg);

  const xStem = setup.stemLengthMm * Math.cos(thetaStem);
  const yStem = setup.stemLengthMm * Math.sin(thetaStem);

  return { xMm: x0 + xs + xStem, yMm: y0 + ys + yStem };
}

/**
 * Saddle position (Option A):
 * saddleHeightMm measured along the seat tube axis from BB.
 *
 * Seat tube angle definition:
 *  STA is measured from the ground (horizontal) up toward the seat tube.
 *  The seat tube goes up-and-back from BB, so direction is:
 *    x = -cos(STA), y = sin(STA)
 */
function computeSaddleXY(bike: Bike, setup: Setup) {
  const sta = degToRad(bike.staDeg);
  const ux = -Math.cos(sta);
  const uy = Math.sin(sta);

  return {
    xMm: setup.saddleHeightMm * ux,
    yMm: setup.saddleHeightMm * uy,
  };
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-sm text-slate-300">{label}</label>
      {children}
      {hint ? <div className="text-xs text-slate-500">{hint}</div> : null}
    </div>
  );
}

function SetupCard({
  title,
  dotColorClass,
  setup,
  setSetup,
  onCopyFromOther,
}: {
  title: string;
  dotColorClass: string;
  setup: Setup;
  setSetup: (s: Setup) => void;
  onCopyFromOther: () => void;
}) {
  return (
    <div className="rounded-lg bg-slate-900 p-4 space-y-4 border border-slate-800">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`inline-block h-2.5 w-2.5 rounded-full ${dotColorClass}`} />
          <h3 className="text-lg font-semibold">{title}</h3>
        </div>
        <button className="text-sm bg-slate-800 px-3 py-2 rounded-lg" onClick={onCopyFromOther}>
          Copy from other
        </button>
      </div>

      <div className="grid gap-3">
        <Field label="Saddle Height (mm)" hint="BB → saddle top measured along seat tube axis (Option A)">
          <input
            type="number"
            className="bg-slate-950/40 border border-slate-800 p-3 rounded-lg w-full"
            value={setup.saddleHeightMm}
            onChange={(e) => setSetup({ ...setup, saddleHeightMm: Number(e.target.value) })}
          />
        </Field>

        <Field label="Spacer Height (mm)">
          <input
            type="number"
            className="bg-slate-950/40 border border-slate-800 p-3 rounded-lg w-full"
            value={setup.spacerMm}
            onChange={(e) => setSetup({ ...setup, spacerMm: Number(e.target.value) })}
          />
        </Field>

        <Field label="Stem Length (mm)">
          <input
            type="number"
            className="bg-slate-950/40 border border-slate-800 p-3 rounded-lg w-full"
            value={setup.stemLengthMm}
            onChange={(e) => setSetup({ ...setup, stemLengthMm: Number(e.target.value) })}
          />
        </Field>

        <Field label="Stem Angle (deg)" hint="Real stem spec: -6, -10, -17">
          <input
            type="number"
            className="bg-slate-950/40 border border-slate-800 p-3 rounded-lg w-full"
            value={setup.stemAngleDeg}
            onChange={(e) => setSetup({ ...setup, stemAngleDeg: Number(e.target.value) })}
          />
        </Field>
      </div>
    </div>
  );
}

function OverlayDiagram({
  bikeA,
  bikeB,
  setupA,
  setupB,
  barA,
  barB,
  saddleA,
  saddleB,
  hasTarget,
  target,
}: {
  bikeA: Bike;
  bikeB: Bike;
  setupA: Setup;
  setupB: Setup;
  barA: { xMm: number; yMm: number };
  barB: { xMm: number; yMm: number };
  saddleA: { xMm: number; yMm: number };
  saddleB: { xMm: number; yMm: number };
  hasTarget: boolean;
  target: Target;
}) {
  const bb = { x: 0, y: 0 };

  function bikeFrontPoints(bike: Bike, setup: Setup, bar: { xMm: number; yMm: number }) {
    const p0 = { x: bike.reachMm, y: bike.stackMm };

    const htaRad = degToRad(bike.htaDeg);
    const ux = -Math.cos(htaRad);
    const uy = Math.sin(htaRad);

    const p1 = { x: p0.x + setup.spacerMm * ux, y: p0.y + setup.spacerMm * uy };
    const pBar = { x: bar.xMm, y: bar.yMm };

    const len = 320;
    const steererA = { x: p0.x - ux * len, y: p0.y - uy * len };
    const steererB = { x: p0.x + ux * len, y: p0.y + uy * len };

    return { p0, p1, pBar, steererA, steererB };
  }

  function bikeSeatTubePoints(bike: Bike) {
    const staRad = degToRad(bike.staDeg);
    const ux = -Math.cos(staRad);
    const uy = Math.sin(staRad);

    const stTop = {
      x: bike.seatTubeLengthMm * ux,
      y: bike.seatTubeLengthMm * uy,
    };

    const len = 400;
    const stA = { x: -ux * len, y: -uy * len };
    const stB = { x: ux * len, y: uy * len };

    return { stTop, stA, stB };
  }

  const A = bikeFrontPoints(bikeA, setupA, barA);
  const B = bikeFrontPoints(bikeB, setupB, barB);

  const ASeat = bikeSeatTubePoints(bikeA);
  const BSeat = bikeSeatTubePoints(bikeB);

  // Layout bounds
  const padMm = 100;
  const scale = 0.65;

  const xs = [
    bb.x,
    A.p0.x,
    A.p1.x,
    A.pBar.x,
    B.p0.x,
    B.p1.x,
    B.pBar.x,
    saddleA.xMm,
    saddleB.xMm,
    ASeat.stTop.x,
    BSeat.stTop.x,
    hasTarget ? target.xMm : 0,
  ];
  const ys = [
    bb.y,
    A.p0.y,
    A.p1.y,
    A.pBar.y,
    B.p0.y,
    B.p1.y,
    B.pBar.y,
    saddleA.yMm,
    saddleB.yMm,
    ASeat.stTop.y,
    BSeat.stTop.y,
    hasTarget ? target.yMm : 0,
  ];

  const minX = Math.min(...xs) - padMm;
  const maxX = Math.max(...xs) + padMm;
  const minY = Math.min(...ys) - padMm;
  const maxY = Math.max(...ys) + padMm;

  const widthPx = Math.max(820, (maxX - minX) * scale);
  const heightPx = Math.max(480, (maxY - minY) * scale);

  const toSvgX = (x: number) => (x - minX) * scale;
  const toSvgY = (y: number) => (maxY - y) * scale;

  // Grid
  const gridStepMm = 50;
  const gridLinesX: number[] = [];
  const gridLinesY: number[] = [];
  for (let x = Math.floor(minX / gridStepMm) * gridStepMm; x <= maxX; x += gridStepMm) gridLinesX.push(x);
  for (let y = Math.floor(minY / gridStepMm) * gridStepMm; y <= maxY; y += gridStepMm) gridLinesY.push(y);

  return (
    <div className="rounded-lg bg-slate-900 p-4 space-y-3 border border-slate-800">
      <div className="flex items-baseline justify-between gap-3 flex-wrap">
        <div className="text-sm font-semibold">Bike Overlay</div>
        <div className="text-xs text-slate-400">BB → saddle + front end (simplified)</div>
      </div>

      <svg width="100%" viewBox={`0 0 ${widthPx} ${heightPx}`} className="rounded-md bg-slate-950/40 border border-slate-800">
        {/* Grid */}
        {gridLinesX.map((x) => (
          <line key={`gx-${x}`} x1={toSvgX(x)} y1={toSvgY(minY)} x2={toSvgX(x)} y2={toSvgY(maxY)} stroke="currentColor" opacity={0.06} />
        ))}
        {gridLinesY.map((y) => (
          <line key={`gy-${y}`} x1={toSvgX(minX)} y1={toSvgY(y)} x2={toSvgX(maxX)} y2={toSvgY(y)} stroke="currentColor" opacity={0.06} />
        ))}

        {/* BB */}
        <circle cx={toSvgX(0)} cy={toSvgY(0)} r={5} fill="white" opacity={0.9} />
        <text x={toSvgX(0) + 10} y={toSvgY(0) + 4} fontSize="12" fill="white" opacity={0.85}>
          BB
        </text>

        {/* Seat tube axes (dashed) */}
        <line x1={toSvgX(ASeat.stA.x)} y1={toSvgY(ASeat.stA.y)} x2={toSvgX(ASeat.stB.x)} y2={toSvgY(ASeat.stB.y)} stroke="#34d399" opacity={0.18} strokeDasharray="6 6" />
        <line x1={toSvgX(BSeat.stA.x)} y1={toSvgY(BSeat.stA.y)} x2={toSvgX(BSeat.stB.x)} y2={toSvgY(BSeat.stB.y)} stroke="#60a5fa" opacity={0.18} strokeDasharray="6 6" />

        {/* Seat tubes */}
        <line x1={toSvgX(0)} y1={toSvgY(0)} x2={toSvgX(ASeat.stTop.x)} y2={toSvgY(ASeat.stTop.y)} stroke="#34d399" opacity={0.65} strokeWidth={3} />
        <line x1={toSvgX(0)} y1={toSvgY(0)} x2={toSvgX(BSeat.stTop.x)} y2={toSvgY(BSeat.stTop.y)} stroke="#60a5fa" opacity={0.65} strokeWidth={3} />

        {/* Saddles */}
        <circle cx={toSvgX(saddleA.xMm)} cy={toSvgY(saddleA.yMm)} r={6} fill="#34d399" opacity={0.95} />
        <text x={toSvgX(saddleA.xMm) + 10} y={toSvgY(saddleA.yMm) + 4} fontSize="12" fill="#34d399" opacity={0.95}>
          Saddle A
        </text>

        <circle cx={toSvgX(saddleB.xMm)} cy={toSvgY(saddleB.yMm)} r={6} fill="#60a5fa" opacity={0.95} />
        <text x={toSvgX(saddleB.xMm) + 10} y={toSvgY(saddleB.yMm) + 4} fontSize="12" fill="#60a5fa" opacity={0.95}>
          Saddle B
        </text>

        {/* Steerers */}
        <line x1={toSvgX(A.steererA.x)} y1={toSvgY(A.steererA.y)} x2={toSvgX(A.steererB.x)} y2={toSvgY(A.steererB.y)} stroke="#34d399" opacity={0.18} strokeDasharray="6 6" />
        <line x1={toSvgX(B.steererA.x)} y1={toSvgY(B.steererA.y)} x2={toSvgX(B.steererB.x)} y2={toSvgY(B.steererB.y)} stroke="#60a5fa" opacity={0.18} strokeDasharray="6 6" />

        {/* Front end A */}
        <circle cx={toSvgX(A.p0.x)} cy={toSvgY(A.p0.y)} r={4} fill="#34d399" opacity={0.7} />
        <line x1={toSvgX(A.p0.x)} y1={toSvgY(A.p0.y)} x2={toSvgX(A.p1.x)} y2={toSvgY(A.p1.y)} stroke="#34d399" opacity={0.95} strokeWidth={3} />
        <line x1={toSvgX(A.p1.x)} y1={toSvgY(A.p1.y)} x2={toSvgX(A.pBar.x)} y2={toSvgY(A.pBar.y)} stroke="#34d399" opacity={0.95} strokeWidth={3} />
        <circle cx={toSvgX(A.pBar.x)} cy={toSvgY(A.pBar.y)} r={6} fill="#34d399" opacity={0.95} />
        <text x={toSvgX(A.pBar.x) + 10} y={toSvgY(A.pBar.y) + 4} fontSize="12" fill="#34d399" opacity={0.95}>
          Bar A
        </text>

        {/* Front end B */}
        <circle cx={toSvgX(B.p0.x)} cy={toSvgY(B.p0.y)} r={4} fill="#60a5fa" opacity={0.7} />
        <line x1={toSvgX(B.p0.x)} y1={toSvgY(B.p0.y)} x2={toSvgX(B.p1.x)} y2={toSvgY(B.p1.y)} stroke="#60a5fa" opacity={0.95} strokeWidth={3} />
        <line x1={toSvgX(B.p1.x)} y1={toSvgY(B.p1.y)} x2={toSvgX(B.pBar.x)} y2={toSvgY(B.pBar.y)} stroke="#60a5fa" opacity={0.95} strokeWidth={3} />
        <circle cx={toSvgX(B.pBar.x)} cy={toSvgY(B.pBar.y)} r={6} fill="#60a5fa" opacity={0.95} />
        <text x={toSvgX(B.pBar.x) + 10} y={toSvgY(B.pBar.y) + 4} fontSize="12" fill="#60a5fa" opacity={0.95}>
          Bar B
        </text>

        {/* Target */}
        {hasTarget && (
          <>
            <circle cx={toSvgX(target.xMm)} cy={toSvgY(target.yMm)} r={6} fill="white" opacity={0.25} />
            <text x={toSvgX(target.xMm) + 10} y={toSvgY(target.yMm) + 4} fontSize="12" fill="white" opacity={0.45}>
              Target
            </text>
          </>
        )}
      </svg>

      <div className="text-xs text-slate-500">
        Saddle is calculated using Option A (BB → saddle along seat tube). Next upgrade if you want: add “hoods” point.
      </div>
    </div>
  );
}

export default function Page() {
  const [bikes, setBikes] = useState<Bike[]>([]);
  const [bikeAId, setBikeAId] = useState("");
  const [bikeBId, setBikeBId] = useState("");

  const [setupA, setSetupA] = useState<Setup>({
    saddleHeightMm: 740,
    spacerMm: 20,
    stemLengthMm: 100,
    stemAngleDeg: -6,
  });

  const [setupB, setSetupB] = useState<Setup>({
    saddleHeightMm: 740,
    spacerMm: 0,
    stemLengthMm: 110,
    stemAngleDeg: -10,
  });

  const [hasTarget, setHasTarget] = useState(false);
  const [target, setTarget] = useState<Target>({ xMm: 0, yMm: 0 });

  const [newBike, setNewBike] = useState<Omit<Bike, "id">>({
    name: "",
    size: "",
    stackMm: 0,
    reachMm: 0,
    htaDeg: 73,
    staDeg: 73,
    seatTubeLengthMm: 500,
  });

  // Load
  useEffect(() => {
    try {
      const rawBikes = localStorage.getItem(LS_KEYS.bikes);
      setBikes(rawBikes ? JSON.parse(rawBikes) : []);

      setBikeAId(localStorage.getItem(LS_KEYS.bikeAId) || "");
      setBikeBId(localStorage.getItem(LS_KEYS.bikeBId) || "");

      const rawA = localStorage.getItem(LS_KEYS.setupA);
      if (rawA) setSetupA(JSON.parse(rawA));

      const rawB = localStorage.getItem(LS_KEYS.setupB);
      if (rawB) setSetupB(JSON.parse(rawB));

      const rawTargetState = localStorage.getItem(LS_KEYS.targetState);
      if (rawTargetState) {
        const parsed = JSON.parse(rawTargetState) as { hasTarget: boolean; target: Target };
        setHasTarget(!!parsed.hasTarget);
        setTarget(parsed.target ?? { xMm: 0, yMm: 0 });
      }
    } catch {
      // ignore
    }
  }, []);

  // Persist
  useEffect(() => localStorage.setItem(LS_KEYS.bikes, JSON.stringify(bikes)), [bikes]);
  useEffect(() => localStorage.setItem(LS_KEYS.bikeAId, bikeAId), [bikeAId]);
  useEffect(() => localStorage.setItem(LS_KEYS.bikeBId, bikeBId), [bikeBId]);
  useEffect(() => localStorage.setItem(LS_KEYS.setupA, JSON.stringify(setupA)), [setupA]);
  useEffect(() => localStorage.setItem(LS_KEYS.setupB, JSON.stringify(setupB)), [setupB]);
  useEffect(() => localStorage.setItem(LS_KEYS.targetState, JSON.stringify({ hasTarget, target })), [hasTarget, target]);

  const bikeA = useMemo(() => bikes.find((b) => b.id === bikeAId) ?? null, [bikes, bikeAId]);
  const bikeB = useMemo(() => bikes.find((b) => b.id === bikeBId) ?? null, [bikes, bikeBId]);

  const barA = useMemo(() => (bikeA ? computeBarXY(bikeA, setupA) : null), [bikeA, setupA]);
  const barB = useMemo(() => (bikeB ? computeBarXY(bikeB, setupB) : null), [bikeB, setupB]);

  const saddleA = useMemo(() => (bikeA ? computeSaddleXY(bikeA, setupA) : null), [bikeA, setupA]);
  const saddleB = useMemo(() => (bikeB ? computeSaddleXY(bikeB, setupB) : null), [bikeB, setupB]);

  const deltaBars = useMemo(() => {
    if (!barA || !barB) return null;
    return { dx: barB.xMm - barA.xMm, dy: barB.yMm - barA.yMm };
  }, [barA, barB]);

  const barRelToSaddleA = useMemo(() => {
    if (!barA || !saddleA) return null;
    const reachFromSaddle = barA.xMm - saddleA.xMm; // + = bar in front of saddle
    const dropFromSaddle = saddleA.yMm - barA.yMm;  // + = bar below saddle
    return { reachFromSaddle, dropFromSaddle };
  }, [barA, saddleA]);

  const barRelToSaddleB = useMemo(() => {
    if (!barB || !saddleB) return null;
    const reachFromSaddle = barB.xMm - saddleB.xMm;
    const dropFromSaddle = saddleB.yMm - barB.yMm;
    return { reachFromSaddle, dropFromSaddle };
  }, [barB, saddleB]);

  function addBike() {
    const bike: Bike = {
      id: uid(),
      name: newBike.name.trim() || "Untitled Bike",
      size: newBike.size.trim() || "",
      stackMm: clampNum(Number(newBike.stackMm), 0, 10000),
      reachMm: clampNum(Number(newBike.reachMm), 0, 10000),
      htaDeg: clampNum(Number(newBike.htaDeg), 60, 90),
      staDeg: clampNum(Number(newBike.staDeg), 60, 90),
      seatTubeLengthMm: clampNum(Number(newBike.seatTubeLengthMm), 0, 10000),
    };

    const next = [bike, ...bikes];
    setBikes(next);
    if (!bikeAId) setBikeAId(bike.id);
    else if (!bikeBId) setBikeBId(bike.id);

    setNewBike({
      name: "",
      size: "",
      stackMm: 0,
      reachMm: 0,
      htaDeg: 73,
      staDeg: 73,
      seatTubeLengthMm: 500,
    });
  }

  function exportBikes() {
    const blob = new Blob([JSON.stringify(bikes, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "bike-fit-overlay-bikes.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importBikesFromFile(file: File | null) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) return;

      const imported: Bike[] = parsed.map((b: any) => ({
        id: typeof b.id === "string" ? b.id : uid(),
        name: String(b.name ?? "Untitled Bike"),
        size: String(b.size ?? ""),
        stackMm: clampNum(Number(b.stackMm), 0, 10000),
        reachMm: clampNum(Number(b.reachMm), 0, 10000),
        htaDeg: clampNum(Number(b.htaDeg), 60, 90),
        staDeg: clampNum(Number(b.staDeg ?? 73), 60, 90),
        seatTubeLengthMm: clampNum(Number(b.seatTubeLengthMm ?? 500), 0, 10000),
      }));

      setBikes(imported);
      setBikeAId(imported[0]?.id ?? "");
      setBikeBId(imported[1]?.id ?? imported[0]?.id ?? "");
    } catch {
      // ignore
    }
  }

  return (
    <main className="min-h-screen bg-black text-white p-8">
      <div className="max-w-6xl mx-auto space-y-10">
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold">Bike Fit Overlay</h1>
          <p className="text-slate-400 text-sm">
            Now includes saddle position (Option A: BB → saddle along seat tube), plus bar-to-saddle metrics.
          </p>
        </header>

        {/* Bike selection */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="text-xl font-semibold">Bikes</h2>
            <div className="flex gap-2">
              <button className="bg-slate-800 px-3 py-2 rounded-lg text-sm disabled:opacity-40" onClick={exportBikes} disabled={bikes.length === 0}>
                Export JSON
              </button>
              <label className="bg-slate-800 px-3 py-2 rounded-lg text-sm cursor-pointer">
                Import JSON
                <input type="file" accept="application/json" className="hidden" onChange={(e) => importBikesFromFile(e.target.files?.[0] ?? null)} />
              </label>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <div className="rounded-lg bg-slate-900 p-4 border border-slate-800 space-y-3">
              <div className="flex items-center gap-2">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-400" />
                <h3 className="text-lg font-semibold">Bike A</h3>
              </div>
              <Field label="Select Bike A">
                <select className="w-full rounded-lg bg-slate-950/40 border border-slate-800 p-3" value={bikeAId} onChange={(e) => setBikeAId(e.target.value)}>
                  <option value="">Select a bike…</option>
                  {bikes.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                      {b.size ? ` — ${b.size}` : ""}
                    </option>
                  ))}
                </select>
              </Field>
              {bikeA ? (
                <div className="text-sm text-slate-300">
                  Stack <span className="font-semibold">{bikeA.stackMm}mm</span> · Reach{" "}
                  <span className="font-semibold">{bikeA.reachMm}mm</span> · HTA{" "}
                  <span className="font-semibold">{bikeA.htaDeg}°</span> · STA{" "}
                  <span className="font-semibold">{bikeA.staDeg}°</span>
                </div>
              ) : (
                <div className="text-sm text-slate-400">Pick a bike for A.</div>
              )}
            </div>

            <div className="rounded-lg bg-slate-900 p-4 border border-slate-800 space-y-3">
              <div className="flex items-center gap-2">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-blue-400" />
                <h3 className="text-lg font-semibold">Bike B</h3>
              </div>
              <Field label="Select Bike B">
                <select className="w-full rounded-lg bg-slate-950/40 border border-slate-800 p-3" value={bikeBId} onChange={(e) => setBikeBId(e.target.value)}>
                  <option value="">Select a bike…</option>
                  {bikes.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                      {b.size ? ` — ${b.size}` : ""}
                    </option>
                  ))}
                </select>
              </Field>
              {bikeB ? (
                <div className="text-sm text-slate-300">
                  Stack <span className="font-semibold">{bikeB.stackMm}mm</span> · Reach{" "}
                  <span className="font-semibold">{bikeB.reachMm}mm</span> · HTA{" "}
                  <span className="font-semibold">{bikeB.htaDeg}°</span> · STA{" "}
                  <span className="font-semibold">{bikeB.staDeg}°</span>
                </div>
              ) : (
                <div className="text-sm text-slate-400">Pick a bike for B.</div>
              )}
            </div>
          </div>

          {/* Add bike */}
          <div className="rounded-lg bg-slate-900 p-4 border border-slate-800 space-y-4">
            <h3 className="text-lg font-semibold">Add Bike</h3>
            <div className="grid md:grid-cols-2 gap-4">
              <Field label="Name">
                <input className="bg-slate-950/40 border border-slate-800 p-3 rounded-lg w-full" value={newBike.name} onChange={(e) => setNewBike({ ...newBike, name: e.target.value })} />
              </Field>
              <Field label="Size">
                <input className="bg-slate-950/40 border border-slate-800 p-3 rounded-lg w-full" value={newBike.size} onChange={(e) => setNewBike({ ...newBike, size: e.target.value })} />
              </Field>

              <Field label="Stack (mm)">
                <input type="number" className="bg-slate-950/40 border border-slate-800 p-3 rounded-lg w-full" value={newBike.stackMm} onChange={(e) => setNewBike({ ...newBike, stackMm: Number(e.target.value) })} />
              </Field>
              <Field label="Reach (mm)">
                <input type="number" className="bg-slate-950/40 border border-slate-800 p-3 rounded-lg w-full" value={newBike.reachMm} onChange={(e) => setNewBike({ ...newBike, reachMm: Number(e.target.value) })} />
              </Field>

              <Field label="Head Tube Angle (deg)">
                <input type="number" className="bg-slate-950/40 border border-slate-800 p-3 rounded-lg w-full" value={newBike.htaDeg} onChange={(e) => setNewBike({ ...newBike, htaDeg: Number(e.target.value) })} />
              </Field>

              <Field label="Seat Tube Angle (deg)">
                <input type="number" className="bg-slate-950/40 border border-slate-800 p-3 rounded-lg w-full" value={newBike.staDeg} onChange={(e) => setNewBike({ ...newBike, staDeg: Number(e.target.value) })} />
              </Field>

              <Field label="Seat Tube Length (mm)" hint="For drawing only (doesn't affect saddle calc)">
                <input
                  type="number"
                  className="bg-slate-950/40 border border-slate-800 p-3 rounded-lg w-full"
                  value={newBike.seatTubeLengthMm}
                  onChange={(e) => setNewBike({ ...newBike, seatTubeLengthMm: Number(e.target.value) })}
                />
              </Field>

              <div className="flex items-end">
                <button className="bg-blue-600 px-4 py-3 rounded-lg" onClick={addBike}>
                  Add Bike
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Setups */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Setups</h2>
          <div className="grid lg:grid-cols-2 gap-4">
            <SetupCard title="Setup A (for Bike A)" dotColorClass="bg-emerald-400" setup={setupA} setSetup={setSetupA} onCopyFromOther={() => setSetupA({ ...setupB })} />
            <SetupCard title="Setup B (for Bike B)" dotColorClass="bg-blue-400" setup={setupB} setSetup={setSetupB} onCopyFromOther={() => setSetupB({ ...setupA })} />
          </div>
        </section>

        {/* Results */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Results</h2>

          {!bikeA || !bikeB || !barA || !barB || !saddleA || !saddleB ? (
            <div className="text-slate-400">Select both bikes to see results.</div>
          ) : (
            <div className="rounded-lg bg-slate-900 p-5 space-y-5 border border-slate-800">
              <div className="grid lg:grid-cols-3 gap-3">
                <div className="bg-slate-950/40 border border-slate-800 rounded-lg p-4">
                  <div className="text-xs text-slate-400">Bike A</div>
                  <div className="text-sm text-slate-300">Saddle: X <span className="font-semibold">{saddleA.xMm.toFixed(1)}mm</span>, Y <span className="font-semibold">{saddleA.yMm.toFixed(1)}mm</span></div>
                  <div className="text-sm text-slate-300">Bar: X <span className="font-semibold">{barA.xMm.toFixed(1)}mm</span>, Y <span className="font-semibold">{barA.yMm.toFixed(1)}mm</span></div>
                  {barRelToSaddleA && (
                    <div className="text-sm text-slate-300 pt-2">
                      Bar vs Saddle: Reach <span className="font-semibold">{barRelToSaddleA.reachFromSaddle.toFixed(1)}mm</span>, Drop{" "}
                      <span className="font-semibold">{barRelToSaddleA.dropFromSaddle.toFixed(1)}mm</span>
                    </div>
                  )}
                </div>

                <div className="bg-slate-950/40 border border-slate-800 rounded-lg p-4">
                  <div className="text-xs text-slate-400">Bike B</div>
                  <div className="text-sm text-slate-300">Saddle: X <span className="font-semibold">{saddleB.xMm.toFixed(1)}mm</span>, Y <span className="font-semibold">{saddleB.yMm.toFixed(1)}mm</span></div>
                  <div className="text-sm text-slate-300">Bar: X <span className="font-semibold">{barB.xMm.toFixed(1)}mm</span>, Y <span className="font-semibold">{barB.yMm.toFixed(1)}mm</span></div>
                  {barRelToSaddleB && (
                    <div className="text-sm text-slate-300 pt-2">
                      Bar vs Saddle: Reach <span className="font-semibold">{barRelToSaddleB.reachFromSaddle.toFixed(1)}mm</span>, Drop{" "}
                      <span className="font-semibold">{barRelToSaddleB.dropFromSaddle.toFixed(1)}mm</span>
                    </div>
                  )}
                </div>

                <div className="bg-slate-950/40 border border-slate-800 rounded-lg p-4">
                  <div className="text-xs text-slate-400">Delta (B − A)</div>
                  {deltaBars ? (
                    <>
                      <div className="text-sm text-slate-300">Bars: ΔX <span className="font-semibold">{deltaBars.dx.toFixed(1)}mm</span>, ΔY <span className="font-semibold">{deltaBars.dy.toFixed(1)}mm</span></div>
                      {barRelToSaddleA && barRelToSaddleB && (
                        <div className="text-sm text-slate-300 pt-2">
                          Bar vs Saddle: ΔReach <span className="font-semibold">{(barRelToSaddleB.reachFromSaddle - barRelToSaddleA.reachFromSaddle).toFixed(1)}mm</span>, ΔDrop{" "}
                          <span className="font-semibold">{(barRelToSaddleB.dropFromSaddle - barRelToSaddleA.dropFromSaddle).toFixed(1)}mm</span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-sm text-slate-400">—</div>
                  )}
                </div>
              </div>

              <OverlayDiagram
                bikeA={bikeA}
                bikeB={bikeB}
                setupA={setupA}
                setupB={setupB}
                barA={barA}
                barB={barB}
                saddleA={saddleA}
                saddleB={saddleB}
                hasTarget={hasTarget}
                target={target}
              />

              <div className="flex flex-wrap gap-2">
                <button className="bg-slate-800 px-3 py-2 rounded-lg" onClick={() => setHasTarget(!hasTarget)}>
                  {hasTarget ? "Hide Target" : "Show Target"}
                </button>
              </div>

              {hasTarget && (
                <div className="grid md:grid-cols-2 gap-4">
                  <Field label="Target X (mm)">
                    <input type="number" className="bg-slate-950/40 border border-slate-800 p-3 rounded-lg w-full" value={target.xMm} onChange={(e) => setTarget({ ...target, xMm: Number(e.target.value) })} />
                  </Field>
                  <Field label="Target Y (mm)">
                    <input type="number" className="bg-slate-950/40 border border-slate-800 p-3 rounded-lg w-full" value={target.yMm} onChange={(e) => setTarget({ ...target, yMm: Number(e.target.value) })} />
                  </Field>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
