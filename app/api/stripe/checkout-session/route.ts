import { randomUUID } from "node:crypto"
import { type NextRequest, NextResponse } from "next/server"
import Stripe from "stripe"
import { getStripe } from "@/lib/stripe"
import { BUNDLE_OFFER, quoteBundle } from "@/lib/checkout/offers"
import { CheckoutValidationError, isMarket, MARKETS, validateRequestedItems } from "@/lib/checkout/catalog"

export const runtime = "nodejs"

const MAX_REQUEST_BYTES = 24_000

function lineItem(
  currency: string,
  id: string,
  name: string,
  unitAmount: number,
  quantity: number,
  cartQuantity = quantity,
): Stripe.Checkout.SessionCreateParams.LineItem {
  return {
    price_data: {
      currency,
      unit_amount: unitAmount,
      product_data: {
        name,
        metadata: {
          cartProductId: id,
          cartQuantity: String(cartQuantity),
        },
      },
    },
    quantity,
  }
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") || 0)
  if (contentLength > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: "Cart is too large." }, { status: 413 })
  }

  const idempotencyKey = request.headers.get("idempotency-key")
  if (!idempotencyKey || !/^[a-zA-Z0-9_-]{16,255}$/.test(idempotencyKey)) {
    return NextResponse.json({ error: "A valid checkout attempt ID is required." }, { status: 400 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid checkout request." }, { status: 400 })
  }

  const payload = body as { market?: unknown; items?: unknown; uiMode?: unknown }
  if (!isMarket(payload?.market)) {
    return NextResponse.json({ error: "Unsupported checkout market." }, { status: 400 })
  }
  const embedded = payload.uiMode === "embedded"

  try {
    const market = payload.market
    const marketConfig = MARKETS[market]
    const lines = validateRequestedItems(market, payload.items)
    const currency = marketConfig.currency.toLowerCase()
    const checkoutLines: Stripe.Checkout.SessionCreateParams.LineItem[] = []
    const panelLines = lines.filter((line) => market === "UK" && line.id === BUNDLE_OFFER.productIds[0])
    const panelQuantity = panelLines.reduce((sum, line) => sum + line.quantity, 0)
    let freeGiftUnlocked = false

    for (const line of lines) {
      const isUKPanel = market === "UK" && line.id === BUNDLE_OFFER.productIds[0]
      if (isUKPanel) {
        const quote = quoteBundle(line.unitCents, line.quantity)
        freeGiftUnlocked ||= quote.gift

        if (quote.totalCents !== quote.unitCents * line.quantity) {
          checkoutLines.push(
            lineItem(
              currency,
              line.id,
              `${line.name} — ${line.quantity} panels`,
              quote.totalCents,
              1,
              line.quantity,
            ),
          )
        } else {
          checkoutLines.push(lineItem(currency, line.id, line.name, quote.unitCents, line.quantity))
        }
        continue
      }

      checkoutLines.push(lineItem(currency, line.id, line.name, line.unitCents, line.quantity))
    }

    if (market === "UK" && panelQuantity >= BUNDLE_OFFER.giftMinQty && freeGiftUnlocked) {
      checkoutLines.push(
        lineItem(currency, BUNDLE_OFFER.giftId, "Pro Fixing Adhesive — free gift", 0, 1),
      )
    }

    const needsShipping = lines.some((line) => line.requiresShipping)
    const purchaseEventId = randomUUID()
    const origin = request.nextUrl.origin
    const stripe = getStripe()
    const session = await stripe.checkout.sessions.create(
      {
        ...(embedded
          ? {
              ui_mode: "embedded_page" as const,
              return_url: `${origin}${marketConfig.successPath}?session_id={CHECKOUT_SESSION_ID}`,
            }
          : {
              ui_mode: "hosted_page" as const,
              success_url: `${origin}${marketConfig.successPath}?session_id={CHECKOUT_SESSION_ID}`,
              cancel_url: `${origin}/?checkout=cancelled`,
            }),
        mode: "payment",
        locale: market === "FR" ? "fr" : "en-GB",
        line_items: checkoutLines,
        customer_creation: "always",
        phone_number_collection: { enabled: true },
        ...(needsShipping
          ? {
              shipping_address_collection: {
                allowed_countries: marketConfig.shippingCountries as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[],
              },
              shipping_options: [
                {
                  shipping_rate_data: {
                    type: "fixed_amount",
                    display_name: market === "UK" ? "Free standard delivery" : "Livraison standard gratuite",
                    fixed_amount: { amount: 0, currency },
                    delivery_estimate: {
                      minimum: { unit: "business_day", value: 5 },
                      maximum: { unit: "business_day", value: 10 },
                    },
                  },
                },
                ...(market === "UK"
                  ? [{
                      shipping_rate_data: {
                        type: "fixed_amount" as const,
                        display_name: "Express delivery",
                        fixed_amount: { amount: 1500, currency },
                        delivery_estimate: {
                          minimum: { unit: "business_day" as const, value: 2 },
                          maximum: { unit: "business_day" as const, value: 4 },
                        },
                      },
                    }]
                  : []),
              ],
            }
          : {}),
        metadata: {
          market,
          purchaseEventId,
        },
        payment_intent_data: {
          metadata: {
            market,
            purchaseEventId,
          },
        },
      },
      { idempotencyKey },
    )

    if (embedded) {
      if (!session.client_secret) {
        return NextResponse.json({ error: "Stripe did not create an embedded checkout session." }, { status: 502 })
      }
      return NextResponse.json({ clientSecret: session.client_secret })
    }

    if (!session.url) {
      return NextResponse.json({ error: "Stripe did not create a hosted checkout URL." }, { status: 502 })
    }

    return NextResponse.json({ url: session.url })
  } catch (error) {
    if (error instanceof CheckoutValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    console.error("[Stripe Checkout] Session creation failed:", error)
    return NextResponse.json({ error: "Unable to start secure checkout. Please try again." }, { status: 500 })
  }
}
