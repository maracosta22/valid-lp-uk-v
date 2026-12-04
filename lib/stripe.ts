import "server-only"

import Stripe from "stripe"

let cachedSecretKey: string | undefined
let cachedStripe: Stripe | undefined

export function getStripe() {
  const secretKey = process.env.STRIPE_SECRET_KEY
  if (!secretKey) throw new Error("Stripe is not configured for this environment.")

  if (process.env.VERCEL_ENV === "production" && secretKey.startsWith("sk_test_")) {
    throw new Error("Stripe Production requires a live secret key before accepting real payments.")
  }
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production" && secretKey.startsWith("sk_live_")) {
    throw new Error("Use Stripe test keys in Preview and Development environments.")
  }

  if (cachedStripe && cachedSecretKey === secretKey) return cachedStripe

  cachedSecretKey = secretKey
  cachedStripe = new Stripe(secretKey)
  return cachedStripe
}
