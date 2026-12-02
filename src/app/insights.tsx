"use client";

import { useState } from "react";
import { bills, properties, billTotal, currency, monthLabel, type Bill, type Property } from "./portfolio";
import "./insights.css";

const shortMonth = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });
const chartNumber = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

function rupeeTick(value: number) {
  if (value >= 100000) return `₹${chartNumber.format(value / 100000)}L`;
  if (value >= 1000) return `₹${chartNumber.format(value / 1000)}k`;
  return currency(value);
}

function getCollectionSeries(month: string, source: Bill[]) {
  const [year, monthNumber] = month.split("-").map(Number);
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(year, monthNumber - 6 + index, 1));
    const period = date.toISOString().slice(0, 7);
    let approved = 0;
    let collected = 0;
    for (const bill of source) {
      if (bill.month !== period || bill.status === "Awaiting approval") continue;
      const total = billTotal(bill);
      approved += total;
      if (bill.status === "Paid") collected += total;
    }
    return { period, name: shortMonth.format(date), approved, collected };
  });
}

export function Insights({ month, billsData = bills, propertiesData = properties }: { month: string; billsData?: Bill[]; propertiesData?: Property[] }) {
  const [showApproved, setShowApproved] = useState(true);
  const [showCollected, setShowCollected] = useState(true);
  const series = getCollectionSeries(month, billsData);
  const axisMax = Math.max(1, Math.ceil(Math.max(...series.map((point) => point.approved)) / 40000)) * 40000;
  const ticks = [1, 0.75, 0.5, 0.25, 0];
  const periodBills = billsData.filter((bill) => bill.month === month);
  const occupancy = propertiesData.map((property) => {
    const propertyBills = periodBills.filter((bill) => bill.propertyId === property.id);
    const occupied = new Set(propertyBills.map((bill) => bill.unit)).size;
    return { ...property, occupied };
  });
  const totalUnits = occupancy.reduce((sum, property) => sum + property.units, 0);
  const occupiedUnits = occupancy.reduce((sum, property) => sum + property.occupied, 0);
  const percent = totalUnits ? Math.round(occupiedUnits / totalUnits * 100) : 0;
  const last = series[series.length - 1];
  const first = series[0];
  const startLabel = first.period.slice(0, 4) === last.period.slice(0, 4)
    ? first.name
    : `${first.name} ${first.period.slice(0, 4)}`;
  const range = `${startLabel} – ${last.name} ${last.period.slice(0, 4)}`;

  return (
    <section className="pe-insights" aria-label="Portfolio insights">
      <article className="pe-analysis-card pe-performance">
        <header className="pe-analysis-heading">
          <h2>Collection performance</h2>
          <span className="pe-analysis-range">{range}</span>
        </header>
        <div className="pe-chart-key" aria-label="Chart legend">
          <button aria-pressed={showApproved} onClick={() => setShowApproved(!showApproved)}><i className="pe-key-approved" />Approved billing</button>
          <button aria-pressed={showCollected} onClick={() => setShowCollected(!showCollected)}><i className="pe-key-collected" />Collected</button>
        </div>
        <div className="pe-performance-chart">
          <div className="pe-plot-guides" aria-hidden="true">
            {ticks.map((ratio) => (
              <div key={ratio} style={{ top: `${(1 - ratio) * 100}%` }}>
                <span>{rupeeTick(axisMax * ratio)}</span>
              </div>
            ))}
          </div>
          <ul className="pe-plot-months" aria-label="Monthly approved billing and collections">
            {series.map((point) => (
              <li key={point.period} tabIndex={0} aria-label={`${monthLabel(point.period)}, approved billing ${currency(point.approved)}, collected ${currency(point.collected)}`}>
                <div className="pe-plot-bars" aria-hidden="true">
                  <i className="pe-key-approved" style={{ height: `${showApproved ? 100 * point.approved / axisMax : 0}%` }} />
                  <i className="pe-key-collected" style={{ height: `${showCollected ? 100 * point.collected / axisMax : 0}%` }} />
                </div>
                <span className="pe-plot-month" aria-hidden="true">{point.name}</span>
                <span className="pe-plot-tooltip" aria-hidden="true">
                  <strong>{monthLabel(point.period)}</strong>
                  <span>Approved <b>{currency(point.approved)}</b></span>
                  <span>Collected <b>{currency(point.collected)}</b></span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </article>
      <article className="pe-analysis-card pe-occupancy-detail">
        <header className="pe-analysis-heading"><h2>Unit occupancy</h2></header>
        <p className="pe-occupancy-metric"><strong>{percent}<small>%</small></strong><span>{occupiedUnits} of {totalUnits} units occupied</span></p>
        <ul className="pe-occupancy-properties">
          {occupancy.map((property) => (
            <li key={property.id}>
              <a href={`#properties/${property.id}`}>{property.name}</a>
              <span className="pe-occupancy-count" aria-label={`${property.occupied} of ${property.units} units occupied`}>{property.occupied} / {property.units}</span>
              <span className="pe-occupancy-segments" aria-hidden="true">
                {Array.from({ length: property.units }, (_, index) => <i key={index} className={index < property.occupied ? "is-occupied" : undefined} />)}
              </span>
            </li>
          ))}
        </ul>
      </article>
    </section>
  );
}
