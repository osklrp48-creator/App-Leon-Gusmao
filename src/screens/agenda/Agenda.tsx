import { useState } from "react";
import { PageHeader } from "../../components/PageHeader";
import { CalendarIcon, ChevronDownIcon, ChevronLeftIcon, PlusIcon, SearchIcon } from "../../components/icons";
import { addDaysISO, longDateLabel, monthLabel, toISODate, todayISO, weekdayLabel } from "../../lib/format";
import { normalizeSearch } from "../../lib/search";
import { AppointmentCard } from "./AppointmentCard";
import { AppointmentForm } from "./AppointmentForm";
import { useAgendaData } from "./useAgendaData";

const WD = ["S", "T", "Q", "Q", "S", "S", "D"];

function startOfWeek(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dow = new Date(y, m - 1, d).getDay(); // semana começa na segunda
  return addDaysISO(iso, dow === 0 ? -6 : 1 - dow);
}

function shiftMonth(iso: string, delta: number): string {
  const [y, m] = iso.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return toISODate(d);
}

function MonthCalendar({
  selected,
  today,
  countByDay,
  onSelect,
}: {
  selected: string;
  today: string;
  countByDay: Map<string, number>;
  onSelect: (d: string) => void;
}) {
  const month = selected.slice(0, 7);
  const first = `${month}-01`;
  const gridStart = startOfWeek(first);
  // 6 semanas cobrem qualquer mês; corta a última se ela for toda do mês seguinte.
  let days = Array.from({ length: 42 }, (_, i) => addDaysISO(gridStart, i));
  if (!days.slice(35).some((d) => d.startsWith(month))) days = days.slice(0, 35);

  return (
    <div className="month-cal">
      <div className="row-between" style={{ marginBottom: 6 }}>
        <button className="icon-btn" onClick={() => onSelect(shiftMonth(selected, -1))} aria-label="Mês anterior">
          <ChevronLeftIcon />
        </button>
        <span style={{ fontWeight: 700, color: "var(--pine-dark)" }}>{monthLabel(month)}</span>
        <button className="icon-btn" onClick={() => onSelect(shiftMonth(selected, 1))} aria-label="Próximo mês">
          <ChevronLeftIcon style={{ transform: "rotate(180deg)" }} />
        </button>
      </div>
      <div className="grid">
        {WD.map((w, i) => (
          <span key={i} className="wd">
            {w}
          </span>
        ))}
        {days.map((d) => (
          <button
            key={d}
            className={[
              d === selected ? "sel" : "",
              d === today ? "today" : "",
              d.startsWith(month) ? "" : "out",
              countByDay.get(d) ? "has" : "",
            ].join(" ")}
            onClick={() => onSelect(d)}
          >
            {Number(d.slice(8, 10))}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Agenda() {
  const today = todayISO();
  const [selected, setSelected] = useState(today);
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [pendingOpen, setPendingOpen] = useState(true);
  const data = useAgendaData();

  if (data.loading) return null;

  const active = data.appointments.filter((a) => a.status !== "Cancelado");
  const countByDay = new Map<string, number>();
  for (const a of active) countByDay.set(a.date, (countByDay.get(a.date) ?? 0) + 1);

  const dayList = data.appointments
    .filter((a) => a.date === selected)
    .sort((a, b) => a.time.localeCompare(b.time));

  const pending = data.appointments
    .filter((a) => a.date < today && a.status === "Agendado")
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

  const header = (
    <PageHeader
      title="Agenda"
      action={
        selected !== today ? (
          <button className="btn btn-sm btn-ghost" onClick={() => setSelected(today)}>
            Hoje
          </button>
        ) : undefined
      }
    />
  );

  const searchBox = (
    <div className="search-box">
      <SearchIcon />
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar atendimento por paciente..." />
    </div>
  );

  const fab = (
    <>
      <button className="fab" onClick={() => setShowForm(true)} aria-label="Novo atendimento">
        <PlusIcon />
      </button>
      {showForm && <AppointmentForm defaultDate={selected} onClose={() => setShowForm(false)} />}
    </>
  );

  if (query.trim()) {
    const q = normalizeSearch(query);
    const results = data.appointments
      .filter((a) => normalizeSearch(data.patientById.get(a.patientId)?.name ?? "").includes(q))
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
      .slice(0, 60);
    return (
      <div className="stack">
        {header}
        {searchBox}
        {results.length === 0 ? (
          <div className="empty">
            <SearchIcon />
            <p>Nenhum atendimento encontrado.</p>
          </div>
        ) : (
          results.map((a) => <AppointmentCard key={a.id} {...data.cardProps(a)} showDate />)
        )}
        {fab}
      </div>
    );
  }

  const dayTitle =
    selected === today ? "Hoje" : selected === addDaysISO(today, 1) ? "Amanhã" : weekdayLabel(selected);

  return (
    <div className="stack">
      {header}
      {searchBox}

      <MonthCalendar selected={selected} today={today} countByDay={countByDay} onSelect={setSelected} />

      <div className="day-group-header">
        <span className="day-title">
          {dayTitle}, {longDateLabel(selected)}
        </span>
        <span className="day-badge">
          {dayList.filter((a) => a.status !== "Cancelado").length} atendimento
          {dayList.filter((a) => a.status !== "Cancelado").length === 1 ? "" : "s"}
        </span>
      </div>

      {dayList.length === 0 ? (
        <div className="empty">
          <CalendarIcon />
          <p>Nenhum atendimento neste dia.</p>
          <button className="btn btn-sm btn-ghost" style={{ marginTop: 10 }} onClick={() => setShowForm(true)}>
            Agendar
          </button>
        </div>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {dayList.map((a) => (
            <AppointmentCard key={a.id} {...data.cardProps(a)} />
          ))}
        </div>
      )}

      {pending.length > 0 && (
        <div>
          <div className={`collapsible-header ${pendingOpen ? "open" : ""}`} onClick={() => setPendingOpen((v) => !v)}>
            <span className="section-title" style={{ margin: 0, color: "var(--red)" }}>
              Sem confirmação ({pending.length})
            </span>
            <ChevronDownIcon />
          </div>
          {pendingOpen && (
            <div className="stack" style={{ gap: 10, marginTop: 8 }}>
              <p style={{ fontSize: 12.5, color: "var(--ink-faint)" }}>
                Atendimentos que já passaram e ainda não foram marcados como realizados, falta ou cancelados.
              </p>
              {pending.map((a) => (
                <AppointmentCard key={a.id} {...data.cardProps(a)} showDate />
              ))}
            </div>
          )}
        </div>
      )}

      {fab}
    </div>
  );
}
