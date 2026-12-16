// Эпизод 1: «Как египтяне двигали 2,5-тонные блоки без колёс». Всё время — в секундах ГОЛОСА.
import React from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { continueRender, delayRender } from "remotion";
import plan from "./plan.json";
import { FPS, Scene3D, Box, Doodle, Actor, bonkAt, useSec, HIP, HEAD_Z } from "./kit";

const fontFamily = "MontserratBlack";
if (typeof document !== "undefined" && !(window as any).__mf) {
  (window as any).__mf = true;
  const h = delayRender("font");
  new FontFace(fontFamily, `url(${staticFile("montserrat-900.ttf")})`, { weight: "900" }).load()
    .then((ff) => { (document as any).fonts.add(ff); continueRender(h); }).catch(() => continueRender(h));
}
type V3 = [number, number, number];
const cl = (t: number, a: number, b: number, from = 0, to = 1) =>
  interpolate(t, [a, b], [from, to], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const smooth = (k: number) => k * k * (3 - 2 * k);

// ===================================================================== декорации
const SAND = "#e3c487", SAND_D = "#c9a66a", STONE = "#ecd6a2", WOOD = "#8a5a33";

const Ground: React.FC<{ c?: string }> = ({ c = SAND }) => <Box p={[0, -0.05, -5]} s={[60, 0.1, 50]} c={c} line={false} r={0.95} />;

const Pyramid: React.FC<{ p: V3; r: number; h: number; c?: string; built?: number }> = ({ p, r, h, c = "#e9d39b", built = 1 }) => (
  <group position={p}>
    <mesh position={[0, (h * built) / 2, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
      {built >= 1 ? <coneGeometry args={[r, h, 4]} /> : <cylinderGeometry args={[r * (1 - built), r, h * built, 4]} />}
      <meshStandardMaterial color={c} roughness={0.9} flatShading />
    </mesh>
  </group>
);

const Palm: React.FC<{ p: V3; h?: number }> = ({ p, h = 2.6 }) => (
  <group position={p}>
    <mesh position={[0, h / 2, 0]} rotation={[0, 0, 0.06]} castShadow><cylinderGeometry args={[0.07, 0.11, h, 7]} /><meshStandardMaterial color="#8b6239" /></mesh>
    {Array.from({ length: 7 }, (_, i) => (
      <mesh key={i} position={[Math.cos((i / 7) * 6.28) * 0.45, h - 0.05, Math.sin((i / 7) * 6.28) * 0.45]} rotation={[Math.sin((i / 7) * 6.28) * 0.5, -(i / 7) * 6.28, -Math.cos((i / 7) * 6.28) * 0.5]} castShadow>
        <boxGeometry args={[1.0, 0.03, 0.22]} /><meshStandardMaterial color="#3f8a4b" />
      </mesh>
    ))}
  </group>
);

const Sledge: React.FC<{ p: V3; rotZ?: number; block?: boolean }> = ({ p, rotZ = 0, block = true }) => (
  <group position={p} rotation={[0, 0, rotZ]}>
    {[-0.35, 0.35].map((z) => <Box key={z} p={[0, 0.06, z]} s={[1.7, 0.12, 0.12]} c={WOOD} />)}
    <Box p={[-0.9, 0.12, 0]} s={[0.12, 0.12, 0.84]} c={WOOD} />
    <Box p={[0, 0.16, 0]} s={[1.4, 0.08, 0.9]} c="#a06a3c" />
    {block ? <Box p={[0, 0.7, 0]} s={[1.2, 1.0, 1.0]} c={STONE} r={0.95} /> : null}
  </group>
);

const Jar: React.FC<{ p: V3; rot?: number; s?: number }> = ({ p, rot = 0, s = 1 }) => (
  <group position={p} rotation={[0, 0, rot]} scale={s}>
    <mesh castShadow><sphereGeometry args={[0.14, 14, 12]} /><meshStandardMaterial color="#c4703a" /></mesh>
    <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[0.06, 0.08, 0.12, 12]} /><meshStandardMaterial color="#b1612f" /></mesh>
    <mesh position={[0, 0, 0.12]}><boxGeometry args={[0.2, 0.03, 0.01]} /><meshStandardMaterial color="#2a1d1a" /></mesh>
  </group>
);

// отрезок-канат между двумя точками
const Rope: React.FC<{ a: V3; b: V3; w?: number }> = ({ a, b, w = 0.045 }) => {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const mid = va.clone().add(vb).multiplyScalar(0.5), len = va.distanceTo(vb);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), vb.clone().sub(va).normalize());
  return <mesh position={mid} quaternion={q} castShadow><boxGeometry args={[len, w, w]} /><meshStandardMaterial color="#b58a4c" /></mesh>;
};

const Rocks: React.FC = () => (<>
  {[[-3.2, -2.5, 0.5], [3.4, -3, 0.35], [-2.2, -5, 0.3], [4.5, -6, 0.6], [2.4, 1.6, 0.25], [-4, 1, 0.4]].map(([x, z, s], i) =>
    <Box key={i} p={[x, s / 2, z]} s={[s * 1.3, s, s]} c={i % 2 ? "#c9ab78" : "#b89766"} rot={[0, i, 0]} />)}
</>);

// ===================================================================== персонажи
const MERU = { body: "#efe6cf", hair: "bowl" as const };
const KHENTI = { body: "#f6f2e8", hair: "long" as const, tie: "#c0392b" };
const WORK = [{ body: "#d9b98a", hair: "spiky" as const }, { body: "#e8d9b5", hair: "bowl" as const }, { body: "#cfa97a", hair: "slick" as const }];
const pull = (t: number): [number, number, number][] => [[t, -0.42, HIP + 0.22]];
const pullB = (t: number): [number, number, number][] => [[t, -0.3, HIP + 0.26]];

// ===================================================================== шоты
// 1. Хук: Меру упирается в блок
const Shot1: React.FC = () => {
  const meru: Actor = { pos: [-0.85, 0, 0.35], seed: 1, look: MERU,
    expr: [[0, "shock"], [1.2, "nervous"], [2.2, "shock"], [3.0, "shout"], [3.8, "blank"]],
    handF: [[0, 0.32, HIP + 0.34]], handB: [[0, 0.42, HIP + 0.4]], lean: [[0, 0.22, 0]], talk: [[0, 0.5]] };
  return (<>
    <Ground /><Rocks />
    <Sledge p={[0.55, 0, 0]} />
    <Pyramid p={[2.5, 0, -16]} r={7} h={8} built={0.6} />
    <Pyramid p={[-7, 0, -19]} r={5} h={6} />
    <Palm p={[-2.6, 0, -2.5]} /><Palm p={[3.0, 0, -3.5]} h={3} />
    <Doodle a={meru} />
  </>);
};

// 2–3. Бригада тянет; сухой песок → мокрый
const PullScene: React.FC<{ wet: boolean }> = ({ wet }) => {
  const sec = useSec();
  const dx = wet ? -1.6 * smooth(cl(sec, 18.3, 22.0)) : 0;
  const pile = wet ? cl(sec, 16.2, 18.3, 1, 0) : cl(sec, 9.5, 12.3, 0.2, 1);
  const wetK = wet ? smooth(cl(sec, 15.9, 17.6)) : 0;
  const jog = !wet && sec > 9.5 ? Math.sin(sec * 9) * 0.015 : 0;
  const ex = (base: number): [number, string][] => wet
    ? [[13.1, "nervous"], [14.6 + base * 0.2, "realize"], [18.3, "laugh"], [19.5 + base * 0.3, "grin"], [21.0, "proud"]]
    : [[4.6, "neutral"], [6.0 + base * 0.3, "grin"], [7.5, "stern"], [9.5, "nervous"], [10.9 + base * 0.2, "shock"], [12.3, "shout"]];
  const workers: Actor[] = [-0.5, -1.25, -2.0].map((x, i) => ({
    pos: [x, 0, i === 0 ? 0.25 : -0.05 * i] as V3, seed: 10 + i, look: i === 0 ? MERU : WORK[i],
    expr: i === 0 ? (wet ? [[13.1, "nervous"], [14.6, "realize"], [18.3, "laugh"], [19.5, "grin"], [21.0, "proud"]] : [[4.6, "grin"], [5.7, "proud"], [7.5, "neutral"], [9.5, "nervous"], [10.9, "shock"], [12.3, "shout"]]) : ex(i),
    handF: pull(0), handB: pullB(0), lean: [[0, wet && sec > 18.3 ? -0.12 : -0.3, 0]], talk: i === 0 && !wet ? [[12.3, 12.9]] : [],
  }));
  const khenti: Actor = { pos: [1.55, 0, 0.75], seed: 7, look: KHENTI,
    expr: [[13.1, "stern"], [14.2, "smug"], [15.8, "blank"], [18.3, "realize"], [19.3, "proud"], [21.5, "grin"]],
    handB: [[13.1, 0.2, HIP + 0.06], [15.4, 0.2, HIP + 0.06], [15.7, -0.1, HIP + 0.55]], talk: [] };
  const jarRot = wet ? cl(sec, 15.5, 16.0, 0, 2.0) * (sec < 17.8 ? 1 : cl(sec, 17.8, 18.3, 1, 0)) : 0;
  return (<>
    <Ground /><Rocks />
    <Pyramid p={[3, 0, -16]} r={7} h={8} built={0.6} /><Pyramid p={[-7, 0, -19]} r={5} h={6} />
    <Palm p={[3.6, 0, -2.5]} /><Palm p={[-3.6, 0, -3.2]} h={3} />
    {wetK > 0 ? <Box p={[0.9 - 1.6 * wetK, 0.005, 0]} s={[3.2 * wetK + 0.01, 0.012, 1.1]} c="#a9844f" line={false} r={0.3} /> : null}
    <group position={[dx, jog, 0]}>
      <Sledge p={[1.95, 0, 0]} />
      <Box p={[1.0, 0.12 * pile, 0]} s={[0.32, 0.26 * pile + 0.01, 1.0]} c={SAND_D} line={false} />
      <Rope a={[1.08, 0.22, 0]} b={[-2.6, 0.62, 0]} />
      {workers.map((a, i) => <Doodle key={i} a={a} />)}
    </group>
    {wet ? <>
      <Doodle a={khenti} />
      {jarRot < 0.05 && sec < 15.5 ? <Jar p={[1.78, 0.5, 0.78]} /> : <Jar p={[1.45, 1.0, 0.78]} rot={jarRot} />}
      {sec > 15.9 && sec < 17.8 ? <mesh position={[1.25, 0.5, 0.76]}><boxGeometry args={[0.05, 0.9, 0.05]} /><meshStandardMaterial color="#7fc6ff" emissive="#5aa9ff" emissiveIntensity={0.4} transparent opacity={0.8} /></mesh> : null}
    </> : null}
  </>);
};

// 4. Масштаб: дорога до горизонта и тысячи блоков
const Scale: React.FC = () => {
  const meru: Actor = { pos: [0.3, 0, 0.6], seed: 1, look: MERU,
    expr: [[22.0, "proud"], [23.5, "smug"], [25.1, "grin"], [27.4, "realize"], [28.2, "shock"], [29.6, "nervous"], [30.3, "shock"]],
    handB: [[22, 0.2, HIP + 0.06], [26.3, 0.2, HIP + 0.06], [26.6, 0.4, HIP + 0.45], [27.2, 0.4, HIP + 0.45], [27.4, 0.2, HIP + 0.06]] };
  const blocks: JSX.Element[] = [];
  for (let i = 0; i < 9; i++) blocks.push(<Sledge key={"r" + i} p={[0.3 - i * 0.15, 0, -1.6 - i * 1.6]} />);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) blocks.push(<Box key={r + "_" + c} p={[-2.2 - c * 1.05, 0.45, -2.0 - r * 1.1]} s={[0.95, 0.9, 0.95]} c={(r + c) % 2 ? STONE : "#d1b783"} />);
  for (let c = 0; c < 4; c++) blocks.push(<Box key={"t" + c} p={[-2.7 - c * 1.05, 1.35, -2.5]} s={[0.95, 0.9, 0.95]} c={STONE} />);
  return (<>
    <Ground /><Rocks />
    <Box p={[0.3, 0.004, -9]} s={[1.6, 0.01, 22]} c="#cfae73" line={false} />
    {blocks}
    <Pyramid p={[0, 0, -13]} r={4.5} h={5.2} built={0.55} />
    <Palm p={[2.6, 0, -1.5]} /><Palm p={[3.2, 0, -6]} h={3} /><Palm p={[2.2, 0, -10]} />
    <Doodle a={meru} />
  </>);
};

// 5. Рукав Нила: лодка везёт блок
const River: React.FC = () => {
  const sec = useSec();
  const bx = interpolate(sec, [31.2, 37.7], [1.6, -1.2]);
  const meru: Actor = { pos: [0, 1.2, 0.05], seed: 1, look: MERU,
    expr: [[31.2, "grin"], [32.3, "proud"], [33.4, "realize"], [34.6, "smug"], [36.0, "proud"], [36.8, "laugh"]],
    handF: [[31.2, -0.2, HIP + 0.06], [35.3, -0.2, HIP + 0.06], [35.6, -0.3, HEAD_Z + 0.08]],
    handB: [[31.2, 0.2, HIP + 0.06], [35.3, 0.2, HIP + 0.06], [35.6, 0.3, HEAD_Z + 0.08]], lean: [[35.3, 0, 0], [35.8, 0.15, 0]] };
  return (<>
    <Ground />
    <Box p={[0, -0.03, 0]} s={[40, 0.06, 3.6]} c="#2f7fc6" line={false} r={0.15} metal={0.1} />
    {[-1.95, 1.95].map((z) => <Box key={z} p={[0, 0.04, z]} s={[40, 0.08, 0.3]} c="#6ca04d" line={false} />)}
    <Palm p={[-3.4, 0, -2.6]} /><Palm p={[-1.6, 0, -3.0]} h={3.1} /><Palm p={[1.4, 0, -2.7]} h={2.4} /><Palm p={[3.4, 0, -3.1]} />
    {[-2.6, -0.4, 2.6].map((x, i) => <mesh key={i} position={[x, 0.5, -2.2]}><cylinderGeometry args={[0.02, 0.02, 1, 5]} /><meshStandardMaterial color="#5f8f3a" /></mesh>)}
    <Pyramid p={[1.5, 0, -14]} r={6} h={7} built={0.6} />
    <group position={[bx, Math.sin(sec * 2) * 0.03, 0]} rotation={[Math.sin(sec * 1.6) * 0.02, 0, 0]}>
      <Box p={[0, 0.18, 0]} s={[3.0, 0.36, 1.1]} c="#7a4a2c" />
      <Box p={[1.6, 0.35, 0]} s={[0.4, 0.3, 0.7]} c="#7a4a2c" rot={[0, 0, 0.5]} />
      <Box p={[-1.6, 0.35, 0]} s={[0.4, 0.3, 0.7]} c="#7a4a2c" rot={[0, 0, -0.5]} />
      <Box p={[0.9, 1.5, -0.3]} s={[0.08, 2.6, 0.08]} c={WOOD} />
      <Box p={[0.9, 1.9, -0.25]} s={[1.3, 1.5, 0.03]} c="#f1e7cf" />
      <Box p={[-0.3, 0.8, 0]} s={[1.1, 0.85, 0.9]} c={STONE} />
      <group position={[-0.3, 0, 0]}><Doodle a={meru} /></group>
    </group>
  </>);
};

// 6. Пандус со столбами
const ANG = 0.38, LEN = 4.2, C0: V3 = [0.2, 0.78, 0];
const onRamp = (u: number, h = 0): V3 => [C0[0] + (u - 0.5) * LEN * Math.cos(ANG) - h * Math.sin(ANG), C0[1] + (u - 0.5) * LEN * Math.sin(ANG) + h * Math.cos(ANG), 0];
const Ramp: React.FC = () => {
  const sec = useSec();
  const steps = [40.0, 41.3, 42.6, 44.0, 45.4];
  let u = 0.18; for (const s of steps) u += 0.1 * smooth(cl(sec, s, s + 0.6));
  const top = onRamp(1, 0.15);
  const blockP = onRamp(u, 0.15);
  const post: V3 = [top[0] + 0.25, top[1] + 0.45, -0.25];
  const tug = (s: number) => steps.some((x) => s > x && s < x + 0.6);
  const work = (x: number, i: number): Actor => ({ pos: [x, top[1] - 0.02, i === 0 ? 0.2 : -0.1], seed: 20 + i, look: i === 0 ? MERU : WORK[i],
    expr: i === 0 ? [[37.7, "stern"], [39.7, "shout"], [40.6, "nervous"], [41.7, "proud"], [42.6, "shout"], [44.4, "realize"], [45.4, "proud"]]
      : [[37.7, "nervous"], [40.0, "shout"], [41.3 + i * 0.2, "stern"], [42.6, "shout"], [44.0, "grin"], [45.4, "laugh"]],
    handF: [[0, -0.42, HIP + 0.24]], handB: [[0, -0.3, HIP + 0.28]], lean: [[0, tug(sec) ? 0.32 : 0.18, 0]] });
  return (<>
    <Ground c="#d8b57a" />
    <Box p={C0} s={[LEN, 0.3, 1.6]} c="#c9a774" rot={[0, 0, ANG]} />
    <Box p={[3.6, (top[1] - 0.15) / 2, -0.2]} s={[3.2, top[1] - 0.15, 2.4]} c="#d6bd8c" />
    <Box p={[0, 1.6, -2.2]} s={[12, 3.2, 1]} c="#e2cfa3" />
    {[0.1, 0.35, 0.6, 0.85].map((k) => { const q = onRamp(k, 0); return <Box key={k} p={[q[0], q[1] + 0.35, -0.95]} s={[0.12, 0.8, 0.12]} c={WOOD} />; })}
    {[0.1, 0.35, 0.6, 0.85].map((k) => { const q = onRamp(k, 0); return <Box key={"st" + k} p={[q[0], q[1] - 0.02, 0.95]} s={[0.5, 0.1, 0.35]} c="#bfa06c" rot={[0, 0, ANG]} />; })}
    <Box p={[post[0], post[1] - 0.1, post[2]]} s={[0.16, 1.1, 0.16]} c={WOOD} />
    <group position={blockP} rotation={[0, 0, ANG]}><Sledge p={[0, -0.15, 0]} /></group>
    <Rope a={[blockP[0] + 0.85 * Math.cos(ANG), blockP[1] + 0.85 * Math.sin(ANG) + 0.1, 0]} b={[post[0], post[1] + 0.3, post[2]]} />
    <Rope a={[post[0], post[1] + 0.3, post[2]]} b={[top[0] + 1.6, top[1] + 0.6, 0.05]} />
    <Doodle a={work(top[0] + 0.85, 0)} /><Doodle a={work(top[0] + 1.55, 1)} />
    <Palm p={[-2.6, 0, -1.2]} />
  </>);
};

// 7–8. Финал на закате + гэг с кувшином
const Finale: React.FC = () => {
  const sec = useSec();
  const meru: Actor = { pos: [-0.55, 0, 0.6], seed: 1, look: MERU,
    expr: [[46.2, "proud"], [47.4, "grin"], [48.6, "smug"], [49.9, "proud"], [50.5, "grin"], [51.6, "holdlaugh"], [52.5, "laugh"]],
    handB: [[46.2, 0.2, HIP + 0.06], [47.2, 0.2, HIP + 0.06], [47.5, 0.42, HIP + 0.55], [48.4, 0.42, HIP + 0.55], [48.7, 0.2, HIP + 0.06]] };
  const khenti: Actor = { pos: [0.55, 0, 0.45], seed: 7, look: KHENTI,
    expr: [[46.2, "smug"], [47.4, "proud"], [49.0, "grin"], [49.9, "proud"], [50.5, "blank"], [51.3, "realize"], [52.0, "shout"]],
    handB: [[46.2, 0.2, HIP + 0.06], [50.4, 0.2, HIP + 0.06], [50.7, 0.3, HEAD_Z + 0.25]], talk: [[52.0, 52.8]] };
  const shake = sec > 50.7 ? Math.sin(sec * 30) * 0.25 : 0;
  const drop = cl(sec, 51.4, 52.2);
  return (<>
    <Ground c="#e0b678" /><Rocks />
    <Pyramid p={[0.3, 0, -8.5]} r={5.2} h={6.4} c="#f2dfae" />
    <Pyramid p={[-6.5, 0, -14]} r={3.6} h={4.4} /><Pyramid p={[6, 0, -15]} r={3} h={3.6} />
    <Palm p={[-2.4, 0, -1.6]} /><Palm p={[2.6, 0, -2.2]} h={3} />
    <Doodle a={meru} /><Doodle a={khenti} />
    {sec < 50.4 ? <Jar p={[0.95, 0.5, 0.5]} /> : <Jar p={[0.85 + shake * 0.1, 1.6, 0.5]} rot={Math.PI + shake} s={bonkAt(sec, 52.0, 0.3)} />}
    {drop > 0 && drop < 1 ? <mesh position={[0.85, 1.4 - drop * 1.3, 0.5]}><sphereGeometry args={[0.035, 10, 8]} /><meshStandardMaterial color="#7fc6ff" emissive="#5aa9ff" emissiveIntensity={0.6} /></mesh> : null}
  </>);
};

const SHOTS: { t0: number; t1: number; el: React.ReactNode }[] = [
  { t0: 0.0, t1: 4.6, el: <Scene3D t0={0} bg="#8fd0ff" cam={[[0, [0.9, 1.05, 3.9], [-0.1, 0.95, 0], 72], [4.6, [0.4, 1.05, 3.4], [-0.1, 0.95, 0], 72]]} focus={[-0.85, 1.0, 0.35]}><Shot1 /></Scene3D> },
  { t0: 4.6, t1: 13.1, el: <Scene3D t0={4.6} bg="#8fd0ff" cam={[[4.6, [-0.4, 1.25, 4.4], [0.0, 0.8, 0], 72], [13.1, [0.1, 1.2, 4.0], [0.0, 0.8, 0], 72]]} focus={[-0.5, 1.0, 0.25]}><PullScene wet={false} /></Scene3D> },
  { t0: 13.1, t1: 22.0, el: <Scene3D t0={13.1} bg="#8fd0ff" cam={[[13.1, [0.6, 1.25, 4.2], [0.4, 0.8, 0], 72], [18.3, [0.4, 1.25, 4.1], [0.2, 0.8, 0], 72], [22.0, [-0.6, 1.25, 4.1], [-0.9, 0.8, 0], 72]]} focus={[0.5, 1.0, 0.4]}><PullScene wet /></Scene3D> },
  { t0: 22.0, t1: 31.2, el: <Scene3D t0={22.0} bg="#8fd0ff" cam={[[22.0, [0.9, 1.25, 2.7], [0.2, 1.0, 0], 72], [27.0, [1.0, 1.4, 3.2], [0.2, 0.95, -1], 72], [31.2, [1.4, 4.2, 7.0], [0.0, 0.6, -6], 72]]} focus={[0.3, 1.0, 0.6]}><Scale /></Scene3D> },
  { t0: 31.2, t1: 37.7, el: <Scene3D t0={31.2} bg="#9ad6ff" cam={[[31.2, [0.6, 1.9, 4.6], [0.2, 1.3, 0], 72], [37.7, [-0.6, 1.8, 4.2], [-0.8, 1.3, 0], 72]]} focus={[0.2, 1.8, 0]}><River /></Scene3D> },
  { t0: 37.7, t1: 46.2, el: <Scene3D t0={37.7} bg="#8fd0ff" cam={[[37.7, [1.0, 1.6, 6.2], [1.0, 1.3, 0], 72], [46.2, [1.5, 1.8, 5.7], [1.2, 1.4, 0], 72]]} focus={[2.6, 2.2, 0.2]}><Ramp /></Scene3D> },
  { t0: 46.2, t1: 53.5, el: <Scene3D t0={46.2} bg="#f6a65a" cam={[[46.2, [-1.0, 1.15, 3.0], [0, 1.1, 0], 72], [50.5, [0.4, 1.1, 2.6], [0.1, 1.15, 0], 72], [53.5, [0.6, 1.1, 2.2], [0.2, 1.2, 0], 70]]} focus={[0.0, 1.1, 0.5]}><Finale /></Scene3D> },
];

// ===================================================================== плашки (формат «STOP! + тумблеры»)
const Pill: React.FC<{ label: string; appearF: number; onF: number; f: number }> = ({ label, appearF, onF, f }) => {
  const { fps } = useVideoConfig();
  const s = spring({ frame: f - appearF, fps, config: { damping: 12, stiffness: 220 } });
  const knob = f >= onF ? spring({ frame: f - onF, fps, config: { damping: 14, stiffness: 260 } }) : 0;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 22, background: "#fbf7ee", border: "7px solid #111", borderRadius: 60,
      padding: "14px 34px 14px 18px", boxShadow: "0 9px 0 rgba(0,0,0,0.35)", transform: `scale(${s})`, transformOrigin: "left center" }}>
      <div style={{ width: 110, height: 60, borderRadius: 30, border: "6px solid #111", background: knob > 0.5 ? "#2fbf5a" : "#cfcac0", position: "relative" }}>
        <div style={{ position: "absolute", top: 5, left: 6 + knob * 50, width: 38, height: 38, borderRadius: 19, background: "#fff", border: "5px solid #111" }} />
      </div>
      <div style={{ fontFamily, fontWeight: 900, fontSize: 52, color: "#111", letterSpacing: 1 }}>{label}</div>
    </div>
  );
};

const TOGGLES = [
  { label: "1/3 МОКРЫЙ ПЕСОК", show: [13.1, 22.0], on: 15.8 },
  { label: "2/3 РЕКА", show: [31.2, 37.7], on: 32.3 },
  { label: "3/3 КАНАТЫ", show: [37.7, 46.2], on: 41.3 },
];
const FINAL_LABELS = ["МОКРЫЙ ПЕСОК", "РЕКА", "КАНАТЫ"];
const FINAL_AT = [46.2, 47.4, 48.0];

const Overlays: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / FPS;
  const stop = spring({ frame: f, fps, config: { damping: 9, stiffness: 260 } });
  return (
    <AbsoluteFill>
      {t < 1.7 ? (
        <AbsoluteFill style={{ alignItems: "center", paddingTop: 300 }}>
          <div style={{ fontFamily, fontWeight: 900, fontSize: 130, color: "#fff", background: "#e5322d", border: "9px solid #111", borderRadius: 40,
            padding: "6px 54px", transform: `scale(${stop}) rotate(-4deg)`, boxShadow: "0 12px 0 rgba(0,0,0,0.4)", opacity: cl(t, 1.4, 1.7, 1, 0) }}>‖ STOP!</div>
        </AbsoluteFill>) : null}
      {TOGGLES.map((g) => t >= g.show[0] && t < g.show[1] ? (
        <AbsoluteFill key={g.label} style={{ alignItems: "center", paddingTop: 230 }}>
          <Pill label={g.label} appearF={Math.round(g.show[0] * FPS)} onF={Math.round(g.on * FPS)} f={f} />
        </AbsoluteFill>) : null)}
      {t >= 46.2 && t < 50.5 ? (
        <AbsoluteFill style={{ paddingTop: 210, paddingLeft: 70, gap: 26 }}>
          {FINAL_LABELS.map((l, i) => t >= FINAL_AT[i] ? <Pill key={l} label={l} appearF={Math.round(FINAL_AT[i] * FPS)} onF={Math.round(FINAL_AT[i] * FPS) + 4} f={f} /> : null)}
        </AbsoluteFill>) : null}
    </AbsoluteFill>
  );
};

// ===================================================================== субтитры (ключевые слова — жёлтым)
const HL = new Set(["стоп", "колёс", "мокрый", "песок", "река", "реку", "канаты", "столб", "нила", "вдвое", "лодках", "пандус", "инженеры", "пить", "километров", "тонны", "поехали"]);
const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N},]/gu, "").replace(/,$/, "");
const Caption: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const g = plan.groups.find((x) => f >= x.start && f < Math.max(x.end, x.start + 6));
  if (!g) return null;
  const s = spring({ frame: f - g.start, fps, config: { damping: 11, stiffness: 240, mass: 0.55 } });
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 560 }}>
      <div style={{ fontFamily, fontWeight: 900, fontSize: 92, lineHeight: 1.05, color: "white", textAlign: "center", maxWidth: 920,
        transform: `scale(${interpolate(s, [0, 1], [0.72, 1])})`, WebkitTextStroke: "16px black", paintOrder: "stroke fill",
        textShadow: "0 6px 0 rgba(0,0,0,0.55)" }}>
        {g.text.split(" ").map((w, i) => <span key={i} style={{ color: HL.has(norm(w)) ? "#ffd21f" : "white" }}>{(i ? " " : "") + w}</span>)}
      </div>
    </AbsoluteFill>
  );
};

export const TOTAL = Math.round(SHOTS[SHOTS.length - 1].t1 * FPS);
export const Video: React.FC = () => {
  const { durationInFrames } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      {SHOTS.map((s, i) => (
        <Sequence key={i} from={Math.round(s.t0 * FPS)} durationInFrames={Math.round((s.t1 - s.t0) * FPS)}>{s.el}</Sequence>
      ))}
      <Audio src={staticFile(plan.voice)} />
      <Audio src={staticFile("music.wav")} loop
        volume={(f) => interpolate(f, [0, 20, durationInFrames - 45, durationInFrames], [0, 0.11, 0.11, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
      {[...TOGGLES.map((g) => g.on), ...FINAL_AT].map((t, i) => (
        <Sequence key={"c" + i} from={Math.round(t * FPS)} durationInFrames={10}><Audio src={staticFile("click.wav")} volume={0.5} /></Sequence>
      ))}
      <Overlays />
      <Caption />
    </AbsoluteFill>
  );
};
