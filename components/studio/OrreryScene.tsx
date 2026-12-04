'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface NodeMeta {
  title: string;
  desc: string;
  radius: number;
  tiltX: number;
  tiltZ: number;
  speed: number;
  phase: number;
  color: number;
}

const ORBIT_NODES: NodeMeta[] = [
  {
    title: 'Điều phối AI tự động',
    desc: 'Hiểu ngữ cảnh màn hình và tự thực thi chuỗi thao tác trên Android & iOS.',
    radius: 2.15,
    tiltX: 0.36,
    tiltZ: 0.14,
    speed: 0.42,
    phase: 0.4,
    color: 0xe5c158,
  },
  {
    title: 'Hỗ trợ từ xa WebRTC',
    desc: 'Tích hợp trực tiếp trong App, mã ghép 1 lần 5 phút, khách đồng ý từng phiên.',
    radius: 3.05,
    tiltX: -0.28,
    tiltZ: -0.2,
    speed: 0.28,
    phase: 2.2,
    color: 0xf5f7fa,
  },
  {
    title: 'Cầu nối USB ADB',
    desc: 'Phản hồi thời gian thực, hỗ trợ đầy đủ chạm, vuốt, gõ chữ và phím hệ thống.',
    radius: 3.9,
    tiltX: 0.22,
    tiltZ: -0.15,
    speed: 0.2,
    phase: 4.1,
    color: 0x93c5fd,
  },
  {
    title: 'Xác thực một luồng SSO',
    desc: 'Passkey / Windows Hello dùng chung cho AI Agent, Hỗ trợ từ xa và Quản trị.',
    radius: 4.7,
    tiltX: -0.18,
    tiltZ: 0.22,
    speed: 0.15,
    phase: 5.5,
    color: 0xd1fae5,
  },
];

export function OrreryScene() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<{ title: string; desc: string; x: number; y: number } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, container.clientWidth / Math.max(container.clientHeight, 1), 0.1, 100);
    camera.position.set(0, 1.1, 10.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const rootGroup = new THREE.Group();
    rootGroup.position.set(container.clientWidth > 768 ? 2.1 : 0, 0.2, 0);
    scene.add(rootGroup);

    // Subtle Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const warmLight = new THREE.PointLight(0xe5c158, 18, 20);
    warmLight.position.set(3, 3, 4);
    scene.add(warmLight);
    const coolLight = new THREE.PointLight(0x60a5fa, 12, 20);
    coolLight.position.set(-4, -2, 3);
    scene.add(coolLight);

    // Central Geodesic Wireframe Core + Inner Glow Sphere
    const coreGeo = new THREE.IcosahedronGeometry(0.88, 2);
    const coreWireMat = new THREE.MeshBasicMaterial({
      color: 0xf5f7fa,
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    });
    const coreWire = new THREE.Mesh(coreGeo, coreWireMat);
    rootGroup.add(coreWire);

    const innerGeo = new THREE.SphereGeometry(0.56, 32, 32);
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0x181c26,
      emissive: 0xe5c158,
      emissiveIntensity: 0.28,
      roughness: 0.25,
      metalness: 0.85,
    });
    const innerSphere = new THREE.Mesh(innerGeo, innerMat);
    rootGroup.add(innerSphere);

    // Ambient Dust Particle Field
    const dustCount = 240;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const r = 1.6 + Math.random() * 5.8;
      const theta = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.5) * 4.2;
      dustPositions[i * 3] = Math.cos(theta) * r;
      dustPositions[i * 3 + 1] = y;
      dustPositions[i * 3 + 2] = Math.sin(theta) * r;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xf5f7fa,
      size: 0.032,
      transparent: true,
      opacity: 0.45,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    rootGroup.add(dustPoints);

    // Orbital Rings & Interactive Satellites
    const disposables: { dispose: () => void }[] = [coreGeo, coreWireMat, innerGeo, innerMat, dustGeo, dustMat];
    const interactiveMeshes: THREE.Mesh[] = [];
    const orbitGroups: { group: THREE.Group; sat: THREE.Mesh; meta: NodeMeta }[] = [];

    ORBIT_NODES.forEach((meta) => {
      const group = new THREE.Group();
      group.rotation.x = meta.tiltX;
      group.rotation.z = meta.tiltZ;

      const ringGeo = new THREE.TorusGeometry(meta.radius, 0.008, 12, 128);
      const ringMat = new THREE.MeshBasicMaterial({
        color: meta.color,
        transparent: true,
        opacity: 0.28,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      group.add(ring);

      const satGeo = new THREE.SphereGeometry(0.14, 24, 24);
      const satMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: meta.color,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.4,
      });
      const sat = new THREE.Mesh(satGeo, satMat);
      sat.userData = meta;
      group.add(sat);

      rootGroup.add(group);
      interactiveMeshes.push(sat);
      orbitGroups.push({ group, sat, meta });
      disposables.push(ringGeo, ringMat, satGeo, satMat);
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(-99, -99);
    let targetRotX = 0.22;
    let targetRotY = 0;
    let slowed = false;
    let elapsed = 0;
    let lastTime = performance.now();

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointer.set(nx, ny);
      targetRotY = nx * 0.28;
      targetRotX = 0.22 - ny * 0.2;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData as NodeMeta;
        slowed = true;
        setTooltip({
          title: meta.title,
          desc: meta.desc,
          x: Math.min(rect.width - 245, e.clientX - rect.left + 16),
          y: Math.max(16, e.clientY - rect.top - 36),
        });
      } else {
        slowed = false;
        setTooltip(null);
      }
    };

    const onPointerLeave = () => {
      slowed = false;
      setTooltip(null);
      targetRotX = 0.22;
      targetRotY = 0;
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      rootGroup.position.x = w > 768 ? 2.1 : 0;
    };

    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt * (slowed ? 0.25 : 1);

      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.05;
      rootGroup.rotation.y += (targetRotY - rootGroup.rotation.y) * 0.05;

      coreWire.rotation.y += dt * 0.18;
      coreWire.rotation.x += dt * 0.09;
      dustPoints.rotation.y += dt * 0.04;

      orbitGroups.forEach(({ sat, meta }) => {
        const angle = elapsed * meta.speed + meta.phase;
        sat.position.set(Math.cos(angle) * meta.radius, 0, Math.sin(angle) * meta.radius);
      });

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div ref={mountRef} className="absolute inset-0 w-full h-full">
      {tooltip && (
        <div
          style={{ left: tooltip.x, top: tooltip.y }}
          className="pointer-events-none absolute z-30 px-3.5 py-2.5 rounded-xl bg-[#0a0e18]/92 border border-white/15 backdrop-blur-md shadow-2xl max-w-[235px]"
        >
          <div className="text-xs font-semibold text-[#f5f7fa]">{tooltip.title}</div>
          <div className="text-[11px] text-[#9aa3b2] mt-0.5 leading-snug">{tooltip.desc}</div>
        </div>
      )}
    </div>
  );
}
