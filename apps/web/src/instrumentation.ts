export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production" &&
      process.env.NEXT_PHASE !== "phase-production-build" && process.env.PAYMENTS === "yookassa" &&
      process.env.YOOKASSA_SECRET_KEY?.startsWith("live_")) {
    const { startPaymentWatch } = await import("./server/payment-watch");
    startPaymentWatch();
  }
}
