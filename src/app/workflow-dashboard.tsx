"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { PaymentProofPanel } from "./payment-proof";
import type { Bill, PaymentProof } from "./portfolio";
import { DatePicker } from "./date-picker";
import { MeterPhotos, type MeterReview } from "./meter-review";
import "./workflow-dashboard.css";

type Section = "schedule" | "meter" | "payment" | "assistant";
const sections: { id: Section; label: string }[] = [
  { id: "schedule", label: "Appointment" },
  { id: "meter", label: "Meter photos" },
  { id: "payment", label: "Payment" },
  { id: "assistant", label: "Ask PropEase" },
];

type WorkflowDashboardProps = {
  isRenter: boolean;
  initialSection?: Section;
  renterBills: Bill[];
  onPaymentProof: (id: string, proof: PaymentProof) => void;
  meterReview: MeterReview;
  setMeterReview: Dispatch<SetStateAction<MeterReview>>;
};

export function WorkflowDashboard({ isRenter, initialSection = "schedule", meterReview, setMeterReview, renterBills, onPaymentProof }: WorkflowDashboardProps) {
  const [section, setSection] = useState<Section>(initialSection);
  const [date, setDate] = useState("");
  const [hour, setHour] = useState("");
  const [minute, setMinute] = useState("");
  const [second, setSecond] = useState("00");
  const [period, setPeriod] = useState("AM");
  const [appointment, setAppointment] = useState("");

  return (
    <div className="wf">
      <header className="wf-header"><div><p className="wf-kicker">MONTHLY BILLING</p><h1>Monthly billing</h1><p>Manage your meter reading and payment in one place.</p></div><span className="wf-demo">Sample data</span></header>
      <nav className="wf-tabs" aria-label="Monthly workflow">{sections.map((item) => <button key={item.id} type="button" aria-current={section === item.id ? "page" : undefined} onClick={() => setSection(item.id)}>{item.label}</button>)}</nav>
      <div className="wf-layout">
        <main className="wf-panel">
          {section === "schedule" && <><p className="wf-kicker">METER APPOINTMENT</p><h2>Choose a date and time</h2><p className="wf-desc">Both people take a photo of the same meter around the selected time.</p><form onSubmit={(event) => { event.preventDefault(); setAppointment(`${date} at ${hour}:${minute}:${second} ${period}`); }}><div className="wf-fields"><DatePicker label="Date" value={date} onChange={setDate} required /><fieldset className="pe-time-field"><legend>Time</legend><div className="pe-time-control"><select aria-label="Hour" value={hour} onChange={(event) => setHour(event.target.value)} required><option value="">HH</option>{Array.from({length: 12}, (_, i) => String(i + 1).padStart(2, "0")).map(value => <option key={value}>{value}</option>)}</select><span aria-hidden="true">:</span><select aria-label="Minute" value={minute} onChange={(event) => setMinute(event.target.value)} required><option value="">MM</option>{Array.from({length: 60}, (_, i) => String(i).padStart(2, "0")).map(value => <option key={value}>{value}</option>)}</select><span aria-hidden="true">:</span><select aria-label="Second" value={second} onChange={(event) => setSecond(event.target.value)}>{Array.from({length: 60}, (_, i) => String(i).padStart(2, "0")).map(value => <option key={value}>{value}</option>)}</select><select className="pe-time-period" aria-label="AM or PM" value={period} onChange={(event) => setPeriod(event.target.value)}><option>AM</option><option>PM</option></select></div></fieldset></div><div className="wf-tip"><strong>Upload window</strong><span>15 minutes before to 15 minutes after the selected time.</span></div><button className="wf-button" type="submit">Choose appointment</button></form>{appointment && <p className="wf-success" role="status">Sample appointment selected for {appointment}.</p>}</>}
          {section === "meter" && <MeterPhotos isRenter={isRenter} review={meterReview} setReview={setMeterReview} />}
          {section === "payment" && <PaymentProofPanel bills={renterBills} isRenter={isRenter} onSubmit={onPaymentProof} />}
          {section === "assistant" && <><p className="wf-kicker">PROPEASE ASSISTANT</p><h2>Ask about your tenancy</h2><p className="wf-desc">Get help understanding your bill, meter reading, and payment status.</p><div className="wf-chat"><strong>What would you like to know?</strong><p>For example, ask “How is my electricity charge calculated?” or “Has my payment been confirmed?”</p></div><label className="wf-label">Your question<textarea placeholder="Ask a question about your bill" rows={3} /></label><p className="wf-footnote">The assistant will answer after AI and account access are connected.</p></>}
        </main>
        <aside className="wf-aside"><p className="wf-kicker">SAMPLE UNIT</p><h2>Maple Court</h2><p>Unit A-101 · First floor</p><div><span>Monthly rent</span><strong>₹18,000</strong></div><div><span>Electricity rate</span><strong>₹8 / unit</strong></div><div><span>Current bill</span><strong>Awaiting approval</strong></div><p className="wf-aside-note">This preview uses sample information and does not save changes.</p></aside>
      </div>
    </div>
  );
}
