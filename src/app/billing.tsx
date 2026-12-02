"use client";

import { useState } from "react";
import { bills, properties, currency, monthLabel, billTotal, billsWithMatchingPaymentReference, type Bill } from "./portfolio";
import { BillActions, BillDetailsDialog, BillStatus } from "./bill-details";

const propertyNames = new Map(properties.map((property) => [property.id, property.name]));

type BillingProps = {
  month: string;
  compact?: boolean;
  initialStatus?: Bill["status"];
  initialProperty?: string;
  availableProperties?: typeof properties;
  billsData?: Bill[];
  onUpdate?: (id: string, status: Bill["status"]) => void;
  pendingOnly?: boolean;
  onClearPending?: () => void;
};

export function Billing({ month, compact = false, initialStatus, initialProperty = "all", availableProperties = properties, billsData = bills, onUpdate, pendingOnly = false, onClearPending }: BillingProps) {
  const [search, setSearch] = useState("");
  const [reminder, setReminder] = useState("");
  const [status, setStatus] = useState<string>(initialStatus ?? "All statuses");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<"open" | "paid" | "all">("open");
  const [propertyFilter, setPropertyFilter] = useState(initialProperty);
  const [archivePeriod, setArchivePeriod] = useState(initialProperty === "all" ? month : "all");
  const period = compact ? month : archivePeriod;
  const periods = [...new Set(billsData.map((bill) => bill.month))].sort().reverse();
  const monthBills = billsData.filter((bill) => period === "all" || bill.month === period);
  const openBills = monthBills.filter((bill) => bill.status !== "Paid");
  const query = search.trim().toLowerCase();
  const matching = monthBills.filter((bill) => {
    const text = [bill.renter, bill.unit, propertyNames.get(bill.propertyId)].join(" ").toLowerCase();
    return text.includes(query) && (propertyFilter === "all" || propertyFilter === bill.propertyId) && (compact ? (pendingOnly ? bill.status === "Awaiting approval" : (tab === "all" || (tab === "paid" ? bill.status === "Paid" : bill.status !== "Paid"))) : (status === "All statuses" || bill.status === status));
  });
  const priority = { "Awaiting approval": 0, Unpaid: 1, Paid: 2 };
  const visible = matching.sort(compact
    ? (a, b) => priority[a.status] - priority[b.status]
    : (a, b) => b.month.localeCompare(a.month));
  const selectedBill = billsData.find((bill) => bill.id === selectedId) ?? null;
  const paymentMismatch = !!selectedBill?.payment &&
    Math.round(selectedBill.payment.amount * 100) !== Math.round(billTotal(selectedBill) * 100);
  const sameReference = selectedBill ? billsWithMatchingPaymentReference(selectedBill, billsData) : [];
  const alreadyCredited = sameReference.some((bill) => bill.status === "Paid");

  return (
    <section className={compact ? "pe-bills" : "pe-bills pe-bills-archive"} aria-label={compact ? "Unit ledger" : "Bills"}>
      <header className="pe-bills-heading">
        <div><h2>{compact ? "Unit ledger" : "All bills"}</h2>{compact && <p className="pe-ledger-subtitle">Review meter readings, bills and payments</p>}</div>
        {compact && <div className="pe-ledger-tabs" role="group" aria-label="Bills to display">
          <button aria-pressed={!pendingOnly && tab === "open"} onClick={() => { setTab("open"); onClearPending?.(); }}>Open <span>{openBills.length}</span></button>
          <button aria-pressed={!pendingOnly && tab === "paid"} onClick={() => { setTab("paid"); onClearPending?.(); }}>Paid <span>{monthBills.length - openBills.length}</span></button>
          <button aria-pressed={!pendingOnly && tab === "all"} onClick={() => { setTab("all"); onClearPending?.(); }}>All <span>{monthBills.length}</span></button>
        </div>}
      </header>
      {pendingOnly && <p className="pe-filter-notice">Showing bills awaiting approval <button onClick={onClearPending}>Clear filter</button></p>}
        <div className="pe-bills-filters">
          <label className="pe-bills-search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>
            </svg>
            <input type="search" aria-label="Search bills by renter, property, or unit"
              placeholder="Search renter, property, or unit" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <select aria-label="Filter by property" value={propertyFilter} onChange={(event) => setPropertyFilter(event.target.value)}>
            <option value="all">All properties</option>
            {availableProperties.map((property) => <option key={property.id} value={property.id}>{property.name}</option>)}
          </select>
          {!compact && <select aria-label="Billing period" value={archivePeriod} onChange={(event) => setArchivePeriod(event.target.value)}>
            <option value="all">All periods</option>
            {periods.map((value) => <option key={value} value={value}>{monthLabel(value)}</option>)}
          </select>}
          {!compact && <select aria-label="Bill status" value={status} onChange={(event) => setStatus(event.target.value)}>
            {["All statuses", "Paid", "Awaiting approval", "Unpaid"].map((option) => <option key={option}>{option}</option>)}
          </select>}
        </div>
      <table className="pe-bills-table" aria-label={period === "all" ? "Rent and electricity bills across all periods" : `Rent and electricity bills for ${monthLabel(period)}`}>
        <thead><tr>
          <th scope="col">Renter</th><th scope="col">Property / unit</th>
          <th scope="col" className="pe-line-amount">Rent</th><th scope="col" className="pe-line-amount">Electricity</th>
          <th scope="col" className="pe-bill-amount">Bill total</th><th scope="col">Status</th>
          <th scope="col" className="pe-bill-action">Actions</th>
        </tr></thead>
        <tbody>
          {visible.map((bill) => {
            return (
              <tr key={bill.id} onClick={(event) => {
                if ((event.target as Element).closest("button")) return;
                event.currentTarget.querySelector<HTMLButtonElement>(".pe-bill-open")?.focus();
                setSelectedId(bill.id);
              }}>
                <td className="pe-bill-renter">
                  <div className="pe-bill-identity">
                    <span className="pe-bill-avatar" aria-hidden="true">{bill.renter.split(" ").map(name => name[0]).join("")}</span><strong>{bill.renter}</strong>
                  </div>
                </td>
                <td className="pe-bill-property"><span>{propertyNames.get(bill.propertyId)}</span><small>Unit {bill.unit}{!compact && <> · {monthLabel(bill.month)}</>}</small></td>
                <td className="pe-line-amount">{currency(bill.rent)}</td>
                <td className="pe-line-amount">{currency((bill.current - bill.previous) * bill.rate)}</td>
                <td className="pe-bill-amount">{currency(billTotal(bill))}</td>
                <td className="pe-bill-state"><BillStatus value={bill.status} />{bill.payment && bill.status === "Unpaid" && <small className="renter-proof-note">Proof submitted</small>}</td>
                <td className="pe-bill-action">
                  <span className="pe-bill-actions">
                    {bill.status === "Awaiting approval" && <button type="button" className="pe-quick-action" onClick={() => onUpdate?.(bill.id, "Unpaid")}>Approve</button>}
                    {bill.status === "Unpaid" && <button type="button" className="pe-quick-action" onClick={() => setReminder(bill.renter)}>Remind</button>}
                    <BillActions bill={bill} onView={() => setSelectedId(bill.id)} />
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {visible.length === 0 && <p className="pe-bills-empty" role="status">{"No bills match these filters."}</p>}
      {reminder && <p className="pe-filter-notice" role="status">Reminder for {reminder} is a preview; messaging is not connected. <button onClick={() => setReminder("")}>Dismiss</button></p>}
      <BillDetailsDialog bill={selectedBill} onClose={() => setSelectedId(null)}>
        {selectedBill && (
          <>
            {paymentMismatch && <p>The reported amount differs from the bill total. Ask the renter for corrected proof before confirming.</p>}
            {alreadyCredited && <p role="status">This transaction reference is already attached to a paid bill.</p>}
            {!alreadyCredited && sameReference.length > 0 && <p role="status">This transaction reference also appears on another bill. Check which bill it covers.</p>}
            {selectedBill.payment && selectedBill.status === "Unpaid" && <p>Confirm the amount and transaction reference in your bank or UPI history before marking this bill as paid.</p>}
            {selectedBill.status === "Awaiting approval" && <button type="button" onClick={() => { onUpdate?.(selectedBill.id, "Unpaid"); setSelectedId(null); }}>Approve bill</button>}
            {selectedBill.status === "Unpaid" && <button type="button" disabled={paymentMismatch || alreadyCredited} onClick={() => { onUpdate?.(selectedBill.id, "Paid"); setSelectedId(null); }}>Mark as paid</button>}
            <p>Preview only: changes are not saved.</p>
          </>
        )}
      </BillDetailsDialog>
    </section>
  );
}
