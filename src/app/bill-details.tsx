"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { DownloadBill } from "./download-bill";
import { PaymentEvidence } from "./payment-proof";
import { billTotal, currency, monthLabel, properties, type Bill } from "./portfolio";
import "./billing.css";

const statusStyle = { Paid: "paid", "Awaiting approval": "pending", Unpaid: "unpaid" };

export function BillStatus({ value }: { value: Bill["status"] }) {
  return <span className={`pe-bill-status pe-bill-${statusStyle[value]}`}>{value}</span>;
}

export function BillActions({ bill, onView }: { bill: Bill; onView: () => void }) {
  return (
    <span className="pe-bill-actions">
      <button type="button" className="pe-bill-open" aria-haspopup="dialog"
        aria-label={`View bill for ${bill.renter}, ${monthLabel(bill.month)}`} onClick={onView}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
          <path d="M2.5 12S6 5.5 12 5.5s9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.6" />
        </svg>
        <span>View</span>
      </button>
      <DownloadBill bill={bill} />
    </span>
  );
}

export function BillDetailsDialog({ bill, onClose, children }: {
  bill: Bill | null;
  onClose: () => void;
  children?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const isOpen = bill !== null;

  useEffect(() => {
    const element = dialog.current;
    if (isOpen && !element?.open) element?.showModal();
    if (!isOpen && element?.open) element.close();
  }, [isOpen]);

  const usage = bill ? bill.current - bill.previous : 0;
  return (
    <dialog ref={dialog} className="pe-bill-dialog" aria-labelledby={titleId} onClose={onClose}>
      {bill && (
        <>
          <header className="pe-bill-dialog-head">
            <div><h2 id={titleId}>Bill details</h2><small>{bill.id}</small></div>
            <button type="button" className="pe-bill-close" aria-label="Close bill details" onClick={() => dialog.current?.close()}>×</button>
          </header>
          <div className="pe-statement">
            <div className="pe-statement-period">
              <span>{monthLabel(bill.month)}</span>
              <BillStatus value={bill.status} />
            </div>
            <h3>{bill.renter}</h3>
            <p>{properties.find((property) => property.id === bill.propertyId)?.name} <span>·</span> Unit {bill.unit}</p>
            <dl className="pe-meter-strip" aria-label="Electricity meter readings">
              <div><dt>Previous reading</dt><dd>{bill.previous.toLocaleString("en-IN")} <small>kWh</small></dd></div>
              <div><dt>Current reading</dt><dd>{bill.current.toLocaleString("en-IN")} <small>kWh</small></dd></div>
              <div><dt>Usage</dt><dd>{usage} <small>kWh</small></dd></div>
            </dl>
            <dl className="pe-bill-breakdown">
              <div><dt>Monthly rent</dt><dd>{currency(bill.rent)}</dd></div>
              <div><dt>Electricity <small>{usage} kWh × {currency(bill.rate)}</small></dt><dd>{currency(usage * bill.rate)}</dd></div>
              <div className="pe-bill-total"><dt>Combined total</dt><dd>{currency(billTotal(bill))}</dd></div>
            </dl>
          </div>
          <div className="pe-drawer-actions">
            {bill.payment && <PaymentEvidence proof={bill.payment} />}
            <DownloadBill bill={bill} />
            {children}
          </div>
        </>
      )}
    </dialog>
  );
}
