"use client"

import { useCallback, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { CheckCircle2, LoaderCircle, PackageCheck, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useCart } from "@/lib/cart-context"
import { useConfirmedPurchase } from "@/lib/checkout/use-confirmed-purchase"
import type { Market } from "@/lib/checkout/catalog"

interface StripeReturnPageProps {
  market: Market
  metaPixelId: string
}

export function StripeReturnPage({ market, metaPixelId }: StripeReturnPageProps) {
  const searchParams = useSearchParams()
  const sessionId = searchParams.get("session_id")
  const { clearCart } = useCart()
  const [finished, setFinished] = useState(false)
  const onConfirmed = useCallback(() => clearCart(), [clearCart])
  const onFinished = useCallback(() => setFinished(true), [])
  const summary = useConfirmedPurchase(sessionId, {
    metaPixelId,
    googleAdsSendTo: "",
    onConfirmed,
    onFinished,
  })
  const isFrench = market === "FR"

  if (!sessionId) {
    return (
      <section className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 px-5 py-12 text-center">
        <XCircle className="size-12 text-destructive" aria-hidden="true" />
        <h1 className="font-serif text-3xl">{isFrench ? "Commande introuvable" : "Order not found"}</h1>
        <p className="text-muted-foreground">
          {isFrench ? "Aucune session de paiement n’a été fournie." : "No Stripe checkout session was provided."}
        </p>
        <Button asChild className="rounded-full">
          <Link href="/products">{isFrench ? "Continuer les achats" : "Continue shopping"}</Link>
        </Button>
      </section>
    )
  }

  if (summary?.status === "paid") {
    return (
      <section className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 px-5 py-12 text-center">
        <CheckCircle2 className="size-14 text-accent" aria-hidden="true" />
        <h1 className="font-serif text-3xl sm:text-4xl">
          {isFrench ? "Merci pour votre commande !" : "Thank you for your order!"}
        </h1>
        <p className="text-muted-foreground">
          {isFrench
            ? "Votre paiement est confirmé. Vous recevrez un e-mail de confirmation avec les détails de livraison."
            : "Your payment is confirmed. A confirmation email with delivery details will follow."}
        </p>
        <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground">
          <PackageCheck className="size-5" aria-hidden="true" />
          <span>{isFrench ? "Livraison standard gratuite" : "Free standard delivery"}</span>
        </div>
        <Button asChild className="mt-2 rounded-full">
          <Link href="/products">{isFrench ? "Continuer les achats" : "Continue shopping"}</Link>
        </Button>
      </section>
    )
  }

  if (finished || summary?.status === "cancelled" || summary?.status === "failed") {
    return (
      <section className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 px-5 py-12 text-center">
        <XCircle className="size-12 text-muted-foreground" aria-hidden="true" />
        <h1 className="font-serif text-3xl">{isFrench ? "Paiement non confirmé" : "Payment not confirmed"}</h1>
        <p className="text-muted-foreground">
          {isFrench
            ? "Votre commande n’a pas été confirmée. Votre panier est toujours disponible pour réessayer."
            : "Your order was not confirmed. Your cart is still available if you want to try again."}
        </p>
        <Button asChild className="rounded-full">
          <Link href="/products">{isFrench ? "Retour aux produits" : "Return to products"}</Link>
        </Button>
      </section>
    )
  }

  return (
    <section className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 px-5 py-12 text-center" aria-live="polite">
      <LoaderCircle className="size-8 animate-spin text-primary" aria-hidden="true" />
      <h1 className="font-serif text-2xl">{isFrench ? "Confirmation du paiement…" : "Confirming your payment…"}</h1>
      <p className="text-muted-foreground">
        {isFrench ? "Veuillez patienter pendant la vérification de votre paiement." : "Please wait while we verify your payment."}
      </p>
    </section>
  )
}
