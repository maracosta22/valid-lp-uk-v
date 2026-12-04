"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, Lock, Minus, Package, Plus, RotateCcw, ShoppingBag, Star } from "lucide-react"
import { useCart } from "@/lib/cart-context"
import { BUNDLE_OFFER, formatGBP, quoteBundle } from "@/lib/checkout/offers"
import { trackInitiateCheckout as trackMetaInitiateCheckout, generateEventId } from "@/lib/meta-pixel"
import { trackInitiateCheckout as trackTikTokInitiateCheckout, formatCartForTikTok } from "@/lib/tiktok-events"
import { getFbpFbc } from "@/lib/fbp-fbc"
import { getStoredUTMs } from "@/lib/utm-client"
import { UpsellProductsUk, getUpsellProductsUk, type UpsellProduct } from "@/components/upsell-products-uk"
import { StripeCheckoutUK, type CheckoutLine } from "@/components/stripe-checkout-uk"

const PANEL_PRODUCT_URL = "/product/flexible-acoustic-panel-uk"
const isBundlePanel = (id: string) => (BUNDLE_OFFER.productIds as readonly string[]).includes(id)

function lineTotalCents(id: string, unitPrice: number, quantity: number) {
  const unitCents = Math.round(unitPrice * 100)
  return isBundlePanel(id) ? quoteBundle(unitCents, quantity).totalCents : unitCents * quantity
}

export function CheckoutUK() {
  const { items, ready, updateQuantity, removeItem } = useCart()
  const [selectedUpsells, setSelectedUpsells] = useState<string[]>([])
  const [checkoutStarted, setCheckoutStarted] = useState(false)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" })
  }, [])

  const ukItems = items.filter((item) => item.product.currency === "GBP")
  const upsellProducts = getUpsellProductsUk(ukItems[0]?.product.id)
  const chosenUpsells = upsellProducts.filter((p) => selectedUpsells.includes(p.id))

  const cartCents = ukItems.reduce(
    (sum, item) => sum + lineTotalCents(item.product.id, item.product.price, item.quantity),
    0,
  )
  const upsellCents = chosenUpsells.reduce((sum, p) => sum + Math.round(p.price * 100), 0)
  const totalCents = cartCents + upsellCents
  const panelQuantity = ukItems.filter((i) => isBundlePanel(i.product.id)).reduce((n, i) => n + i.quantity, 0)
  const panelItem = ukItems.find((i) => isBundlePanel(i.product.id))
  const panelQuote = panelItem ? quoteBundle(Math.round(panelItem.product.price * 100), panelQuantity) : null

  const checkoutItems: CheckoutLine[] = [
    ...ukItems.map((item) => ({
      product: { id: item.product.id, name: item.product.name, price: item.product.price, category: item.product.category },
      quantity: item.quantity,
    })),
    ...chosenUpsells.map((p) => ({ product: { id: p.id, name: p.name, price: p.price }, quantity: 1 })),
  ]

  const handleInitiateCheckout = () => {
    setCheckoutStarted(true)
    const value = totalCents / 100
    const numItems = checkoutItems.reduce((n, i) => n + i.quantity, 0)
    const contentIds = checkoutItems.map((i) => i.product.id)
    const eventId = generateEventId("ic")

    trackMetaInitiateCheckout({ contentIds, numItems, value, currency: "GBP", eventId })
    trackTikTokInitiateCheckout({
      contents: formatCartForTikTok(checkoutItems),
      value,
      currency: "GBP",
      description: `Checkout initiated with ${numItems} items`,
    }).catch(() => {})

    const { fbp, fbc } = getFbpFbc()
    fetch("/api/meta/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventName: "InitiateCheckout",
        eventId,
        pageUrl: window.location.href,
        customData: { content_ids: contentIds, num_items: numItems, value, currency: "GBP", ...getStoredUTMs() },
        fbp,
        fbc,
      }),
    }).catch(() => {})
  }

  if (!ready) return <div className="min-h-screen bg-card" aria-busy="true" />

  if (ukItems.length === 0) {
    return (
      <section className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
        <ShoppingBag className="size-10 text-muted-foreground" aria-hidden="true" />
        <h1 className="font-serif text-3xl">Your basket is empty</h1>
        <p className="text-muted-foreground">Add a product to continue to secure checkout.</p>
        <Link
          href={PANEL_PRODUCT_URL}
          className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Shop acoustic panels
        </Link>
      </section>
    )
  }

  return (
    <div className="min-h-screen bg-card px-4 py-8">
      <div className="mx-auto flex max-w-lg flex-col gap-4">
        <div className="flex items-center gap-3">
          <Link
            href={PANEL_PRODUCT_URL}
            className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back
          </Link>
          <h1 className="flex flex-1 items-center justify-center gap-2 text-sm font-semibold text-accent">
            <Lock className="size-4" aria-hidden="true" />
            100% Secure Order
          </h1>
        </div>

        {!checkoutStarted && upsellProducts.length > 0 && (
          <UpsellProductsUk
            products={upsellProducts}
            selectedProducts={selectedUpsells}
            onAddProduct={(product: UpsellProduct) => setSelectedUpsells((prev) => [...prev, product.id])}
            onRemoveProduct={(id) => setSelectedUpsells((prev) => prev.filter((p) => p !== id))}
          />
        )}

        <section aria-labelledby="order-summary-title" className="rounded-xl border border-border bg-background p-5 shadow-sm">
          <h2 id="order-summary-title" className="sr-only">Order summary</h2>

          <ul className="flex flex-col divide-y divide-border border-b border-border">
            {ukItems.map(({ product, quantity }) => (
              <li key={product.id} className="flex flex-col gap-3 py-4 first:pt-0">
                <div className="flex items-center gap-4">
                  {product.images?.[0] && (
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-secondary">
                      <Image src={product.images[0]} alt={product.name} fill className="object-cover" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-medium text-foreground">{product.name}</p>
                    <p className="mt-0.5 text-2xl font-bold text-foreground">{formatGBP(Math.round(product.price * 100))}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Quantity</span>
                  <div className="flex items-center gap-2">
                    {ukItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItem(product.id)}
                        disabled={checkoutStarted}
                        className="mr-2 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground disabled:opacity-40"
                      >
                        Remove
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => updateQuantity(product.id, quantity - 1)}
                      disabled={quantity <= 1}
                      className="flex size-8 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label={`Decrease quantity of ${product.name}`}
                    >
                      <Minus className="size-3.5" aria-hidden="true" />
                    </button>
                    <span className="w-10 text-center text-base font-semibold" aria-live="polite">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(product.id, quantity + 1)}
                      disabled={quantity >= 99}
                      className="flex size-8 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label={`Increase quantity of ${product.name}`}
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="my-4 flex items-center gap-2 rounded-lg border border-border bg-secondary p-3">
            <Package className="size-4 shrink-0 text-accent" aria-hidden="true" />
            <p className="text-sm text-foreground">Arrives within <strong>6 days</strong></p>
          </div>

          <dl className="flex flex-col gap-2 border-t border-border pt-3 text-sm">
            {ukItems.map(({ product, quantity }) => (
              <div key={product.id} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{product.name} x{quantity}</dt>
                <dd>{formatGBP(lineTotalCents(product.id, product.price, quantity))}</dd>
              </div>
            ))}
            {panelQuote && panelQuote.savingCents > 0 && (
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Bundle saving ({panelQuote.percent}%)</dt>
                <dd className="font-semibold text-accent">−{formatGBP(panelQuote.savingCents)}</dd>
              </div>
            )}
            {panelQuote?.gift && (
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Pro Fixing Adhesive</dt>
                <dd className="font-semibold text-accent">FREE</dd>
              </div>
            )}
            {chosenUpsells.map((p) => (
              <div key={p.id} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{p.name}</dt>
                <dd>{formatGBP(Math.round(p.price * 100))}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Standard shipping</dt>
              <dd className="font-semibold text-accent">FREE</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-border pt-2 font-semibold">
              <dt>Total</dt>
              <dd className="text-lg">{formatGBP(totalCents)}</dd>
            </div>
          </dl>
        </section>

        <ul className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-background p-4 text-xs text-muted-foreground shadow-sm">
          <li className="flex items-start gap-2">
            <Lock className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
            100% SSL Secure Payment
          </li>
          <li className="flex items-start gap-2">
            <Package className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
            Delivery 5-8 business days
          </li>
          <li className="flex items-start gap-2">
            <RotateCcw className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            Free returns within 30 days
          </li>
          <li className="flex items-start gap-2">
            <Star className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            4.8/5 | 1,080 customer reviews
          </li>
        </ul>

        <div className="rounded-xl border border-border bg-background p-4 shadow-sm">
          <StripeCheckoutUK items={checkoutItems} totalValue={totalCents / 100} onInitiateCheckout={handleInitiateCheckout} />
        </div>
      </div>
    </div>
  )
}
