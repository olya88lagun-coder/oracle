import { useRef } from "react";
import { reachGoal, type CheckoutProduct } from "@/lib/analytics";
import { paidParams } from "@/lib/paid-funnel";

// Не читаем значение поля. Первый ввод считается один раз за жизнь формы.
export function useCheckoutGoals(product: CheckoutProduct, free: boolean) {
  const started = useRef(false);
  return {
    start() {
      if (free || started.current) return;
      started.current = true;
      reachGoal("checkout_form_start", paidParams(product));
    },
    invalidEmail() {
      if (!free) reachGoal("checkout_email_error", paidParams(product));
    },
    submit() {
      if (!free) reachGoal("checkout_submit", paidParams(product));
    },
  };
}
