"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { SUGGESTED_OPTIONS } from "@/lib/copy";
import { formatHuf, quoteTotals, type QuoteLine, type QuoteOption } from "@/lib/pricing";
import { parseBudgetHuf } from "@/lib/qualification";
import {
  buildConsultationIcs,
  CONSULT_LOCATION,
  formatConsultationLong,
  formatConsultationShort,
  googleCalendarUrl,
  OWNER_NAME,
  OWNER_PHONE,
  outlookCalendarUrl,
} from "@/lib/calendar-links";
import {
  ArrowIcon,
  CalendarIcon,
  ChatIcon,
  ClockIcon,
  CoinsIcon,
  InfoIcon,
  WarningIcon,
  LayersIcon,
  MailIcon,
  PersonIcon,
  PhoneIcon,
  PinIcon,
  RulerIcon,
  SofaIcon,
  SwatchIcon,
} from "@/components/icons";

type Sheet = {
  status: string;
  name: string;
  phone: string;
  email: string;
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
  ["phone", "Telefonszám"],
  ["email", "E-mail cím"],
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
  phone: PhoneIcon,
  email: MailIcon,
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
  phone: "\u2013",
  email: "\u2013",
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
  { id: 3, label: "3. Naptár" },
  { id: 4, label: "4. Riport" },
];

const PHASE_COPY: Record<Phase, { before: string; accent: string; lead: string }> = {
  1: {
    before: "Érdeklődőkezelés és ",
    accent: "előminősítés",
    lead: "Próbálja ki a beszélgetést érdeklődőként. A kitöltött projektadatlapot Vadász Márkó e-mailben kapja meg.",
  },
  2: {
    before: "Kalkuláció és ",
    accent: "ajánlat",
    lead: "Az ajánlatot csak Vadász Márkó jóváhagyása után lehet elküldeni.",
  },
  3: {
    before: "",
    accent: "Naptár",
    lead: "",
  },
  4: {
    before: "Projekt ",
    accent: "összefoglaló",
    lead: "Minden rögzített adat, kalkulációs részlet és konzultációs időpont egy helyen.",
  },
};

const WEEKDAY_NAMES = ["Vasárnap", "Hétfő", "Kedd", "Szerda", "Csütörtök", "Péntek", "Szombat"];

function isoDate(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function upcomingWeekdays(weekOffset: number, from = new Date()) {
  const days: Array<{ value: string; weekday: string; day: number }> = [];
  const cursor = new Date(from);
  cursor.setHours(12, 0, 0, 0);
  cursor.setDate(cursor.getDate() + 1);
  let skipped = 0;
  while (days.length < 5) {
    const weekday = cursor.getDay();
    if (weekday !== 0 && weekday !== 6) {
      if (skipped < weekOffset * 5) skipped += 1;
      else {
        days.push({
          value: isoDate(cursor),
          weekday: WEEKDAY_NAMES[weekday],
          day: cursor.getDate(),
        });
      }
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

function weekOffsetFor(date: string): number {
  for (let offset = 0; offset < 16; offset += 1) {
    if (upcomingWeekdays(offset).some((day) => day.value === date)) return offset;
  }
  return 0;
}

function weekMonthLabel(days: Array<{ value: string }>): string {
  const labels = days.map((day) => {
    const date = new Date(`${day.value}T12:00:00`);
    return new Intl.DateTimeFormat("hu-HU", { year: "numeric", month: "long" }).format(date);
  });
  return [...new Set(labels)].join(" / ");
}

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
  const [bookingDate, setBookingDate] = useState("");
  const [bookingTime, setBookingTime] = useState("");
  const [weekOffset, setWeekOffset] = useState(0);
  const startedRef = useRef(false);
  const logRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function applyFlow(next: Flow | null | undefined, preferPhase?: Phase) {
    if (!next) return;
    setFlow(next);
    setLines(next.journey.lines);
    setChecklist(next.journey.checklist);
    const nextDate = next.journey.booking?.date ?? upcomingWeekdays(0)[0]?.value ?? "";
    setBookingDate(nextDate);
    setBookingTime(next.journey.booking?.time ?? "");
    setWeekOffset(next.journey.booking?.date ? weekOffsetFor(next.journey.booking.date) : 0);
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
    state?.currentQuestion ?? (step >= 1 && step <= 10 ? step : null);
  const finished = step >= 11;
  const options = question ? SUGGESTED_OPTIONS[question] ?? [] : [];
  const complete = Boolean(state?.assessmentComplete || flow?.assessmentComplete);
  const totals = lines.length > 0 ? quoteTotals(lines) : flow?.totals;
  const checklistReady = checklist.dimensions && checklist.materials && checklist.deadline;
  const budget = parseBudgetHuf(sheet.budgetRange === "\u2013" ? "" : sheet.budgetRange);
  const overBudget = Boolean(budget.max && (totals?.grossHuf ?? 0) > budget.max);
  const weekDays = useMemo(() => upcomingWeekdays(weekOffset), [weekOffset]);
  const monthLabel = weekMonthLabel(weekDays);
  const booking = flow?.journey.booking ?? null;
  const consultation = booking
    ? {
        name: sheet.name,
        furnitureType: sheet.furnitureType,
        location: sheet.location,
        phone: sheet.phone,
        email: sheet.email,
        date: booking.date,
        time: booking.time,
      }
    : null;

  async function downloadPdf() {
    if (!state?.lead.id || !token) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/intake/${state.lead.id}/quote-pdf`, {
        headers: { authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Az árajánlat letöltése sikertelen.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const disposition = response.headers.get("content-disposition") ?? "";
      const match = disposition.match(/filename="([^"]+)"/);
      link.href = url;
      link.download = match?.[1] ?? "NUBUT-arajanlat.pdf";
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Az árajánlat letöltése sikertelen.");
    } finally {
      setBusy(false);
    }
  }

  function downloadIcs() {
    if (!consultation) return;
    const blob = new Blob([buildConsultationIcs(consultation)], {
      type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "nubut-konzultacio.ics";
    link.click();
    URL.revokeObjectURL(url);
  }
  const stepNumber = finished ? 10 : Math.min(Math.max(question ?? 1, 1), 10);
  const progress = Math.round((stepNumber / 10) * 100);
  const lastAssistantId = [...(state?.messages ?? [])].reverse().find((message) => message.role === "assistant")?.id;

  useEffect(() => {
    if (phase !== 3 || weekDays.length === 0) return;
    if (!weekDays.some((day) => day.value === bookingDate)) {
      setBookingDate(weekDays[0].value);
    }
  }, [phase, weekOffset, bookingDate, weekDays]);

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
      if ((data.currentQuestion ?? data.lead.currentStep) === 8) {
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
      <a className="contact-link" href="tel:+36306951205">
        <PhoneIcon />
        +36 30 695 1205
      </a>
    </header>
    <main className="page">
      {phase !== 3 && phase !== 4 ? (
        <>
          <h1>
            {PHASE_COPY[phase].before}
            <em>{PHASE_COPY[phase].accent}</em>
          </h1>
          <p className="lead">{PHASE_COPY[phase].lead}</p>
        </>
      ) : null}

      {phase === 1 ? (
        <section className="workspace">
          <article className="card chat-card">
            <header className="card-head chat-head">
              <div>
                <h2>NUBUT Asszisztens</h2>
                <p>Visszahívási kérés feldolgozása</p>
              </div>
              <span className="step-count">{stepNumber} / 10</span>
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
              {!finished && (question === 8 || (state?.uploads.length ?? 0) > 0) ? (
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
          <p>A következő lépéshez kérem, fejezze be a tíz kérdést. Utána a Projekt adatlap átkerül a kalkulációhoz.</p>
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
              </div>
              <span className="status-pill">
                <i />
                {sheet.status}
              </span>
            </header>
            <dl className="summary-grid">
              {(
                [
                  ["name", "Név"],
                  ["phone", "Telefonszám"],
                  ["email", "E-mail cím"],
                  ["location", "Helyszín"],
                  ["furnitureType", "Bútor típusa"],
                  ["projectSize", "Projekt mérete"],
                  ["schedule", "Ütemezés"],
                  ["frontMaterial", "Frontanyag"],
                  ["plans", "Tervek"],
                  ["budgetRange", "Költségkeret"],
                ] as Array<[keyof Sheet, string]>
              ).map(([key, label]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{sheet[key]}</dd>
                </div>
              ))}
            </dl>
          </article>

          <section className="calc-layout">
            <article className="card calc-card">
              <header className="card-head">
                <h2>Strukturált kalkuláció</h2>
                <p>A tételek a mintaártáblából származnak.</p>
              </header>
              <div className="calc-body">
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Tétel</th>
                        <th>Választék</th>
                        <th>Db</th>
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
                          <td data-label="Db">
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
                    <dt>ÁFA (27%)</dt>
                    <dd>{formatHuf(totals?.vatHuf ?? 0)}</dd>
                  </div>
                  <div className="gross-row">
                    <dt>Bruttó összeg</dt>
                    <dd>{formatHuf(totals?.grossHuf ?? 0)}</dd>
                  </div>
                </dl>
              </div>
            </article>

            <aside className="card quote-card">
              <header className="card-head sheet-head">
                <h2>Ajánlat-előnézet</h2>
                <span className="draft-pill">Tervezet</span>
              </header>
              <div className="quote-body">
                <p>Tisztelt {sheet.name}!</p>
                <p>
                  Köszönjük megkeresését. {sheet.location} {sheet.furnitureType} tervezett bruttó ára{" "}
                  {sheet.frontMaterial} fronttal {formatHuf(totals?.grossHuf ?? 0)}.
                </p>
                {overBudget ? (
                  <p className="budget-alert">
                    <WarningIcon />
                    Az ajánlat meghaladja a megadott költségkeretet.
                  </p>
                ) : null}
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
                <button
                  className="btn approve-btn"
                  type="button"
                  disabled={busy || !checklistReady || Boolean(flow?.journey.quoteApproved)}
                  onClick={() => void approve()}
                >
                  Jóváhagyás és továbblépés
                  <ArrowIcon />
                </button>
                {!checklistReady && !flow?.journey.quoteApproved ? (
                  <p className="approve-hint">A folytatáshoz mindhárom pontot jelölje be.</p>
                ) : null}
                {error ? <p className="muted">{error}</p> : null}
              </div>
            </aside>
          </section>
        </section>
      ) : null}

      {phase === 3 && complete ? (
        flow?.journey.quoteApproved ? (
          <section className="calendar-page">
            <h1 className="calendar-title">
              <em>Naptár</em>
            </h1>
            <article className="card calendar-card">
              <header className="card-head sheet-head">
                <h2>Konzultáció foglalása</h2>
                <span className="duration">
                  <ClockIcon />
                  30 perc
                </span>
              </header>
              <div className="calendar-body">
                <p className="lead-line">
                  {sheet.name} · {sheet.furnitureType}
                </p>
                <div className="week-bar">
                  <strong>{monthLabel}</strong>
                  <div className="week-nav">
                    <button
                      type="button"
                      aria-label="Előző hét"
                      disabled={weekOffset === 0}
                      onClick={() => setWeekOffset((value) => Math.max(0, value - 1))}
                    >
                      {"<"}
                    </button>
                    <button
                      type="button"
                      aria-label="Következő hét"
                      onClick={() => setWeekOffset((value) => value + 1)}
                    >
                      {">"}
                    </button>
                  </div>
                </div>
                <div className="day-tiles">
                  {weekDays.map((day) => (
                    <button
                      key={day.value}
                      type="button"
                      className={bookingDate === day.value ? "day-tile active" : "day-tile"}
                      onClick={() => setBookingDate(day.value)}
                    >
                      <span>{day.weekday}</span>
                      <strong>{day.day}</strong>
                    </button>
                  ))}
                </div>
                <h3>Szabad időpontok</h3>
                <div className="time-grid">
                  {(flow?.calendar.slots ?? []).map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      className={bookingTime === slot ? "time-pill active" : "time-pill"}
                      onClick={() => setBookingTime(slot)}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
                <button className="btn book-btn" type="button" disabled={busy} onClick={() => void book()}>
                  Időpont foglalása és tovább a riporthoz
                  <ArrowIcon />
                </button>
                {error ? <p className="muted">{error}</p> : null}
                <p className="demo-note">
                  <InfoIcon />
                  <em>Demó mód</em>
                  <span>·</span>
                  <span>A foglalás csak ezen a felületen rögzül.</span>
                </p>
              </div>
            </article>
          </section>
        ) : (
          <section className="panel gate">
            <h2>Az ajánlat még nincs jóváhagyva</h2>
            <p>A naptárhoz előbb Vadász Márkónak jóvá kell hagynia az ajánlatot.</p>
            <button className="btn" type="button" onClick={() => void openPhase(2)}>
              Vissza a kalkulációhoz
            </button>
          </section>
        )
      ) : null}

      {phase === 4 && complete ? (
        <section className="report-page">
          <div className="report-head">
            <div>
              <h1>
                {PHASE_COPY[4].before}
                <em>{PHASE_COPY[4].accent}</em>
              </h1>
              <p className="lead">{PHASE_COPY[4].lead}</p>
            </div>
            <div className="report-actions">
              <button className="btn" type="button" disabled={busy} onClick={() => void downloadPdf()}>
                Árajánlat letöltése (PDF)
              </button>
              <button className="btn secondary" type="button" disabled={busy} onClick={() => void restart()}>
                Új érdeklődés indítása
                <ArrowIcon />
              </button>
            </div>
          </div>

          <div className="overview-strip">
            <div>
              <p>Bútor típusa</p>
              <strong>{sheet.furnitureType}</strong>
            </div>
            <div>
              <p>Helyszín</p>
              <strong>{sheet.location}</strong>
            </div>
            <div>
              <p>Tervezett bruttó összeg</p>
              <strong>{formatHuf(totals?.grossHuf ?? 0)}</strong>
            </div>
            <div>
              <p>Konzultáció</p>
              <strong>
                {booking ? formatConsultationShort(booking.date, booking.time) : "Még nincs lefoglalva"}
              </strong>
            </div>
            <div>
              <p>Kapcsolattartó</p>
              <strong>{OWNER_NAME}</strong>
            </div>
          </div>

          <section className="report-layout">
            <article className="card report-card">
              <header className="card-head sheet-head">
                <h2>Kitöltött projektadatok</h2>
                <span className="status-pill">
                  <i />
                  {flow?.journey.quoteApproved ? "Ajánlat jóváhagyva" : "Tervezet"}
                </span>
              </header>
              <dl className="summary-grid">
                {(
                  [
                    ["name", "Név"],
                    ["phone", "Telefonszám"],
                    ["email", "E-mail cím"],
                    ["location", "Helyszín"],
                    ["furnitureType", "Bútor típusa"],
                    ["projectSize", "Projekt mérete"],
                    ["schedule", "Ütemezés"],
                    ["frontMaterial", "Frontanyag"],
                    ["plans", "Tervek"],
                    ["budgetRange", "Költségkeret"],
                  ] as Array<[keyof Sheet, string]>
                ).map(([key, label]) => (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>{sheet[key]}</dd>
                  </div>
                ))}
              </dl>
              <div className="report-calc">
                <h3>Kalkuláció összefoglalása</h3>
                <ul className="line-summary">
                  {lines.map((line) => (
                    <li key={line.id}>
                      <span>
                        {line.label}
                        <small>
                          {flow?.options[line.id]?.find((option) => option.id === line.optionId)?.label ?? ""}
                          {`, ${line.quantity} db`}
                        </small>
                      </span>
                      <strong>{formatHuf(line.quantity * line.unitNetHuf)}</strong>
                    </li>
                  ))}
                </ul>
                <dl className="totals">
                  <div>
                    <dt>Nettó</dt>
                    <dd>{formatHuf(totals?.netHuf ?? 0)}</dd>
                  </div>
                  <div>
                    <dt>ÁFA (27%)</dt>
                    <dd>{formatHuf(totals?.vatHuf ?? 0)}</dd>
                  </div>
                  <div className="gross-row">
                    <dt>Bruttó összeg</dt>
                    <dd>{formatHuf(totals?.grossHuf ?? 0)}</dd>
                  </div>
                </dl>
              </div>
            </article>

            <aside className="card report-card">
              <header className="card-head">
                <h2>Lefoglalt konzultáció</h2>
              </header>
              <div className="report-body">
                {booking && consultation ? (
                  <>
                    <div className="consult-box">
                      <CalendarIcon />
                      <div>
                        <strong>Lefoglalt konzultáció</strong>
                        <p>{formatConsultationLong(booking.date, booking.time)}</p>
                        <p>
                          {sheet.name} · 30 perc
                        </p>
                        <p>
                          {OWNER_NAME} (NUBUT Furniture · {OWNER_PHONE})
                        </p>
                      </div>
                    </div>
                    <div className="calendar-actions">
                      <a
                        className="btn"
                        href={googleCalendarUrl(consultation)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Google Naptárba mentés
                      </a>
                      <a
                        className="btn secondary"
                        href={outlookCalendarUrl(consultation)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Outlook naptárba mentés
                      </a>
                      <button className="btn secondary" type="button" onClick={downloadIcs}>
                        Apple / egyéb naptár (.ics)
                      </button>
                    </div>
                    <p className="muted">{CONSULT_LOCATION}</p>
                  </>
                ) : (
                  <div className="consult-box">
                    <CalendarIcon />
                    <div>
                      <strong>Még nincs lefoglalva</strong>
                      <p>Válasszon 30 perces konzultációs időpontot.</p>
                      <button className="btn" type="button" onClick={() => void openPhase(3)}>
                        Időpont választása
                        <ArrowIcon />
                      </button>
                    </div>
                  </div>
                )}

                <h3>Következő lépések</h3>
                <ol className="timeline">
                  <li className="done">Előminősítés rögzítve</li>
                  <li className="done">Kalkuláció elkészítve</li>
                  <li className={booking ? "done" : ""}>
                    {booking ? "Konzultáció lefoglalva" : "Konzultáció kiválasztása"}
                  </li>
                  <li className={booking ? "done" : ""}>
                    Vadász Márkó a megbeszélt időpontban keresi Önt
                  </li>
                </ol>
              </div>
            </aside>
          </section>
        </section>
      ) : null}

      {phase !== 1 && error && complete ? <p className="footer-note">{error}</p> : null}
    </main>
    </>
  );
}
