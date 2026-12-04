import type { Metadata } from "next"
import { CheckoutUK } from "@/components/checkout-uk"

export const metadata: Metadata = {
  title: "Secure Checkout | SLATURA WOOD",
  robots: { index: false },
}

export default function CheckoutUKPage() {
  return <CheckoutUK />
}
