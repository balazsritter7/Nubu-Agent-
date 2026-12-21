"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type Settings = {
  budgetFloorHuf: number | null;
  serviceArea: string;
  minLeadTimeDays: number | null;
  notifyEmail: string;
  notifyWebhookUrl: string;
};

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void fetch("/api/settings/qualification")
      .then((response) => response.json())
      .then((data: { settings: Settings }) => setSettings(data.settings));
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!settings) return;
    const response = await fetch("/api/settings/qualification", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(settings),
    });
    const data = (await response.json()) as { settings?: Settings; error?: string };
    setMessage(response.ok ? "A szabályok mentve." : data.error || "A mentés sikertelen.");
    if (data.settings) setSettings(data.settings);
  }

  if (!settings) {
    return (
      <main className="page">
        <p>Betöltés...</p>
      </main>
    );
  }

  return (
    <main className="page">
      <div className="brand-row">
        <div className="brand">NUBUT Furniture</div>
        <Link className="brand-link" href="/tulajdonos">
          Vissza a listához
        </Link>
      </div>
      <h1>Minősítési szabályok</h1>
      <p className="lead">
        Ami Márkótól még nincs megerősítve, az [kitöltendő] értéken marad. Amíg egy szabály
        nincs kitöltve, az nem zár ki érdeklődőt.
      </p>
      <form className="panel" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="budget">Költségkeret alsó határa, Ft</label>
          <input
            id="budget"
            value={settings.budgetFloorHuf ?? ""}
            placeholder="[kitöltendő]"
            onChange={(event) =>
              setSettings({
                ...settings,
                budgetFloorHuf: event.target.value === "" ? null : Number(event.target.value),
              })
            }
          />
        </div>
        <div className="field">
          <label htmlFor="area">Kiszolgálási terület</label>
          <input
            id="area"
            value={settings.serviceArea}
            placeholder="[kitöltendő]"
            onChange={(event) => setSettings({ ...settings, serviceArea: event.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="leadtime">Minimális átfutás, nap</label>
          <input
            id="leadtime"
            value={settings.minLeadTimeDays ?? ""}
            placeholder="[kitöltendő]"
            onChange={(event) =>
              setSettings({
                ...settings,
                minLeadTimeDays: event.target.value === "" ? null : Number(event.target.value),
              })
            }
          />
        </div>
        <div className="field">
          <label htmlFor="email">Értesítési e-mail</label>
          <input
            id="email"
            value={settings.notifyEmail}
            onChange={(event) => setSettings({ ...settings, notifyEmail: event.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="webhook">Értesítési webhook</label>
          <input
            id="webhook"
            value={settings.notifyWebhookUrl}
            placeholder="https://"
            onChange={(event) => setSettings({ ...settings, notifyWebhookUrl: event.target.value })}
          />
        </div>
        <button className="btn" type="submit">
          Mentés
        </button>
        {message ? <p className="muted">{message}</p> : null}
      </form>
    </main>
  );
}
