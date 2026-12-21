"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SUGGESTED_OPTIONS } from "@/lib/copy";
import { formatHuf, quoteTotals, type QuoteLine, type QuoteOption } from "@/lib/pricing";
import {
  ArrowIcon,
  CalendarIcon,
  ChatIcon,
  ClockIcon,
  CoinsIcon,
  LayersIcon,
  PersonIcon,
  PhoneIcon,
  PinIcon,
  RulerIcon,
  SofaIcon,
  SwatchIcon,
  UserIcon,
} from "@/components/icons";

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
type Phase = 1 | 2 | 3 | 4;

type Checklist = { dimensions: boolean; materials: boolean; deadline: boolean };

type Flow = {
  assessmentComplete: boolean;
  journey: {
    phase: Phase;
    lines: QuoteLine[];
    checklist: Checklist;
    quoteApproved: boolean;
    booking: { date: string; time: string } | null;
  };
  pricingNotice: string;
  options: Record<string, QuoteOption[]>;
  totals: { netHuf: number; vatHuf: number; grossHuf: number };
  followups: Array<{
    id: string;
    title: string;
    delay: string;
    active: boolean;
    preview: { subject: string; body: string };
  }>;
  calendar: {
    days: Array<{ value: string; label: string }>;
    slots: string[];
    demoNote: string;
  };
  report: {
    inquiries: number;
    prequalified: number;
    approvedQuotes: number;
    booked: number;
    averageResponseMinutes: number | null;
    statusBreakdown: Array<{ status: string; count: number }>;
    leads: Array<{
      id: string;
      name: string;
      furnitureType: string;
      status: string;
      sample: boolean;
      quoteApproved: boolean;
      booking: { date: string; time: string } | null;
    }>;
    activity: Array<{ id: string; message: string; createdAt: string }>;
  };
  sheet: Sheet;
};

type IntakeState = {
  lead: { id: string; currentStep: number; status: string };
  sheet: Sheet;
  messages: Message[];
  uploads: Upload[];
  currentQuestion: number | null;
  accessToken?: string;
  assessmentComplete?: boolean;
  journey?: { phase: Phase };
  flow?: Flow | null;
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

const SUMMARY_ROWS = SHEET_ROWS.filter(([key]) => key !== "status");

const SHEET_ICONS: Record<string, typeof PersonIcon> = {
  name: PersonIcon,
  contact: PhoneIcon,
  furnitureType: SofaIcon,
  location: PinIcon,
  projectSize: LayersIcon,
  schedule: CalendarIcon,
  plans: RulerIcon,
  budgetRange: CoinsIcon,
  frontMaterial: SwatchIcon,
};

const EMPTY_SHEET: Sheet = {
  status: "Várakozás érdeklődőre",
  name: "\u2013",
  contact: "\u2013",
  furnitureType: "\u2013",
  location: "\u2013",
  projectSize: "\u2013",
  schedule: "\u2013",
  plans: "\u2013",
  budgetRange: "\u2013",
  frontMaterial: "\u2013",
};

const PHASES: Array<{ id: Phase; label: string }> = [
  { id: 1, label: "1. Előminősítés" },
  { id: 2, label: "2. Kalkuláció és ajánlat" },
  { id: 3, label: "3. Utánkövetés és naptár" },
  { id: 4, label: "4. Riport" },
];

const STATUS_TEXT: Record<string, string> = {
  waiting: "Várakozás érdeklődőre",
  qualifying: "Előminősítés alatt",
  qualified: "Minősített",
  prequalified: "Előminősítve",
  quote_approved: "Ajánlat jóváhagyva",
  booked: "Konzultáció lefoglalva",
  notified: "Márkó értesítve",
  archived: "Archivált",
};

const PHASE_COPY: Record<Phase, { before: string; accent: string; lead: string }> = {
  1: {
    before: "Érdeklődőkezelés és ",
    accent: "előminősítés",
    lead: "Próbálja ki a beszélgetést érdeklődőként. A kitöltött projektadatlapot Vadász Márkó e-mailben kapja meg.",
  },
  2: {
    before: "Kalkuláció és ",
    accent: "ajánlat",
    lead: "A tételek a strukturált ártáblából készülnek. Az ajánlat csak Vadász Márkó jóváhagyása után léphet tovább.",
  },
  3: {
    before: "Utánkövetés és ",
    accent: "naptár",
    lead: "Az utánkövetési levelek az aktív érdeklődő nevére és bútortípusára készülnek. A konzultáció 30 perces.",
  },
  4: {
    before: "Tulajdonosi ",
    accent: "riport",
    lead: "A mutatók az imént végigvitt érdeklődőt és a Mintaadat sorokat mutatják.",
  },
};

export default function HomePage() {
  const [state, setState] = useState<IntakeState | null>(null);
  const [flow, setFlow] = useState<Flow | null>(null);
  const [phase, setPhase] = useState<Phase>(1);
  const [token, setToken] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [placeholder, setPlaceholder] = useState("Írja meg a választ...");
  const [lines, setLines] = useState<QuoteLine[]>([]);
  const [checklist, setChecklist] = useState<Checklist>({
    dimensions: false,
    materials: false,
    deadline: false,
  });
  const [openFollowup, setOpenFollowup] = useState<string | null>(null);
  const [bookingDate, setBookingDate] = useState("");
  const [bookingTime, setBookingTime] = useState("");
  const startedRef = useRef(false);
  const logRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function applyFlow(next: Flow | null | undefined, preferPhase?: Phase) {
    if (!next) return;
    setFlow(next);
    setLines(next.journey.lines);
    setChecklist(next.journey.checklist);
    setBookingDate(next.journey.booking?.date ?? next.calendar.days[0]?.value ?? "");
    setBookingTime(next.journey.booking?.time ?? "");
    setPhase(preferPhase ?? next.journey.phase);
  }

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
              applyFlow(data.flow, data.journey?.phase ?? 1);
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
            inboundNote: "Új érdeklődő érkezett a nubut.hu űrlapjáról.",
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
        setPhase(1);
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
  }, [state?.messages.length, busy, phase]);

  const sheet = flow?.sheet ?? state?.sheet ?? EMPTY_SHEET;
  const step = state?.lead.currentStep ?? 0;
  const question =
    state?.currentQuestion ?? (step >= 1 && step <= 9 ? step : null);
  const finished = step >= 10;
  const options = question ? SUGGESTED_OPTIONS[question] ?? [] : [];
  const complete = Boolean(state?.assessmentComplete || flow?.assessmentComplete);
  const totals = lines.length > 0 ? quoteTotals(lines) : flow?.totals;
  const checklistReady = checklist.dimensions && checklist.materials && checklist.deadline;
  const stepNumber = finished ? 9 : Math.min(Math.max(question ?? 1, 1), 9);
  const progress = Math.round((stepNumber / 9) * 100);
  const lastAssistantId = [...(state?.messages ?? [])].reverse().find((message) => message.role === "assistant")?.id;

  useEffect(() => {
    if (!question || finished || phase !== 1) return;
    setPlaceholder("Írja meg a választ...");
    inputRef.current?.focus();
  }, [question, finished, state?.lead.id, phase]);

  async function startFreshConversation() {
    const response = await fetch("/api/intake", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        source: "web_chat",
        inboundNote: "Új érdeklődő érkezett a nubut.hu űrlapjáról.",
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
    setFlow(null);
    setPhase(1);
    setLines([]);
    setChecklist({ dimensions: false, materials: false, deadline: false });
    setBookingDate("");
    setBookingTime("");
  }

  async function journeyAction(body: Record<string, unknown>, preferPhase?: Phase) {
    if (!state?.lead.id || !token) throw new Error("A beszélgetés nem indult el.");
    const response = await fetch(`/api/intake/${state.lead.id}/journey`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const data = (await response.json()) as Flow & { error?: string };
    if (!response.ok) throw new Error(data.error || "A művelet sikertelen.");
    applyFlow(data, preferPhase);
    setState((current) =>
      current
        ? {
            ...current,
            sheet: data.sheet,
            assessmentComplete: data.assessmentComplete,
            journey: data.journey,
            lead: { ...current.lead },
          }
        : current,
    );
    return data;
  }

  async function openPhase(next: Phase) {
    setError("");
    if (next === 1) {
      setPhase(1);
      if (complete && state?.lead.id && token) {
        try {
          await journeyAction({ action: "phase", phase: 1 }, 1);
        } catch (err) {
          setError(err instanceof Error ? err.message : "A lépés nem nyitható meg.");
        }
      }
      return;
    }
    if (!complete) {
      setPhase(next);
      return;
    }
    setBusy(true);
    try {
      await journeyAction({ action: "phase", phase: next }, next);
    } catch (err) {
      setPhase(next);
      setError(err instanceof Error ? err.message : "A lépés nem nyitható meg.");
    } finally {
      setBusy(false);
    }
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
      if (data.assessmentComplete && data.flow) {
        applyFlow(data.flow, 2);
      }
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

  async function persistQuote(nextLines: QuoteLine[], nextChecklist: Checklist) {
    setBusy(true);
    setError("");
    try {
      await journeyAction({ action: "saveQuote", lines: nextLines, checklist: nextChecklist }, 2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "A kalkuláció mentése sikertelen.");
    } finally {
      setBusy(false);
    }
  }

  function updateLine(id: string, patch: Partial<QuoteLine>) {
    const next = lines.map((line) => {
      if (line.id !== id) return line;
      const option = patch.optionId
        ? flow?.options[id]?.find((item) => item.id === patch.optionId)
        : undefined;
      return {
        ...line,
        ...patch,
        unitNetHuf: option?.unitNetHuf ?? line.unitNetHuf,
      };
    });
    setLines(next);
    void persistQuote(next, checklist);
  }

  async function approve() {
    if (!checklistReady) {
      setError("Az ajánlat jóváhagyásához mindhárom ellenőrzési pontot be kell jelölni.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await journeyAction({ action: "saveQuote", lines, checklist }, 2);
      await journeyAction({ action: "approveQuote", checklist }, 3);
    } catch (err) {
      setError(err instanceof Error ? err.message : "A jóváhagyás sikertelen.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleFollowup(stepId: string, active: boolean) {
    setBusy(true);
    setError("");
    try {
      await journeyAction({ action: "followup", stepId, active }, 3);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Az utánkövetés mentése sikertelen.");
    } finally {
      setBusy(false);
    }
  }

  async function book() {
    if (!bookingDate || !bookingTime) {
      setError("Kérem, válasszon hétköznapot és 30 perces időpontot.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await journeyAction({ action: "book", date: bookingDate, time: bookingTime }, 4);
    } catch (err) {
      setError(err instanceof Error ? err.message : "A foglalás sikertelen.");
    } finally {
      setBusy(false);
    }
  }

  async function restart() {
    sessionStorage.removeItem("nubut-intake");
    setState(null);
    setToken("");
    setDraft("");
    setError("");
    setFlow(null);
    setPhase(1);
    try {
      await startFreshConversation();
    } catch (err) {
      setError(err instanceof Error ? err.message : "A beszélgetés nem indult el.");
    }
  }

  return (
    <>
    <header className="topbar">
      <div className="wordmark" aria-label="nubut furniture">
        <strong>nubut.</strong>
        <span>f u r n i t u r e</span>
      </div>
      <nav className="phase-nav" aria-label="Fázisok">
        {PHASES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={phase === item.id ? "active" : ""}
            onClick={() => void openPhase(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>
      <Link className="owner-link" href="/tulajdonos">
        <UserIcon />
        Tulajdonosi nézet
      </Link>
    </header>
    <main className="page">
      <h1>
        {PHASE_COPY[phase].before}
        <em>{PHASE_COPY[phase].accent}</em>
      </h1>
      <p className="lead">{PHASE_COPY[phase].lead}</p>

      {phase === 1 ? (
        <section className="workspace">
          <article className="card chat-card">
            <header className="card-head chat-head">
              <div>
                <h2>NUBUT Asszisztens</h2>
                <p>Visszahívási kérés feldolgozása</p>
              </div>
              <span className="step-count">{stepNumber} / 9</span>
            </header>
            <div className="progress" aria-hidden="true">
              <i style={{ width: `${progress}%` }} />
            </div>
            <div className="chat-log" ref={logRef}>
              {(state?.messages ?? []).map((message) =>
                message.role === "system" ? (
                  <p className="system-note" key={message.id}>
                    <ClockIcon />
                    {message.body}
                  </p>
                ) : message.role === "assistant" ? (
                  <div className="assistant-row" key={message.id}>
                    <span className="avatar">
                      <ChatIcon />
                    </span>
                    <div className={`bubble assistant${message.id === lastAssistantId ? " current" : ""}`}>
                      {message.body}
                    </div>
                  </div>
                ) : (
                  <div className="bubble user" key={message.id}>
                    {message.body}
                  </div>
                ),
              )}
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
                          setPlaceholder(option.placeholder || "Írja meg a választ...");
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
              {busy ? (
                <div className="typing" aria-label="Az asszisztens ír">
                  <i />
                  <i />
                  <i />
                </div>
              ) : null}
              {!state && !busy && error ? (
                <button className="btn" type="button" onClick={() => void restart()}>
                  Beszélgetés indítása
                  <ArrowIcon />
                </button>
              ) : null}
            </div>
            <form className="composer" onSubmit={onSubmit}>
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
                  placeholder={finished ? "Az előminősítés lezárult." : placeholder}
                  disabled={busy || finished || !state}
                />
                <button className="btn" type="submit" disabled={busy || finished || !state || !draft.trim()}>
                  Küldés
                  <ArrowIcon />
                </button>
              </div>
              {complete ? (
                <button className="btn" type="button" disabled={busy} onClick={() => void openPhase(2)}>
                  Tovább a kalkulációhoz és ajánlathoz
                  <ArrowIcon />
                </button>
              ) : null}
              {finished ? (
                <button className="btn secondary" type="button" disabled={busy} onClick={() => void restart()}>
                  Új érdeklődés indítása
                </button>
              ) : null}
              {error ? <p className="muted">{error}</p> : null}
            </form>
          </article>

          <aside className="card sheet-card">
            <header className="card-head sheet-head">
              <h2>Projektadatlap</h2>
              <span className="status-pill">
                <i />
                {sheet.status}
              </span>
            </header>
            <dl className="sheet">
              {SUMMARY_ROWS.map(([key, label]) => {
                const Icon = SHEET_ICONS[key];
                return (
                  <div className="sheet-row" key={key}>
                    <dt>
                      {Icon ? <Icon /> : null}
                      {label}
                    </dt>
                    <dd className={sheet[key] === "\u2013" || sheet[key] === "-" ? "empty" : ""}>{sheet[key]}</dd>
                  </div>
                );
              })}
            </dl>
          </aside>
        </section>
      ) : null}

      {phase !== 1 && !complete ? (
        <section className="panel gate">
          <h2>Az előminősítés még tart</h2>
          <p>A következő lépéshez kérem, fejezze be a kilenc kérdést. Utána a Projekt adatlap átkerül a kalkulációhoz.</p>
          <button className="btn" type="button" onClick={() => setPhase(1)}>
            Vissza az előminősítéshez
          </button>
        </section>
      ) : null}

      {phase === 2 && complete ? (
        <section className="stack">
          <article className="card summary-card">
            <header className="card-head sheet-head">
              <div>
                <h2>Projektadatlap</h2>
                <p>Az előminősítésből átvett adatok.</p>
              </div>
              <span className="status-pill">
                <i />
                {sheet.status}
              </span>
            </header>
            <dl className="sheet summary-sheet">
              {SUMMARY_ROWS.map(([key, label]) => (
                <div className="sheet-row" key={key}>
                  <dt>{label}</dt>
                  <dd>{sheet[key]}</dd>
                </div>
              ))}
            </dl>
          </article>

          <section className="workspace">
            <article className="card calc-card">
              <header className="card-head">
                <h2>Strukturált kalkuláció</h2>
                <p>{flow?.pricingNotice}</p>
              </header>
              <div className="calc-body">
                <p className="muted">
                  Az árak kizárólag a strukturált ártáblából származnak. A rendszer nem becsül árat.
                </p>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Tétel</th>
                        <th>Választék</th>
                        <th>Mennyiség</th>
                        <th>Nettó egységár</th>
                        <th>Nettó összesen</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((line) => (
                        <tr key={line.id}>
                          <td data-label="Tétel">{line.label}</td>
                          <td data-label="Választék">
                            <select
                              value={line.optionId}
                              disabled={busy || flow?.journey.quoteApproved}
                              onChange={(event) => updateLine(line.id, { optionId: event.target.value })}
                            >
                              {(flow?.options[line.id] ?? []).map((option) => (
                                <option key={option.id} value={option.id}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td data-label="Mennyiség">
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={line.quantity}
                              disabled={busy || flow?.journey.quoteApproved}
                              onChange={(event) =>
                                updateLine(line.id, { quantity: Number(event.target.value) })
                              }
                            />
                          </td>
                          <td data-label="Nettó egységár">{formatHuf(line.unitNetHuf)}</td>
                          <td data-label="Nettó összesen">{formatHuf(line.quantity * line.unitNetHuf)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <dl className="totals">
                  <div>
                    <dt>Nettó</dt>
                    <dd>{formatHuf(totals?.netHuf ?? 0)}</dd>
                  </div>
                  <div>
                    <dt>ÁFA 27%</dt>
                    <dd>{formatHuf(totals?.vatHuf ?? 0)}</dd>
                  </div>
                  <div>
                    <dt>Bruttó</dt>
                    <dd>{formatHuf(totals?.grossHuf ?? 0)}</dd>
                  </div>
                </dl>
              </div>
            </article>

            <aside className="card quote-card">
              <header className="card-head">
                <h2>Ajánlat-előnézet és tulajdonosi jóváhagyás</h2>
                <p>Az ajánlat Vadász Márkó kifejezett jóváhagyása nélkül nem megy ki.</p>
              </header>
              <div className="quote-body">
                <p>Tisztelt {sheet.name}!</p>
                <p>
                  Köszönjük megkeresését. Az Ön {sheet.furnitureType} projektjéhez a strukturált
                  ártábla alapján az alábbi ajánlattervezet készült. Helyszín: {sheet.location}.
                  Frontanyag: {sheet.frontMaterial}.
                </p>
                <p>
                  Nettó összeg: {formatHuf(totals?.netHuf ?? 0)}. ÁFA 27%: {formatHuf(totals?.vatHuf ?? 0)}.
                  Bruttó összeg: {formatHuf(totals?.grossHuf ?? 0)}.
                </p>
                <p>
                  Ez a tervezet még nem végleges ajánlat. Kiküldés csak Vadász Márkó jóváhagyása után
                  lehetséges.
                </p>
                <fieldset className="checklist">
                  <legend>Tulajdonosi ellenőrzés</legend>
                  <label>
                    <input
                      type="checkbox"
                      checked={checklist.dimensions}
                      disabled={busy || flow?.journey.quoteApproved}
                      onChange={(event) => {
                        const next = { ...checklist, dimensions: event.target.checked };
                        setChecklist(next);
                        void persistQuote(lines, next);
                      }}
                    />
                    Méretek és tervek ellenőrizve
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={checklist.materials}
                      disabled={busy || flow?.journey.quoteApproved}
                      onChange={(event) => {
                        const next = { ...checklist, materials: event.target.checked };
                        setChecklist(next);
                        void persistQuote(lines, next);
                      }}
                    />
                    Anyag- és vasalatköltség jóváhagyva
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={checklist.deadline}
                      disabled={busy || flow?.journey.quoteApproved}
                      onChange={(event) => {
                        const next = { ...checklist, deadline: event.target.checked };
                        setChecklist(next);
                        void persistQuote(lines, next);
                      }}
                    />
                    Gyártási határidő visszaigazolva
                  </label>
                </fieldset>
                <button className="btn" type="button" disabled={busy || !checklistReady} onClick={() => void approve()}>
                  Ajánlat jóváhagyása és tovább a 3. lépésre
                  <ArrowIcon />
                </button>
                {!checklistReady ? (
                  <p className="muted">A gomb a három ellenőrzési pont bejelölése után válik aktívvá.</p>
                ) : null}
                {error ? <p className="muted">{error}</p> : null}
              </div>
            </aside>
          </section>
        </section>
      ) : null}

      {phase === 3 && complete ? (
        flow?.journey.quoteApproved ? (
          <section className="workspace">
            <article className="card follow-card">
              <header className="card-head">
                <h2>Automatikus utánkövetési sorozat</h2>
                <p>A levelek az aktív érdeklődő adataival készülnek. A sorozat szüneteltethető.</p>
              </header>
              <div className="follow-body">
                {(flow?.followups ?? []).map((item) => (
                  <section className="follow-item" key={item.id}>
                    <div className="follow-head">
                      <div>
                        <h3>{item.title}</h3>
                        <p className="muted">{item.delay}</p>
                      </div>
                      <button
                        className="btn secondary"
                        type="button"
                        disabled={busy}
                        onClick={() => void toggleFollowup(item.id, !item.active)}
                      >
                        {item.active ? "Aktív, szüneteltetés" : "Szünetel, aktiválás"}
                      </button>
                    </div>
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => setOpenFollowup(openFollowup === item.id ? null : item.id)}
                    >
                      {openFollowup === item.id ? "Előnézet elrejtése" : "Előnézet megnyitása"}
                    </button>
                    {openFollowup === item.id ? (
                      <div className="preview-letter">
                        <p>
                          <strong>{item.preview.subject}</strong>
                        </p>
                        <p>{item.preview.body}</p>
                      </div>
                    ) : null}
                  </section>
                ))}
              </div>
            </article>

            <aside className="card calendar-card">
              <header className="card-head">
                <h2>30 perces konzultáció foglalása</h2>
                <p>{flow?.calendar.demoNote}</p>
              </header>
              <div className="calendar-body">
                <p>
                  Érdeklődő: {sheet.name}. Bútor: {sheet.furnitureType}.
                </p>
                <div className="day-grid">
                  {(flow?.calendar.days ?? []).map((day) => (
                    <button
                      key={day.value}
                      type="button"
                      className={bookingDate === day.value ? "slot active" : "slot"}
                      onClick={() => setBookingDate(day.value)}
                    >
                      {day.label}
                    </button>
                  ))}
                </div>
                <div className="slot-grid">
                  {(flow?.calendar.slots ?? []).map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      className={bookingTime === slot ? "slot active" : "slot"}
                      onClick={() => setBookingTime(slot)}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
                <button className="btn" type="button" disabled={busy} onClick={() => void book()}>
                  Időpont lefoglalása és tovább a 4. Riportra
                  <ArrowIcon />
                </button>
                {error ? <p className="muted">{error}</p> : null}
              </div>
            </aside>
          </section>
        ) : (
          <section className="panel gate">
            <h2>Az ajánlat még nincs jóváhagyva</h2>
            <p>Az utánkövetéshez előbb Vadász Márkónak jóvá kell hagynia az ajánlatot.</p>
            <button className="btn" type="button" onClick={() => void openPhase(2)}>
              Vissza a kalkulációhoz
            </button>
          </section>
        )
      ) : null}

      {phase === 4 && complete ? (
        flow?.journey.booking ? (
          <section className="stack">
            <div className="kpi-grid">
              <article className="kpi">
                <p>Összes érdeklődő</p>
                <strong>{flow.report.inquiries}</strong>
              </article>
              <article className="kpi">
                <p>Előminősítettek</p>
                <strong>{flow.report.prequalified}</strong>
              </article>
              <article className="kpi">
                <p>Jóváhagyott ajánlatok</p>
                <strong>{flow.report.approvedQuotes}</strong>
              </article>
              <article className="kpi">
                <p>Lefoglalt konzultációk</p>
                <strong>{flow.report.booked}</strong>
              </article>
              <article className="kpi">
                <p>Átlagos válaszidő</p>
                <strong>
                  {flow.report.averageResponseMinutes == null
                    ? "-"
                    : flow.report.averageResponseMinutes < 1
                      ? "kevesebb mint 1 perc"
                      : `${flow.report.averageResponseMinutes} perc`}
                </strong>
              </article>
            </div>

            <section className="workspace">
              <article className="card report-card">
                <header className="card-head">
                  <h2>Státusz eloszlás és érdeklődők</h2>
                  <p>A Mintaadat sorok a bemutatóhoz tartoznak.</p>
                </header>
                <div className="report-body">
                  <ul className="status-list">
                    {flow.report.statusBreakdown.map((item) => (
                      <li key={item.status}>
                        <span>{STATUS_TEXT[item.status] ?? item.status}</span>
                        <strong>{item.count}</strong>
                      </li>
                    ))}
                  </ul>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Név</th>
                          <th>Bútor</th>
                          <th>Státusz</th>
                          <th>Jelölés</th>
                        </tr>
                      </thead>
                      <tbody>
                        {flow.report.leads.map((lead) => (
                          <tr key={lead.id}>
                            <td>{lead.name}</td>
                            <td>{lead.furnitureType}</td>
                            <td>{STATUS_TEXT[lead.status] ?? lead.status}</td>
                            <td>{lead.sample ? "Mintaadat" : "Aktív érdeklődő"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </article>

              <aside className="card report-card">
                <header className="card-head">
                  <h2>Legutóbbi aktivitás</h2>
                  <p>
                    Foglalt időpont: {flow.journey.booking.date}, {flow.journey.booking.time}.
                  </p>
                </header>
                <div className="report-body">
                  {flow.report.activity.map((item) => (
                    <p className="log-item" key={item.id}>
                      {item.message}
                    </p>
                  ))}
                  <button className="btn" type="button" disabled={busy} onClick={() => void restart()}>
                    Új érdeklődés indítása
                    <ArrowIcon />
                  </button>
                </div>
              </aside>
            </section>
          </section>
        ) : (
          <section className="panel gate">
            <h2>A konzultáció még nincs lefoglalva</h2>
            <p>A riporthoz előbb foglaljon 30 perces időpontot.</p>
            <button className="btn" type="button" onClick={() => void openPhase(3)}>
              Vissza az utánkövetéshez
            </button>
          </section>
        )
      ) : null}

      {phase !== 1 && error && complete ? <p className="footer-note">{error}</p> : null}
    </main>
    </>
  );
}
