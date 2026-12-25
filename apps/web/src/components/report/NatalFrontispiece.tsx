"use client";

import { useState, type ReactNode } from "react";
import styles from "./NatalEdition.module.css";

export function NatalFrontispiece({ cover, wheel }: { cover: ReactNode; wheel: ReactNode }) {
  const [showWheel, setShowWheel] = useState(false);
  return (
    <div className={styles.front}>
      <div className={styles.views} role="group" aria-label="Вид натальной карты">
        <button type="button" aria-pressed={!showWheel} onClick={() => setShowWheel(false)}>Книга</button>
        <button type="button" aria-pressed={showWheel} onClick={() => setShowWheel(true)}>Колесо карты</button>
      </div>
      <div className={styles.binding} hidden={showWheel}>{cover}</div>
      <div className={styles.diagram} hidden={!showWheel}>{wheel}</div>
    </div>
  );
}
