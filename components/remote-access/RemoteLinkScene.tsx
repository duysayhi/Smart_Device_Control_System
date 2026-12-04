'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export type SceneNode = { online: boolean; active: boolean };
export type SceneMode = 'idle' | 'requested' | 'accepted';

const MAX_NODES = 24;
const INK = new THREE.Color('#09090b');
const MUTED = new THREE.Color('#a1a1aa');
const LIVE = new THREE.Color('#16a34a');

/**
 * Live link diagram in WebGL: a controller hub with the paired phones orbiting it. Online phones
 * get a pulse travelling along their link, phones in a session glow green, offline phones fade.
 * `nodes` drives it on the owner page; on the receiver page a single node plus `mode` does.
 */
export default function RemoteLinkScene({ nodes, mode = 'idle', label }: { nodes: SceneNode[]; mode?: SceneMode; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  const state = useRef({ nodes, mode });
  useEffect(() => { state.current = { nodes, mode }; }, [nodes, mode]);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      return; // No WebGL: the page works without the scene.
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    element.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(0, 1.6, 9);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.AmbientLight('#ffffff', 1.6));
    const key = new THREE.DirectionalLight('#ffffff', 2.2);
    key.position.set(3, 5, 6);
    scene.add(key);

    const stage = new THREE.Group();
    scene.add(stage);
    const disposables: { dispose(): void }[] = [];
    const track = <T extends { dispose(): void }>(item: T) => { disposables.push(item); return item; };

    // Hub: a solid icosahedron with a wireframe shell, the "controller".
    const hubGeometry = track(new THREE.IcosahedronGeometry(0.72, 0));
    const hub = new THREE.Mesh(hubGeometry, track(new THREE.MeshStandardMaterial({ color: INK, metalness: 0.3, roughness: 0.35, flatShading: true })));
    const shell = new THREE.LineSegments(track(new THREE.EdgesGeometry(track(new THREE.IcosahedronGeometry(1.02, 1)))),
      track(new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.35 })));
    stage.add(hub, shell);
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(1.35, 0.018, 6, 96)), track(new THREE.MeshBasicMaterial({ color: INK })));
    ring.rotation.x = Math.PI / 2.3;
    stage.add(ring);

    // Phones: slim boxes with a screen face, a link line to the hub and a pulse sprite on the link.
    const phoneGeometry = track(new THREE.BoxGeometry(0.34, 0.62, 0.06));
    const screenGeometry = track(new THREE.PlaneGeometry(0.27, 0.5));
    const pulseGeometry = track(new THREE.SphereGeometry(0.055, 12, 12));
    type Slot = { group: THREE.Group; body: THREE.MeshStandardMaterial; screen: THREE.MeshBasicMaterial; line: THREE.Line; lineMat: THREE.LineBasicMaterial; pulse: THREE.Mesh; pulseMat: THREE.MeshBasicMaterial; offset: number };
    const slots: Slot[] = [];
    for (let i = 0; i < MAX_NODES; i++) {
      const group = new THREE.Group();
      const body = track(new THREE.MeshStandardMaterial({ color: INK, metalness: 0.2, roughness: 0.5 }));
      const screen = track(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      const phone = new THREE.Mesh(phoneGeometry, body);
      const face = new THREE.Mesh(screenGeometry, screen);
      face.position.z = 0.031;
      group.add(phone, face);
      const lineGeometry = track(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]));
      const lineMat = track(new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.5 }));
      const line = new THREE.Line(lineGeometry, lineMat);
      const pulseMat = track(new THREE.MeshBasicMaterial({ color: INK }));
      const pulse = new THREE.Mesh(pulseGeometry, pulseMat);
      stage.add(group, line, pulse);
      slots.push({ group, body, screen, line, lineMat, pulse, pulseMat, offset: Math.random() });
    }

    const pointer = { x: 0, y: 0 };
    const onPointer = (event: PointerEvent) => {
      const rect = element.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    element.addEventListener('pointermove', onPointer);

    const resize = () => {
      const { width, height } = element.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Keep the whole orbit in frame on narrow boxes.
      camera.position.z = width / height < 1.2 ? 11.5 : 9;
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(element);
    resize();

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = true;
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    intersection.observe(element);

    const from = new THREE.Vector3();
    const to = new THREE.Vector3();
    const draw = (time: number) => {
      const { nodes: list, mode: current } = state.current;
      const count = Math.min(list.length, MAX_NODES);
      const t = time / 1000;
      const speed = current === 'requested' ? 1.6 : current === 'accepted' ? 1.1 : 0.45;
      stage.rotation.y = t * 0.12 + pointer.x * 0.25;
      stage.rotation.x = -0.05 + pointer.y * 0.12;
      hub.rotation.set(t * 0.3, t * 0.45, 0);
      shell.rotation.set(-t * 0.15, -t * 0.2, 0);
      const hubGlow = current === 'accepted' ? LIVE : INK;
      (hub.material as THREE.MeshStandardMaterial).color.copy(hubGlow);
      const beat = current === 'requested' ? 1 + Math.max(0, Math.sin(t * 9)) * 0.12 : 1;
      hub.scale.setScalar(beat);

      for (let i = 0; i < MAX_NODES; i++) {
        const slot = slots[i];
        const shown = i < count;
        slot.group.visible = slot.line.visible = slot.pulse.visible = shown;
        if (!shown) continue;
        const node = list[i];
        // Spread phones on two tilted rings so 24 of them never overlap.
        const ringIndex = i % 2;
        const perRing = Math.ceil(count / 2) || 1;
        const angle = (Math.floor(i / 2) / perRing) * Math.PI * 2 + ringIndex * (Math.PI / perRing);
        const radius = count === 1 ? 2.6 : ringIndex ? 3.3 : 2.5;
        const y = count === 1 ? 0.2 : (ringIndex ? -0.55 : 0.55) + Math.sin(t * 0.8 + i) * 0.08;
        slot.group.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
        slot.group.lookAt(camera.position.x * 0.2, y, camera.position.z);
        const color = node.active ? LIVE : node.online ? INK : MUTED;
        slot.body.color.copy(color);
        slot.screen.color.set(node.active ? '#dcfce7' : node.online ? '#ffffff' : '#e4e4e7');
        slot.lineMat.color.copy(color);
        slot.lineMat.opacity = node.online || node.active ? 0.55 : 0.18;
        from.set(0, 0, 0);
        to.copy(slot.group.position);
        const positions = slot.line.geometry.attributes.position as THREE.BufferAttribute;
        positions.setXYZ(0, from.x, from.y, from.z);
        positions.setXYZ(1, to.x, to.y, to.z);
        positions.needsUpdate = true;
        slot.pulse.visible = node.online || node.active;
        const progress = (t * speed + slot.offset) % 1;
        // Requests travel hub → phone; an accepted session streams phone → hub.
        slot.pulse.position.lerpVectors(current === 'accepted' || node.active ? to : from, current === 'accepted' || node.active ? from : to, progress);
        slot.pulseMat.color.copy(node.active || current === 'accepted' ? LIVE : INK);
      }
      renderer.render(scene, camera);
    };

    let frame = 0;
    const loop = (time: number) => {
      frame = requestAnimationFrame(loop);
      if (!visible || document.hidden || reduceMotion.matches) return;
      draw(time);
    };
    draw(0);
    frame = requestAnimationFrame(loop);
    // With reduced motion, redraw only when the data changes (cheap static frame).
    const still = window.setInterval(() => { if (reduceMotion.matches && visible) draw(4000); }, 1500);

    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(still);
      resizeObserver.disconnect();
      intersection.disconnect();
      element.removeEventListener('pointermove', onPointer);
      disposables.forEach(item => item.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={host} className="remote-scene" role="img" aria-label={label} />;
}
