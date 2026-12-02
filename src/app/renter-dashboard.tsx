"use client";

import { useState } from "react";
import { BillActions, BillDetailsDialog } from "./bill-details";
import { RenterMeterReviewNotice, type MeterReview } from "./meter-review";
import { billTotal, currency, monthLabel, months, properties, type Bill } from "./portfolio";
import "./renter-dashboard.css";

export const sampleRenter = { name: "Ananya Rao", propertyId: "maple", unit: "A-101" };
const property = properties.find((item) => item.id === sampleRenter.propertyId)!;
const shortMonth = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });
const formatUnits = (units: number) => units.toLocaleString("en-IN");
const usage = (bill: Bill) => bill.current - bill.previous;

function RenterTrend({ bills, month, kind }: { bills: Bill[]; month: string; kind: "billing" | "usage" }) {
  const isBilling = kind === "billing";
  const title = isBilling ? "Bills and payments" : "Electricity usage";
  const getValue = isBilling ? billTotal : usage;
  const formatValue = isBilling ? currency : (value: number) => `${formatUnits(value)} kWh`;
  const maxValue = Math.max(1, ...bills.map(getValue));
  const step = isBilling ? 5000 : 50;
  const scale = Math.ceil(maxValue / step) * step;

  return (
    <article className="pe-analysis-card pe-performance">
      <header className="pe-analysis-heading">
        <h2>{title}</h2>
        <span className="pe-analysis-range">{bills.length} months</span>
      </header>
      {isBilling && <div className="pe-chart-key"><span><i className="pe-key-approved" />Billed</span><span><i className="pe-key-collected" />Paid</span></div>}
      <div className="pe-performance-chart renter-chart">
        <div className="pe-plot-guides" aria-hidden="true">
          {[1, .5, 0].map((tick) => <div key={tick} style={{ top: `${(1 - tick) * 100}%` }}><span>{formatValue(scale * tick)}</span></div>)}
        </div>
        <ul className="pe-plot-months" aria-label={title} style={{ gridTemplateColumns: `repeat(${bills.length}, minmax(0, 1fr))` }}>
          {bills.map((bill) => {
            const value = getValue(bill);
            const paid = bill.status === "Paid" ? billTotal(bill) : 0;
            const summary = isBilling ? `${currency(value)} billed, ${currency(paid)} paid` : formatValue(value);
            return (
              <li key={bill.id} tabIndex={0} data-active={bill.month === month} aria-label={`${monthLabel(bill.month)}, ${summary}`}>
                <div className="pe-plot-bars" aria-hidden="true">
                  <i className={isBilling ? "pe-key-approved" : "pe-key-collected"} style={{ height: `${value / scale * 100}%` }} />
                  {isBilling && <i className="pe-key-collected" style={{ height: `${paid / scale * 100}%` }} />}
                </div>
                <span className="pe-plot-month" aria-hidden="true">{shortMonth.format(new Date(`${bill.month}-01T00:00:00Z`))}</span>
                <span className="pe-plot-tooltip" aria-hidden="true"><strong>{monthLabel(bill.month)}</strong>{summary}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </article>
  );
}

export function billsForRenter(bills: Bill[]) {
  return bills.filter((bill) =>
    bill.propertyId === sampleRenter.propertyId && bill.unit === sampleRenter.unit && bill.renter === sampleRenter.name
  ).sort((a, b) => b.month.localeCompare(a.month));
}

function RenterBillHistory({ bills, activeMonth }: { bills: Bill[]; activeMonth?: string }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedBill = bills.find((bill) => bill.id === selectedId) ?? null;
  return (
    <section className="renter-history">
      <header className="renter-history-head"><h2>Bill history</h2></header>
      {bills.length === 0 ? <p className="pe-bills-empty">Your bills will appear here when they’re available.</p> : (
        <div className="renter-table-wrap">
          <table role="table" aria-label="Your rent and electricity bills">
            <thead role="rowgroup"><tr role="row"><th scope="col">Billing period</th><th scope="col" className="renter-bill-line">Rent</th><th scope="col" className="renter-bill-line">Electricity</th><th scope="col">Total bill</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
            <tbody role="rowgroup">{bills.map((bill) => (
              <tr role="row" key={bill.id} data-active={bill.month === activeMonth}>
                <th scope="row" role="rowheader">{monthLabel(bill.month)}</th>
                <td role="cell" className="renter-bill-line">{currency(bill.rent)}</td>
                <td role="cell" className="renter-bill-line">{currency(usage(bill) * bill.rate)}</td>
                <td role="cell" className="renter-history-total"><strong>{currency(billTotal(bill))}</strong></td>
                <td role="cell"><span className={`renter-status ${bill.status === "Awaiting approval" ? "pending" : bill.status.toLowerCase()}`}>{bill.status}</span>{bill.payment && bill.status === "Unpaid" && <small className="renter-proof-note">Proof submitted</small>}</td>
                <td role="cell" className="renter-history-actions"><BillActions bill={bill} onView={() => setSelectedId(bill.id)} /></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <BillDetailsDialog bill={selectedBill} onClose={() => setSelectedId(null)} />
    </section>
  );
}

export function RenterBills({ bills }: { bills: Bill[] }) {
  const renterBills = billsForRenter(bills);
  return (
    <section className="renter">
      <header className="pe-section-head renter-head">
        <div>
          <h1>My bills</h1>
          <p className="pe-section-note">{property.name} · Unit {sampleRenter.unit}</p>
        </div>
        <div className="pe-header-actions"><a href="#workflow/renter/payment">Submit payment proof</a></div>
      </header>
      <RenterBillHistory bills={renterBills} />
    </section>
  );
}

export function RenterDashboard({ bills, meterReview }: { bills: Bill[]; meterReview: MeterReview }) {
  const renterBills = billsForRenter(bills);
  const [month, setMonth] = useState(() => renterBills[0]?.month ?? "");
  const bill = renterBills.find((item) => item.month === month) ?? renterBills[0];

  if (!bill) return <section className="renter"><h1>Renter overview</h1><p>Your bills will appear here when they’re available.</p></section>;

  const throughSelectedMonth = renterBills.filter((item) => item.month <= bill.month);
  const totalPaid = throughSelectedMonth.reduce((sum, item) => sum + (item.status === "Paid" ? billTotal(item) : 0), 0);
  const outstanding = throughSelectedMonth.reduce((sum, item) => sum + (item.status === "Unpaid" ? billTotal(item) : 0), 0);
  const pending = bill.status === "Awaiting approval";
  const units = usage(bill);
  const electricity = units * bill.rate;
  const chartBills = renterBills.slice(0, 6).reverse();

  return (
    <section className="renter">
      <header className="pe-section-head renter-head">
        <div>
          <h1>Renter overview</h1>
          <p className="pe-section-note">{property.name} · Unit {bill.unit} · {property.address}</p>
        </div>
        <div className="pe-header-actions">
          <label className="renter-select">
            <span>Billing period</span>
            <select value={bill.month} onChange={(event) => setMonth(event.target.value)}>
              {renterBills.map((item) => <option key={item.id} value={item.month}>{monthLabel(item.month)}</option>)}
            </select>
          </label>
          <a href="#renter/bills">My bills</a>
        </div>
      </header>

      <RenterMeterReviewNotice review={meterReview} period={monthLabel(months[0])} />

      <section className="pe-kpis renter-kpis" aria-label="Your billing summary">
        <article className="pe-kpi">
          <span>Total bill</span>
          <strong>{currency(billTotal(bill))}</strong>
          <small>{monthLabel(bill.month)} · {bill.status}</small>
        </article>
        <article className="pe-kpi">
          <span>Total paid</span>
          <strong>{currency(totalPaid)}</strong>
          <small>Through {monthLabel(bill.month)}</small>
        </article>
        <article className={`pe-kpi${outstanding > 0 ? " pe-kpi-outstanding" : ""}`}>
          <span>Outstanding</span>
          <strong>{currency(outstanding)}</strong>
          <small>Approved, unpaid bills through {monthLabel(bill.month)}</small>
        </article>
        <article className="pe-kpi">
          <span>Electricity used</span>
          <strong>{formatUnits(units)} <small>kWh</small></strong>
          <small>{currency(electricity)} in {monthLabel(bill.month)}</small>
        </article>
      </section>

      <section className="pe-insights renter-pair" aria-label="Your billing and electricity trends">
        <RenterTrend bills={chartBills} month={bill.month} kind="billing" />
        <RenterTrend bills={chartBills} month={bill.month} kind="usage" />
      </section>

      <div className="renter-pair">
        <article className="renter-card">
          <header className="renter-card-top">
            <h2>Bill breakdown</h2>
            <span className={`renter-status ${pending ? "pending" : bill.status.toLowerCase()}`}>{bill.status}</span>
          </header>
          <dl className="renter-rows">
            <div><dt>Monthly rent</dt><dd>{currency(bill.rent)}</dd></div>
            <div><dt>Electricity <small>{formatUnits(units)} kWh × {currency(bill.rate)}</small></dt><dd>{currency(electricity)}</dd></div>
            <div><dt>Total bill</dt><dd>{currency(billTotal(bill))}</dd></div>
          </dl>
          {pending && <p className="renter-note">You can submit payment details after your landlord approves this bill.</p>}
        </article>
        <article className="renter-card">
          <h2>Meter readings</h2>
          <dl className="renter-readings">
            <div><dt>Previous reading</dt><dd>{formatUnits(bill.previous)} <small>kWh</small></dd></div>
            <div><dt>Current reading</dt><dd>{formatUnits(bill.current)} <small>kWh</small></dd></div>
          </dl>
          <dl className="renter-rows"><div><dt>Electricity rate</dt><dd>{currency(bill.rate)} / kWh</dd></div></dl>
        </article>
      </div>

      <RenterBillHistory bills={renterBills} activeMonth={bill.month} />
    </section>
  );
}
