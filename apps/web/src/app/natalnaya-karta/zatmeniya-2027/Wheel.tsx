import { useId } from "react";
import type { Houses } from "@oracle/core/natal";
import s from "./eclipse.module.css";

export function Wheel({ houses, longitude, house }: { houses: Houses; longitude: number; house: number }) {
  const id = useId();
  const angle = (x: number) => 180 + houses.cusps[0]! - x;
  const xy = (x: number, r: number) => {
    const a = angle(x) * Math.PI / 180;
    return [200 + r * Math.cos(a), 200 + r * Math.sin(a)] as const;
  };
  const line = (x: number, start: number, end: number) => "M" + xy(x, start) + "L" + xy(x, end);
  const first = houses.cusps[house - 1]!;
  const next = houses.cusps[house % 12]!;
  const [x, y] = xy(longitude, 160);
  return (
    <svg className={s.wheel} role="img" aria-label={`Затмение в ${house}-м доме натальной карты`} viewBox="0 0 400 400">
      <defs><radialGradient id={id}><stop stopColor="var(--e-glow)" /><stop offset="1" stopColor="var(--bg)" /></radialGradient></defs>
      <circle cx="200" cy="200" r="169" fill="var(--surface-2)" stroke="var(--accent)" />
      <path fill="var(--e-sector)" d={`M200 200L${xy(first,168)}A168 168 0 ${(next-first+360)%360>180?1:0} 0 ${xy(next,168)}Z`} />
      <path stroke="var(--accent)" opacity=".7" d={Array.from({length:180}, (_,i) => line(i*2,172,i%15?176:185)).join("")} />
      {[92,153,186].map(r => <circle key={r} cx="200" cy="200" r={r} fill="none" stroke="var(--accent-line)" />)}
      {houses.cusps.map((start, i) => {
        const span = (houses.cusps[(i+1)%12]! - start + 360)%360;
        const [tx,ty] = xy(start + span/2,122);
        return <g key={i}>
          <path d={line(start,88,168)} stroke={i%3 ? "var(--accent-line)" : "var(--accent)"} />
          <text x={tx} y={ty} textAnchor="middle" dominantBaseline="central" fontSize="16" fill="currentColor">{i+1}</text>
        </g>;
      })}
      <circle cx={x} cy={y} r="14" fill="var(--accent-line)" />
      <circle cx={x} cy={y} r="7" fill="var(--bg)" stroke="var(--accent-hover)" strokeWidth="2" />
      <circle cx="200" cy="200" r="86" fill={`url(#${id})`} stroke="var(--accent)" />
      <text x="200" y="200" textAnchor="middle" fontSize="52" fontFamily="var(--font-display)" fill="var(--accent-hover)">{house}</text>
      <text x="200" y="232" textAnchor="middle" fontSize="14" letterSpacing="4" fill="currentColor">ДОМ</text>
    </svg>
  );
}
