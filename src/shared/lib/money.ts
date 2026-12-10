// Formats the API's money strings ("1030.00", "-103.00") for display. String work only: money is
// never turned into a number, so no floating-point rounding can creep in.

const MONEY_PATTERN = /^(-?)(\d+)\.(\d{2})$/;

type FormatOptions = {
  /** Prefix positive amounts with "+" (statement lines). */
  signed?: boolean;
};

function parts(amount: string): { negative: boolean; whole: string; cents: string } {
  const match = MONEY_PATTERN.exec(amount);
  if (!match) {
    throw new TypeError(`Not a 2-decimal money string: "${amount}"`);
  }
  const [, sign, digits, cents] = match;
  const whole = digits.replace(/^0+(?=\d)/, "");
  const isZero = whole === "0" && cents === "00";
  return { negative: sign === "-" && !isZero, whole, cents };
}

function groupThousands(whole: string): string {
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** "1000.00" → "1,000.00"; "-103.00" → "-103.00"; with `signed`, "2500.00" → "+2,500.00". */
export function formatAmount(amount: string, options: FormatOptions = {}): string {
  const { negative, whole, cents } = parts(amount);
  const sign = negative ? "-" : options.signed && !(whole === "0" && cents === "00") ? "+" : "";
  return `${sign}${groupThousands(whole)}.${cents}`;
}

/** "1030.00", "USD" → "USD 1,030.00" (currency code before the number). */
export function formatMoney(amount: string, currency: string, options: FormatOptions = {}): string {
  return `${currency} ${formatAmount(amount, options)}`;
}

/** True for amounts below zero, e.g. a TRANSFER_HOLD statement entry. */
export function isNegativeAmount(amount: string): boolean {
  return parts(amount).negative;
}
