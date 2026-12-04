import { Suspense } from "react"
import { StripeReturnPage } from "@/components/stripe-return-page"

export const metadata = { robots: { index: false } }

export default function SuccesFRPage() {
  return (
    <Suspense fallback={<p className="py-24 text-center text-muted-foreground">Vérification de votre commande…</p>}>
      <StripeReturnPage market="FR" metaPixelId={process.env.META_PIXEL_ID || "1200200552118123"} />
    </Suspense>
  )
}
