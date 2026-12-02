/* thecircles · placeholder ledger.
   The brief forbids inventing business facts. Every unknown value is a
   bracketed placeholder token defined here and rendered verbatim until the
   client supplies the real value. No component may hard-code a price, name,
   review, phone number, GSTIN or policy text outside this file.

   When a real value arrives: replace the token here, and grep for the
   bracketed literal to confirm nothing was hard-coded elsewhere. */

export const PLACEHOLDERS = {
  LEGAL_ENTITY: "[LEGAL_ENTITY]",
  GSTIN: "[GSTIN]",
  REGISTERED_ADDRESS: "[REGISTERED_ADDRESS]",
  RESPONSE_TIME: "[RESPONSE_TIME]",
  CANCELLATION_POLICY: "[CANCELLATION_POLICY]",
  PAYMENT_PROVIDER: "[PAYMENT_PROVIDER]",
  PHONE: "[PHONE]",
  WHATSAPP: "[WHATSAPP]",
  PLANNER_NAME: "[PLANNER_NAME]",
  PRICE: "[PRICE]",
  REVIEW: "[REVIEW]",
  REVIEW_DATE: "[REVIEW_DATE]",
  REVIEW_SOURCE: "[REVIEW_SOURCE]",
  TRIP_ID: "[TRIP_ID]",
  TRIP_MAKER: "[TRIP_MAKER]",
} as const;

export type PlaceholderKey = keyof typeof PLACEHOLDERS;

/* Per-planner records: portraits, specialty labels and names are all
   placeholders until the real team is supplied. */
export interface Planner {
  name: string;
  specialty: string;
  whatsappHref: string;
}

export const PLANNERS: Planner[] = [
  {
    name: PLACEHOLDERS.PLANNER_NAME,
    specialty: "[SPECIALTY]",
    whatsappHref: `https://wa.me/${PLACEHOLDERS.WHATSAPP}`,
  },
  {
    name: PLACEHOLDERS.PLANNER_NAME,
    specialty: "[SPECIALTY]",
    whatsappHref: `https://wa.me/${PLACEHOLDERS.WHATSAPP}`,
  },
];

/* INR with Indian grouping, per DESIGN.md §7: ₹1,25,000.
   Prices are placeholders; this formatter is for the moment real numbers
   exist. Never renders "from ₹X" — always the all-in phrasing lives in the
   PriceBlock component. */
export function formatINR(value: number): string {
  return "₹" + value.toLocaleString("en-IN");
}
