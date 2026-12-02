"use client";

import { useEffect, useId, useRef, useState } from "react";

type DatePickerProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  mode?: "date" | "month";
  min?: string;
  required?: boolean;
};

const pad = (value: number) => String(value).padStart(2, "0");
const monthName = new Intl.DateTimeFormat("en-IN", { month: "long" });

export function DatePicker({ label, value, onChange, mode = "date", min, required }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => value ? new Date(`${value}${mode === "month" ? "-01" : ""}T12:00:00`) : new Date());
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const year = view.getFullYear();
  const month = view.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const display = value ? new Intl.DateTimeFormat("en-IN", mode === "month" ? { month: "long", year: "numeric" } : { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${value}${mode === "month" ? "-01" : ""}T12:00:00`)) : mode === "month" ? "Select month" : "Select date";

  useEffect(() => {
    if (!open) return;
    function outside(event: MouseEvent) { if (!root.current?.contains(event.target as Node)) setOpen(false); }
    function escape(event: KeyboardEvent) { if (event.key === "Escape") { setOpen(false); button.current?.focus(); } }
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("mousedown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);

  function choose(next: string) { const input = document.getElementById(id) as HTMLInputElement | null; input?.setCustomValidity(""); onChange(next); setOpen(false); button.current?.focus(); }
  function shiftMonth(offset: number) { setView(new Date(year, month + offset, 1)); }

  return <div className="pe-date-field" ref={root}>
    <label htmlFor={id}>{label}</label>
    <div className="pe-date-control">
      <input id={id} value={value ? display : ""} placeholder={display} required={required} onChange={() => {}} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setOpen(true); } }} aria-required={required} onClick={() => { setOpen(true); }} onInvalid={(event) => { if (!value) { event.currentTarget.setCustomValidity(`Please select ${label.toLowerCase()}.`); setOpen(true); } }} onInput={(event) => event.currentTarget.setCustomValidity("")} aria-describedby={`${id}-help`} />
      <button ref={button} type="button" aria-label={`Choose ${label.toLowerCase()}`} aria-expanded={open} aria-controls={`${id}-calendar`} onClick={() => setOpen(!open)}>⌄</button>
    </div>
    <span id={`${id}-help`} className="pe-date-help">{value ? "" : "Select from calendar"}</span>
    {open && <div className="pe-calendar" id={`${id}-calendar`} role="group" aria-label={`${label} calendar`}>
      <div className="pe-calendar-heading">
        <button type="button" onClick={() => shiftMonth(-1)} aria-label="Previous month">‹</button>
        <select aria-label="Calendar month" value={month} onChange={event => setView(new Date(year, Number(event.target.value), 1))}>{Array.from({length: 12}, (_, i) => <option value={i} key={i}>{monthName.format(new Date(2024, i, 1))}</option>)}</select>
        <select aria-label="Calendar year" value={year} onChange={event => setView(new Date(Number(event.target.value), month, 1))}>{Array.from({length: 201}, (_, i) => year - 100 + i).map(item => <option key={item} value={item}>{item}</option>)}</select>
        <button type="button" onClick={() => shiftMonth(1)} aria-label="Next month">›</button>
      </div>
      {mode === "date" ? <div className="pe-calendar-grid">
        {["S", "M", "T", "W", "T", "F", "S"].map((day, i) => <span className="pe-calendar-weekday" key={i}>{day}</span>)}
        {Array.from({length: firstDay}, (_, i) => <span key={`empty-${i}`} />)}
        {Array.from({length: days}, (_, i) => { const next = `${year}-${pad(month + 1)}-${pad(i + 1)}`; return <button type="button" key={next} disabled={Boolean(min && next < min)} aria-label={new Intl.DateTimeFormat("en-IN", {dateStyle:"full"}).format(new Date(year, month, i + 1))} aria-pressed={value === next} onClick={() => choose(next)}>{i + 1}</button>; })}
      </div> : <div className="pe-calendar-months">{Array.from({length: 12}, (_, i) => { const next = `${year}-${pad(i + 1)}`; return <button type="button" key={next} disabled={Boolean(min && next < min)} aria-pressed={value === next} onClick={() => choose(next)}>{new Intl.DateTimeFormat("en-IN", {month:"short"}).format(new Date(2024, i, 1))}</button>; })}</div>}
    </div>}
  </div>;
}
