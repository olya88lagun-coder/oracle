export type MatrixRevealTarget = Pick<HTMLHeadingElement, "scrollIntoView" | "focus">;

export function revealMatrixResult(target: MatrixRevealTarget | null, reducedMotion: boolean): void {
  if (!target) return;
  target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
  target.focus({ preventScroll: true });
}

type FrameRequest = (callback: FrameRequestCallback) => number;
type FrameCancel = (id: number) => void;

// При переходе Next.js сам прокручивает новую страницу наверх. Уступаем ему кадр,
// иначе его прокрутка перекрывает переход к уже готовому результату.
export function scheduleMatrixHandoffReveal(
  target: MatrixRevealTarget | null,
  reducedMotion: boolean,
  request: FrameRequest = requestAnimationFrame,
  cancel: FrameCancel = cancelAnimationFrame,
): () => void {
  let second = 0;
  const first = request(() => {
    second = request(() => revealMatrixResult(target, reducedMotion));
  });
  return () => {
    cancel(first);
    if (second) cancel(second);
  };
}
