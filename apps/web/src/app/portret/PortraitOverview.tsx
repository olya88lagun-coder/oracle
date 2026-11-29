import { arcanumByNumber } from "@oracle/content";
import { calculateMatrix, type BirthDate } from "@oracle/core";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { arcanumImage, arcanumPath, MATRIX_PATH } from "@/lib/arcana-paths";
import { LILA_GAME_PATH } from "@/lib/lila-paths";
import { movesLabel } from "@/lib/lila-turn";
import { keyArcana } from "@/lib/matrix-view";
import { NATAL_PATH } from "@/lib/natal-paths";
import { PRACTICES } from "@/lib/practices";
import type { PortraitGame } from "./PortraitHistory";

type Props = { birthDate: BirthDate | null; natalLine: string | null; activeGame?: PortraitGame };

const OTHER_PRACTICES = {
  lila: { summary: "Исследуйте личный вопрос через игру и записи о каждом ходе.", command: "Играть в Лилу" },
  compat: { summary: "Найдите общие темы и вопросы для разговора вдвоём.", command: "Рассчитать совместимость" },
  tarot: { summary: "Вытяните карту дня или выберите расклад для своего вопроса.", command: "Открыть Таро" },
  numerology: { summary: "Рассчитайте число судьбы, личный год и график жизни.", command: "Открыть нумерологию" },
};

export function PortraitOverview({ birthDate, natalLine, activeGame }: Props) {
  const keys = birthDate ? keyArcana(calculateMatrix(birthDate)) : null;
  return (
    <div className="portrait-overview">
      <section aria-labelledby="personal-heading">
        <div className="portrait-section-heading"><div><h2 id="personal-heading">Ваш личный портрет</h2><p>Два взгляда на себя — по вашим данным рождения.</p></div></div>
        <div className="portrait-results">
          <article className="portrait-result portrait-result--matrix">
            <div className="portrait-result__intro"><Image src="/practices/matrix.webp" alt="" width={92} height={112} unoptimized /><div><h3>Матрица судьбы</h3><p>{keys ? "Три ключевые темы вашей матрицы" : "Начните знакомство со своими ключевыми арканами."}</p></div></div>
            {keys ? <ul className="portrait-arcana" aria-label="Ключевые арканы">
              {keys.map((key) => <li key={key.point}><Link href={arcanumPath(arcanumByNumber(key.number))}>
                <Image src={arcanumImage(arcanumByNumber(key.number), "thumb")} alt="" width={54} height={64} unoptimized />
                <span className="portrait-arcana__label">{key.label}</span><span className="portrait-arcana__name">{key.number} · {key.name}</span>
              </Link></li>)}
            </ul> : <p className="portrait-result__description">Одна дата рождения — и перед вами Личность, Центр и Задача с описанием каждой позиции.</p>}
            <Link className="portrait-result__action" href={MATRIX_PATH}>{keys ? "Открыть матрицу" : "Рассчитать матрицу"}<Icon name="arrow-right" /></Link>
          </article>
          <article className="portrait-result portrait-result--natal">
            <div className="portrait-result__intro"><Image src="/practices/natal.webp" alt="" width={92} height={112} unoptimized /><div><h3>Натальная карта</h3><p>{natalLine ? "Ваша сохранённая карта рождения" : "Солнце, Луна и планеты в момент вашего рождения"}</p></div></div>
            <div className="portrait-natal-summary"><Icon name="sun" size={38} /><div><p>{natalLine ?? "Добавьте время и место рождения"}</p><span>{natalLine ? "Откройте карту, чтобы вернуться к положениям планет, домам и аспектам." : "Рассчитайте карту и сохраните её в портрет. Если время неизвестно, его можно не указывать."}</span></div></div>
            <Link className="portrait-result__action" href={NATAL_PATH}>{natalLine ? "Открыть карту" : "Рассчитать карту"}<Icon name="arrow-right" /></Link>
          </article>
        </div>
      </section>

      {activeGame && <section className="portrait-resume" aria-labelledby="resume-heading"><span className="portrait-record__icon"><Icon name="dice-5" size={28} /></span><div><h2 id="resume-heading">Продолжите свою Лилу</h2><p>«{activeGame.intention}»</p><span>{movesLabel(activeGame.movesCount)}</span></div><Link className="button" href={LILA_GAME_PATH}>Продолжить партию<Icon name="arrow-right" /></Link></section>}

      <section aria-labelledby="other-practices-heading">
        <div className="portrait-section-heading"><div><h2 id="other-practices-heading">Другие практики</h2><p>Выберите то, что откликается вам сегодня.</p></div></div>
        <ul className="portrait-practices">
          {PRACTICES.flatMap((practice) => {
            if (practice.slug === "matrix" || practice.slug === "natal") return [];
            const copy = OTHER_PRACTICES[practice.slug];
            return <li key={practice.slug}><Image src={`/practices/${practice.slug}.webp`} alt="" width={72} height={88} unoptimized /><div><h3>{practice.title}</h3><p>{copy.summary}</p>{practice.href ? <Link href={practice.slug === "lila" ? LILA_GAME_PATH : practice.href}>{copy.command}<Icon name="arrow-right" /></Link> : <span>Скоро</span>}</div></li>;
          })}
        </ul>
      </section>
    </div>
  );
}
