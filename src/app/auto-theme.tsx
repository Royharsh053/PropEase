"use client";

import { useEffect, useState } from "react";

type Theme = "light" | "dark";

function scheduledPeriod(now: Date) {
  const start = new Date(now);
  if (now.getHours() < 4) start.setDate(start.getDate() - 1);
  start.setHours(now.getHours() >= 4 && now.getHours() < 19 ? 4 : 19, 0, 0, 0);
  return { theme: (now.getHours() >= 4 && now.getHours() < 19 ? "light" : "dark") as Theme, key: start.toISOString() };
}

export function AutoTheme() {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    function updateTheme() {
      const period = scheduledPeriod(new Date());
      let selected = period.theme;
      try {
        const stored = JSON.parse(sessionStorage.getItem("propease-theme") || "null");
        if (stored?.period === period.key && (stored.theme === "light" || stored.theme === "dark")) selected = stored.theme;
        else sessionStorage.removeItem("propease-theme");
      } catch { /* The schedule works when browser storage is unavailable. */ }
      document.documentElement.dataset.theme = selected;
      setTheme(selected);
    }

    updateTheme();
    const timer = window.setInterval(updateTheme, 60_000);
    document.addEventListener("visibilitychange", updateTheme);
    window.addEventListener("focus", updateTheme);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", updateTheme);
      window.removeEventListener("focus", updateTheme);
    };
  }, []);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try { sessionStorage.setItem("propease-theme", JSON.stringify({ theme: next, period: scheduledPeriod(new Date()).key })); } catch { /* Keep the selection for this page while it is open. */ }
  }

  return (
    <button className="pe-theme-toggle" type="button" role="switch" aria-checked={theme === "dark"} aria-label="Dark mode" onClick={toggleTheme}>
      <span aria-hidden="true">☀</span><span className="pe-theme-indicator" aria-hidden="true" /><span aria-hidden="true">☾</span>
    </button>
  );
}
