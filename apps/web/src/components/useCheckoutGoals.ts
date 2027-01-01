import type { NatalSource } from "@oracle/core";
import { natalStep } from "@/lib/natal-funnel";
import { useRef } from "react";
import { reachGoal, type CheckoutProduct } from "@/lib/analytics";
import { paidParams } from "@/lib/paid-funnel";

// Не читаем значение поля. Первый ввод считается один раз за жизнь формы.
export function useCheckoutGoals(product: CheckoutProduct, free: boolean, source?: NatalSource) {
  const started = useRef(false);
  function checkoutParams(step: "email" | "invalid_email" | "submit") {
    const params = paidParams(product);
    return product === "natal" && source ? { ...params, ...natalStep(source, step) } : params;
  }
  return {
    start() {
      if (free || started.current) return;
      started.current = true;
      reachGoal("checkout_form_start", checkoutParams("email"));
    },
    invalidEmail() {
      if (!free) reachGoal("checkout_email_error", checkoutParams("invalid_email"));
    },
    submit() {
      if (!free) reachGoal("checkout_submit", checkoutParams("submit"));
    },
  };
}
