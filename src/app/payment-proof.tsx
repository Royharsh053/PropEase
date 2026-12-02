"use client";

import { useCallback, useState, type ChangeEvent, type FormEvent } from "react";
import { DatePicker } from "./date-picker";
import { readPaymentScreenshot } from "./payment-ocr";
import type { PaymentScanFields } from "./payment-ocr-fields";
import { billTotal, monthLabel, paymentAmount, paymentDateLabel, paymentSourceLabel, type Bill, type PaymentMethod, type PaymentProof } from "./portfolio";
import "./payment-proof.css";

const methods: PaymentMethod[] = ["UPI", "Cash", "Other"];

const captureLabels = {
  amount: "amount",
  date: "date",
  time: "time",
  reference: "reference",
} as const;
const captureFields = ["amount", "date", "time", "reference"] as const;
const capturedDateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" });

async function prepareScreenshot(file: File): Promise<Blob> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 10_000_000) {
    throw new Error("Choose a PNG, JPEG or WebP screenshot under 10 MB.");
  }

  const image = await createImageBitmap(file).catch(() => {
    throw new Error("This screenshot could not be opened. Try another image.");
  });
  try {
    const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This screenshot could not be prepared.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error("This screenshot could not be prepared.")),
      "image/jpeg",
      .92,
    ));
  } finally {
    image.close();
  }
}

export function PaymentEvidence({ proof }: { proof: PaymentProof }) {
  const attachScreenshot = useCallback((node: HTMLImageElement | null) => {
    if (!node || !proof.screenshot) return;
    const src = URL.createObjectURL(proof.screenshot);
    node.src = src;
    return () => URL.revokeObjectURL(src);
  }, [proof.screenshot]);

  return (
    <section className="pe-payment-evidence">
      <h3>{proof.confirmedAt ? "Payment confirmed" : "Payment proof awaiting confirmation"}</h3>
      <dl>
        <div><dt>Amount reported</dt><dd>₹{paymentAmount.format(proof.amount)}</dd></div>
        <div><dt>Payment method</dt><dd>{proof.method}</dd></div>
        <div><dt>Payment date and time</dt><dd>{paymentDateLabel(proof)}</dd></div>
        {proof.reference && <div><dt>{proof.method === "UPI" ? "UTR / reference" : "Reference"}</dt><dd>{proof.reference}</dd></div>}
        <div><dt>Details source</dt><dd>{paymentSourceLabel(proof)}</dd></div>
        {proof.screenshotStatus && <div><dt>Status on screenshot</dt><dd>{proof.screenshotStatus}</dd></div>}
      </dl>
      {proof.screenshot && (
        // eslint-disable-next-line @next/next/no-img-element -- This attachment is a local browser blob.
        <img ref={attachScreenshot} alt="Submitted payment screenshot" />
      )}
    </section>
  );
}

function PaymentForm({ bill, onSubmit }: { bill: Bill; onSubmit: (id: string, proof: PaymentProof) => void }) {
  const [method, setMethod] = useState<PaymentMethod>(bill.payment?.method ?? "UPI");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [scan, setScan] = useState<{ screenshot: Blob; fields: PaymentScanFields; unavailable?: boolean }>();
  const [fileRevision, setFileRevision] = useState(0);
  const isUPI = method === "UPI";
  const fields = scan?.fields;
  const captured = captureFields.filter((field) => fields?.[field] !== undefined);

  function clearScan() {
    setScan(undefined);
    setDate("");
    setError("");
    setSubmitted(false);
    setFileRevision((revision) => revision + 1);
  }

  async function scanScreenshot(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    clearScan();
    if (!file) return;

    setBusy(true);
    try {
      const screenshot = await prepareScreenshot(file);
      try {
        setScan({ screenshot, fields: await readPaymentScreenshot(screenshot) });
      } catch {
        setScan({ screenshot, fields: {}, unavailable: true });
      }
    } catch (error) {
      input.value = "";
      setError(error instanceof Error ? error.message : "This screenshot could not be opened.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const amount = fields?.amount ?? Number(data.get("amount"));
    const paymentDate = fields?.date ?? date;
    const time = fields?.time ?? String(data.get("time") ?? "");
    const reference = fields?.reference ?? String(data.get("reference") ?? "").trim();
    if (!Number.isFinite(amount) || amount <= 0 || !paymentDate) {
      setError("Enter the amount paid and choose the payment date.");
      return;
    }
    if (isUPI && (!time || !reference || !scan)) {
      setError("Attach a screenshot and provide the UTR and payment time.");
      return;
    }
    setError("");

    const supplied = 2 + Number(Boolean(time)) + Number(Boolean(reference));
    onSubmit(bill.id, {
      method, amount, date: paymentDate, time, reference: reference || undefined,
      screenshot: scan?.screenshot,
      screenshotStatus: fields?.status,
      source: captured.length === 0 ? "manual" : captured.length === supplied ? "screenshot" : "mixed",
    });
    setSubmitted(true);
  }

  return (
    <>
      {bill.payment && <PaymentEvidence proof={bill.payment} />}
      <form className="pe-payment-form" onSubmit={submit}>
        <fieldset disabled={busy}>
          <label className="wf-label pe-payment-method">Payment method
            <select value={method} onChange={(event) => { clearScan(); setMethod(event.target.value as PaymentMethod); }}>
              {methods.map((option) => <option key={option}>{option}</option>)}
            </select>
          </label>
          {method !== "Cash" && (
            <label className="wf-upload pe-payment-upload">
              <strong>{isUPI ? "Payment screenshot" : "Payment screenshot (optional)"}</strong>
              <span>Upload a clear screenshot to fill in the transaction details.</span>
              <input key={method} name="screenshot" type="file" accept="image/png,image/jpeg,image/webp" required={isUPI} onChange={scanScreenshot} />
            </label>
          )}
          <div role="status" aria-live="polite" className="pe-payment-scan">
            {busy && <p>Reading payment screenshot…</p>}
            {!busy && scan && (
              <>
                {captured.length > 0 && <p>Read from screenshot: {captured.map((field) => captureLabels[field]).join(", ")}.</p>}
                {scan.unavailable && <p>Automatic reading is unavailable. Enter the details from the screenshot.</p>}
                {!scan.unavailable && captured.length === 0 && <p>No transaction details could be read. Upload a clearer screenshot or enter the details manually.</p>}
                {captured.length > 0 && captured.length < captureFields.length && <p>Enter any missing details. Upload a clearer screenshot if a detected value looks wrong.</p>}
                {captured.length === captureFields.length && <p>Check the details before submitting. Upload a clearer screenshot if a value looks wrong.</p>}
              </>
            )}
          </div>
          <div key={`${fileRevision}-${scan ? "scanned" : "manual"}`} className="wf-fields">
            <label>Amount paid (₹)
              <input name="amount" type="number" min=".01" step=".01" required readOnly={fields?.amount !== undefined} defaultValue={fields?.amount ?? (isUPI || scan ? "" : billTotal(bill))} />
            </label>
            {fields?.date ? (
              <label>Payment date
                <input value={capturedDateFormat.format(new Date(`${fields.date}T00:00:00Z`))} readOnly />
              </label>
            ) : <DatePicker label="Payment date" value={date} onChange={setDate} required />}
            <label>Payment time (IST)<input name="time" type="time" required={isUPI} readOnly={fields?.time !== undefined} defaultValue={fields?.time} /></label>
            {method !== "Cash" && (
              <label>{isUPI ? "UTR / transaction reference" : "Transaction reference (optional)"}
                <input name="reference" required={isUPI} maxLength={40} pattern="[A-Za-z0-9 \-]{1,40}" readOnly={fields?.reference !== undefined} defaultValue={fields?.reference} />
              </label>
            )}
          </div>
          {fields?.amount !== undefined && Math.round(fields.amount * 100) !== Math.round(billTotal(bill) * 100) &&
            <p className="pe-payment-error">The screenshot amount differs from the bill total.</p>}
          {(fields?.status === "Failed" || fields?.status === "Pending") &&
            <p className="pe-payment-error">The screenshot shows a {fields.status.toLowerCase()} transaction.</p>}
          {error && <p className="pe-payment-error" role="alert">{error}</p>}
          <button className="wf-button" type="submit">{bill.payment ? "Replace payment proof" : "Submit payment proof"}</button>
        </fieldset>
      </form>
      {submitted && <p className="wf-success" role="status">Proof added to the bill PDF. Your landlord still needs to confirm payment.</p>}
    </>
  );
}

export function PaymentProofPanel({ bills, isRenter, onSubmit }: {
  bills: Bill[];
  isRenter: boolean;
  onSubmit: (id: string, proof: PaymentProof) => void;
}) {
  const [billId, setBillId] = useState("");
  const eligible = bills.filter((bill) => bill.status === "Unpaid").sort((a, b) => b.month.localeCompare(a.month));
  const selected = eligible.find((bill) => bill.id === billId) ?? eligible[0];

  return (
    <>
      <p className="wf-kicker">PAYMENT</p>
      {isRenter ? (
        <>
          <h2>Submit payment proof</h2>
          {selected ? (
            <>
              <p className="wf-desc">Choose the bill this payment covers. The details and screenshot will appear in its PDF.</p>
              <label className="wf-label">Bill to update
                <select value={selected.id} onChange={(event) => setBillId(event.target.value)}>
                  {eligible.map((bill) => <option key={bill.id} value={bill.id}>{monthLabel(bill.month)} · ₹{paymentAmount.format(billTotal(bill))}</option>)}
                </select>
              </label>
              <PaymentForm key={selected.id} bill={selected} onSubmit={onSubmit} />
            </>
          ) : <p>Payment proof can be submitted once a bill is approved and awaiting payment.</p>}
          <p className="wf-footnote"><a href="#renter/bills">Open My bills to download a PDF</a>. Proof stays in this preview until refresh.</p>
        </>
      ) : (
        <>
          <h2>Review payments</h2>
          <p>Open a bill to check the renter’s payment details before marking it as paid.</p>
          <p className="wf-footnote"><a href="#billing">Open Billing</a></p>
        </>
      )}
    </>
  );
}
