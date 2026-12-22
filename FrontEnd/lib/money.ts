/** Formats canonical backend amounts for customer-facing storefront surfaces. */
export function formatCustomerMoney(amountMinor: number, currency: string, locale: string): string {
  if (currency !== 'IRR') return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amountMinor / 100);

  // IRR is canonical; customers see its exact toman equivalent. Do not round here.
  const fractionDigits = amountMinor % 10 === 0 ? 0 : 1;
  const toman = new Intl.NumberFormat(locale, { maximumFractionDigits: fractionDigits, minimumFractionDigits: fractionDigits }).format(amountMinor / 10);
  return `${toman} ${locale === 'fa' ? 'تومان' : 'toman'}`;
}
