'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const COUNT = 3000;

// Three shapes the field morphs between: a phone, the controller hub with orbiting devices, and
// the signal waves that connect them.
function phoneShape() {
  const out = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    let x: number, y: number;
    if (i < COUNT * 0.45) {
      const t = (i / (COUNT * 0.45)) * 4, side = Math.floor(t), f = t - side;
      x = side === 0 ? -1.5 + 3 * f : side === 1 ? 1.5 : side === 2 ? 1.5 - 3 * f : -1.5;
      y = side === 0 ? 2.9 : side === 1 ? 2.9 - 5.8 * f : side === 2 ? -2.9 : -2.9 + 5.8 * f;
    } else {
      x = (Math.random() - 0.5) * 2.6; y = (Math.random() - 0.5) * 4.8;
      if (Math.random() < 0.7) x = Math.round(x * 3) / 3;
    }
    out.set([x, y, (Math.random() - 0.5) * 0.25], i * 3);
  }
  return out;
}
function hubShape() {
  const out = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    if (i < COUNT * 0.4) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = 1.15;
      out.set([Math.sqrt(1 - u * u) * Math.cos(a) * r, u * r, Math.sqrt(1 - u * u) * Math.sin(a) * r], i * 3);
    } else {
      const ring = i % 3, a = Math.random() * Math.PI * 2, r = 2.1 + ring * 0.75, tilt = [0.35, -0.5, 0.15][ring];
      out.set([Math.cos(a) * r, Math.sin(a) * r * Math.sin(tilt) + (Math.random() - 0.5) * 0.05, Math.sin(a) * r * Math.cos(tilt)], i * 3);
    }
  }
  return out;
}
function waveShape() {
  const out = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    const arc = i % 4, a = (Math.random() - 0.5) * 1.6 + Math.PI / 2, r = 0.6 + arc * 0.95;
    const dot = i < COUNT * 0.08;
    out.set(dot ? [(Math.random() - 0.5) * 0.4, -2.2 + (Math.random() - 0.5) * 0.4, 0] : [Math.cos(a) * r, Math.sin(a) * r - 2.2, (Math.random() - 0.5) * 0.3], i * 3);
  }
  return out;
}

/**
 * A point field (three.js) that morphs phone → hub → signal waves, leans toward the pointer,
 * pushes points away from it, and bursts outward on click. Static frame with reduced motion.
 */
export default function ParticleField({ label }: { label: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' }); } catch { return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.domElement.setAttribute('aria-hidden', 'true');
    element.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(0, 0, 9);
    const shapes = [phoneShape(), hubShape(), waveShape()];
    const positions = new Float32Array(shapes[0]);
    const velocity = new Float32Array(COUNT * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const colors = new Float32Array(COUNT * 3);
    const palette = ['#ffffff', '#8ab4ff', '#7ee2b8', '#ffd166', '#ff8a80'].map(c => new THREE.Color(c));
    for (let i = 0; i < COUNT; i++) { const c = palette[i % 9 === 0 ? 1 + (i % 4) : 0]; colors.set([c.r, c.g, c.b], i * 3); }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({ size: 0.04, vertexColors: true, transparent: true, opacity: 0.92, sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const points = new THREE.Points(geometry, material);
    scene.add(points);

    // Pointer in world units on the z = 0 plane, for the repel effect.
    const pointer = { x: 0, y: 0, wx: 99, wy: 99 };
    const onPointer = (e: PointerEvent) => {
      const r = element.getBoundingClientRect();
      pointer.x = (e.clientX - r.left) / r.width - 0.5; pointer.y = (e.clientY - r.top) / r.height - 0.5;
      const h = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
      pointer.wx = pointer.x * h * camera.aspect; pointer.wy = -pointer.y * h;
    };
    const onLeave = () => { pointer.wx = pointer.wy = 99; };
    const onClick = () => { for (let i = 0; i < COUNT * 3; i++) velocity[i] += (Math.random() - 0.5) * 0.9; };
    element.addEventListener('pointermove', onPointer);
    element.addEventListener('pointerleave', onLeave);
    element.addEventListener('click', onClick);

    const resize = () => { const { width, height } = element.getBoundingClientRect(); if (!width || !height) return; renderer.setSize(width, height, false); camera.aspect = width / height; camera.position.z = width / height < 1 ? 12 : 9; camera.updateProjectionMatrix(); };
    const observer = new ResizeObserver(resize); observer.observe(element); resize();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = true;
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }); io.observe(element);

    const draw = (time: number) => {
      const t = time / 1000;
      // 15 s loop: hold each shape ~3 s, morph ~2 s.
      const loop = (t % 15) / 5, index = Math.floor(loop), f = loop - index;
      const k = f < 0.6 ? 0 : (f - 0.6) / 0.4, ease = k * k * (3 - 2 * k);
      const from = shapes[index % 3], to = shapes[(index + 1) % 3];
      const cos = Math.cos(-points.rotation.y), sin = Math.sin(-points.rotation.y);
      for (let i = 0; i < COUNT; i++) {
        const j = i * 3;
        for (let d = 0; d < 3; d++) {
          const home = from[j + d] + (to[j + d] - from[j + d]) * ease + Math.sin(t * 1.3 + i + d) * 0.01;
          velocity[j + d] = velocity[j + d] * 0.9 + (home - positions[j + d]) * 0.06;
        }
        // Repel from the pointer (pointer mapped into the rotated local frame).
        const px = pointer.wx * cos, pz = pointer.wx * sin;
        const dx = positions[j] - px, dy = positions[j + 1] - pointer.wy, dz = positions[j + 2] - pz;
        const dist2 = dx * dx + dy * dy + dz * dz;
        if (dist2 < 1.2) { const push = (1.2 - dist2) * 0.05; velocity[j] += dx * push; velocity[j + 1] += dy * push; velocity[j + 2] += dz * push; }
        positions[j] += velocity[j]; positions[j + 1] += velocity[j + 1]; positions[j + 2] += velocity[j + 2];
      }
      geometry.attributes.position.needsUpdate = true;
      points.rotation.y = t * 0.15 + pointer.x * 0.5;
      points.rotation.x = pointer.y * 0.35;
      material.size = 0.036 + Math.sin(t * 2) * 0.004;
      renderer.render(scene, camera);
    };
    let frame = 0;
    const loop = (time: number) => { frame = requestAnimationFrame(loop); if (visible && !document.hidden && !reduce.matches) draw(time); };
    draw(0);
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame); observer.disconnect(); io.disconnect();
      element.removeEventListener('pointermove', onPointer); element.removeEventListener('pointerleave', onLeave); element.removeEventListener('click', onClick);
      geometry.dispose(); material.dispose(); renderer.dispose(); renderer.domElement.remove();
    };
  }, []);

  return <div ref={host} className="particle-field" role="img" aria-label={label} />;
}
