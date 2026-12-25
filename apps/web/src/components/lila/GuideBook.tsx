import Image from "next/image";
import { lilaCellByNumber } from "@oracle/content/lila";
import { lilaCellImage } from "@/lib/lila-paths";

export function GuideBook() {
  return (
    <div className="lila-book-model" aria-hidden="true">
      <Image alt="" src={lilaCellImage(lilaCellByNumber(1), "card")} width={480} height={480} unoptimized />
      <span>Лила</span>
      <b>Книга<br />моего пути</b>
    </div>
  );
}
