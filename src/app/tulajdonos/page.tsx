"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Lead = {
  id: string;
  status: string;
  isSample: boolean;
  contactName: string | null;
  furnitureType: string | null;
  location: string | null;
  createdAt: string;
  source: string;
};

const FILTERS = [
  ["", "Minden"],
  ["waiting", "Új"],
  ["qualifying", "Előminősítés alatt"],
  ["qualified", "Minősített"],
  ["prequalified", "Előminősítve"],
  ["quote_approved", "Ajánlat jóváhagyva"],
  ["booked", "Konzultáció lefoglalva"],
  ["notified", "Márkó értesítve"],
  ["archived", "Archivált"],
] as const;

const STATUS_LABEL: Record<string, string> = {
  waiting: "Új",
  qualifying: "Előminősítés alatt",
  qualified: "Minősített",
  prequalified: "Előminősítve",
  quote_approved: "Ajánlat jóváhagyva",
  booked: "Konzultáció lefoglalva",
  notified: "Márkó értesítve",
  archived: "Archivált",
};

export default function OwnerHomePage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    const response = await fetch(`/api/leads?${params.toString()}`);
    const data = (await response.json()) as { leads?: Lead[]; error?: string };
    if (!response.ok) {
      setError(data.error || "A tulajdonosi lista nem tölthető be.");
      return;
    }
    setError("");
    setLeads(data.leads ?? []);
  }

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 4000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, status]);

  const visible = useMemo(() => leads, [leads]);

  return (
    <main className="page">
      <div className="brand-row">
        <div className="brand">NUBUT Furniture</div>
        <Link className="brand-link" href="/">
          Ügyféloldali előminősítés
        </Link>
      </div>
      <h1>Tulajdonosi nézet</h1>
      <p className="lead">
        Vadász Márkó itt látja a beérkezett leadeket, a Projekt adatlapokat és az értesítési
        naplót. A minta sorok jelölése: Mintaadat.
      </p>
      <div className="owner-toolbar">
        <Link className="btn" href="/">
          Új lead tesztelése
        </Link>
        <Link className="btn secondary" href="/tulajdonos/beallitasok">
          Minősítési szabályok
        </Link>
        <Link className="btn secondary" href="/tulajdonos/naplo">
          Értesítési napló
        </Link>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="btn secondary" href="/api/leads/export?format=csv">
          CSV export
        </a>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="btn secondary" href="/api/leads/export?format=json">
          JSON export
        </a>
      </div>
      <div className="filters">
        <input
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="Keresés név, helyszín vagy bútortípus szerint"
        />
        {FILTERS.map(([value, label]) => (
          <button
            key={label}
            className={status === value ? "btn" : "btn secondary"}
            type="button"
            onClick={() => setStatus(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {error ? <p className="muted">{error}</p> : null}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Név</th>
              <th>Bútor típusa</th>
              <th>Helyszín</th>
              <th>Státusz</th>
              <th className="hide-sm">Forrás</th>
              <th className="hide-sm">Érkezett</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((lead) => (
              <tr key={lead.id}>
                <td>
                  <Link href={`/tulajdonos/leadek/${lead.id}`}>
                    {lead.contactName || "Névtelen érdeklődő"}
                  </Link>
                  {lead.isSample ? <div className="badge">Mintaadat</div> : null}
                </td>
                <td>{lead.furnitureType || "-"}</td>
                <td>{lead.location || "-"}</td>
                <td>{STATUS_LABEL[lead.status] || lead.status}</td>
                <td className="hide-sm">{lead.source}</td>
                <td className="hide-sm">{new Date(lead.createdAt).toLocaleString("hu-HU")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
