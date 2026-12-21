"use client";

import { Line, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import katex from "katex";
import { type ComponentRef, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BufferAttribute, BufferGeometry, DoubleSide, Quaternion, Vector3 } from "three";
import { useCssColors } from "@/hooks/use-css-colors";
import { phase, useProgress, useReducedMotion, useSmoothed } from "@/hooks/use-motion";
import { niceStep, ticks } from "@/lib/ticks";
import { formatAngle, formatNumber } from "@/lib/format";
import {
  add,
  cross,
  dot,
  isZero,
  normalize,
  scale,
  sub,
  toPolar,
  type Vec3,
  vec,
  ZERO,
} from "@/lib/vectors/math";
import { scenePoints } from "@/lib/vectors/scene";
import { cn } from "@/lib/utils";
import { DRAW_MS, inkVar, type PlotProps } from "./plot-types";
import { ViewButton } from "./view-button";

type Triple = [number, number, number];

const COLOR_NAMES = [
  "--sheet",
  "--grid-minor",
  "--grid-major",
  "--grid-axis",
  "--ink-a",
  "--ink-b",
  "--ink-c",
  "--ink-d",
  "--ink-e",
  "--ink-r",
] as const;

/** Longest side of the drawing, in scene units. */
const WORLD = 4;

const DEG = Math.PI / 180;
const FOV = 32;
const VIEWS = {
  home: { azimuth: 32 * DEG, elevation: 24 * DEG },
  xy: { azimuth: -90 * DEG, elevation: 89.9 * DEG },
  xz: { azimuth: -90 * DEG, elevation: 0 },
  yz: { azimuth: 0, elevation: 0 },
} as const;
type ViewName = keyof typeof VIEWS;

export default function Plot3D(props: PlotProps) {
  const [view, setView] = useState<{ name: ViewName; n: number }>({ name: "home", n: 0 });
  const [supported] = useState(hasWebGL);
  const look = (name: ViewName) => setView((v) => ({ name, n: v.n + 1 }));
  const box = bounds(scenePoints(props.vectors.map((v) => v.value), props.scene));

  if (!supported) {
    return (
      <p className="absolute inset-0 grid place-items-center p-8 text-center text-muted-foreground">
        This browser can&rsquo;t draw in 3D because WebGL is turned off. The working still gives the
        full answer.
      </p>
    );
  }

  return (
    <div className="absolute inset-0">
      <div role="img" aria-label={props.description} className="absolute inset-0 cursor-move">
        <Canvas
          flat
          frameloop="demand"
          dpr={[1, 2]}
          camera={{ fov: FOV, near: 0.1, far: 100, up: [0, 0, 1], position: [6, 4, 3.5] }}
        >
          <CameraRig view={view} box={box} />
          <Drawing {...props} box={box} />
        </Canvas>
      </div>
      <div className="absolute right-3 bottom-3 flex items-center gap-1">
        <ViewButton label="Look straight down at the xy-plane" onClick={() => look("xy")}>
          xy
        </ViewButton>
        <ViewButton label="Look at the xz-plane" onClick={() => look("xz")}>
          xz
        </ViewButton>
        <ViewButton label="Look at the yz-plane" onClick={() => look("yz")}>
          yz
        </ViewButton>
        <ViewButton className="px-2.5" onClick={() => look("home")}>
          Reset
        </ViewButton>
      </div>
    </div>
  );
}

function hasWebGL(): boolean {
  return document.createElement("canvas").getContext("webgl2") !== null;
}

// ---------------------------------------------------------------- camera

type Box = ReturnType<typeof bounds>;

/** Centre of the box, and how much to scale it to fill the scene. */
function frameOf({ x, y, z }: Box) {
  const longest = Math.max(x.hi - x.lo, y.hi - y.lo, z.hi - z.lo);
  return {
    center: vec((x.lo + x.hi) / 2, (y.lo + y.hi) / 2, (z.lo + z.hi) / 2),
    scale: WORLD / longest,
  };
}

/** Nearest distance from which every corner of the box is on screen. */
function fitDistance(box: Box, azimuth: number, elevation: number, aspect: number): number {
  const { center, scale: s } = frameOf(box);
  const tall = Math.tan((FOV / 2) * DEG) * 0.86; // leaves room for labels
  const wide = tall * aspect;
  const toEye = vec(
    Math.cos(elevation) * Math.cos(azimuth),
    Math.cos(elevation) * Math.sin(azimuth),
    Math.sin(elevation),
  );
  const right = vec(-Math.sin(azimuth), Math.cos(azimuth));
  const up = cross(toEye, right);
  let distance = 0;
  for (const x of [box.x.lo, box.x.hi + box.reach]) {
    for (const y of [box.y.lo, box.y.hi + box.reach]) {
      for (const z of [box.z.lo, box.z.hi + box.reach]) {
        const p = scale(sub(vec(x, y, z), center), s);
        const spread = Math.max(Math.abs(dot(p, right)) / wide, Math.abs(dot(p, up)) / tall);
        distance = Math.max(distance, dot(p, toEye) + spread);
      }
    }
  }
  return distance;
}

function CameraRig({ view, box }: { view: { name: ViewName; n: number }; box: Box }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const moving = useRef(true);
  const placed = useRef(false);
  /** The preset being held, or null once the reader has turned the plot by hand. */
  const heading = useRef<ViewName | null>("home");
  const reduced = useReducedMotion();
  const invalidate = useThree((s) => s.invalidate);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const shape = JSON.stringify(box);

  useEffect(() => {
    heading.current = view.name;
  }, [view]);

  useEffect(() => {
    moving.current = true;
    invalidate();
  }, [view, shape, aspect, invalidate]);

  useFrame(({ camera }, delta) => {
    if (!moving.current) return;
    const { x, y, z } = camera.position;
    const now = {
      azimuth: Math.atan2(y, x),
      elevation: Math.atan2(z, Math.hypot(x, y)),
      distance: camera.position.length(),
    };
    const { azimuth, elevation } = heading.current ? VIEWS[heading.current] : now;
    const distance = fitDistance(box, azimuth, elevation, aspect);

    const turn = Math.atan2(Math.sin(azimuth - now.azimuth), Math.cos(azimuth - now.azimuth));
    const rise = elevation - now.elevation;
    const zoom = distance - now.distance;
    const done = Math.abs(turn) < 1e-3 && Math.abs(rise) < 1e-3 && Math.abs(zoom) < 1e-2;
    const k = reduced || !placed.current || done ? 1 : 1 - Math.exp(-Math.min(delta, 0.05) * 9);

    const az = now.azimuth + turn * k;
    const el = now.elevation + rise * k;
    const d = now.distance + zoom * k;
    camera.position.set(
      d * Math.cos(el) * Math.cos(az),
      d * Math.cos(el) * Math.sin(az),
      d * Math.sin(el),
    );
    controls.current?.target.set(0, 0, 0);
    controls.current?.update();
    placed.current = true;

    if (k === 1) moving.current = false;
    else invalidate();
  });

  return (
    <OrbitControls
      ref={controls}
      enablePan={false}
      minDistance={2}
      maxDistance={60}
      onStart={() => {
        moving.current = false;
        heading.current = null;
      }}
    />
  );
}

// ---------------------------------------------------------------- the drawing

function bounds(points: Vec3[]) {
  const range = (values: number[]) => [Math.min(...values), Math.max(...values)] as const;
  const raw = {
    x: range(points.map((p) => p.x)),
    y: range(points.map((p) => p.y)),
    z: range(points.map((p) => p.z)),
  };
  const span = Math.max(...Object.values(raw).map(([lo, hi]) => hi - lo)) || 2;
  const step = niceStep(span / 6);
  const round = ([lo, hi]: readonly [number, number]) => ({
    lo: Math.floor(lo / step + 1e-9) * step,
    hi: Math.max(Math.ceil(hi / step - 1e-9) * step, step * 2),
  });
  return {
    x: round(raw.x),
    y: round(raw.y),
    z: round(raw.z),
    step,
    /** How far the axes run past the last tick. */
    reach: step * 0.6,
  };
}

function Drawing({
  vectors,
  op,
  scene,
  run,
  unit,
  showComponents,
  showAngles,
  activeId,
  box,
}: PlotProps & { box: Box }) {
  const colors = useCssColors(COLOR_NAMES);
  const inkOf = (id: PlotProps["vectors"][number]["id"] | "R") =>
    colors[inkVar(id) as (typeof COLOR_NAMES)[number]];

  const frame = frameOf(box);
  const [cx, cy, cz, logS] = useSmoothed([
    frame.center.x,
    frame.center.y,
    frame.center.z,
    Math.log(frame.scale),
  ]);
  const s = Math.exp(logS);
  const at = (p: Vec3): Triple => [(p.x - cx) * s, (p.y - cy) * s, (p.z - cz) * s];

  const t = useProgress(run, DRAW_MS);
  const slide = phase(t, 0, 0.5);
  const reveal = phase(t, 0.45, 1);
  const settled = reveal > 0.98;

  const solved = scene !== null;
  const result = scene?.result && !isZero(scene.result) ? scene.result : null;
  const detailed = vectors.filter((v) => !v.muted && (!solved || v.id === activeId));
  // Labels for several vectors collide from most angles, so only the one being edited gets them.
  const labelled = (id: string) => id === activeId;

  return (
    <>
      <ambientLight intensity={2.3} />
      <directionalLight position={[4, -3, 8]} intensity={1.4} />

      <Frame box={box} at={at} colors={colors} />

      {scene?.area && (
        <Area
          corners={[ZERO, scene.area[0], add(...scene.area), scene.area[1]].map((p) =>
            at(scale(p, slide)),
          )}
          color={inkOf("R")}
        />
      )}

      {detailed.map((v, i) => (
        <Guides
          key={v.id}
          name={v.id}
          value={v.value}
          at={at}
          s={s}
          color={inkOf(v.id)}
          radius={0.55 + i * 0.28}
          unit={unit}
          components={showComponents}
          angles={showAngles}
          labels={labelled(v.id)}
        />
      ))}
      {result && settled && (
        <Guides
          name="R"
          value={result}
          at={at}
          s={s}
          color={inkOf("R")}
          radius={0.55 + detailed.length * 0.28}
          unit={unit}
          components={showComponents && op !== "cross"}
          angles={showAngles && op !== "cross"}
          labels={false}
        />
      )}

      {vectors.map((v) => {
        const next = scene?.ghosts.find((g) => isZero(sub(g.from, v.value)));
        const lean = next ? sub(normalize(v.value), normalize(next.value)) : v.value;
        return (
          <group key={v.id}>
            <Arrow
              from={at(ZERO)}
              to={at(v.value)}
              color={inkOf(v.id)}
              radius={v.id === activeId ? 0.034 : 0.027}
              opacity={v.muted ? 0.3 : 1}
            />
            <Mark
              position={offset(at(v.value), isZero(lean) ? vec(0, 0, 1) : lean, 0.2)}
              color={inkOf(v.id)}
              className={cn("text-lg", v.muted && "opacity-40")}
              tex={`\\vec{${v.id}}`}
            />
          </group>
        );
      })}

      {scene?.ghosts.map((ghost, i) => {
        const from = scale(ghost.from, slide);
        const to = add(from, ghost.value);
        return (
          <group key={`${ghost.id}${i}`}>
            <Arrow from={at(from)} to={at(to)} color={inkOf(ghost.id)} radius={0.02} dashed />
            {settled && (
              <Mark
                position={offset(at(scale(add(from, to), 0.5)), vec(0, 0, 1), 0.18)}
                color={inkOf(ghost.id)}
                tex={ghost.tex}
              />
            )}
          </group>
        );
      })}

      {scene?.closing && reveal > 0.05 && (
        <Line
          points={scene.closing.map(at)}
          color={inkOf("R")}
          lineWidth={1.5}
          dashed
          dashSize={0.08}
          gapSize={0.07}
        />
      )}

      {scene?.projection && reveal > 0.02 && (
        <>
          <Line
            points={[at(scene.projection.tip), at(scene.projection.foot)]}
            color={inkOf(scene.projection.of)}
            lineWidth={1.5}
            dashed
            dashSize={0.07}
            gapSize={0.06}
          />
          {!isZero(scene.projection.foot) && (
            <Rod
              from={at(ZERO)}
              to={at(scale(scene.projection.foot, reveal))}
              color={inkOf("R")}
              radius={0.05}
            />
          )}
        </>
      )}

      {scene?.between && scene.between.angle > 1e-3 && (
        <BetweenArc
          {...scene.between}
          at={at}
          s={s}
          reveal={reveal}
          color={inkOf("R")}
          arrow={op === "cross"}
          label={formatAngle(scene.between.angle, unit)}
        />
      )}

      {result && (
        <>
          <Arrow from={at(ZERO)} to={at(scale(result, reveal))} color={inkOf("R")} radius={0.042} />
          {settled && (
            <Mark
              position={offset(at(result), result, 0.24)}
              color={inkOf("R")}
              className="text-xl"
              tex={"\\vec{R}"}
            />
          )}
        </>
      )}
    </>
  );
}

const offset = (p: Triple, direction: Vec3, by: number): Triple => {
  const u = normalize(direction);
  return [p[0] + u.x * by, p[1] + u.y * by, p[2] + u.z * by];
};

type At = (p: Vec3) => Triple;

/** Floor grid, axes and tick numbers. */
function Frame({
  box,
  at,
  colors,
}: {
  box: Box;
  at: At;
  colors: Record<(typeof COLOR_NAMES)[number], string>;
}) {
  const { x, y, z, step, reach } = box;
  const floor = [
    ...ticks(x.lo, x.hi, step).flatMap((n) => [at(vec(n, y.lo)), at(vec(n, y.hi))]),
    ...ticks(y.lo, y.hi, step).flatMap((n) => [at(vec(x.lo, n)), at(vec(x.hi, n))]),
  ];
  const axes = [
    { name: "x", lo: vec(x.lo, 0), hi: vec(x.hi + reach, 0), numbers: ticks(x.lo, x.hi, step).map((n) => [n, vec(n, 0)] as const) },
    { name: "y", lo: vec(0, y.lo), hi: vec(0, y.hi + reach), numbers: ticks(y.lo, y.hi, step).map((n) => [n, vec(0, n)] as const) },
    { name: "z", lo: vec(0, 0, z.lo), hi: vec(0, 0, z.hi + reach), numbers: ticks(z.lo, z.hi, step).map((n) => [n, vec(0, 0, n)] as const) },
  ];

  return (
    <>
      <Line points={floor} segments color={colors["--grid-major"]} lineWidth={1} />
      {axes.map(({ name, lo, hi, numbers }) => (
        <group key={name}>
          <Line points={[at(lo), at(hi)]} color={colors["--grid-axis"]} lineWidth={1.75} />
          <Mark
            position={offset(at(hi), sub(hi, lo), 0.14)}
            className="plot-axis-name"
            text={name}
          />
          {numbers
            .filter(([n]) => n !== 0)
            .map(([n, p]) => (
              <Mark
                key={n}
                position={offset(at(p), name === "z" ? vec(0, -1, 0) : vec(0, 0, -1), 0.13)}
                className="plot-tick"
                text={formatNumber(n)}
              />
            ))}
        </group>
      ))}
    </>
  );
}

/** Component path along x, then y, then z, plus the theta and phi arcs. */
function Guides({
  name,
  value,
  at,
  s,
  color,
  radius,
  unit,
  components,
  angles,
  labels,
}: {
  name: string;
  value: Vec3;
  at: At;
  s: number;
  color: string;
  radius: number;
  unit: PlotProps["unit"];
  components: boolean;
  angles: boolean;
  labels: boolean;
}) {
  const { x, y, z } = value;
  const { mag, theta, phi } = toPolar(value);
  if (mag === 0) return null;

  const corners = [ZERO, vec(x, 0), vec(x, y), value];
  const floorLength = Math.hypot(x, y);
  // Arcs are sized in scene units, but never longer than the arm they sit on.
  const thetaR = Math.min(radius, floorLength * s * 0.8) / s;
  const phiR = Math.min(radius, mag * s * 0.8) / s;
  const onFloor = (a: number, r: number) => vec(r * Math.cos(a), r * Math.sin(a));
  const fromZ = (a: number, r: number) =>
    vec(r * Math.sin(a) * Math.cos(theta), r * Math.sin(a) * Math.sin(theta), r * Math.cos(a));

  const legs = [
    { axis: "x", n: x, from: corners[0], to: corners[1] },
    { axis: "y", n: y, from: corners[1], to: corners[2] },
    { axis: "z", n: z, from: corners[2], to: corners[3] },
  ].filter((leg) => leg.n !== 0);

  return (
    <>
      {components &&
        legs.map((leg) => (
          <group key={leg.axis}>
            <Line
              points={[at(leg.from), at(leg.to)]}
              color={color}
              lineWidth={1.75}
              dashed
              dashSize={0.05}
              gapSize={0.06}
            />
            {labels && (
              <Mark
                position={at(scale(add(leg.from, leg.to), 0.5))}
                color={color}
                className="text-xs"
                tex={`${name}_${leg.axis} = ${formatNumber(leg.n, 2).replace("−", "-")}`}
              />
            )}
          </group>
        ))}
      {angles && floorLength > 0 && (
        <>
          <Line points={[at(ZERO), at(vec(x, y))]} color={color} lineWidth={1} transparent opacity={0.45} />
          {theta > 1e-3 && (
            <>
              <Line points={sweep((a) => at(onFloor(a, thetaR)), theta)} color={color} lineWidth={2} />
              {labels && (
                <Mark
                  position={at(onFloor(theta / 2, thetaR + 0.24 / s))}
                  color={color}
                  className="text-xs tabular-nums"
                  tex={"\\theta"}
                  text={formatAngle(theta, unit)}
                />
              )}
            </>
          )}
        </>
      )}
      {angles && z !== 0 && phi > 1e-3 && (
        <>
          <Line points={sweep((a) => at(fromZ(a, phiR)), phi)} color={color} lineWidth={2} />
          {labels && (
            <Mark
              position={at(fromZ(phi / 2, phiR + 0.22 / s))}
              color={color}
              className="text-xs tabular-nums"
              tex={"\\phi"}
              text={formatAngle(phi, unit)}
            />
          )}
        </>
      )}
    </>
  );
}

const sweep = (point: (angle: number) => Triple, angle: number, n = 40): Triple[] =>
  Array.from({ length: n + 1 }, (_, i) => point((angle * i) / n));

function BetweenArc({
  from,
  to,
  angle,
  at,
  s,
  reveal,
  color,
  arrow,
  label,
}: {
  from: Vec3;
  to: Vec3;
  angle: number;
  at: At;
  s: number;
  reveal: number;
  color: string;
  arrow: boolean;
  label: string;
}) {
  const u = normalize(from);
  // Unit vector in the plane of both, perpendicular to u. Antiparallel vectors leave the
  // plane undefined, so pick any perpendicular.
  let w = sub(normalize(to), scale(u, Math.cos(angle)));
  if (Math.hypot(w.x, w.y, w.z) < 1e-6) {
    w = Math.abs(u.z) < 0.9 ? vec(-u.y, u.x, 0) : vec(0, -u.z, u.y);
  }
  w = normalize(w);
  const r = 0.75 / s;
  const point = (a: number, radius = r) =>
    add(scale(u, Math.cos(a) * radius), scale(w, Math.sin(a) * radius));
  const square = !arrow && Math.abs(angle - Math.PI / 2) < 1e-6;
  const end = angle * Math.max(reveal, 0.02);

  return (
    <>
      <Line
        points={
          square
            ? [at(point(0, r / 2)), at(add(point(0, r / 2), point(angle, r / 2))), at(point(angle, r / 2))]
            : sweep((a) => at(point(a)), end)
        }
        color={color}
        lineWidth={2}
      />
      {arrow && reveal > 0.5 && (
        <Arrow from={at(point(end - Math.min(0.16, end)))} to={at(point(end))} color={color} radius={0.016} />
      )}
      {reveal > 0.98 && (
        <Mark
          position={at(point(angle / 2, r + 0.36 / s))}
          color={color}
          className="text-sm font-medium tabular-nums"
          text={label}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------- pieces

const UP = new Vector3(0, 1, 0);

function usePose(from: Triple, to: Triple) {
  const [ax, ay, az] = from;
  const [bx, by, bz] = to;
  return useMemo(() => {
    const direction = new Vector3(bx - ax, by - ay, bz - az);
    const length = direction.length();
    const quaternion = new Quaternion();
    if (length > 0) quaternion.setFromUnitVectors(UP, direction.divideScalar(length));
    return { length, quaternion };
  }, [ax, ay, az, bx, by, bz]);
}

function Arrow({
  from,
  to,
  color,
  radius,
  opacity = 1,
  dashed = false,
}: {
  from: Triple;
  to: Triple;
  color: string;
  radius: number;
  opacity?: number;
  dashed?: boolean;
}) {
  const { length, quaternion } = usePose(from, to);
  const ink = <meshLambertMaterial color={color} transparent={opacity < 1} opacity={opacity} />;

  if (length < 1e-3) {
    return (
      <mesh position={from}>
        <sphereGeometry args={[radius * 1.8, 16, 12]} />
        {ink}
      </mesh>
    );
  }

  const head = Math.min(length, radius * 8);
  const shaft = length - head;
  return (
    <group position={from} quaternion={quaternion}>
      {shaft > 0 &&
        (dashed ? (
          <Line
            points={[
              [0, 0, 0],
              [0, shaft, 0],
            ]}
            color={color}
            lineWidth={2.5}
            dashed
            dashSize={0.12}
            gapSize={0.08}
          />
        ) : (
          <mesh position={[0, shaft / 2, 0]}>
            <cylinderGeometry args={[radius, radius, shaft, 16]} />
            {ink}
          </mesh>
        ))}
      <mesh position={[0, shaft + head / 2, 0]}>
        <coneGeometry args={[radius * 2.9, head, 24]} />
        {ink}
      </mesh>
    </group>
  );
}

function Rod({ from, to, color, radius }: { from: Triple; to: Triple; color: string; radius: number }) {
  const { length, quaternion } = usePose(from, to);
  return (
    <group position={from} quaternion={quaternion}>
      <mesh position={[0, length / 2, 0]}>
        <cylinderGeometry args={[radius, radius, length, 16]} />
        <meshLambertMaterial color={color} />
      </mesh>
    </group>
  );
}

function Area({ corners, color }: { corners: Triple[]; color: string }) {
  const key = corners.flat().join(",");
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(key.split(",").map(Number)), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
  }, [key]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <>
      <mesh geometry={geometry}>
        <meshBasicMaterial color={color} transparent opacity={0.13} side={DoubleSide} depthWrite={false} />
      </mesh>
      <Line points={[...corners.slice(1), corners[0]]} color={color} lineWidth={1} transparent opacity={0.5} />
    </>
  );
}

/**
 * An HTML label pinned to a point in the scene. Written straight to the DOM: there can be
 * dozens, they move every frame, and the canvas cannot render HTML through React itself.
 */
function Mark({
  position: [x, y, z],
  color = "",
  className,
  tex = "",
  text = "",
}: {
  position: Triple;
  color?: string;
  className?: string;
  /** LaTeX from our own code, shown before `text`. */
  tex?: string;
  text?: string;
}) {
  const host = useThree((s) => s.gl.domElement.parentElement!);
  const invalidate = useThree((s) => s.invalidate);
  const label = useRef<HTMLSpanElement | null>(null);

  useLayoutEffect(() => {
    const span = document.createElement("span");
    span.setAttribute("aria-hidden", "true");
    span.style.visibility = "hidden";
    host.append(span);
    label.current = span;
    return () => span.remove();
  }, [host]);

  useLayoutEffect(() => {
    const span = label.current!;
    span.innerHTML = tex && katex.renderToString(tex, { throwOnError: false, output: "html" });
    if (text) span.append(tex ? ` ${text}` : text);
  }, [host, tex, text]);

  useLayoutEffect(() => {
    const span = label.current!;
    span.className = cn(
      "plot-label pointer-events-none absolute top-0 left-0 leading-none whitespace-nowrap select-none",
      className,
    );
    span.style.color = color;
    invalidate();
  }, [host, className, color, x, y, z, invalidate]);

  const point = useRef(new Vector3());
  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld();
    const p = point.current.set(x, y, z).project(camera);
    const span = label.current!;
    span.style.visibility = p.z < 1 ? "visible" : "hidden";
    span.style.transform = `translate(${((p.x + 1) / 2) * size.width}px, ${((1 - p.y) / 2) * size.height}px) translate(-50%, -50%)`;
  });

  return null;
}
