'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

function stickerTexture(color: string, symbol: string) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#0a0a0a';
  context.fillRect(0, 0, 192, 192);
  context.strokeStyle = '#f5f5f4';
  context.lineWidth = 10;
  context.strokeRect(9, 9, 174, 174);
  context.fillStyle = color;
  context.font = 'bold 112px monospace';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(symbol, 96, 104);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A deliberately low-poly arcade scene; it uses real WebGL, not a decorative image. */
export function ArcadeControlScene() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0.1, 8.5);
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    element.appendChild(renderer.domElement);

    const stage = new THREE.Group();
    stage.rotation.set(0.06, -0.22, 0);
    scene.add(stage);
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(2.05, 40, 40), new THREE.MeshStandardMaterial({ color: '#080808', metalness: 0.36, roughness: 0.24 }));
    stage.add(sphere);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.32, 0.055, 10, 64), new THREE.MeshBasicMaterial({ color: '#d9ff00' }));
    rim.rotation.set(0.55, 0.32, -0.38);
    stage.add(rim);
    const secondRim = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.035, 8, 64), new THREE.MeshBasicMaterial({ color: '#ff6b00' }));
    secondRim.rotation.set(-0.72, -0.12, 0.44);
    stage.add(secondRim);
    const symbols = ['>', '+', '*', '~', '!', '↗'];
    const colors = ['#d9ff00', '#ff6b00', '#2d37ff', '#ffffff', '#d9ff00', '#ff6b00'];
    symbols.forEach((symbol, index) => {
      const angle = index / symbols.length * Math.PI * 2;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: stickerTexture(colors[index], symbol), transparent: true }));
      sprite.position.set(Math.cos(angle) * 1.55, Math.sin(angle * 1.7) * 1.3, 1.38 + (index % 2) * 0.12);
      sprite.scale.set(0.62, 0.62, 1);
      stage.add(sprite);
    });
    const light = new THREE.PointLight('#d9ff00', 21, 15);
    light.position.set(-3, 3, 4);
    scene.add(light);
    const orangeLight = new THREE.PointLight('#ff6b00', 15, 13);
    orangeLight.position.set(4, -2, 3);
    scene.add(orangeLight);
    scene.add(new THREE.HemisphereLight('#6e75ff', '#050505', 1.5));

    const pointer = { x: 0, y: 0 };
    const onPointerMove = (event: PointerEvent) => {
      const bounds = element.getBoundingClientRect();
      pointer.x = ((event.clientX - bounds.left) / bounds.width - .5) * 2;
      pointer.y = ((event.clientY - bounds.top) / bounds.height - .5) * 2;
    };
    element.addEventListener('pointermove', onPointerMove);
    const resize = () => {
      const width = element.clientWidth, height = element.clientHeight;
      camera.aspect = width / Math.max(height, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element); resize();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let animation = 0;
    const render = (time: number) => {
      const speed = reduced ? 0 : time * 0.00025;
      stage.rotation.y += (pointer.x * .22 - stage.rotation.y) * .035;
      stage.rotation.x += (-pointer.y * .16 - stage.rotation.x) * .035;
      if (!reduced) { sphere.rotation.y = speed; rim.rotation.z = speed * .8; secondRim.rotation.z = -speed * .55; }
      renderer.render(scene, camera);
      if (!reduced) animation = requestAnimationFrame(render);
    };
    render(0);
    if (reduced) renderer.render(scene, camera);
    return () => { cancelAnimationFrame(animation); observer.disconnect(); element.removeEventListener('pointermove', onPointerMove); renderer.dispose(); element.replaceChildren(); };
  }, []);

  return <div ref={host} aria-hidden="true" className="h-full w-full touch-none" />;
}
