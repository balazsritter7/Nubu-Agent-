"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

type Detail = {
  lead: {
    id: string;
    status: string;
    isSample: boolean;
    qualificationScore: number;
    qualificationReasons: string[];
    source: string;
  };
  sheet: Record<string, string>;
  uploads: Array<{ id: string; originalName: string; mimeType: string }>;
  activity: Array<{ id: string; message: string; createdAt: string }>;
  notifications: Array<{ id: string; channel: string; status: string; detail: string; createdAt: string }>;
};

const ROWS: Array<[string, string]> = [
  ["status", "Státusz"],
  ["name", "Név"],
  ["contact", "Elérhetőség"],
  ["furnitureType", "Bútor típusa"],
  ["location", "Helyszín"],
  ["projectSize", "Projekt mérete"],
  ["schedule", "Ütemezés"],
  ["plans", "Tervek"],
  ["budgetRange", "Költségkeret"],
  ["frontMaterial", "Frontanyag"],
];

export default function LeadDetailPage() {
  const params = useParams<{ id: string }>();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch(`/api/leads/${params.id}`);
    const data = (await response.json()) as Detail & { error?: string };
    if (!response.ok) {
      setError(data.error || "A lead nem tölthető be.");
      return;
    }
    setDetail(data);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function setStatus(status: string) {
    await fetch("/api/leads", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: params.id, status }),
    });
    await load();
  }

  if (!detail) {
    return (
      <main className="page">
        <p>{error || "Betöltés..."}</p>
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
      <h1>Projekt adatlap</h1>
      {detail.lead.isSample ? <p className="badge">Mintaadat</p> : null}
      <p className="lead">
        Forrás: {detail.lead.source}. Minősítési pontszám: {detail.lead.qualificationScore}.
      </p>
      <div className="owner-toolbar">
        <button className="btn secondary" type="button" onClick={() => void setStatus("archived")}>
          Archiválás
        </button>
        <a className="btn secondary" href={`/api/leads/${params.id}/export?format=csv`}>
          CSV export
        </a>
        <a className="btn secondary" href={`/api/leads/${params.id}/export?format=json`}>
          JSON export
        </a>
      </div>
      <div className="stack">
        <section className="card">
          <dl className="sheet">
            {ROWS.map(([key, label]) => (
              <div className="sheet-row" key={key}>
                <dt>{label}</dt>
                <dd>{detail.sheet[key]}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="panel">
          <h2 className="serif">Feltöltött tervek</h2>
          {detail.uploads.length === 0 ? <p className="muted">Nincs feltöltött fájl.</p> : null}
          <div className="preview-grid">
            {detail.uploads.map((upload) => (
              <a key={upload.id} href={`/api/leads/${params.id}/uploads/${upload.id}?download=1`}>
                {upload.mimeType.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/leads/${params.id}/uploads/${upload.id}`} alt={upload.originalName} />
                ) : null}
                <div>{upload.originalName}</div>
              </a>
            ))}
          </div>
        </section>
        <section className="panel">
          <h2 className="serif">Minősítési megjegyzések</h2>
          {detail.lead.qualificationReasons.map((reason) => (
            <p className="log-item" key={reason}>
              {reason}
            </p>
          ))}
        </section>
        <section className="panel">
          <h2 className="serif">Értesítési napló</h2>
          {detail.notifications.map((item) => (
            <p className="log-item" key={item.id}>
              {item.channel}: {item.status}. {item.detail}
            </p>
          ))}
        </section>
        <section className="panel">
          <h2 className="serif">Aktivitás</h2>
          {detail.activity.map((item) => (
            <p className="log-item" key={item.id}>
              {item.message}
            </p>
          ))}
        </section>
      </div>
    </main>
  );
}
