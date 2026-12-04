"use client"

import Image from "next/image"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { LoaderCircle, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react"
import { products } from "@/lib/products"
import { formatPrice } from "@/lib/price"
import { quoteBundle } from "@/lib/checkout/offers"
import { useCart } from "@/lib/cart-context"
import { redirectToStripeCheckout } from "@/lib/checkout/stripe-client"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

export function CartDrawer() {
  const { items, totalItems, isCartOpen, setCartOpen, addItem, removeItem, updateQuantity } = useCart()
  const router = useRouter()
  const [checkoutPending, setCheckoutPending] = useState(false)
  const [checkoutError, setCheckoutError] = useState("")
  const getItemTotal = (productId: string, unitPrice: number, quantity: number) => {
    if (productId === "prod_UK_flexible_acoustic") {
      return quoteBundle(Math.round(unitPrice * 100), quantity).totalCents / 100
    }
    return unitPrice * quantity
  }
  const subtotal = items.reduce(
    (sum, item) => sum + getItemTotal(item.product.id, item.product.price, item.quantity),
    0,
  )
  const currency = items[0]?.product.currency || "GBP"
  const hasFlexiblePanel = items.some((item) => item.product.id === "prod_UK_flexible_acoustic")
  const recommendationIds = [
    "prod_U4kuzRsw3B5dBe",
    "prod_U4kuu8uiPc6s44",
    "prod_U4kv4CKxEyo0xu",
    "prod_U4kvhZVdMgj3T5",
  ]
  const suggestions = hasFlexiblePanel && currency === "GBP"
    ? recommendationIds.flatMap((productId) => {
        const product = products.find((candidate) => candidate.id === productId)
        return product && product.inStock && !items.some((item) => item.product.id === product.id) ? [product] : []
      })
    : []

  const goToCheckout = async () => {
    if (checkoutPending || items.length === 0) return
    setCheckoutError("")
    const market = currency === "GBP" ? "UK" : currency === "EUR" ? "FR" : null
    if (!market) {
      setCheckoutError("This cart currency is not available for checkout.")
      return
    }

    if (market === "UK") {
      setCartOpen(false)
      router.push("/checkout-uk")
      return
    }

    setCheckoutPending(true)
    try {
      await redirectToStripeCheckout(market, items)
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : "Unable to start secure checkout.")
      setCheckoutPending(false)
    }
  }

  return (
    <Sheet open={isCartOpen} onOpenChange={setCartOpen}>
      <SheetContent className="w-full gap-0 border-l border-border bg-background p-0 sm:max-w-[480px]">
        <SheetHeader className="border-b border-border px-5 py-4 pr-16">
          <SheetTitle className="text-left text-xl font-medium">Your cart ({totalItems})</SheetTitle>
          <SheetDescription className="sr-only">Review items in your cart and continue to checkout.</SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {items.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
              <ShoppingBag className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="font-medium">Your cart is empty</p>
              <p className="text-sm text-muted-foreground">Add a product to continue with your order.</p>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-border px-5">
                {items.map(({ product, quantity }) => {
                  const itemTotal = getItemTotal(product.id, product.price, quantity)
                  const isPanel = product.id === "prod_UK_flexible_acoustic"
                  const hasFreeGift = isPanel && quoteBundle(Math.round(product.price * 100), quantity).gift

                  return (
                  <li key={product.id} className="flex gap-3 py-4">
                    <Image
                      src={product.images[0] || "/placeholder.svg"}
                      alt={product.name}
                      width={64}
                      height={76}
                      unoptimized
                      className="size-20 shrink-0 rounded-md bg-secondary object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-sm font-semibold leading-snug">{product.name}</h3>
                        <span className="shrink-0 text-sm font-semibold">
                          {formatPrice(itemTotal, product.currency)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatPrice(itemTotal / quantity, product.currency)} each
                      </p>
                      {hasFreeGift && (
                        <span className="mt-2 inline-flex rounded-md bg-green-100 px-2 py-1 text-[11px] font-semibold text-green-800">
                          FREE GIFT · Pro Fixing Adhesive
                        </span>
                      )}
                      <div className="mt-2 flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-9"
                          aria-label={`Decrease quantity of ${product.name}`}
                          onClick={() => updateQuantity(product.id, quantity - 1)}
                        >
                          <Minus />
                        </Button>
                        <span className="min-w-6 text-center text-sm" aria-label={`Quantity ${quantity}`}>
                          {quantity}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-9"
                          aria-label={`Increase quantity of ${product.name}`}
                          onClick={() => updateQuantity(product.id, quantity + 1)}
                        >
                          <Plus />
                        </Button>
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          className="ml-1 h-auto px-1 text-xs text-muted-foreground"
                          onClick={() => removeItem(product.id)}
                        >
                          <Trash2 data-icon="inline-start" />
                          Remove
                        </Button>
                      </div>
                    </div>
                  </li>
                  )
                })}
              </ul>

              {suggestions.length > 0 && (
                <section className="border-y border-border bg-secondary/40 px-5 py-4" aria-labelledby="cart-recommendations-title">
                  <h2 id="cart-recommendations-title" className="mb-3 font-semibold">Complete your project</h2>
                  <ul className="flex flex-col gap-2">
                    {suggestions.map((product) => (
                      <li key={product.id} className="flex items-center gap-3 rounded-xl border border-border bg-background p-3">
                        <Image
                          src={product.images[0] || "/placeholder.svg"}
                          alt={product.name}
                          width={52}
                          height={64}
                          unoptimized
                          className="h-16 w-[52px] shrink-0 rounded-md object-cover"
                        />
                        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                          <span className={`rounded px-1.5 py-1 text-[9px] font-bold tracking-wide ${
                            product.id === "prod_U4kuzRsw3B5dBe" || product.id === "prod_U4kv4CKxEyo0xu"
                              ? "bg-red-100 text-red-700"
                              : "bg-green-100 text-green-800"
                          }`}>
                            {product.id === "prod_U4kuzRsw3B5dBe" || product.id === "prod_U4kv4CKxEyo0xu" ? "FLASH SALE" : "BEST-SELLER"}
                          </span>
                          <p className="w-full truncate text-sm font-semibold">{product.name}</p>
                          <p className="text-xs font-bold">{formatPrice(product.price, product.currency)}</p>
                        </div>
                        <Button type="button" size="sm" className="h-11 shrink-0 rounded-full px-3.5" onClick={() => addItem(product, 1)}>
                          <Plus data-icon="inline-start" />
                          Add
                        </Button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>

        <footer className="border-t border-border bg-background px-5 py-4">
          <div className="mb-1 flex items-center justify-between">
            <span className="font-medium">Subtotal</span>
            <span className="font-semibold">{formatPrice(subtotal, currency)}</span>
          </div>
          <p className="mb-4 text-xs text-muted-foreground">Free standard delivery. Add your delivery address at Stripe checkout.</p>
          {checkoutError && <p className="mb-3 text-sm text-destructive" role="alert">{checkoutError}</p>}
          <Button className="h-12 w-full rounded-full font-semibold" disabled={items.length === 0 || checkoutPending} onClick={goToCheckout}>
            {checkoutPending ? <LoaderCircle className="animate-spin" data-icon="inline-start" aria-hidden="true" /> : null}
            {checkoutPending ? "Redirecting to Stripe…" : "Secure checkout →"}
          </Button>
          <SheetClose asChild>
            <button type="button" className="mt-3 w-full py-1 text-sm hover:underline">
              Continue shopping
            </button>
          </SheetClose>
        </footer>
      </SheetContent>
    </Sheet>
  )
}
