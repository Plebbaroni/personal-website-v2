"use client";

import React, { useEffect, useRef } from "react";
import classes from "./BeamBackground.module.css";

/*
 * Randomly generated beams that travel through a 3D box, snapping into sharp
 * turns as they go, with tails that fade out behind them. Rendered with a
 * slowly orbiting perspective camera on a plain 2D canvas.
 *
 * Colour matches the vertical metadata text: rgba(0,0,0,0.6) at opacity 0.7.
 */

type Vec3 = { x: number; y: number; z: number };

const BEAM_COUNT = 7;
// Beams live inside a wide box; |x| < CLEAR_X is kept empty for the main content.
const BOUND_X = 2.4;
const BOUND_Y = 1.3;
const BOUND_Z = 1.2;
const CLEAR_X = 1.15;
const SPEED = 0.35; // world units per second
const TRAIL_LENGTH = 2.6; // world units of visible tail
const MIN_SEG = 0.25;
const MAX_SEG = 0.9;
const MAX_SEGMENTS = 9; // turns before a beam stops and lets its tail run out
const BASE_ALPHA = 0.6 * 0.7;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const len = (v: Vec3) => Math.hypot(v.x, v.y, v.z);
const norm = (v: Vec3): Vec3 => {
  const l = len(v) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
};
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

function randomDir(): Vec3 {
  return norm({ x: rand(-1, 1), y: rand(-1, 1), z: rand(-1, 1) });
}

/**
 * A new heading that turns sharply away from `prev`, steering back inside the
 * box near its walls and away from the central content column.
 */
function sharpTurn(prev: Vec3, pos: Vec3): Vec3 {
  const side = Math.sign(pos.x) || 1;
  // How close we are to the outer walls (0..1) and to the clear column (0..1).
  const nearWallX = Math.max(0, (Math.abs(pos.x) - (BOUND_X - 0.6)) / 0.6);
  const nearClear = Math.max(0, 1 - (Math.abs(pos.x) - CLEAR_X) / 0.6);
  const nearY = Math.max(0, (Math.abs(pos.y) / BOUND_Y - 0.7) / 0.3);
  const nearZ = Math.max(0, (Math.abs(pos.z) / BOUND_Z - 0.7) / 0.3);

  for (let i = 0; i < 20; i++) {
    let d = randomDir();
    d = norm({
      x: d.x + side * (nearClear - nearWallX) * 1.5,
      y: d.y - Math.sign(pos.y) * nearY * 1.5,
      z: d.z - Math.sign(pos.z) * nearZ * 1.5,
    });
    // Angle between old and new heading of at least ~60°, so turns read as sharp.
    if (dot(d, prev) < 0.5) return d;
  }
  return norm({ x: side * (nearClear - nearWallX), y: -pos.y, z: -pos.z });
}

/** Distance along `dir` before `pos` would leave its lane (box walls or the clear column). */
function distanceToLaneEdge(pos: Vec3, dir: Vec3): number {
  let limit = Infinity;
  const hit = (p: number, d: number, wall: number) => {
    if (d > 1e-6) limit = Math.min(limit, (wall - p) / d);
    else if (d < -1e-6) limit = Math.min(limit, (-wall - p) / d);
  };
  hit(pos.y, dir.y, BOUND_Y);
  hit(pos.z, dir.z, BOUND_Z);
  // In x, a beam is confined to its own side: CLEAR_X <= |x| <= BOUND_X.
  const side = Math.sign(pos.x) || 1;
  const vx = dir.x * side; // positive = moving outward
  const ax = Math.abs(pos.x);
  if (vx > 1e-6) limit = Math.min(limit, (BOUND_X - ax) / vx);
  else if (vx < -1e-6) limit = Math.min(limit, (ax - CLEAR_X) / -vx);
  return Math.max(0, limit);
}

class Beam {
  points: Vec3[] = [];
  dir: Vec3 = randomDir();
  segLeft = 0;
  segments = 0;
  growing = true;
  tailTravel = 0; // how far the tail has advanced once growth stops

  constructor(stagger: boolean) {
    this.reset();
    // Spread beams out in time on first load so they don't all start together.
    if (stagger) this.step(rand(0, 6));
  }

  reset() {
    const side = Math.random() < 0.5 ? -1 : 1;
    const start = {
      x: side * rand(CLEAR_X + 0.2, BOUND_X - 0.2),
      y: rand(-BOUND_Y, BOUND_Y) * 0.8,
      z: rand(-BOUND_Z, BOUND_Z) * 0.8,
    };
    this.points = [start, { ...start }];
    this.dir = sharpTurn({ x: 0, y: 0, z: 0 }, start);
    this.segLeft = rand(MIN_SEG, MAX_SEG);
    this.segments = 0;
    this.growing = true;
    this.tailTravel = 0;
  }

  get dead() {
    return !this.growing && this.points.length < 2;
  }

  step(dt: number) {
    let move = SPEED * dt;
    if (this.growing) {
      while (move > 0) {
        const head = this.points[this.points.length - 1];
        // Turn early rather than leave the lane (into the content column or out of the box).
        const room = distanceToLaneEdge(head, this.dir);
        if (room < this.segLeft) this.segLeft = room;
        const m = Math.min(move, this.segLeft);
        head.x += this.dir.x * m;
        head.y += this.dir.y * m;
        head.z += this.dir.z * m;
        this.segLeft -= m;
        move -= m;
        if (this.segLeft <= 1e-6) {
          this.segments++;
          if (this.segments >= MAX_SEGMENTS) {
            this.growing = false;
            break;
          }
          this.dir = sharpTurn(this.dir, head);
          this.segLeft = rand(MIN_SEG, MAX_SEG);
          this.points.push({ ...head });
        }
      }
      this.trimTo(TRAIL_LENGTH);
    } else {
      // Head has stopped: shorten from the tail until nothing is left.
      this.tailTravel += move;
      this.trimTo(Math.max(0, TRAIL_LENGTH - this.tailTravel));
      if (this.totalLength() <= 0.001) this.points = [];
    }
  }

  totalLength() {
    let t = 0;
    for (let i = 1; i < this.points.length; i++) t += dist(this.points[i - 1], this.points[i]);
    return t;
  }

  /** Keep only the last `maxLen` units of the polyline, measured from the head. */
  trimTo(maxLen: number) {
    let acc = 0;
    for (let i = this.points.length - 1; i > 0; i--) {
      const a = this.points[i];
      const b = this.points[i - 1];
      const d = dist(a, b);
      if (acc + d >= maxLen) {
        const t = d === 0 ? 0 : (maxLen - acc) / d;
        const cut = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
        this.points = [cut, ...this.points.slice(i)];
        return;
      }
      acc += d;
    }
  }
}

export default function BeamBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const beams = Array.from({ length: BEAM_COUNT }, () => new Beam(true));

    let width = 0;
    let height = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const CAMERA_DIST = 3.2;
    const project = (p: Vec3, yaw: number, pitch: number) => {
      // Rotate around Y (yaw) then X (pitch).
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const x1 = p.x * cy - p.z * sy;
      const z1 = p.x * sy + p.z * cy;
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const y2 = p.y * cp - z1 * sp;
      const z2 = p.y * sp + z1 * cp;
      const depth = CAMERA_DIST + z2;
      const f = (Math.max(width, height) * 0.55) / depth;
      return { x: width / 2 + x1 * f, y: height / 2 + y2 * f, depth };
    };

    const draw = (time: number) => {
      // Gentle sway rather than a full orbit, so the side lanes stay on the sides.
      const yaw = Math.sin(time * 0.00005) * 0.25;
      const pitch = 0.35 + Math.sin(time * 0.00003) * 0.15;

      ctx.clearRect(0, 0, width, height);
      ctx.lineCap = "round";
      ctx.lineJoin = "miter";

      for (const beam of beams) {
        const pts = beam.points;
        if (pts.length < 2) continue;
        const total = beam.totalLength();
        if (total <= 0) continue;

        // Draw segment by segment so the tail can fade toward transparent.
        let acc = 0;
        let prev = project(pts[0], yaw, pitch);
        for (let i = 1; i < pts.length; i++) {
          const cur = project(pts[i], yaw, pitch);
          const segLen = dist(pts[i - 1], pts[i]);
          const t0 = acc / total;
          acc += segLen;
          const t1 = acc / total;

          // Nearer = slightly bolder and darker.
          const depthFade = Math.min(1, Math.max(0.25, (CAMERA_DIST + 1.5 - (prev.depth + cur.depth) / 2) / 3));
          const grad = ctx.createLinearGradient(prev.x, prev.y, cur.x, cur.y);
          grad.addColorStop(0, `rgba(0,0,0,${BASE_ALPHA * t0 * depthFade})`);
          grad.addColorStop(1, `rgba(0,0,0,${BASE_ALPHA * t1 * depthFade})`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 0.6 + depthFade * 0.6;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(cur.x, cur.y);
          ctx.stroke();
          prev = cur;
        }

        // Small bright point at the head while the beam is still travelling.
        if (beam.growing) {
          ctx.fillStyle = `rgba(0,0,0,${BASE_ALPHA})`;
          ctx.beginPath();
          ctx.arc(prev.x, prev.y, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    // With "reduce motion" on, keep the same animation but drift much slower.
    const motionScale = reduceMotion ? 0.4 : 1;

    let raf = 0;
    let last = performance.now();
    let clock = 0;
    const loop = (now: number) => {
      // Clamp dt so returning to a background tab doesn't cause a big jump.
      const dt = Math.min(0.05, (now - last) / 1000) * motionScale;
      last = now;
      clock += dt * 1000;
      for (let i = 0; i < beams.length; i++) {
        beams[i].step(dt);
        if (beams[i].dead) beams[i] = new Beam(false);
      }
      draw(clock);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} className={classes.canvas} aria-hidden="true" />;
}
