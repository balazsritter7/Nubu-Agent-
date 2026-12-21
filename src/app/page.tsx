"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";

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
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = sessionStorage.getItem("nubut-intake");
    if (!saved) {
      setState({
        lead: { id: "", currentStep: 1, status: "waiting" },
        sheet: EMPTY_SHEET,
        messages: [
          {
            id: "local-note",
            role: "system",
            body: "Új érdeklődő érkezett a nubut.hu visszahívás-kérő űrlapjáról.",
          },
          {
            id: "local-greeting",
            role: "assistant",
            body: "Üdvözlöm. A NUBUT Furniture előminősítő asszisztense vagyok. Kilenc rövid kérdéssel összeállítom a Projekt adatlapot. Árat ebben a lépésben nem közlünk. Hogyan szólíthatjuk meg? Kérem, írja meg a teljes nevét.",
          },
        ],
        uploads: [],
        currentQuestion: 1,
      });
      return;
    }
    const parsed = JSON.parse(saved) as { id: string; token: string };
    void fetch(`/api/intake/${parsed.id}`, {
      headers: { authorization: `Bearer ${parsed.token}` },
    })
      .then(async (response) => {
        const data = (await response.json()) as IntakeState & { error?: string };
        if (!response.ok) throw new Error(data.error || "A beszélgetés nem tölthető be.");
        setState(data);
        setToken(parsed.token);
      })
      .catch(() => {
        sessionStorage.removeItem("nubut-intake");
      });
  }, []);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [state?.messages.length, busy]);

  const sheet = state?.sheet ?? EMPTY_SHEET;
  const question = state?.currentQuestion ?? null;
  const finished = (state?.lead.currentStep ?? 0) >= 10;

  async function ensureSession(): Promise<{ id: string; token: string }> {
    if (state?.lead.id && token) return { id: state.lead.id, token };
    const response = await fetch("/api/intake", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        source: "web_chat",
        inboundNote: "Új érdeklődő érkezett a nubut.hu visszahívás-kérő űrlapjáról.",
      }),
    });
    const data = (await response.json()) as IntakeState & { error?: string; accessToken?: string };
    if (!response.ok || !data.accessToken) {
      throw new Error(data.error || "A beszélgetés nem indult el.");
    }
    sessionStorage.setItem(
      "nubut-intake",
      JSON.stringify({ id: data.lead.id, token: data.accessToken }),
    );
    setState(data);
    setToken(data.accessToken);
    return { id: data.lead.id, token: data.accessToken };
  }

  async function send(message: string) {
    if (!state || !message.trim() || busy || finished) return;
    setBusy(true);
    setError("");
    try {
      const session = await ensureSession();
      const response = await fetch(`/api/intake/${session.id}/message`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${session.token}`,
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
    if (!file || !state) return;
    setBusy(true);
    setError("");
    try {
      const session = await ensureSession();
      const form = new FormData();
      form.set("file", file);
      const response = await fetch(`/api/intake/${session.id}/uploads`, {
        method: "POST",
        headers: { authorization: `Bearer ${session.token}` },
        body: form,
      });
      const data = (await response.json()) as IntakeState & { error?: string };
      if (!response.ok) throw new Error(data.error || "A feltöltés sikertelen.");
      setState(data);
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
        Próbálja ki érdeklődőként a beszélgetést. A válaszokból a projekt adatlap töltődik
        ki, ezt kapja meg a tulajdonos e-mailben. A minősített érdeklődőt Vadász Márkó
        személyesen nézi át. Árajánlat ebben a fázisban nem készül.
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
          </div>
          <form className="composer" onSubmit={onSubmit}>
            {question === 3 ? (
              <div className="quick">
                {["Konyha", "Gardrób", "Nappali bútor", "Teljes enteriőr"].map((item) => (
                  <button type="button" key={item} onClick={() => void send(item)}>
                    {item}
                  </button>
                ))}
              </div>
            ) : null}
            {!finished && (question === 7 || (state?.uploads.length ?? 0) > 0) ? (
              <label className="upload-box">
                Alaprajz, vázlat vagy fotó feltöltése. PDF, JPG, PNG vagy WEBP, legfeljebb 8 MB.
                <input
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

      <p className="footer-note">
        A 2., 3. és 4. fázis nem része ennek a csomagnak. Árat a rendszer nem becsül, ajánlatot
        nem készít.
      </p>
    </main>
  );
}
