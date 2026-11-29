"use client";

import { useSearchParams } from "next/navigation";
import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { portraitTab, type PortraitTab } from "./portrait-history";

const TABS = [
  { id: "overview", label: "Обзор" },
  { id: "reports", label: "Мои разборы" },
  { id: "lila", label: "Моя Лила" },
] as const;

type Props = { overview: ReactNode; reports: ReactNode; lila: ReactNode; reportsCount: number; gamesCount: number };

export function PortraitTabs({ overview, reports, lila, reportsCount, gamesCount }: Props) {
  const params = useSearchParams();
  const selected = portraitTab(params.get("tab"));
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const panels = { overview, reports, lila };

  function select(tab: PortraitTab) {
    if (tab === selected) return;
    const url = new URL(window.location.href);
    if (tab === "overview") url.searchParams.delete("tab");
    else url.searchParams.set("tab", tab);
    window.history.pushState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = event.key === "ArrowRight" ? (index + 1) % TABS.length
      : event.key === "ArrowLeft" ? (index + TABS.length - 1) % TABS.length
      : event.key === "Home" ? 0 : event.key === "End" ? TABS.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    buttons.current[next]?.focus();
    const tab = TABS[next];
    if (tab) select(tab.id);
  }

  return (
    <div className="portrait-tabs">
      <div className="portrait-tabs__nav" role="tablist" aria-label="Разделы портрета">
        {TABS.map((tab, index) => (
          <button key={tab.id} type="button" role="tab" id={`portrait-tab-${tab.id}`} aria-selected={selected === tab.id}
            aria-controls={`portrait-panel-${tab.id}`} tabIndex={selected === tab.id ? 0 : -1}
            ref={(element) => { buttons.current[index] = element; }} onClick={() => select(tab.id)} onKeyDown={(event) => navigate(event, index)}>
            {tab.label}
            {tab.id !== "overview" && <span className="portrait-tabs__count">{tab.id === "reports" ? reportsCount : gamesCount}</span>}
          </button>
        ))}
      </div>
      {TABS.map((tab) => (
        <div key={tab.id} role="tabpanel" id={`portrait-panel-${tab.id}`} aria-labelledby={`portrait-tab-${tab.id}`} hidden={selected !== tab.id} tabIndex={0}>
          {panels[tab.id]}
        </div>
      ))}
    </div>
  );
}
