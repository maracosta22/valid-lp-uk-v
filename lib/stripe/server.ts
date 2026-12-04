import "server-only"
import Stripe from "stripe"

/**
 * Stripe server client, live mode in every environment.
 * The secret is the first live key found in STRIPE_ACCESS_TOKEN, STRIPE_ACCESS_TOKEN_2 or
 * STRIPE_SECRET_KEY, and the browser gets LIVE_PUBLISHABLE_KEY from the same account
 * (acct_1UicpY2L7nnEnSzl). Test keys are used only if no live secret is configured.
 */
const LIVE_PUBLISHABLE_KEY =
  "pk_live_51UicpY2L7nnEnSzldYCRBRMuGvaP2lwIPgiRzfmCdsGE92L5nZ7pfOhmHmDVcgfcqLUVZefIGEthQpymnbFFMSWY002jXYNCqP"

const isSecretKey = (key: string) => /^(sk|rk)_(live|test)_/.test(key)
const isLiveKey = (key: string) => /^(sk|rk)_live_/.test(key)

function secretKey(): string | null {
  const candidates = [
    process.env.STRIPE_ACCESS_TOKEN,
    process.env.STRIPE_ACCESS_TOKEN_2,
    process.env.STRIPE_SECRET_KEY,
    process.env.atio_STRIPE_SECRET_KEY,
  ]
    .map((key) => key?.trim() ?? "")
    .filter(isSecretKey)
  return candidates.find(isLiveKey) ?? candidates[0] ?? null
}

let client: Stripe | null = null

export function getStripe(): Stripe {
  if (client) return client
  const key = secretKey()
  if (!key) throw new Error("Stripe secret key is not configured")
  client = new Stripe(key)
  return client
}

/** Publishable key from the same Stripe account and mode as getStripe(). */
export function getStripePublishableKey(): string | null {
  const key = secretKey()
  if (key && isLiveKey(key)) return LIVE_PUBLISHABLE_KEY
  return process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || process.env.STRIPE_PUBLISHABLE_KEY || null
}

/** Tag on every session created by this site (the Stripe account may be shared). */
export const CHECKOUT_SOURCE = "slaturadecori"

export function purchaseEventId(sessionId: string) {
  // Same id on server (CAPI) and browser (Pixel) → Meta deduplicates
  return `purchase_${sessionId}`
}
