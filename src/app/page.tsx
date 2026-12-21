"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SUGGESTED_OPTIONS } from "@/lib/copy";

type Sheet = {
  status: string;
  name: string;
  contact: string;
  furnitureType: string;
  location: string;
  projectSize: string;
  schedule: string;
  plans: string;
  budgetRange: string;
  frontMaterial: string;
};

type Message = { id: string; role: string; body: string };
type Upload = { id: string; originalName: string };

type IntakeState = {
  lead: { id: string; currentStep: number; status: string };
  sheet: Sheet;
  messages: Message[];
  uploads: Upload[];
  currentQuestion: number | null;
  accessToken?: string;
};

const SHEET_ROWS: Array<[keyof Sheet, string]> = [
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

const EMPTY_SHEET: Sheet = {
  status: "Várakozás érdeklődőre",
  name: "-",
  contact: "-",
  furnitureType: "-",
  location: "-",
  projectSize: "-",
  schedule: "-",
  plans: "-",
  budgetRange: "-",
  frontMaterial: "-",
};

export default function HomePage() {
  const [state, setState] = useState<IntakeState | null>(null);
  const [token, setToken] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", email: "", phone: "", message: "" });
  const [started, setStarted] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const logRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const chatRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const saved = sessionStorage.getItem("nubut-intake");
    if (!saved) {
      setRestoring(false);
      return;
    }
    try {
      const parsed = JSON.parse(saved) as { id: string; token: string };
      void fetch(`/api/intake/${parsed.id}`, {
        headers: { authorization: `Bearer ${parsed.token}` },
      })
        .then(async (response) => {
          const data = (await response.json()) as IntakeState & { error?: string };
          if (!response.ok) throw new Error(data.error || "A beszélgetés nem tölthető be.");
          setState(data);
          setToken(parsed.token);
          setStarted(true);
        })
        .catch(() => {
          sessionStorage.removeItem("nubut-intake");
        })
        .finally(() => setRestoring(false));
    } catch {
      sessionStorage.removeItem("nubut-intake");
      setRestoring(false);
    }
  }, []);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [state?.messages.length, busy]);

  const sheet = state?.sheet ?? EMPTY_SHEET;
  const step = state?.lead.currentStep ?? 0;
  const question =
    state?.currentQuestion ?? (step >= 1 && step <= 9 ? step : null);
  const finished = step >= 10;
  const options = question ? SUGGESTED_OPTIONS[question] ?? [] : [];

  async function startFromForm(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (form.name.trim().length < 2 || !form.email.includes("@") || form.phone.trim().length < 8) {
      setError("Kérem, adja meg a nevét, az e-mail-címét és a telefonszámát.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          source: "callback_form",
          inboundNote: "Új érdeklődő érkezett a nubut.hu visszahívás-kérő űrlapjáról.",
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          message: form.message.trim(),
        }),
      });
      const data = (await response.json()) as IntakeState & { error?: string; accessToken?: string };
      if (!response.ok || !data.accessToken) {
        throw new Error(data.error || "Az űrlap mentése sikertelen.");
      }
      sessionStorage.setItem(
        "nubut-intake",
        JSON.stringify({ id: data.lead.id, token: data.accessToken }),
      );
      setState(data);
      setToken(data.accessToken);
      setStarted(true);
      window.setTimeout(() => chatRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Az űrlap mentése sikertelen.");
    } finally {
      setBusy(false);
    }
  }

  async function send(message: string, force = false) {
    if (!state?.lead.id || !token || !message.trim() || finished) return;
    if (busy && !force) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/intake/${state.lead.id}/message`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ message }),
      });
      const data = (await response.json()) as IntakeState & { error?: string };
      if (!response.ok) throw new Error(data.error || "A válasz mentése sikertelen.");
      setState(data);
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Hiba történt.");
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    await send(draft);
  }

  async function onUpload(file: File | undefined) {
    if (!file || !state?.lead.id || !token) return;
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.set("file", file);
      const response = await fetch(`/api/intake/${state.lead.id}/uploads`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
        body,
      });
      const data = (await response.json()) as IntakeState & { error?: string };
      if (!response.ok) throw new Error(data.error || "A feltöltés sikertelen.");
      setState(data);
      if ((data.currentQuestion ?? data.lead.currentStep) === 7) {
        await send("Az alaprajzot feltöltöttem", true);
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "A feltöltés sikertelen.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <div className="brand-row">
        <div className="brand">NUBUT Furniture</div>
        <Link className="brand-link" href="/tulajdonos">
          Tulajdonosi nézet
        </Link>
      </div>

      <nav className="phase-nav" aria-label="Fázisok">
        <span className="active">1. Előminősítés</span>
        <span className="later">2. Kalkuláció és ajánlat</span>
        <span className="later">3. Utánkövetés és naptár</span>
        <span className="later">4. Riport</span>
      </nav>

      <h1>Érdeklődőkezelés és előminősítés</h1>
      <p className="lead">
        {started
          ? "Az előminősítés folyamatban van. A válaszok a Projekt adatlapon jelennek meg. Árajánlat ebben a fázisban nem készül."
          : "Töltse ki a visszahívás-kérő űrlapot. Az adatok azonnal megjelennek a Projekt adatlapon, majd az előminősítés folytatódik. Árajánlat ebben a fázisban nem készül."}
      </p>

      {restoring ? (
        <p className="muted">A korábbi beszélgetés betöltése folyamatban van.</p>
      ) : !started ? (
        <section className="workspace">
          <article className="card">
            <header className="card-head">
              <h2>Visszahívás kérése</h2>
              <p>A megadott adatokkal indul az előminősítés.</p>
            </header>
            <form className="callback-form" onSubmit={startFromForm}>
              <label>
                Név
                <input
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  autoComplete="name"
                  required
                />
              </label>
              <label>
                E-mail
                <input
                  type="email"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                  autoComplete="email"
                  required
                />
              </label>
              <label>
                Telefon
                <input
                  value={form.phone}
                  onChange={(event) => setForm({ ...form, phone: event.target.value })}
                  autoComplete="tel"
                  required
                />
              </label>
              <label>
                Üzenet
                <textarea
                  value={form.message}
                  onChange={(event) => setForm({ ...form, message: event.target.value })}
                />
              </label>
              <button className="btn" type="submit" disabled={busy}>
                {busy ? "Mentés folyamatban" : "Tovább az előminősítéshez"}
              </button>
              {error ? <p className="muted">{error}</p> : null}
            </form>
          </article>
          <aside className="card">
            <header className="card-head">
              <h2>Projekt adatlap</h2>
              <p>Ezt kapja meg Vadász Márkó e-mailben, nyers megkeresés helyett.</p>
            </header>
            <dl className="sheet">
              {SHEET_ROWS.map(([key, label]) => (
                <div className="sheet-row" key={key}>
                  <dt>{label}</dt>
                  <dd>{sheet[key]}</dd>
                </div>
              ))}
            </dl>
          </aside>
        </section>
      ) : (
        <section className="workspace" ref={chatRef}>
          <article className="card chat-card">
            <header className="card-head">
              <h2>NUBUT Asszisztens</h2>
              <p>Visszahívás-kérés feldolgozása</p>
            </header>
            <div className="chat-log" ref={logRef}>
              {(state?.messages ?? []).map((message) =>
                message.role === "system" ? (
                  <p className="system-note" key={message.id}>
                    {message.body}
                  </p>
                ) : (
                  <div className={`bubble ${message.role}`} key={message.id}>
                    {message.body}
                  </div>
                ),
              )}
              {busy ? (
                <div className="typing" aria-label="Az asszisztens ír">
                  <i />
                  <i />
                  <i />
                </div>
              ) : null}
            </div>
            <form className="composer" onSubmit={onSubmit}>
              {options.length > 0 ? (
                <div className="quick">
                  {options.map((option) => (
                    <button
                      type="button"
                      key={option.label}
                      disabled={busy || finished}
                      onClick={() => {
                        if (option.action === "upload") {
                          fileRef.current?.click();
                          return;
                        }
                        void send(option.value);
                      }}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              ) : null}
              {!finished && (question === 7 || (state?.uploads.length ?? 0) > 0) ? (
                <label className="upload-box">
                  Alaprajz, vázlat vagy fotó feltöltése. PDF, JPG, PNG vagy WEBP, legfeljebb 8 MB.
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                    onChange={(event) => void onUpload(event.target.files?.[0])}
                  />
                </label>
              ) : null}
              <div className="composer-row">
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={finished ? "A beszélgetés lezárult." : "Írja meg a válaszát"}
                  disabled={busy || finished}
                />
                <button className="btn" type="submit" disabled={busy || finished || !draft.trim()}>
                  Küldés
                </button>
              </div>
              {error ? <p className="muted">{error}</p> : null}
            </form>
          </article>

          <aside className="card">
            <header className="card-head">
              <h2>Projekt adatlap</h2>
              <p>Ezt kapja meg Vadász Márkó e-mailben, nyers megkeresés helyett.</p>
            </header>
            <dl className="sheet">
              {SHEET_ROWS.map(([key, label]) => (
                <div className="sheet-row" key={key}>
                  <dt>{label}</dt>
                  <dd>{sheet[key]}</dd>
                </div>
              ))}
            </dl>
          </aside>
        </section>
      )}

      <p className="footer-note">
        A 2., 3. és 4. fázis nem része ennek a csomagnak. Árat a rendszer nem becsül, ajánlatot
        nem készít.
      </p>
    </main>
  );
}
