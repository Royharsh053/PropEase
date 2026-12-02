export type ScreenshotPaymentStatus = "Successful" | "Pending" | "Failed";

export type PaymentScanFields = {
  amount?: number;
  date?: string;
  time?: string;
  reference?: string;
  status?: ScreenshotPaymentStatus;
};

const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const monthPattern = `(?:${months.join("|")})[a-z]*\\.?`;
const amountPattern = String.raw`(\d(?:\d|,[ \t]*\d)*(?:\.\d{1,2})?)(?![\w.,:/-]|[ \t]+\d)`;
const currencyPrefix = String.raw`(?:₹|\bINR|\bRs\.?)`;
const pad = (value: number) => String(value).padStart(2, "0");

function unique<T>(values: Iterable<T | undefined>): T | undefined {
  const matches = [...new Set(values)].filter((value): value is T => value !== undefined);
  return matches.length === 1 ? matches[0] : undefined;
}

function toAmount(value: string) {
  const digits = value.replaceAll(/[ \t]/g, "");
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(digits)) return;
  const amount = Number(digits.replaceAll(",", ""));
  return Number.isFinite(amount) && amount > 0 ? amount : undefined;
}

function amountMatches(text: string, pattern: string) {
  return Array.from(text.matchAll(new RegExp(pattern, "gi")), ([, value]) => toAmount(value))
    .filter((value) => value !== undefined);
}

function currencyAmounts(text: string) {
  return amountMatches(text.normalize("NFKC"), `${currencyPrefix}\\s*${amountPattern}`);
}

export function hasExplicitCurrencyAmount(text: string, amount?: number) {
  return amount !== undefined && currencyAmounts(text).includes(amount);
}

export function recoverRupeeAmount(rupeeText: string, englishText: string, labeledAmount?: number) {
  const candidates = amountMatches(rupeeText, `₹\\s*${amountPattern}`);
  const englishNumbers = Array.from(englishText.matchAll(new RegExp(`(?<![\\d.,:/-])${amountPattern}`, "g")), ([, value]) => value);
  return unique(candidates.filter((candidate) => englishNumbers.some((value) => {
    const original = toAmount(value);
    if (labeledAmount !== undefined && original !== labeledAmount) return false;
    // The English model can mistake the currency glyph for a leading digit.
    return original === candidate || toAmount(value.slice(1)) === candidate;
  })));
}

function toDate(year: string, month: number, day: string) {
  const date = `${year.length === 2 ? `20${year}` : year}-${pad(month)}-${pad(Number(day))}`;
  const timestamp = new Date(`${date}T00:00:00Z`);
  return Number.isFinite(timestamp.getTime()) && timestamp.toISOString().slice(0, 10) === date ? date : undefined;
}

function readDate(line: string) {
  const iso = /\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})(?=\b|T)/i.exec(line);
  if (iso) return toDate(iso[1], Number(iso[2]), iso[3]);
  const indian = /\b(\d{1,2})([/.-])(\d{1,2})\2(20\d{2}|\d{2})\b/.exec(line);
  if (indian) return toDate(indian[4], Number(indian[3]), indian[1]);

  const dayFirst = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s-]+(${monthPattern})[\\s,-]+(20\\d{2}|\\d{2})\\b`, "i").exec(line);
  if (dayFirst) return toDate(dayFirst[3], months.indexOf(dayFirst[2].slice(0, 3).toLowerCase()) + 1, dayFirst[1]);
  const monthFirst = new RegExp(`\\b(${monthPattern})[\\s-]+(\\d{1,2})(?:st|nd|rd|th)?[\\s,-]+(20\\d{2}|\\d{2})\\b`, "i").exec(line);
  if (monthFirst) return toDate(monthFirst[3], months.indexOf(monthFirst[1].slice(0, 3).toLowerCase()) + 1, monthFirst[2]);
}

function readTime(text: string) {
  return unique(Array.from(text.matchAll(/(?:\b|(?<=\dT))(\d{1,2}):([0-5]\d)(?::[0-5]\d)?(?:[ \t]*(a\.?m\.?|p\.?m\.?))?\b/gi), ([, hour, minute, period]) => {
    const value = Number(hour);
    if (period && value >= 1 && value <= 12) {
      return `${pad(value % 12 + (period[0].toLowerCase() === "p" ? 12 : 0))}:${minute}`;
    }
    return !period && value < 24 ? `${pad(value)}:${minute}` : undefined;
  }));
}

function readReferences(text: string, label: RegExp) {
  return Array.from(text.matchAll(label), ([, reference]) => {
    const normalized = reference.toUpperCase().replaceAll(/[ \t-]/g, "");
    return /\d/.test(normalized) && normalized.length >= 6 ? normalized : undefined;
  }).filter((reference) => reference !== undefined);
}

export function extractPaymentFields(rawText: string, confidence: number): PaymentScanFields {
  if (confidence < 65) return {};

  const text = rawText.normalize("NFKC").replaceAll(/[–—]/g, "-");
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const labeledAmounts = amountMatches(
    text, `\\b(?:amount(?:\\s+(?:paid|sent|transferred))?|(?:total|you)\\s+paid)\\s*[:=-]?\\s*(?:${currencyPrefix}|[¥=])?\\s*${amountPattern}`
  );

  const upiReferences = readReferences(text, /\b(?:UTR(?:\s*(?:no\.?|number|id))?|(?:UPI|bank)\s*(?:transaction\s*(?:id|number|no\.)|(?:ref(?:erence)?\.?)(?:\s*(?:id|number|no\.?))?)|RRN)\s*[:#-]?\s*((?:\d[ -]?){11}\d(?!\w)|[A-Z0-9][A-Z0-9-]{5,39}\b)/gi);
  const otherReferences = readReferences(text, /\b(?:transaction\s*(?:id|reference|number|no\.)|reference\s*(?:id|number|no\.?))\s*[:#-]?\s*((?:\d[ -]?){11}\d(?!\w)|[A-Z0-9][A-Z0-9-]{5,39}\b)/gi);

  const datedLines = lines.filter((line) => readDate(line));
  const labeledTimes = lines.filter((line) => /\b(?:payment|transaction)?\s*time\s*[:=-]/i.test(line));
  const timestamps = [...datedLines, ...labeledTimes].map(readTime).filter((value) => value !== undefined);
  const failed = /\b(?:payment|transaction|transfer)\s+(?:has\s+)?(?:failed|declined|unsuccessful|cancelled|canceled)\b|^\s*(?:status\s*[:=-]?\s*)?(?:failed|declined|unsuccessful|cancelled|canceled)\s*$/im.test(text);
  const pending = /\b(?:payment|transaction|transfer)\s+(?:(?:is\s+)?pending|in progress|processing)\b|^\s*(?:status\s*[:=-]?\s*)?(?:pending|processing|in progress)\s*$/im.test(text);
  const successful = /\b(?:payment|transaction|transfer)\s+(?:successful|success|completed)\b|^\s*status\s*[:=-]?\s*(?:successful|success|completed)\s*$/im.test(text);

  return {
    amount: unique(labeledAmounts.length ? labeledAmounts : currencyAmounts(text)),
    date: unique(datedLines.map(readDate)),
    time: timestamps.length ? unique(timestamps) : readTime(text),
    reference: unique(upiReferences.length ? upiReferences : otherReferences),
    status: failed ? "Failed" : pending ? "Pending" : successful ? "Successful" : undefined,
  };
}
