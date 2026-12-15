/**
 * Christmas bundles (UK Flexible Acoustic Panel).
 * Pure functions, used by BOTH the server (checkout price) and the UI (display),
 * so the price the customer sees is exactly the price Stripe charges.
 * The server is the source of truth: the browser always sends the normal price.
 */
export interface BundleGift {
  id: string
  name: string
  minQty: number
  valueCents: number
}

export const BUNDLE_OFFER = {
  productIds: ["prod_UK_flexible_acoustic"],
  // Offer window (UTC). London is on GMT in December, so this is midnight UK time.
  startsAt: "2026-12-15T00:00:00Z",
  endsAt: "2026-12-25T00:00:00Z", // ends at the end of 24 December
  // Highest tier first
  tiers: [
    { minQty: 24, percent: 17 },
    { minQty: 12, percent: 15 },
    { minQty: 6, percent: 10 },
  ],
  // Free gifts, each from its own minimum number of panels
  gifts: [
    { id: "glue-kit-uk", name: "Pro Fixing Adhesive", minQty: 6, valueCents: 1290 },
    { id: "led-strip-uk", name: "LED Strip Light", minQty: 24, valueCents: 1990 },
  ] as BundleGift[],
} as const

export function isBundleOfferActive(now: Date = new Date()): boolean {
  const t = now.getTime()
  return t >= Date.parse(BUNDLE_OFFER.startsAt) && t < Date.parse(BUNDLE_OFFER.endsAt)
}

/** Discount percent for a number of panels (0 when no tier applies or the offer is over). */
export function bundlePercent(panelQty: number, now: Date = new Date()): number {
  if (!isBundleOfferActive(now)) return 0
  const tier = BUNDLE_OFFER.tiers.find((t) => panelQty >= t.minQty)
  return tier ? tier.percent : 0
}

/** Discounted unit price in pence, rounded DOWN so the customer always gets at least the advertised %. */
export function bundleUnitCents(baseUnitCents: number, percent: number): number {
  return Math.floor((baseUnitCents * (100 - percent)) / 100)
}

/** Free gifts included for a number of panels (empty when none or the offer is over). */
export function bundleGifts(panelQty: number, now: Date = new Date()): BundleGift[] {
  if (!isBundleOfferActive(now)) return []
  return BUNDLE_OFFER.gifts.filter((g) => panelQty >= g.minQty)
}

/** "Pro Fixing Adhesive and LED Strip Light" */
export function giftNames(gifts: BundleGift[]): string {
  return gifts.map((g) => g.name).join(" and ")
}

export interface BundleQuote {
  percent: number
  unitCents: number
  totalCents: number
  fullCents: number
  savingCents: number
  gifts: BundleGift[]
  gift: boolean // true when at least one free gift is included
}

/** Everything the UI and the server need for one panel quantity. */
export function quoteBundle(baseUnitCents: number, panelQty: number, now: Date = new Date()): BundleQuote {
  const percent = bundlePercent(panelQty, now)
  const unitCents = bundleUnitCents(baseUnitCents, percent)
  const fullCents = baseUnitCents * panelQty
  const totalCents = unitCents * panelQty
  const gifts = bundleGifts(panelQty, now)
  return { percent, unitCents, totalCents, fullCents, savingCents: fullCents - totalCents, gifts, gift: gifts.length > 0 }
}

export const formatGBP = (cents: number) => `£${(cents / 100).toFixed(2)}`
