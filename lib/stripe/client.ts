"use client"

import { loadStripe, type Stripe } from "@stripe/stripe-js"

let stripePromise: Promise<Stripe | null> | null = null

/**
 * Loads Stripe.js with the publishable key chosen by the server,
 * so the browser always uses the same account and mode as the checkout session.
 */
export function getStripePromise(): Promise<Stripe | null> {
  stripePromise ??= fetch("/api/stripe/config", { cache: "no-store" })
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`config ${res.status}`))))
    .then(({ publishableKey }: { publishableKey?: string }) => (publishableKey ? loadStripe(publishableKey) : null))
    .catch((err) => {
      stripePromise = null
      throw err
    })
  return stripePromise
}
