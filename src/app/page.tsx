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

const PLACEHOLDERS: Record<number, string> = {
  1: "Írja meg a nevét",
  2: "Telefonszám vagy e-mail-cím",
  3: "Írja meg, milyen bútort szeretne",
  4: "Írja meg a helyszínt",
  5: "Írja meg a projekt méretét",
  6: "Írja meg az ütemezést",
  7: "Írja meg a tervekkel kapcsolatos választ",
  8: "Írja meg a költségkeret sávját",
  9: "Írja meg a frontanyagot vagy a stílust",
};

export default function HomePage() {
  const [state, setState] = useState<IntakeState | null>(null);
  const [token, setToken] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [placeholder, setPlaceholder] = useState("Írja meg a válaszát");
  const startedRef = useRef(false);
  const logRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    async function bootConversation() {
      setBusy(true);
      setError("");
      try {
        const saved = sessionStorage.getItem("nubut-intake");
        if (saved) {
          try {
            const parsed = JSON.parse(saved) as { id: string; token: string };
            const response = await fetch(`/api/intake/${parsed.id}`, {
              headers: { authorization: `Bearer ${parsed.token}` },
            });
            const data = (await response.json()) as IntakeState & { error?: string };
            if (response.ok && data.lead?.id) {
              setState(data);
              setToken(parsed.token);
              return;
            }
          } catch {
            // A failed restore starts a fresh conversation below.
          }
          sessionStorage.removeItem("nubut-intake");
        }

        const response = await fetch("/api/intake", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            source: "web_chat",
            inboundNote: "Új érdeklődői beszélgetés indult.",
          }),
        });
        const data = (await response.json()) as IntakeState & {
          error?: string;
          accessToken?: string;
        };
        if (!response.ok || !data.accessToken || !data.lead?.id) {
          throw new Error(data.error || "A beszélgetés nem indult el.");
        }
        sessionStorage.setItem(
          "nubut-intake",
          JSON.stringify({ id: data.lead.id, token: data.accessToken }),
        );
        setState(data);
        setToken(data.accessToken);
      } catch (err) {
        setError(err instanceof Error ? err.message : "A beszélgetés nem indult el.");
      } finally {
        setBusy(false);
      }
    }

    void bootConversation();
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

  useEffect(() => {
    if (!question || finished) return;
    setPlaceholder(PLACEHOLDERS[question] ?? "Írja meg a válaszát");
    inputRef.current?.focus();
  }, [question, finished, state?.lead.id]);

  async function startFreshConversation() {
    const response = await fetch("/api/intake", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        source: "web_chat",
        inboundNote: "Új érdeklődői beszélgetés indult.",
      }),
    });
    const data = (await response.json()) as IntakeState & { error?: string; accessToken?: string };
    if (!response.ok || !data.accessToken || !data.lead?.id) {
      throw new Error(data.error || "A beszélgetés nem indult el.");
    }
    sessionStorage.setItem(
      "nubut-intake",
      JSON.stringify({ id: data.lead.id, token: data.accessToken }),
    );
    setState(data);
    setToken(data.accessToken);
  }

  async function send(message: string, force = false) {
    if (!message.trim() || finished) return;
    if (busy && !force) return;
    setBusy(true);
    setError("");
    try {
      let leadId = state?.lead.id ?? "";
      let accessToken = token;
      if (!leadId || !accessToken) {
        await startFreshConversation();
        const saved = sessionStorage.getItem("nubut-intake");
        if (!saved) throw new Error("A beszélgetés nem indult el.");
        const parsed = JSON.parse(saved) as { id: string; token: string };
        leadId = parsed.id;
        accessToken = parsed.token;
      }
      const response = await fetch(`/api/intake/${leadId}/message`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${accessToken}`,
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
      inputRef.current?.focus();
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
        Az asszisztens kérdésről kérdésre végigvezeti az előminősítést. A válaszok a Projekt
        adatlapon jelennek meg. Árajánlat ebben a fázisban nem készül.
      </p>

      <section className="workspace">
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
            {!state && !busy && error ? (
              <button
                className="btn"
                type="button"
                onClick={() => {
                  sessionStorage.removeItem("nubut-intake");
                  void startFreshConversation().catch((err: unknown) => {
                    setError(err instanceof Error ? err.message : "A beszélgetés nem indult el.");
                  });
                }}
              >
                Beszélgetés indítása
              </button>
            ) : null}
          </div>
          <form className="composer" onSubmit={onSubmit}>
            {options.length > 0 ? (
              <div className="quick">
                {options.map((option) => (
                  <button
                    type="button"
                    key={option.label}
                    disabled={busy || finished || !state}
                    onClick={() => {
                      if (option.action === "upload") {
                        fileRef.current?.click();
                        return;
                      }
                      if (option.action === "focus") {
                        setPlaceholder(option.placeholder || "Írja meg a válaszát");
                        inputRef.current?.focus();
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
                ref={inputRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={finished ? "A beszélgetés lezárult." : placeholder}
                disabled={busy || finished || !state}
              />
              <button className="btn" type="submit" disabled={busy || finished || !state || !draft.trim()}>
                Küldés
              </button>
            </div>
            {finished ? (
              <button
                className="btn secondary"
                type="button"
                disabled={busy}
                onClick={() => {
                  sessionStorage.removeItem("nubut-intake");
                  setState(null);
                  setToken("");
                  setDraft("");
                  setError("");
                  void startFreshConversation().catch((err: unknown) => {
                    setError(err instanceof Error ? err.message : "A beszélgetés nem indult el.");
                  });
                }}
              >
                Új érdeklődés indítása
              </button>
            ) : null}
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

      <p className="footer-note">
        A 2., 3. és 4. fázis nem része ennek a csomagnak. Árat a rendszer nem becsül, ajánlatot
        nem készít.
      </p>
    </main>
  );
}
