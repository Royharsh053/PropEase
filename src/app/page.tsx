"use client";

import { useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import { Billing } from "./billing";
import { DatePicker } from "./date-picker";
import { Insights } from "./insights";
import { RenterBills, RenterDashboard, billsForRenter, sampleRenter } from "./renter-dashboard";
import { initialMeterReview } from "./meter-review";
import { WorkflowDashboard } from "./workflow-dashboard";
import { bills, billsWithMatchingPaymentReference, billTotal, currency, monthLabel, months, properties } from "./portfolio";
import type { Bill, PaymentProof, Property } from "./portfolio";

const iconPaths = {
  overview: <><rect x="3" y="3" width="7" height="7" rx="1.3" /><rect x="14" y="3" width="7" height="7" rx="1.3" /><rect x="3" y="14" width="7" height="7" rx="1.3" /><rect x="14" y="14" width="7" height="7" rx="1.3" /></>,
  properties: <><path d="M2.8 21h18.4M5 21V5l9-2v18m0-13h5v13M8 8h2m-2 4h2m-2 4h2m7-4h1m-1 4h1" /></>,
  billing: <><path d="M5 3h14v18l-2.4-1.7-2.3 1.7-2.3-1.7-2.3 1.7-2.3-1.7L5 21V3Z" /><path d="M8.5 8h7m-7 4h7m-7 4h4" /></>,
  calendar: <><rect x="3.5" y="5.5" width="17" height="15" rx="2.5" /><path d="M7.5 3v5m9-5v5m-13 2.5h17M8 14h2m3 0h2" /></>,
  workflow: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
  renter: <><circle cx="12" cy="8" r="3.5" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>,
  chevron: <path d="m7 10 5 5 5-5" />,
};

function Icon({ name }: { name: keyof typeof iconPaths }) {
  return <svg className="pe-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconPaths[name]}</svg>;
}

function Brand({ isRenter }: { isRenter: boolean }) {
  return (
    <a className="pe-brand" href={isRenter ? "#renter" : "#overview"} aria-label="PropEase overview">
      <span className="pe-monogram" aria-hidden="true"><i /><i /><i /></span>
      <span>PropEase</span>
    </a>
  );
}

const navigation = [
  { name: "Overview", id: "overview" },
  { name: "Properties", id: "properties" },
  { name: "Billing", id: "billing" },
  { name: "Overview", id: "renter" },
  { name: "Monthly workflow", id: "workflow" },
] as const;

function subscribeToNavigation(notify: () => void) {
  function onRouteChange() {
    notify();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", onRouteChange);
  return () => window.removeEventListener("hashchange", onRouteChange);
}

function readRoute() {
  return window.location.hash.slice(1);
}

function sumBills(items: Bill[]) {
  return items.reduce((sum, bill) => sum + billTotal(bill), 0);
}

function billCount(count: number) {
  return count === 1 ? "1 bill" : `${count} bills`;
}

function MonthSelector({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  return (
    <label className="pe-month">
      <Icon name="calendar" />
      <select value={month} onChange={(event) => onChange(event.target.value)} aria-label="Billing month">
        {months.map((value) => <option key={value} value={value}>{monthLabel(value)}</option>)}
      </select>
      <Icon name="chevron" />
    </label>
  );
}

function PropertyCard({ property, periodBills, expanded }: { property: Property; periodBills: Bill[]; expanded: boolean }) {
  const unitBills = periodBills.filter((bill) => bill.propertyId === property.id);
  const collected = sumBills(unitBills.filter((bill) => bill.status === "Paid"));
  const [editing, setEditing] = useState<Bill | null>(null);
  const [amount, setAmount] = useState("");
  const [effectiveMonth, setEffectiveMonth] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [changes, setChanges] = useState<{ unit: string; amount: number; month: string }[]>([]);
  return (
    <article className={`pe-property ${expanded ? "pe-property-expanded" : ""}`}>
      <div className="pe-property-ident"><span className={`pe-property-glyph tone-${property.id}`}><Icon name="properties" /></span>
        <div><h2>{expanded ? "Property summary" : property.name}</h2><p>{property.address}</p></div>
      </div>
      <dl className="pe-property-facts">
        <div><dt>Occupied units</dt><dd>{unitBills.length} <small>of {property.units}</small></dd></div>
        <div><dt>Collected</dt><dd>{currency(collected)}</dd></div>
      </dl>
      {expanded ? (
        <div className="pe-unit-list">
          <h3>Occupied units</h3>
          <ul>{unitBills.map((bill) => <li key={bill.id}><strong>{bill.unit}</strong><span>{bill.renter}<small className="pe-rent-amount">Current rent {currency(bill.rent)} / month</small>{changes.filter(change => change.unit === bill.unit).map((change, index) => <small className="pe-rent-amount" key={index}>Scheduled {currency(change.amount)} from {monthLabel(change.month)}</small>)}</span><button className="pe-edit-rent" type="button" onClick={() => { setEditing(bill); setAmount(String(bill.rent)); setEffectiveMonth(""); setReviewing(false); }}>Edit rent<span className="pe-bills-sr"> for {bill.renter}</span></button></li>)}</ul>
          {editing && (
            <form className="pe-rent-form" onSubmit={(event) => { event.preventDefault(); setReviewing(true); }}>
              <div className="pe-rent-form-head">
                <div><span className="pe-rent-kicker">RENT SETTINGS</span><h3>Update monthly rent</h3><p>{editing.renter} · Unit {editing.unit}</p></div>
                <button className="pe-rent-close" type="button" aria-label="Close rent editor" onClick={() => setEditing(null)}>×</button>
              </div>
              <div className="pe-rent-current"><span>Current monthly rent</span><strong>{currency(editing.rent)}</strong></div>
              <div className="pe-rent-fields">
                <label>New monthly rent <span className="pe-rent-input-wrap"><span aria-hidden="true">₹</span><input aria-label="New monthly rent in rupees" type="number" min="1" step="0.01" required value={amount} onChange={event => { setAmount(event.target.value); setReviewing(false); }} /></span></label>
                <DatePicker label="Effective month" mode="month" min={new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0, 7)} required value={effectiveMonth} onChange={value => { setEffectiveMonth(value); setReviewing(false); }} />
              </div>
              {reviewing && <div className="pe-rent-review" role="status"><strong>Review your change</strong><p>{currency(editing.rent)} → {currency(Number(amount))} per month, starting {monthLabel(effectiveMonth)}.</p></div>}
              <p className="pe-rent-preview-note">Preview only · Changes are not saved and do not update bills or notify the renter.</p>
              <div className="pe-rent-actions">
                <button className="pe-rent-cancel" type="button" onClick={() => setEditing(null)}>Cancel</button>
                {reviewing ? <button className="pe-rent-primary" type="button" onClick={() => { setChanges(current => [...current, { unit: editing.unit, amount: Number(amount), month: effectiveMonth }]); setEditing(null); }}>Confirm change</button> : <button className="pe-rent-primary" type="submit">Review change</button>}
              </div>
            </form>
          )}
          <div className="pe-property-links">
            <a className="pe-unit-link" href="#properties">All properties</a>
            <a className="pe-unit-link" href={`#billing/property/${property.id}`}>View property bills</a>
          </div>
        </div>
      ) : <a className="pe-unit-link" href={`#properties/${property.id}`}>View units</a>}
    </article>
  );
}

function AssistantPreview() {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState(false);
  return <section className="pe-assistant"><div><p className="pe-assistant-label">PROPEASE ASSISTANT</p><h2>Questions about your rental?</h2><p>Ask about bills, payments, meter readings, or your property.</p></div><span className="pe-assistant-badge">Preview · Connect AI</span><div className="pe-prompt-chips">{["Which bills are awaiting approval?", "Total outstanding this month?", "Show my latest bill", "How is electricity calculated?"].map((prompt) => <button key={prompt} type="button" onClick={() => { setQuestion(prompt); setAsked(false); }}>{prompt}</button>)}</div><form onSubmit={(event) => { event.preventDefault(); if (question.trim()) setAsked(true); }}><label htmlFor="assistant-question">Your question</label><div className="pe-assistant-input"><input id="assistant-question" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="e.g. What is my latest bill?" /><button type="submit">Ask</button></div></form><p className="pe-assistant-note" aria-live="polite">{asked ? "The AI assistant is a preview. Answers will be available after it is connected." : "Assistant preview · AI is not connected yet"}</p></section>;
}

export default function Home() {
  const route = useSyncExternalStore(subscribeToNavigation, readRoute, () => "");
  const [section, detail, tab] = route.split("/");
  const selected = navigation.find((item) => item.id === section) ?? navigation[0];
  const [extraProperties, setExtraProperties] = useState<Property[]>([]);
  const [adding, setAdding] = useState(false);
  const allProperties = [...properties, ...extraProperties];
  function addProperty(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const address = String(data.get("address") ?? "").trim();
    const units = Number(data.get("units"));
    if (!name || !address || !Number.isInteger(units) || units < 1) return;
    setExtraProperties((current) => [...current, { id: `new-${Date.now()}`, name, address, units }]);
    form.reset(); setAdding(false);
  }
  const [month, setMonth] = useState(months[0]);
  const [sampleBills, setSampleBills] = useState(bills);
  const [meterReview, setMeterReview] = useState(initialMeterReview);
  const [pendingOnly, setPendingOnly] = useState(false);
  function submitPaymentProof(id: string, payment: PaymentProof) {
    if (!isRenter || !billsForRenter(sampleBills).some((bill) => bill.id === id)) return;
    setSampleBills((current) => current.map((bill) =>
      bill.id === id && bill.status === "Unpaid" ? { ...bill, payment } : bill
    ));
  }

  function updateBill(id: string, status: Bill["status"]) {
    const confirmedAt = new Date().toISOString();
    setSampleBills((current) => current.map((bill) => {
      if (bill.id !== id) return bill;
      if (status === "Paid" && bill.payment) {
        if (Math.round(bill.payment.amount * 100) !== Math.round(billTotal(bill) * 100)) return bill;
        if (billsWithMatchingPaymentReference(bill, current).some((other) => other.status === "Paid")) return bill;
        return { ...bill, status, payment: { ...bill.payment, confirmedAt } };
      }
      return { ...bill, status };
    }));
  }
  function exportCsv() {
    const rows = [["Renter", "Unit", "Status", "Total"], ...periodBills.map(bill => [bill.renter, bill.unit, bill.status, String(billTotal(bill))])];
    const csv = rows.map(row => row.map(value => `"${value.replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], {type:"text/csv;charset=utf-8"}));
    const link = document.createElement("a"); link.href = url; link.download = `propease-${month}.csv`; link.click(); URL.revokeObjectURL(url);
  }
  const periodBills = sampleBills.filter((bill) => bill.month === month);
  const paid = periodBills.filter((bill) => bill.status === "Paid");
  const unpaid = periodBills.filter((bill) => bill.status === "Unpaid");
  const pending = periodBills.filter((bill) => bill.status === "Awaiting approval");
  const collected = sumBills(paid);
  const outstanding = sumBills(unpaid);
  const approvedTotal = collected + outstanding;
  const collectionPercent = approvedTotal ? Math.round(100 * collected / approvedTotal) : 0;
  const totalUnits = allProperties.reduce((sum, property) => sum + property.units, 0);
  const selectedProperty = selected.id === "properties" ? allProperties.find((property) => property.id === detail) : undefined;
  const isOverview = selected.id === "overview";
  const isBilling = selected.id === "billing";
  const isRenter = selected.id === "renter" || (selected.id === "workflow" && detail === "renter");
  const isWorkflow = selected.id === "workflow";
  const reviewOnly = isBilling && detail === "review";
  const isRenterBilling = selected.id === "renter" && detail === "bills";
  const billingProperty = isBilling && detail === "property" ? allProperties.find((property) => property.id === tab) : undefined;
  const monthControl = <MonthSelector month={month} onChange={setMonth} />;

  return (
    <div className="pe-shell">
      <header className="pe-appbar">
        <div className="pe-bar-inner">
          <div className="pe-sidebar-top"><Brand isRenter={isRenter} /><span className="pe-sidebar-subtitle">{isRenter ? "RENTER WORKSPACE" : "OWNER WORKSPACE"}</span></div>
          <div className="pe-portfolio-switch"><span>{isRenter ? "YOUR RENTAL" : "ACTIVE PORTFOLIO"}</span><strong>{isRenter ? "Maple Court" : "Pune Portfolio"}</strong><small>{isRenter ? `Unit ${sampleRenter.unit}` : `${allProperties.length} properties · ${totalUnits} units`}</small></div>
          <nav className="pe-nav" aria-label="Main navigation">
            {isRenter ? (
              <>
                <a href="#renter" aria-current={isWorkflow || isRenterBilling ? undefined : "page"}><Icon name="renter" />Overview</a>
                <a href="#renter/bills" aria-current={isRenterBilling ? "page" : undefined}><Icon name="billing" />My bills</a>
                <a href="#workflow/renter" aria-current={isWorkflow ? "page" : undefined}><Icon name="workflow" />Monthly workflow</a>
              </>
            ) : navigation.filter((item) => item.id !== "renter").map((item) => (
              <a key={item.id} href={`#${item.id}`} aria-current={selected.id === item.id ? "page" : undefined}>
                <Icon name={item.id} />{item.name}{item.id === "overview" && pending.length > 0 && <span className="pe-nav-count">{pending.length}</span>}
              </a>
            ))}
          </nav>
          <div className="pe-account">
            <label className="pe-role">Preview as <select aria-label="Preview dashboard as" value={isRenter ? "renter" : "landlord"} onChange={(event) => { window.location.hash = event.target.value === "renter" ? "renter" : "overview"; }}><option value="landlord">Landlord</option><option value="renter">Renter</option></select></label><span className="pe-demo">Sample data</span><span className="pe-avatar" aria-hidden="true">{isRenter ? "AR" : "AD"}</span>
            <div className="pe-account-name"><strong>{isRenter ? sampleRenter.name : "Asha Desai"}</strong><small>{isRenter ? "Renter" : "Property owner"}</small></div>
          </div>
        </div>
      </header>
      <main className="pe-main">
        {isWorkflow ? (
          <WorkflowDashboard key={route} isRenter={isRenter} initialSection={tab === "meter" || tab === "payment" ? tab : undefined}
            meterReview={meterReview} setMeterReview={setMeterReview}
            renterBills={isRenter ? billsForRenter(sampleBills) : []} onPaymentProof={submitPaymentProof} />
        ) : isRenterBilling ? <RenterBills bills={sampleBills} /> : isRenter ? <><RenterDashboard bills={sampleBills} meterReview={meterReview} /><AssistantPreview /></> : isOverview ? (
          <>
            <header className="pe-section-head">
              <div><h1>Monthly rent roll</h1>
                <p className="pe-section-note">Pune portfolio · {allProperties.length} properties · {totalUnits} units</p>
              </div>
              <div className="pe-header-actions">{monthControl}<button type="button" onClick={exportCsv}>Export CSV</button><a href="#workflow">+ Log reading</a></div>
            </header>
            <section className="pe-kpis" aria-label="Monthly summary">
              <article className="pe-kpi pe-kpi-primary"><span>COLLECTED <b>{collectionPercent}%</b></span><strong>{currency(collected)}</strong><div className="pe-kpi-progress"><i style={{width: `${collectionPercent}%`}} /></div><small>{paid.length} of {paid.length + unpaid.length} approved bills paid</small></article>
              <article className="pe-kpi"><span>APPROVED BILLING</span><strong>{currency(approvedTotal)}</strong><small>{billCount(paid.length + unpaid.length)} approved</small></article>
              <article className="pe-kpi pe-kpi-outstanding"><span>OUTSTANDING <b className="pe-kpi-unpaid">{unpaid.length} unpaid</b></span><strong>{currency(outstanding)}</strong><small>Approved bills awaiting payment</small></article>
              <article className="pe-kpi pe-kpi-review"><span>AWAITING APPROVAL <b className="pe-kpi-pending">{pending.length} bills</b></span><strong>{currency(sumBills(pending))}</strong><button onClick={() => setPendingOnly(true)}>Review pending bills</button></article>
            </section>
            <div className="pe-executive-grid">
              <Billing month={month} compact availableProperties={allProperties} billsData={sampleBills} onUpdate={updateBill} pendingOnly={pendingOnly} onClearPending={() => setPendingOnly(false)} />
              <div className="pe-executive-side"><Insights month={month} billsData={sampleBills} propertiesData={allProperties} /><AssistantPreview /></div>
            </div>
          </>
        ) : (
          <>
            <header className="pe-section-head">
              <div><h1>{selectedProperty?.name ?? selected.name}</h1>
                <p className="pe-section-note">{isBilling ? (billingProperty ? `${billingProperty.name} · Rent and electricity bills` : "Rent and electricity bills") : selectedProperty ? `${selectedProperty.units} rental units` : `${properties.length} properties · ${totalUnits} rental units`}</p>
              </div>
              {!isBilling && monthControl}
            </header>
            {!isBilling && !selectedProperty && <div className="pe-add-property"><button type="button" onClick={() => setAdding(!adding)}>{adding ? "Cancel" : "+ Add property"}</button>{adding && <form onSubmit={addProperty}><label>Property name<input name="name" required placeholder="e.g. Green House" /></label><label>Address<input name="address" required placeholder="Street and city" /></label><label>Number of units<input name="units" type="number" min="1" required defaultValue="1" /></label><button type="submit">Add property</button></form>}<p>Properties added here are a preview and last until this page is refreshed.</p></div>}
            {isBilling ? <Billing key={route} billsData={sampleBills} onUpdate={updateBill} month={month} availableProperties={allProperties} initialProperty={billingProperty?.id} initialStatus={reviewOnly ? "Awaiting approval" : undefined} /> : (
              <div className={`pe-properties ${selectedProperty ? "pe-properties-single" : ""}`}>
                {(selectedProperty ? [selectedProperty] : allProperties).map((property) => <PropertyCard key={property.id} property={property} periodBills={periodBills} expanded={Boolean(selectedProperty)} />)}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
