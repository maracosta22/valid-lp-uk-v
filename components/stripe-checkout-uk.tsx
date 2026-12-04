"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { loadStripe } from "@stripe/stripe-js"
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js"
import { AlertCircle, Loader2, Lock, RefreshCw } from "lucide-react"
import { formatCartForTikTok, storePurchaseData } from "@/lib/tiktok-events"

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
const stripePromise = publishableKey ? loadStripe(publishableKey) : null

export interface CheckoutLine {
  product: {
    id: string
    name: string
    price: number
    category?: string
  }
  quantity: number
}

interface StripeCheckoutUKProps {
  items: CheckoutLine[]
  totalValue: number
  onInitiateCheckout?: () => void
}

export function StripeCheckoutUK({ items, totalValue, onInitiateCheckout }: StripeCheckoutUKProps) {
  const [showCheckout, setShowCheckout] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [checkoutKey, setCheckoutKey] = useState(0)

  const itemsRef = useRef(items)
  itemsRef.current = items
  const totalRef = useRef(totalValue)
  totalRef.current = totalValue

  // A new session is created whenever the cart changes while the payment form is open,
  // so Stripe always charges the total shown on the page.
  const cartKey = JSON.stringify(items.map((i) => [i.product.id, i.quantity, i.product.price]))
  const openedCartKeyRef = useRef<string | null>(null)
  useEffect(() => {
    if (!showCheckout) {
      openedCartKeyRef.current = null
      return
    }
    if (openedCartKeyRef.current === null) {
      openedCartKeyRef.current = cartKey
      return
    }
    if (openedCartKeyRef.current !== cartKey) {
      openedCartKeyRef.current = cartKey
      setCheckoutKey((k) => k + 1)
    }
  }, [cartKey, showCheckout])

  const fetchClientSecret = useCallback(async () => {
    const currentItems = itemsRef.current
    try {
      setError(null)
      storePurchaseData({
        contents: formatCartForTikTok(currentItems),
        value: totalRef.current,
        currency: "GBP",
      })

      const res = await fetch("/api/stripe/checkout-session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          market: "UK",
          uiMode: "embedded",
          items: currentItems.map((i) => ({ id: i.product.id, quantity: i.quantity, unitPrice: i.product.price })),
        }),
      })
      const result = (await res.json().catch(() => ({}))) as { clientSecret?: string; error?: string }
      if (!res.ok || !result.clientSecret) throw new Error(result.error || "Unable to start secure checkout.")
      return result.clientSecret
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start secure checkout.")
      throw err
    }
  }, [])

  const handleStartCheckout = () => {
    if (itemsRef.current.length === 0) return
    if (!stripePromise) {
      setError("Payments are not configured for this site yet.")
      return
    }
    setError(null)
    onInitiateCheckout?.()
    setCheckoutKey((k) => k + 1)
    setShowCheckout(true)
  }

  const handleRetry = () => {
    setError(null)
    setShowCheckout(false)
    window.setTimeout(handleStartCheckout, 100)
  }

  if (error) {
    return (
      <div className="flex w-full flex-col gap-4">
        <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4" role="alert">
          <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-destructive">We couldn&apos;t open the payment form</p>
            <p className="mt-1 text-xs text-muted-foreground">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleRetry}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-base font-bold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          Try Again
        </button>
      </div>
    )
  }

  if (showCheckout && stripePromise) {
    return (
      <div className="flex w-full flex-col gap-3">
        <p className="flex items-center justify-center gap-1 text-center text-xs text-muted-foreground">
          <Lock className="size-3" aria-hidden="true" />
          100% SSL Secure Payment - Visa, Mastercard, American Express
        </p>
        <EmbeddedCheckoutProvider key={checkoutKey} stripe={stripePromise} options={{ fetchClientSecret }}>
          <EmbeddedCheckout />
        </EmbeddedCheckoutProvider>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={handleStartCheckout}
      disabled={items.length === 0}
      className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-8 py-4 text-lg font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {items.length === 0 ? (
        <Loader2 className="size-5 animate-spin" aria-hidden="true" />
      ) : (
        <Lock className="size-5 shrink-0" aria-hidden="true" />
      )}
      Confirm My Order
    </button>
  )
}
