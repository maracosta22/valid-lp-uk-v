"use client"

export type StripeCheckoutMarket = "UK" | "FR"

export interface StripeCartLine {
  product: {
    id: string
    price: number
  }
  quantity: number
}

interface CheckoutSessionResponse {
  url?: string
  error?: string
}

export async function redirectToStripeCheckout(market: StripeCheckoutMarket, items: StripeCartLine[]) {
  if (items.length === 0) throw new Error("Your cart is empty.")

  const response = await fetch("/api/stripe/checkout-session", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": crypto.randomUUID(),
    },
    body: JSON.stringify({
      market,
      items: items.map(({ product, quantity }) => ({
        id: product.id,
        quantity,
        unitPrice: product.price,
      })),
    }),
  })

  const result = (await response.json().catch(() => ({}))) as CheckoutSessionResponse
  if (!response.ok) throw new Error(result.error || "Unable to start secure checkout.")
  if (!result.url) throw new Error("Stripe did not return a checkout link.")

  const checkoutUrl = new URL(result.url)
  if (checkoutUrl.protocol !== "https:" || checkoutUrl.hostname !== "checkout.stripe.com") {
    throw new Error("Stripe returned an unexpected checkout destination.")
  }

  window.location.assign(checkoutUrl.href)
}
