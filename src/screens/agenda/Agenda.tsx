import { useState } from "react";
import { PageHeader } from "../../components/PageHeader";
import { CalendarIcon, ChevronDownIcon, ChevronLeftIcon, PlusIcon, SearchIcon } from "../../components/icons";
import { addDaysISO, formatDateISOToBR, longDateLabel, todayISO, weekdayLabel } from "../../lib/format";
import { normalizeSearch } from "../../lib/search";
import { AppointmentCard } from "./AppointmentCard";
import { AppointmentForm } from "./AppointmentForm";
import { useAgendaData } from "./useAgendaData";

const WD = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function startOfWeek(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dow = new Date(y, m - 1, d).getDay(); // semana começa na segunda
  return addDaysISO(iso, dow === 0 ? -6 : 1 - dow);
}

export function Agenda() {
  const today = todayISO();
  const [selected, setSelected] = useState(today);
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [pendingOpen, setPendingOpen] = useState(true);
  const data = useAgendaData();

  if (data.loading) return null;

  const weekStart = startOfWeek(selected);
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(weekStart, i));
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

      <div className="row-between">
        <button className="icon-btn" onClick={() => setSelected(addDaysISO(selected, -7))} aria-label="Semana anterior">
          <ChevronLeftIcon />
        </button>
        <span style={{ fontWeight: 600, fontSize: 13.5, color: "var(--ink-soft)" }}>
          {formatDateISOToBR(days[0]).slice(0, 5)} a {formatDateISOToBR(days[6])}
        </span>
        <button className="icon-btn" onClick={() => setSelected(addDaysISO(selected, 7))} aria-label="Próxima semana">
          <ChevronLeftIcon style={{ transform: "rotate(180deg)" }} />
        </button>
      </div>

      <div className="week-strip">
        {days.map((d, i) => (
          <button
            key={d}
            className={`${d === selected ? "selected" : ""} ${d === today ? "today" : ""}`}
            onClick={() => setSelected(d)}
          >
            <span className="wd">{WD[(i + 1) % 7]}</span>
            <span className="dn">{d.slice(8, 10)}</span>
            <span className={`dot ${countByDay.get(d) ? "" : "none"}`} />
          </button>
        ))}
      </div>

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
