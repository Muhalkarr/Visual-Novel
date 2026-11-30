import React from 'react';
import {
  AFFINITY_TIER_LABELS,
  RomanceCharacterDef,
  computeAffinityTier,
} from '../types/studioGameSchema';

interface CharacterAffinityRadarProps {
  characters: RomanceCharacterDef[];
  affinityMap: Record<string, number>;
  focusedCharId: string | null;
  onFocusChar: (charId: string | null) => void;
}

export const CharacterAffinityRadar: React.FC<CharacterAffinityRadarProps> = ({
  characters,
  affinityMap,
  focusedCharId,
  onFocusChar,
}) => {
  const count = characters.length;
  const cx = 160;
  const cy = 148;
  const radius = 94;
  const rings = [25, 50, 75, 100];

  const getPoint = (index: number, pct: number, extraRadius = 0) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / Math.max(1, count);
    const r = (Math.max(0, Math.min(100, pct)) / 100) * radius + extraRadius;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const scores = characters.map((c) =>
    Math.max(0, Math.min(100, affinityMap[c.id] ?? 30))
  );
  const avgScore =
    scores.length > 0
      ? Math.round(scores.reduce((acc, val) => acc + val, 0) / scores.length)
      : 0;

  let topChar = characters[0];
  let topScore = -1;
  characters.forEach((c, idx) => {
    if (scores[idx] > topScore) {
      topScore = scores[idx];
      topChar = c;
    }
  });

  const dataPolygonPoints = characters
    .map((_, idx) => {
      const pt = getPoint(idx, scores[idx]);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');

  const focusedIdx = focusedCharId
    ? characters.findIndex((c) => c.id === focusedCharId)
    : -1;
  const focusedChar = focusedIdx >= 0 ? characters[focusedIdx] : topChar;
  const focusedScore = focusedIdx >= 0 ? scores[focusedIdx] : topScore;
  const focusedTier = AFFINITY_TIER_LABELS[computeAffinityTier(focusedScore)];

  return (
    <div className="p-4 rounded-xl bg-[#0c1018] border border-[#1e2638] flex flex-col justify-between space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#1e2638]">
        <div>
          <h4 className="text-xs font-bold text-white font-['Plus_Jakarta_Sans']">
            Radar Distribusi Afeksi
          </h4>
          <p className="text-[11px] text-slate-400 font-['DM_Sans']">
            Klik atau arahkan ke titik karakter untuk menyorot detail hubungan.
          </p>
        </div>
        <div className="text-right font-mono tabular-nums shrink-0">
          <div className="text-[10px] text-slate-400">Rata-rata</div>
          <div className="text-sm font-bold text-rose-300">{avgScore}%</div>
        </div>
      </div>

      <div className="flex justify-center">
        <svg
          viewBox="0 0 320 296"
          className="w-full max-w-[320px] h-auto select-none overflow-visible"
          role="img"
          aria-label="Grafik radar afeksi 5 karakter Visual Novel"
        >
          {/* Concentric pentagon scale rings */}
          {rings.map((ringPct) => {
            const pts = characters
              .map((_, idx) => {
                const pt = getPoint(idx, ringPct);
                return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
              })
              .join(' ');
            const labelPos = getPoint(0, ringPct);
            return (
              <g key={ringPct}>
                <polygon
                  points={pts}
                  fill="none"
                  stroke={ringPct === 100 ? '#2b3954' : '#1b2436'}
                  strokeWidth={ringPct === 100 ? 1.4 : 1}
                  strokeDasharray={ringPct === 50 ? '3 3' : undefined}
                />
                <text
                  x={labelPos.x + 5}
                  y={labelPos.y + 3}
                  fill="#64748b"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {ringPct}
                </text>
              </g>
            );
          })}

          {/* Axis spokes */}
          {characters.map((ch, idx) => {
            const outer = getPoint(idx, 100);
            const isFocused = focusedCharId === ch.id;
            return (
              <line
                key={`axis_${ch.id}`}
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke={isFocused ? ch.color : '#1f293d'}
                strokeWidth={isFocused ? 1.6 : 1}
                opacity={isFocused ? 0.9 : 0.75}
              />
            );
          })}

          {/* Filled Affinity Polygon */}
          <polygon
            points={dataPolygonPoints}
            fill="rgba(244, 63, 94, 0.22)"
            stroke="#fb7185"
            strokeWidth={2}
            strokeLinejoin="round"
            className="transition-all duration-200"
          />

          {/* Interactive Vertex Dots & Labels */}
          {characters.map((ch, idx) => {
            const score = scores[idx];
            const pt = getPoint(idx, score);
            const labelPt = getPoint(idx, 100, 22);
            const isFocused = focusedCharId === ch.id;
            const anchor =
              Math.abs(labelPt.x - cx) < 12
                ? 'middle'
                : labelPt.x > cx
                  ? 'start'
                  : 'end';

            return (
              <g
                key={`node_${ch.id}`}
                role="button"
                tabIndex={0}
                className="cursor-pointer focus:outline-none"
                aria-label={`${ch.name} ${score}%`}
                onMouseEnter={() => onFocusChar(ch.id)}
                onMouseLeave={() => onFocusChar(null)}
                onClick={() => onFocusChar(isFocused ? null : ch.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onFocusChar(isFocused ? null : ch.id);
                  }
                }}
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isFocused ? 7 : 5}
                  fill={ch.color}
                  stroke="#0a0d14"
                  strokeWidth={2}
                  className="transition-all duration-150"
                />
                <text
                  x={labelPt.x}
                  y={labelPt.y - 2}
                  textAnchor={anchor}
                  fill={isFocused ? '#ffffff' : '#cbd5e1'}
                  fontSize="11"
                  fontWeight={isFocused ? '700' : '600'}
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {ch.name}
                </text>
                <text
                  x={labelPt.x}
                  y={labelPt.y + 11}
                  textAnchor={anchor}
                  fill={ch.color}
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {score}%
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Focused / Lead Character Summary Footer */}
      {focusedChar && (
        <div className="pt-2.5 border-t border-[#1e2638] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-300">
            <span className="font-semibold text-white">{focusedChar.name}</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span style={{ color: focusedTier.color }}>{focusedTier.label}</span>
          </div>
          <span className="font-mono font-bold text-white tabular-nums">
            {focusedScore}% afeksi
          </span>
        </div>
      )}
    </div>
  );
};
