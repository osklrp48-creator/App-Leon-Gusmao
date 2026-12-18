import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangleIcon, CalendarIcon, EyeIcon, EyeOffIcon, PlusIcon } from "../components/icons";
import { addDaysISO, currentMonthISO, greeting, longDateLabel, todayISO, weekdayLabel } from "../lib/format";
import { missingMonthlyCharges, planLabel, planUsage } from "../lib/logic";
import { useExpenses } from "../lib/entityHooks";
import { useMoneyVisibility } from "../lib/moneyVisibility";
import { useProfile } from "../lib/useProfile";
import { AppointmentCard } from "./agenda/AppointmentCard";
import { AppointmentForm } from "./agenda/AppointmentForm";
import { useAgendaData } from "./agenda/useAgendaData";

export function Dashboard() {
  const data = useAgendaData();
  const { data: expenses, loading: le } = useExpenses();
  const { hidden, toggle, fmt } = useMoneyVisibility();
  const { profile, loading: lprof } = useProfile();
  const [showForm, setShowForm] = useState(false);

  if (data.loading || le || lprof) return null;

  const today = todayISO();
  const tomorrow = addDaysISO(today, 1);
  const month = currentMonthISO();

  const todayList = data.appointments
    .filter((a) => a.date === today && a.status !== "Cancelado")
    .sort((a, b) => a.time.localeCompare(b.time));
  const tomorrowCount = data.appointments.filter((a) => a.date === tomorrow && a.status === "Agendado").length;

  const received = data.revenues
    .filter((r) => r.status === "Pago" && (r.paidAt ?? r.date).startsWith(month))
    .reduce((s, r) => s + r.value, 0);
  const toReceive = data.revenues.filter((r) => r.status === "Pendente").reduce((s, r) => s + r.value, 0);
  const spent = expenses.filter((e) => e.date.startsWith(month)).reduce((s, e) => s + e.value, 0);
  const doneThisMonth = data.appointments.filter((a) => a.status === "Realizado" && a.date.startsWith(month)).length;

  const goal = profile.monthlyGoal || 0;
  const pct = goal > 0 ? Math.min(100, Math.round((received / goal) * 100)) : 0;

  // Alertas
  const unconfirmed = data.appointments.filter((a) => a.date < today && a.status === "Agendado").length;
  const overdue = data.revenues.filter((r) => r.status === "Pendente" && r.date < today).length;
  const missingCharges = missingMonthlyCharges(data.plans, data.revenues, month).length;
  const endingPlans = data.plans.filter(
    (p) => p.kind === "Pacote" && p.status === "Ativo" && planUsage(p, data.appointments).remaining <= 2
  );
  const withoutEvolution = data.appointments.filter(
    (a) => a.status === "Realizado" && a.date >= addDaysISO(today, -14) && !data.cardProps(a).hasRecord
  ).length;
  const noConsent = data.patients.filter((p) => p.active && !p.consentAt).length;

  const alerts: { text: string; to: string }[] = [];
  if (unconfirmed) alerts.push({ text: `${unconfirmed} atendimento${unconfirmed > 1 ? "s" : ""} passado${unconfirmed > 1 ? "s" : ""} sem confirmação`, to: "/agenda" });
  if (withoutEvolution) alerts.push({ text: `${withoutEvolution} sessão${withoutEvolution > 1 ? "ões" : ""} recente${withoutEvolution > 1 ? "s" : ""} sem evolução no prontuário`, to: "/agenda" });
  if (overdue) alerts.push({ text: `${overdue} cobrança${overdue > 1 ? "s" : ""} vencida${overdue > 1 ? "s" : ""}`, to: "/financeiro" });
  if (missingCharges) alerts.push({ text: `${missingCharges} mensalidade${missingCharges > 1 ? "s" : ""} do mês para lançar`, to: "/financeiro" });
  for (const p of endingPlans) {
    const name = data.patientById.get(p.patientId)?.name ?? "Paciente";
    const left = planUsage(p, data.appointments).remaining;
    alerts.push({ text: `${name}: ${planLabel(p)} com ${left} sessão${left === 1 ? "" : "ões"} restante${left === 1 ? "" : "s"}`, to: `/pacientes/${p.patientId}` });
  }
  if (noConsent) alerts.push({ text: `${noConsent} paciente${noConsent > 1 ? "s" : ""} sem consentimento LGPD registrado`, to: "/pacientes" });

  return (
    <div className="stack">
      <header className="app-header">
        <div className="row-between">
          <div className="brand-header">
            <img src="/brand/logo-fundo-escuro-simbolo.png" alt="" style={{ height: 40 }} />
            <div>
              <h1 style={{ fontSize: 22 }}>{greeting()}, Léon</h1>
              <p style={{ fontSize: 12.5, color: "var(--aqua)" }}>
                {weekdayLabel(today)}, {longDateLabel(today)}
              </p>
            </div>
          </div>
          <button className="icon-btn" onClick={toggle} aria-label={hidden ? "Mostrar valores" : "Ocultar valores"}>
            {hidden ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        </div>
      </header>

      <div className="goal-card">
        <div
          className="goal-ring"
          style={{ background: `conic-gradient(var(--aqua) 0 ${goal > 0 ? pct : 0}%, var(--surface-2) ${goal > 0 ? pct : 0}% 100%)` }}
        >
          <div>
            {goal > 0 ? (hidden ? "••" : `${pct}%`) : doneThisMonth}
            <small>{goal > 0 ? "da meta" : doneThisMonth === 1 ? "sessão" : "sessões"}</small>
          </div>
        </div>
        <div style={{ minWidth: 0 }}>
          <p className="k">Recebido no mês</p>
          <p className="v">{fmt(received)}</p>
          <p className="k">A receber</p>
          <p className="v" style={{ fontSize: 16, marginBottom: 0 }}>
            {fmt(toReceive)}
          </p>
          {goal === 0 && (
            <Link to="/perfil" className="link-btn" style={{ display: "inline-block", marginTop: 6, textDecoration: "none" }}>
              Definir meta mensal
            </Link>
          )}
        </div>
      </div>

      <div className="mini-stats">
        <div>
          <span>Despesas no mês</span>
          <b>{fmt(spent)}</b>
        </div>
        <div>
          <span>{goal > 0 ? "Sessões no mês" : "Atendimentos hoje"}</span>
          <b>{goal > 0 ? doneThisMonth : todayList.length}</b>
        </div>
      </div>

      {alerts.length > 0 && (
        <div className="card" style={{ padding: "6px 14px" }}>
          {alerts.map((a, i) => (
            <Link key={i} to={a.to} className="list-item" style={{ padding: "10px 0", textDecoration: "none" }}>
              <div className="row" style={{ gap: 10 }}>
                <AlertTriangleIcon width={16} height={16} style={{ color: "var(--amber)", flexShrink: 0 }} />
                <span style={{ fontSize: 13.5 }}>{a.text}</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <div className="day-group-header">
        <span className="day-title">Hoje</span>
        <span className="day-badge">
          {todayList.length} atendimento{todayList.length === 1 ? "" : "s"}
        </span>
      </div>
      {todayList.length === 0 ? (
        <div className="empty">
          <CalendarIcon />
          <p>Nenhum atendimento hoje.</p>
          {tomorrowCount > 0 && <p style={{ fontSize: 13, marginTop: 4 }}>Amanhã: {tomorrowCount} agendado{tomorrowCount > 1 ? "s" : ""}.</p>}
        </div>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {todayList.map((a) => (
            <AppointmentCard key={a.id} {...data.cardProps(a)} />
          ))}
          {tomorrowCount > 0 && (
            <Link to="/agenda" style={{ fontSize: 13, color: "var(--wine)", fontWeight: 600, textAlign: "center" }}>
              Amanhã: {tomorrowCount} agendado{tomorrowCount > 1 ? "s" : ""} →
            </Link>
          )}
        </div>
      )}

      <button className="fab" onClick={() => setShowForm(true)} aria-label="Novo atendimento">
        <PlusIcon />
      </button>
      {showForm && <AppointmentForm onClose={() => setShowForm(false)} />}
    </div>
  );
}
