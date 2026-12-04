'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import type { SceneNode } from '@/components/remote-access/RemoteLinkScene';

const RemoteLinkScene = dynamic(() => import('@/components/remote-access/RemoteLinkScene'), {
  ssr: false, loading: () => <div className="remote-scene" aria-hidden="true" />,
});

const COUNT = 16;
const start: SceneNode[] = Array.from({ length: COUNT }, (_, i) => ({ online: i % 3 !== 2, active: i === 0 || i === 5 }));

/** The landing hero: the live link diagram, fed with a simulated fleet whose state keeps changing. */
export function LandingHero() {
  const [nodes, setNodes] = useState(start);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let tick = 0;
    const timer = window.setInterval(() => {
      tick++;
      setNodes(current => current.map((node, i) => {
        // Each step: one phone goes on/offline, one session opens, an older one closes.
        if (i === tick % COUNT) return { ...node, online: !node.online, active: false };
        if (i === (tick * 7) % COUNT && node.online) return { ...node, active: true };
        if (i === (tick * 7 + 9) % COUNT) return { ...node, active: false };
        return node;
      }));
    }, 1600);
    return () => window.clearInterval(timer);
  }, []);
  const online = nodes.filter(n => n.online).length, active = nodes.filter(n => n.active).length;
  return <figure className="landing-hero">
    <RemoteLinkScene nodes={nodes} label={`Mô phỏng: ${COUNT} điện thoại, ${online} online, ${active} phiên đang mở`} />
    <figcaption>
      <span>Ảnh động: sơ đồ kết nối mô phỏng · {COUNT} điện thoại</span>
      <span className="landing-live"><i aria-hidden="true" /> {online} online · {active} phiên đang mở</span>
    </figcaption>
  </figure>;
}
