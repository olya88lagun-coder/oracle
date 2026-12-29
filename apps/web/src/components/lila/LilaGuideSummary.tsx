import Link from "next/link";

export function LilaGuideSummary() {
  return (
    <div className="lila-mode-summary">
      <p className="hint">Бесплатно доступны все 72 клетки, вопросы для размышления и история ходов.</p>
      <p><strong>С проводником:</strong> комментарии ИИ к вашему вопросу на каждом ходу, личная книга из четырёх глав и PDF с шагом на неделю.</p>
      <Link className="text-link lila-mode-example" href="/lila/primer" target="_blank" rel="noopener noreferrer">
        Посмотреть пример книги и PDF ↗ <span className="hint">(в новой вкладке)</span>
      </Link>
    </div>
  );
}
