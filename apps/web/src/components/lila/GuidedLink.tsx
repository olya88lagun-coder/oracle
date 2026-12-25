"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { reachGoal } from "@/lib/analytics";
import { LILA_GUIDED_PATH } from "@/lib/lila-paths";
import { paidParams } from "@/lib/paid-funnel";

export function selectGuide(source: "landing" | "example" | "form" | "finish") {
  reachGoal("lila_guided_select", { ...paidParams("lila"), source });
}

export function GuidedLink({ source, children }: { source: "landing" | "example"; children: ReactNode }) {
  return (
    <Link className="button button--lavender" href={LILA_GUIDED_PATH} onClick={() => selectGuide(source)}>
      {children}
    </Link>
  );
}
