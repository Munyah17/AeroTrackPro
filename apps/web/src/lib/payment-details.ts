/**
 * Manual-payment details shown to applicants (bank transfer / EcoCash).
 *
 * These are public business details — they are displayed to every applicant —
 * so they live in NEXT_PUBLIC_* env vars rather than source. Set them in the
 * deployment environment; missing values hide the corresponding section.
 */

export const PAYMENT_BANK = {
  accountName: process.env.NEXT_PUBLIC_PAY_BANK_NAME ?? "",
  institution: process.env.NEXT_PUBLIC_PAY_BANK_INSTITUTION ?? "",
  branch: process.env.NEXT_PUBLIC_PAY_BANK_BRANCH ?? "",
  accountNumber: process.env.NEXT_PUBLIC_PAY_BANK_ACCOUNT ?? "",
  currency: "USD",
};

export const PAYMENT_DIRECT = {
  number: process.env.NEXT_PUBLIC_PAY_DIRECT_NUMBER ?? "",
  accountName: process.env.NEXT_PUBLIC_PAY_DIRECT_NAME ?? "",
};

/** WhatsApp number (digits only, no +) for proof-of-payment messages. */
export const PAYMENT_WHATSAPP = process.env.NEXT_PUBLIC_PAY_WHATSAPP ?? "";

export const hasBankDetails = Boolean(PAYMENT_BANK.accountNumber);
export const hasDirectDetails = Boolean(PAYMENT_DIRECT.number);
export const hasWhatsApp = Boolean(PAYMENT_WHATSAPP);
