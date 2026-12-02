"use client";

import { useState } from "react";
import { monthLabel, properties, type Bill } from "./portfolio";

export function DownloadBill({ bill }: { bill: Bill }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const label = `Download PDF for ${bill.renter}, ${monthLabel(bill.month)}`;

  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const { createBillPdf } = await import("./bill-pdf");
      const property = properties.find((item) => item.id === bill.propertyId);
      const bytes = await createBillPdf(bill, property);
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `PropEase-${bill.id}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="pe-download-bill"
        disabled={busy}
        title={failed ? "PDF download failed. Try again." : label}
        aria-label={failed ? `Retry: ${label}` : label}
        onClick={download}
      >
        {busy || failed
          ? <span>{busy ? "…" : "Retry"}</span>
          : <>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3v12m-4-4 4 4 4-4M4 15v5h16v-5" />
              </svg>
              <span>Download</span>
            </>}
      </button>
      {failed && <span className="pe-bills-sr" role="status">PDF download failed. Try again.</span>}
    </>
  );
}
