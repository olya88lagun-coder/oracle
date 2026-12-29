"use client";

import Link from "next/link";
import { reachGoal } from "@/lib/analytics";
import { TARO_BRIDGE, TARO_BRIDGE_CTA_GOAL } from "@/lib/taro-bridge";
import { TaroProductDetails } from "./TaroProductDetails";

// Бесплатная практика остаётся основной; пример платного разбора — отдельный необязательный шаг.
export function TaroMatrixBridge({ context, id }: { context: "card" | "day" | "home"; id: string }) {
  return (
    <aside className="taro-bridge taro-bridge--conversion" aria-labelledby={id}>
      <h2 id={id}>{TARO_BRIDGE.title}</h2>
      <p>{TARO_BRIDGE.text[context]}</p>
      <p>
        <Link className="button button--lavender" href={TARO_BRIDGE.href} onClick={() => reachGoal(TARO_BRIDGE_CTA_GOAL, { from: `taro_${context}`, destination: "matrix" })}>
          {TARO_BRIDGE.cta}
        </Link>
      </p>
      <p className="taro-bridge__note muted">
        {TARO_BRIDGE.promise} {TARO_BRIDGE.terms}
      </p>
      <TaroProductDetails href={TARO_BRIDGE.href} from={`taro_${context}`} />
    </aside>
  );
}
