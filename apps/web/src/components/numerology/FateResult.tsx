"use client";

import { MASTER_NUMBERS, type FateNumber } from "@oracle/core";
import Link from "next/link";
import { MATRIX_PATH } from "@/lib/arcana-paths";
import { sessionStore } from "@/lib/matrix-save";
import { reachNumerologyGoal } from "@/lib/numerology";
import { prepareMatrixHandoff } from "@/lib/year-arcana";
import { NumerologyBookNote } from "./NumerologyBookNote";
import { FateCircle } from "./FateCircle";

export type FateSummary = { text: string; href: string };

// Цифры даты в порядке ДД.ММ.ГГГГ — так их проще сверить с тем, что человек ввёл
const dateDigits = (iso: string): string[] => {
  const [year = "", month = "", day = ""] = iso.split("-");
  return `${day}${month}${year}`.split("");
};

export function FateResult({ iso, result, summary }: { iso: string; result: FateNumber; summary?: FateSummary }) {
  const master = MASTER_NUMBERS.some((number) => number === result.value);
  return <section className="year-result" aria-labelledby="fate-result-title">
    <div className="year-result__header stack">
      <p className="eyebrow">Ваше число судьбы</p>
      <h2 id="fate-result-title" tabIndex={-1}>Число судьбы <span className={master ? "fate-value fate-value--master" : "fate-value"}>{result.value}</span></h2>
      <p className="year-calculation muted"><span>{dateDigits(iso).join(" + ")} = {result.sum}{result.steps.length > 1 && ";"}</span>{result.steps.length > 1 && <>{" "}<span>{result.steps.join(" → ")}</span></>}</p>
      <FateCircle value={result.value} />
    </div>
    <div className="stack year-reading">
      {summary
        ? <><p>{summary.text}</p><p><Link className="touch-link" href={summary.href}>Подробнее о числе {result.value}</Link></p></>
        : <p className="muted">Описание появится позже.</p>}
      <div className="year-action stack">
        <p>Число судьбы — число от 1 до 9 или одно из мастер-чисел 11, 22 и 33: на них сложение останавливается. Матрица судьбы по той же дате показывает целую схему: личность, центр и задачу.</p>
        <p><Link className="button" href={MATRIX_PATH} prefetch={false} onClick={() => {
          prepareMatrixHandoff(sessionStore(), iso);
          reachNumerologyGoal("numerology_to_matrix");
        }}>Посчитать матрицу по этой дате</Link></p>
        <NumerologyBookNote product="matrix" />
      </div>
    </div>
  </section>;
}
