import "server-only"
import Stripe from "stripe"

/**
 * Stripe server client.
 * Production uses the live account (secret in STRIPE_ACCESS_TOKEN_2 + LIVE_PUBLISHABLE_KEY).
 * Preview and development keep the sandbox keys from the Stripe integration
 * (STRIPE_SECRET_KEY / NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY), so tests never charge real cards.
 */
const LIVE_PUBLISHABLE_KEY =
  "pk_live_51UicpY2L7nnEnSzldYCRBRMuGvaP2lwIPgiRzfmCdsGE92L5nZ7pfOhmHmDVcgfcqLUVZefIGEthQpymnbFFMSWY002jXYNCqP"

function liveSecretKey() {
  if (process.env.VERCEL_ENV !== "production") return null
  return process.env.STRIPE_ACCESS_TOKEN_2?.trim() || null
}

let client: Stripe | null = null

export function getStripe(): Stripe {
  if (client) return client
  const key = liveSecretKey() || process.env.STRIPE_SECRET_KEY || process.env.atio_STRIPE_SECRET_KEY
  if (!key) throw new Error("STRIPE_SECRET_KEY is not configured")
  client = new Stripe(key)
  return client
}

/** Publishable key from the same Stripe account and mode as getStripe(). */
export function getStripePublishableKey(): string | null {
  if (liveSecretKey()) return LIVE_PUBLISHABLE_KEY
  return process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || process.env.STRIPE_PUBLISHABLE_KEY || null
}

/** Tag on every session created by this site (the Stripe account may be shared). */
export const CHECKOUT_SOURCE = "slaturadecori"

export function purchaseEventId(sessionId: string) {
  // Same id on server (CAPI) and browser (Pixel) → Meta deduplicates
  return `purchase_${sessionId}`
}
