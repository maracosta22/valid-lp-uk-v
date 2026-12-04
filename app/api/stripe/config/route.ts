import { NextResponse } from "next/server"
import { getStripePublishableKey } from "@/lib/stripe/server"

export const dynamic = "force-dynamic"

export function GET() {
  const publishableKey = getStripePublishableKey()
  if (!publishableKey) return NextResponse.json({ error: "Stripe is not configured" }, { status: 503 })
  return NextResponse.json({ publishableKey })
}
