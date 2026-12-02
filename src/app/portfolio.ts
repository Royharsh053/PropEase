import type { ScreenshotPaymentStatus } from "./payment-ocr-fields";

export type Property = {
  id: string;
  name: string;
  address: string;
  units: number;
};

export type PaymentMethod = "UPI" | "Cash" | "Other";

export type PaymentProof = {
  method: PaymentMethod;
  amount: number;
  date: string;
  time: string;
  reference?: string;
  screenshot?: Blob;
  source?: "screenshot" | "mixed" | "manual";
  screenshotStatus?: ScreenshotPaymentStatus;
  confirmedAt?: string;
};

export type Bill = {
  id: string;
  unit: string;
  renter: string;
  propertyId: string;
  month: string;
  rent: number;
  previous: number;
  current: number;
  rate: number;
  status: "Paid" | "Awaiting approval" | "Unpaid";
  payment?: PaymentProof;
};

export const properties: Property[] = [
  { id: "maple", name: "Maple Court", address: "14 Maple Lane, Pune", units: 5 },
  { id: "lakeview", name: "Lakeview Flats", address: "8 Lakeview Road, Pune", units: 4 },
  { id: "cedar", name: "Cedar House", address: "32 Cedar Street, Pune", units: 3 },
];

const tenancies = [
  { propertyId: "maple", unit: "A-101", renter: "Ananya Rao", rent: 18000, baseUsage: 125 },
  { propertyId: "lakeview", unit: "B-101", renter: "Kabir Shah", rent: 20500, baseUsage: 142 },
  { propertyId: "cedar", unit: "C-101", renter: "Mira Patel", rent: 15500, baseUsage: 109 },
  { propertyId: "maple", unit: "A-102", renter: "Arjun Mehta", rent: 17500, baseUsage: 118 },
  { propertyId: "lakeview", unit: "B-102", renter: "Diya Nair", rent: 19500, baseUsage: 134 },
  { propertyId: "maple", unit: "A-201", renter: "Ishaan Bose", rent: 18500, baseUsage: 123 },
  { propertyId: "cedar", unit: "C-102", renter: "Tara Sethi", rent: 16000, baseUsage: 117 },
  { propertyId: "lakeview", unit: "B-201", renter: "Neel Joshi", rent: 21000, baseUsage: 151 },
  { propertyId: "maple", unit: "A-202", renter: "Riya Iyer", rent: 19000, baseUsage: 138 },
  { propertyId: "cedar", unit: "C-201", renter: "Dev Kulkarni", rent: 17000, baseUsage: 113 },
];

type SamplePeriod = {
  month: string;
  extraUsage: number;
  unpaid: string[];
  awaiting: string[];
};

const periods: SamplePeriod[] = [
  { month: "2026-05", extraUsage: 24, unpaid: ["A-102", "C-201"], awaiting: [] },
  { month: "2026-06", extraUsage: 16, unpaid: ["B-101"], awaiting: [] },
  { month: "2026-07", extraUsage: 7, unpaid: ["B-201", "A-102"], awaiting: [] },
  { month: "2026-08", extraUsage: 12, unpaid: [], awaiting: [] },
  { month: "2026-09", extraUsage: 8, unpaid: ["A-101"], awaiting: [] },
  { month: "2026-10", extraUsage: 5, unpaid: ["A-201", "C-102"], awaiting: ["B-102"] },
  { month: "2026-11", extraUsage: 0, unpaid: ["B-101", "A-202"], awaiting: ["A-101", "C-102"] },
];

export const months: string[] = ["2026-11", "2026-10"];

export const bills: Bill[] = tenancies.flatMap((tenancy, index) => {
  let reading = 2040 + 730 * index;
  return periods.map((period): Bill => {
    const previous = reading;
    reading += tenancy.baseUsage + period.extraUsage;
    let status: Bill["status"] = "Paid";
    if (period.unpaid.includes(tenancy.unit)) status = "Unpaid";
    if (period.awaiting.includes(tenancy.unit)) status = "Awaiting approval";

    return {
      id: `PE-${period.month}-${tenancy.unit}`,
      propertyId: tenancy.propertyId,
      unit: tenancy.unit,
      renter: tenancy.renter,
      month: period.month,
      rent: tenancy.rent,
      previous,
      current: reading,
      rate: 8,
      status,
    };
  });
});

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

const monthNames = new Intl.DateTimeFormat("en-IN", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function currency(value: number): string {
  return rupees.format(value);
}

export function monthLabel(month: string): string {
  return monthNames.format(new Date(`${month}-01T00:00:00Z`));
}

export function billTotal(bill: Bill): number {
  return bill.rent + (bill.current - bill.previous) * bill.rate;
}

export function billsWithMatchingPaymentReference(bill: Bill, otherBills: Bill[]) {
  function normalize(reference?: string) {
    return reference?.replaceAll(/[\s-]/g, "").toUpperCase();
  }
  const reference = normalize(bill.payment?.reference);
  return reference ? otherBills.filter((other) => other.id !== bill.id && normalize(other.payment?.reference) === reference) : [];
}

export function paymentSourceLabel(proof: PaymentProof) {
  if (proof.source === "screenshot") return "Read from screenshot";
  if (proof.source === "mixed") return "Screenshot and renter entry";
  return "Entered manually";
}

export const paymentAmount = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function paymentDateLabel(proof: PaymentProof) {
  const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" })
    .format(new Date(`${proof.date}T00:00:00Z`));
  return proof.time ? `${date}, ${proof.time} IST` : date;
}
