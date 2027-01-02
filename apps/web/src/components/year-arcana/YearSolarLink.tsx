import Link from "next/link";
import { noteStep, useStepView } from "@/components/natal/bookSteps";
import { offerSolarDate } from "./solarTransfer";
import s from "./YearSolarLink.module.css";

export function YearSolarLink({ iso }: { iso: string }) {
  const ref = useStepView<HTMLAnchorElement>("arcana_solar_view");
  return <Link className={s.panel} ref={ref} prefetch={false} href="/natalnaya-karta/solyar"
    onNavigate={() => {
      offerSolarDate(iso);
      noteStep("arcana_solar_click");
    }}>
    <span className={s.dawn} aria-hidden="true" />
    <span className={s.copy}>
      <strong>Когда начнётся ваш солнечный год?</strong>
      <span>Узнайте точный момент соляра и главную тему года. Понадобятся время и город рождения.</span>
      <span className={s.action}>Рассчитать соляр бесплатно <span aria-hidden="true">→</span></span>
    </span>
  </Link>;
}
