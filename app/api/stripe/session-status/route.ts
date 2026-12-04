import { type NextRequest, NextResponse } from "next/server"
import { getStripe } from "@/lib/stripe"
import { isMarket, MARKETS } from "@/lib/checkout/catalog"
import { parseFbpFbcFromCookies } from "@/lib/fbp-fbc"
import { sendCAPIEvent } from "@/lib/meta-capi"

export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("session_id")
  if (!sessionId || !/^cs_(test|live)_[a-zA-Z0-9]+$/.test(sessionId)) {
    return NextResponse.json({ error: "A valid Stripe session ID is required." }, { status: 400 })
  }

  try {
    const stripe = getStripe()
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["line_items.data.price.product"],
    })
    const market = session.metadata?.market
    if (!isMarket(market)) {
      return NextResponse.json({ error: "Checkout session market is invalid." }, { status: 400 })
    }

    const status = session.payment_status === "paid"
      ? "paid"
      : session.status === "expired"
        ? "cancelled"
        : "pending"
    const eventId = session.metadata?.purchaseEventId || session.id
    const stripeLineItems = session.line_items?.data ?? []
    const lineItems = stripeLineItems.map((line) => {
      const productRef = line.price?.product
      const product = productRef && typeof productRef === "object" ? productRef : null
      const productMetadata = product && "metadata" in product ? product.metadata : undefined
      const productName = product && "name" in product ? product.name : undefined
      const productId = product && "id" in product ? product.id : undefined
      const quantity = Math.max(1, Number(productMetadata?.cartQuantity) || line.quantity || 1)
      const amount = line.amount_total ?? 0
      return {
        id: productMetadata?.cartProductId || productId || line.description || "item",
        name: productName || line.description || "Order item",
        quantity,
        unitPrice: amount / quantity / 100,
        amount,
      }
    })
    const amountTotal = session.amount_total ?? 0
    const currency = (session.currency || MARKETS[market].currency).toUpperCase()

    if (status === "paid") {
      const cookieHeader = request.headers.get("cookie") || ""
      const { fbp, fbc } = parseFbpFbcFromCookies(cookieHeader)
      const clientIpAddress = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
        || request.headers.get("x-real-ip")
        || undefined
      const clientUserAgent = request.headers.get("user-agent") || undefined
      const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin

      try {
        await sendCAPIEvent({
          eventName: "Purchase",
          eventId,
          eventSourceUrl: `${baseUrl}${MARKETS[market].successPath}`,
          userData: {
            email: session.customer_details?.email || undefined,
            phone: session.customer_details?.phone || undefined,
            clientIpAddress,
            clientUserAgent,
            fbp: fbp || undefined,
            fbc: fbc || undefined,
            externalId: session.id,
          },
          customData: {
            currency,
            value: amountTotal / 100,
            order_id: session.id,
            content_ids: lineItems.map((line) => line.id),
            contents: lineItems.map((line) => ({ id: line.id, quantity: line.quantity, item_price: line.unitPrice })),
            content_type: "product",
            num_items: lineItems.reduce((sum, line) => sum + line.quantity, 0),
          },
        })
      } catch (error) {
        console.error("[Stripe Checkout] Meta CAPI purchase event failed:", error)
      }
    }

    return NextResponse.json({
      orderId: session.id,
      status,
      currency,
      amount_total: amountTotal,
      value: amountTotal / 100,
      eventId,
      customerEmail: null,
      firstName: null,
      lastName: null,
      lineItems,
    })
  } catch (error) {
    console.error("[Stripe Checkout] Session status lookup failed:", error)
    return NextResponse.json({ error: "Unable to verify this checkout session." }, { status: 404 })
  }
}
