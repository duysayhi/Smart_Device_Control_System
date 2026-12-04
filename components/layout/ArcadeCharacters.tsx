/** Original pixel-art characters, drawn as crisp squares at any screen size. */
export function ArcadeCharacters({ compact = false }: { compact?: boolean }) {
  return <div aria-hidden="true" className={compact ? 'arcade-characters arcade-characters-compact' : 'arcade-characters'}>
    <svg viewBox="0 0 180 90" role="presentation" shapeRendering="crispEdges">
      <g className="arcade-bob-one">
        <path fill="#ffcd38" d="M12 23h8v-8h24v8h8v8h8v8H36v8h24v8h-8v8h-8v8H20v-8h-8v-8H4V31h8z" />
        <rect x="35" y="22" width="5" height="6" fill="#101020" />
      </g>
      <g className="arcade-bob-two">
        <path fill="#ed5577" d="M78 30h8v-8h24v8h8v38h-8v-7h-8v7h-8v-7h-8v7h-8z" />
        <rect x="87" y="37" width="8" height="9" fill="#fff" /><rect x="104" y="37" width="8" height="9" fill="#fff" />
        <rect x="91" y="40" width="4" height="5" fill="#273acb" /><rect x="108" y="40" width="4" height="5" fill="#273acb" />
      </g>
      <g className="arcade-bob-three">
        <path fill="#48d8d2" d="M137 32h8v-8h21v8h8v37h-8v-7h-7v7h-8v-7h-7v7h-7z" />
        <rect x="145" y="39" width="8" height="9" fill="#fff" /><rect x="160" y="39" width="8" height="9" fill="#fff" />
        <rect x="149" y="42" width="4" height="5" fill="#273acb" /><rect x="164" y="42" width="4" height="5" fill="#273acb" />
      </g>
      <path d="M0 83h180" stroke="#344bff" strokeWidth="4" strokeDasharray="9 5" />
    </svg>
  </div>;
}
