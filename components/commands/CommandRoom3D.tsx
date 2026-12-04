'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export interface CommandRoomDeviceNode {
  id: string;
  name: string;
  platform: 'ANDROID' | 'IOS';
  usable: boolean;
  selected?: boolean;
}

interface CommandRoom3DProps {
  devices: CommandRoomDeviceNode[];
  busy?: boolean;
  surgeKey?: number;
}

function updateLightningGeometry(
  geometry: THREE.BufferGeometry,
  start: THREE.Vector3,
  end: THREE.Vector3,
  jitter: number,
  arcHeight = 0.35,
) {
  const segments = 18;
  const positions = new Float32Array((segments + 1) * 3);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = THREE.MathUtils.lerp(start.x, end.x, t);
    const y = THREE.MathUtils.lerp(start.y, end.y, t) + Math.sin(t * Math.PI) * arcHeight;
    const z = THREE.MathUtils.lerp(start.z, end.z, t);
    const envelope = Math.sin(t * Math.PI);
    positions[i * 3] = x + (Math.random() - 0.5) * jitter * envelope;
    positions[i * 3 + 1] = y + (Math.random() - 0.5) * jitter * envelope;
    positions[i * 3 + 2] = z + (Math.random() - 0.5) * jitter * envelope;
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.attributes.position.needsUpdate = true;
}

export function CommandRoom3D({ devices, busy = false, surgeKey = 0 }: CommandRoom3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const surgeRef = useRef(0);

  useEffect(() => {
    if (surgeKey > 0) surgeRef.current = 1;
  }, [surgeKey]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(0, 3.8, 8.6);
    camera.lookAt(0, 0.15, 0);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const root = new THREE.Group();
    scene.add(root);

    // Architectural studio lighting (crisp ice-blue + soft indigo)
    scene.add(new THREE.HemisphereLight('#bae6fd', '#0f172a', 1.1));
    const coreLight = new THREE.PointLight('#38bdf8', 18, 18);
    coreLight.position.set(0, 2.2, 1.5);
    scene.add(coreLight);

    // Precision Holographic Conference Radar Table (fine concentric rings + tick marks)
    const ringRadii = [1.45, 2.35, 3.3, 3.65];
    ringRadii.forEach((r, i) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.012, r + 0.012, 96),
        new THREE.MeshBasicMaterial({
          color: i === 2 ? '#38bdf8' : '#7dd3fc',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: i === 2 ? 0.55 : 0.22,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.68;
      root.add(ring);
    });

    // Subtle frosted glass tabletop disc
    const glassTable = new THREE.Mesh(
      new THREE.CircleGeometry(3.62, 72),
      new THREE.MeshBasicMaterial({
        color: '#1e3a5f',
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
      }),
    );
    glassTable.rotation.x = -Math.PI / 2;
    glassTable.position.y = -0.7;
    root.add(glassTable);

    // Radial telemetry spokes on the conference table
    const spokePositions: number[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      spokePositions.push(Math.cos(a) * 1.45, -0.67, Math.sin(a) * 1.45);
      spokePositions.push(Math.cos(a) * 3.65, -0.67, Math.sin(a) * 3.65);
    }
    const spokeGeo = new THREE.BufferGeometry();
    spokeGeo.setAttribute('position', new THREE.Float32BufferAttribute(spokePositions, 3));
    root.add(
      new THREE.LineSegments(
        spokeGeo,
        new THREE.LineBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.14 }),
      ),
    );

    // Shockwave ring on connection surge
    const shockwaveMat = new THREE.MeshBasicMaterial({
      color: '#e0f2fe',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    });
    const shockwave = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.04, 72), shockwaveMat);
    shockwave.rotation.x = -Math.PI / 2;
    shockwave.position.y = -0.64;
    root.add(shockwave);

    // Central Precision Holographic AI Core (wireframe geodesic + luminous inner nucleus)
    const coreGroup = new THREE.Group();
    coreGroup.position.set(0, 0.58, 0);
    root.add(coreGroup);

    const innerSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 32, 32),
      new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.92 }),
    );
    coreGroup.add(innerSphere);

    const outerAura = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 24, 24),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.22 }),
    );
    coreGroup.add(outerAura);

    const geodesicWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.84, 1)),
      new THREE.LineBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.65 }),
    );
    coreGroup.add(geodesicWire);

    const gyroA = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.012, 8, 80),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.72 }),
    );
    gyroA.rotation.set(0.9, 0.2, 0);
    coreGroup.add(gyroA);

    const gyroB = new THREE.Mesh(
      new THREE.TorusGeometry(1.28, 0.01, 8, 80),
      new THREE.MeshBasicMaterial({ color: '#818cf8', transparent: true, opacity: 0.58 }),
    );
    gyroB.rotation.set(-0.7, 0.45, 0.3);
    coreGroup.add(gyroB);

    // Subtle floating data dust
    const dustCount = 56;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const r = 1.4 + Math.random() * 2.8;
      const th = Math.random() * Math.PI * 2;
      dustPos[i * 3] = Math.cos(th) * r;
      dustPos[i * 3 + 1] = -0.3 + Math.random() * 2.0;
      dustPos[i * 3 + 2] = Math.sin(th) * r;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({ color: '#bae6fd', size: 0.045, transparent: true, opacity: 0.65 }),
    );
    root.add(dust);

    // Holographic Glass Phone Consoles around the table (edge-lit wireframes, NOT plastic blocks!)
    const slots: {
      position: THREE.Vector3;
      active: boolean;
      mesh: THREE.Group;
      boltGeo: THREE.BufferGeometry;
      boltCoreGeo: THREE.BufferGeometry;
      boltLine: THREE.Line;
      boltCore: THREE.Line;
    }[] = [];

    const displayNodes: CommandRoomDeviceNode[] =
      devices.length > 0
        ? devices.slice(0, 12)
        : Array.from({ length: 6 }, (_, idx) => ({
            id: `standby-${idx}`,
            name: `Cổng ${idx + 1}`,
            platform: idx % 2 === 0 ? 'ANDROID' : 'IOS',
            usable: false,
            selected: false,
          }));

    const radius = displayNodes.length > 8 ? 3.2 : 2.85;
    displayNodes.forEach((node, index) => {
      const angle = (index / displayNodes.length) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      const phoneGroup = new THREE.Group();
      phoneGroup.position.set(x, 0.02, z);
      phoneGroup.lookAt(0, 0.25, 0);

      const isActive = node.usable;
      const accent = !isActive ? '#64748b' : node.platform === 'IOS' ? '#a5b4fc' : '#38bdf8';

      // Translucent holographic glass slab + crisp wireframe edges
      const slabGeo = new THREE.BoxGeometry(0.44, 0.78, 0.035);
      const slab = new THREE.Mesh(
        slabGeo,
        new THREE.MeshBasicMaterial({
          color: accent,
          transparent: true,
          opacity: isActive ? 0.22 : 0.08,
        }),
      );
      phoneGroup.add(slab);

      const frame = new THREE.LineSegments(
        new THREE.EdgesGeometry(slabGeo),
        new THREE.LineBasicMaterial({
          color: isActive ? '#e0f2fe' : '#64748b',
          transparent: true,
          opacity: isActive ? 0.92 : 0.45,
        }),
      );
      phoneGroup.add(frame);

      // Base projection ring
      const pad = new THREE.Mesh(
        new THREE.RingGeometry(0.24, 0.27, 32),
        new THREE.MeshBasicMaterial({
          color: accent,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: isActive ? 0.75 : 0.25,
        }),
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = -0.67;
      phoneGroup.add(pad);

      root.add(phoneGroup);

      // Dual-layer high-voltage lightning arc (outer sky-blue + crisp white core)
      const targetPos = new THREE.Vector3(x, 0.16, z);
      const boltGeo = new THREE.BufferGeometry();
      const boltCoreGeo = new THREE.BufferGeometry();
      updateLightningGeometry(boltGeo, coreGroup.position, targetPos, isActive ? 0.24 : 0.09);
      updateLightningGeometry(boltCoreGeo, coreGroup.position, targetPos, isActive ? 0.16 : 0.06);

      const boltLine = new THREE.Line(
        boltGeo,
        new THREE.LineBasicMaterial({
          color: node.platform === 'IOS' ? '#818cf8' : '#38bdf8',
          transparent: true,
          opacity: isActive ? 0.85 : 0.18,
        }),
      );
      const boltCore = new THREE.Line(
        boltCoreGeo,
        new THREE.LineBasicMaterial({
          color: '#ffffff',
          transparent: true,
          opacity: isActive ? 0.9 : 0.08,
        }),
      );
      root.add(boltLine);
      root.add(boltCore);

      slots.push({ position: targetPos, active: isActive, mesh: phoneGroup, boltGeo, boltCoreGeo, boltLine, boltCore });
    });

    const pointer = { x: 0, y: 0 };
    const onPointerMove = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 2;
      pointer.y = ((event.clientY - rect.top) / Math.max(rect.height, 1) - 0.5) * 2;
    };
    container.addEventListener('pointermove', onPointerMove);

    const resize = () => {
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    resize();

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let tick = 0;

    const animate = (now: number) => {
      tick++;
      const t = now * 0.001;
      const surge = surgeRef.current;

      root.rotation.y += (pointer.x * 0.28 + Math.sin(t * 0.18) * 0.1 - root.rotation.y) * 0.035;
      root.rotation.x += (pointer.y * 0.1 - root.rotation.x) * 0.035;

      if (!reduced) {
        geodesicWire.rotation.y = t * (busy || surge > 0.1 ? 1.1 : 0.35);
        geodesicWire.rotation.x = t * 0.22;
        gyroA.rotation.z = t * 0.65;
        gyroB.rotation.z = -t * 0.45;
        dust.rotation.y = t * 0.08;
      }

      if (surge > 0.01) {
        const progress = 1 - surge;
        const scale = 1 + progress * 2.9;
        shockwave.scale.set(scale, scale, 1);
        shockwaveMat.opacity = surge * 0.78;
        coreLight.intensity = 18 + surge * 26;
        surgeRef.current *= 0.94;
      } else {
        shockwaveMat.opacity = 0;
        coreLight.intensity = busy ? 28 + Math.sin(t * 12) * 8 : 18;
      }

      slots.forEach((slot, idx) => {
        if (!reduced) {
          slot.mesh.position.y = 0.02 + Math.sin(t * 1.6 + idx) * 0.05;
        }
        const liveArc = slot.active || surge > 0.12 || busy;
        const outerMat = slot.boltLine.material as THREE.LineBasicMaterial;
        const innerMat = slot.boltCore.material as THREE.LineBasicMaterial;
        if (liveArc && tick % (busy || surge > 0.1 ? 2 : 4) === 0) {
          const jitter = busy || surge > 0.1 ? 0.38 : 0.2;
          updateLightningGeometry(slot.boltGeo, coreGroup.position, slot.position, jitter);
          updateLightningGeometry(slot.boltCoreGeo, coreGroup.position, slot.position, jitter * 0.65);
          outerMat.opacity = Math.min(1, (slot.active ? 0.72 : 0.4) + surge * 0.5);
          innerMat.opacity = Math.min(1, (slot.active ? 0.85 : 0.35) + surge * 0.6);
        } else if (!liveArc) {
          outerMat.opacity = 0.14;
          innerMat.opacity = 0.05;
        }
      });

      renderer.render(scene, camera);
      if (!reduced) rafId = requestAnimationFrame(animate);
    };

    animate(0);
    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
      renderer.dispose();
      container.replaceChildren();
    };
  }, [devices, busy]);

  return <div ref={hostRef} aria-hidden="true" className="h-full w-full touch-none" />;
}
