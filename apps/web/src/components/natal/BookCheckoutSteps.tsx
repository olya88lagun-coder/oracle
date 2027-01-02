import styles from "./BookCheckoutSteps.module.css";

const steps = ["Вход", "Проверка данных", "Оплата"];

export function BookCheckoutSteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className={styles.steps} aria-label="Этапы оформления">
      {steps.map((step, index) => (
        <li key={step} aria-current={current === index + 1 ? "step" : undefined}>
          <span aria-hidden="true">{current > index + 1 ? "✓" : index + 1}</span>
          {step}
        </li>
      ))}
    </ol>
  );
}
