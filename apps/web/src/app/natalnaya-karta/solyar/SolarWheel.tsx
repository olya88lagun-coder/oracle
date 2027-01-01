import { useId } from "react";
import type { NatalChart } from "@oracle/core/natal";
import s from "./solar.module.css";

// Схема эклиптики. Восходящая точка слева. Сектора сохраняют реальную ширину домов.
export function SolarWheel({ chart, house, label }: { chart: NatalChart; house: number; label: string }) {
  const id = useId();
  const cusps = chart.houses?.cusps;
  const sun = chart.points.find(p => p.id === "sun");
  if (!cusps || !sun) return null;
  const xy = (longitude: number, radius: number) => {
    const a = (180 + cusps[0] - longitude) * Math.PI / 180;
    return [200 + radius * Math.cos(a), 200 + radius * Math.sin(a)] as const;
  };
  const line = (angle: number, from: number, to: number) => "M" + xy(angle, from) + "L" + xy(angle, to);
  const first = cusps[house - 1]!;
  const end = cusps[house % 12]!;
  const [x, y] = xy(sun.longitude, 151);
  return <svg className={s.wheel} role="img" aria-label={`${label}. Солнце, ${house}-й дом`} viewBox="0 0 400 400">
    <defs>
      <radialGradient id={id}><stop stopColor="var(--sun)" /><stop offset=".42" stopColor="var(--amber)" stopOpacity=".55" /><stop offset="1" stopColor="var(--amber)" stopOpacity="0" /></radialGradient>
    </defs>
    <circle cx="200" cy="200" r="186" fill="var(--disc)" stroke="var(--accent-line)" />
    <path fill="var(--sector)" d={`M200 200L${xy(first,163)}A163 163 0 ${(end-first+360)%360>180?1:0} 0 ${xy(end,163)}Z`} />
    <path d={Array.from({length: 180}, (_, i) => line(i * 2, 168, i % 5 ? 172 : 180)).join("")} stroke="var(--accent)" />
    {[85, 145, 163, 190].map(r => <circle key={r} cx="200" cy="200" r={r} fill="none" stroke="var(--accent-line)" />)}
    {cusps.map((start, i) => {
      const span = (cusps[(i+1)%12]! - start + 360) % 360;
      const [tx, ty] = xy(start + span/2, 116);
      return <g key={i}>
        <path d={line(start, 85, 163)} stroke={i % 3 ? "var(--accent-line)" : "var(--accent)"} />
        {span > 10 && <text x={tx} y={ty} dominantBaseline="central" textAnchor="middle" fill="currentColor" fontSize="20">{i+1}</text>}
      </g>;
    })}
    <circle cx="200" cy="200" r="84" fill="var(--surface)" stroke="var(--accent)" />
    <circle cx="200" cy="200" r="78" fill="none" stroke="var(--accent-line)" strokeDasharray="1 5" />
    <text x="200" y="207" textAnchor="middle" fontFamily="var(--font-display)" fontSize="66" fill="var(--sun)">{house}</text>
    <text x="200" y="239" textAnchor="middle" fontSize="17" letterSpacing="3" fill="var(--accent-hover)">ДОМ</text>
    <circle cx={x} cy={y} r="36" fill={`url(#${id})`} />
    <circle cx={x} cy={y} r="10" fill="var(--sun)" stroke="var(--amber)" />
    <circle cx={x} cy={y} r="15" fill="none" stroke="var(--accent-hover)" />
  </svg>;
}
