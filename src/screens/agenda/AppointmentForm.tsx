import { useState } from "react";
import { Sheet } from "../../components/Sheet";
import { uid } from "../../db/db";
import type { Appointment } from "../../db/types";
import { TIME_SLOTS } from "../../db/types";
import { cloudRepo } from "../../lib/cloudRepo";
import { useAppointments, usePatients, usePlans, useServices } from "../../lib/entityHooks";
import { formatDateISOToBR, todayISO } from "../../lib/format";
import { moneyInput, parseMoney, planLabel, planUsage, seriesDates } from "../../lib/logic";
import { useToast } from "../../contexts/ToastContext";

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

interface Props {
  appointment?: Appointment;
  defaultDate?: string;
  defaultPatientId?: string;
  onClose: () => void;
}

export function AppointmentForm({ appointment, defaultDate, defaultPatientId, onClose }: Props) {
  const { show } = useToast();
  const { data: patientsRaw, loading: lp } = usePatients();
  const { data: services, loading: ls } = useServices();
  const { data: plans, loading: lpl } = usePlans();
  const { data: appointments, loading: la } = useAppointments();

  const initialDate = appointment?.date ?? defaultDate ?? todayISO();
  const [patientId, setPatientId] = useState(appointment?.patientId ?? defaultPatientId ?? "");
  const [serviceId, setServiceId] = useState(appointment?.serviceId ?? "");
  const [planId, setPlanId] = useState(appointment?.planId ?? "");
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState(appointment?.time ?? "08:00");
  const [duration, setDuration] = useState(String(appointment?.durationMin ?? 60));
  const [price, setPrice] = useState(moneyInput(appointment?.price ?? 0));
  const [notes, setNotes] = useState(appointment?.notes ?? "");
  const [repeat, setRepeat] = useState(false);
  const [weekdays, setWeekdays] = useState<number[]>(() => {
    const [y, m, d] = initialDate.split("-").map(Number);
    return [new Date(y, m - 1, d).getDay()];
  });
  const [weeks, setWeeks] = useState("8");
  const [saving, setSaving] = useState(false);

  if (lp || ls || lpl || la) return null;

  const patients = patientsRaw.filter((p) => p.active || p.id === patientId).sort((a, b) => a.name.localeCompare(b.name));
  const patientPlans = plans.filter((p) => p.patientId === patientId && (p.status === "Ativo" || p.id === planId));
  const timeOptions = TIME_SLOTS.includes(time) ? TIME_SLOTS : [time, ...TIME_SLOTS];

  const onService = (id: string) => {
    setServiceId(id);
    const s = services.find((x) => x.id === id);
    if (s) {
      setDuration(String(s.durationMin));
      if (s.price > 0) setPrice(moneyInput(s.price));
    }
  };

  const onPatient = (id: string) => {
    setPatientId(id);
    const active = plans.find((p) => p.patientId === id && p.status === "Ativo");
    setPlanId(active?.id ?? "");
    if (active?.serviceId) onService(active.serviceId);
  };

  const toggleWeekday = (d: number) =>
    setWeekdays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));

  const preview = repeat ? seriesDates(date, { weekdays, weeks: Number(weeks) || 1 }) : [date];

  // Conflitos de horário (mesmo dia e hora) para avisar antes de salvar.
  const conflicts = preview.filter((d) =>
    appointments.some(
      (a) => a.id !== appointment?.id && a.date === d && a.time === time && a.status === "Agendado"
    )
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId || !date || !time) return;
    const priceValue = planId ? 0 : parseMoney(price) || 0;
    const durationMin = Math.max(5, Number(duration) || 60);
    setSaving(true);
    try {
      const now = new Date().toISOString();
      if (appointment) {
        const moved = appointment.date !== date || appointment.time !== time;
        await cloudRepo.appointments.update(appointment.id, {
          patientId,
          serviceId: serviceId || null,
          planId: planId || null,
          date,
          time,
          durationMin,
          price: priceValue,
          notes,
          updatedAt: now,
          ...(moved ? { notified60: false, notified30: false } : {}),
        });
        show("Atendimento atualizado");
      } else {
        const seriesId = preview.length > 1 ? uid() : null;
        const records: Appointment[] = preview.map((d) => ({
          id: uid(),
          patientId,
          serviceId: serviceId || null,
          planId: planId || null,
          seriesId,
          date: d,
          time,
          durationMin,
          status: "Agendado",
          price: priceValue,
          notes,
          revenueId: null,
          notified60: false,
          notified30: false,
          createdAt: now,
          updatedAt: now,
        }));
        await cloudRepo.appointments.addMany(records);
        show(records.length > 1 ? `${records.length} atendimentos agendados` : "Atendimento agendado");
      }
      onClose();
    } catch (err) {
      show(`Não foi possível salvar: ${(err as Error).message}`, "error");
    } finally {
      setSaving(false);
    }
  };

  const selectedPlan = plans.find((p) => p.id === planId);
  const usage = selectedPlan ? planUsage(selectedPlan, appointments) : null;

  return (
    <Sheet title={appointment ? "Editar atendimento" : "Novo atendimento"} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="field">
          <label>Paciente *</label>
          <select value={patientId} onChange={(e) => onPatient(e.target.value)} required>
            <option value="">Selecione...</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          {patients.length === 0 && <p className="hint">Cadastre um paciente primeiro, na aba Pacientes.</p>}
        </div>

        <div className="field">
          <label>Serviço</label>
          <select value={serviceId} onChange={(e) => onService(e.target.value)}>
            <option value="">Selecione...</option>
            {services
              .slice()
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </div>

        {patientPlans.length > 0 && (
          <div className="field">
            <label>Cobrança</label>
            <select value={planId} onChange={(e) => setPlanId(e.target.value)}>
              <option value="">Sessão avulsa</option>
              {patientPlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {planLabel(p)}
                </option>
              ))}
            </select>
            {selectedPlan?.kind === "Pacote" && usage && (
              <p className="hint">
                {usage.used} de {selectedPlan.totalSessions} sessões usadas · {usage.scheduled} já agendadas
              </p>
            )}
          </div>
        )}

        <div className="grid-2">
          <div className="field">
            <label>Data *</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="field">
            <label>Horário *</label>
            <select value={time} onChange={(e) => setTime(e.target.value)} required>
              {timeOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid-2">
          <div className="field">
            <label>Duração (min)</label>
            <input value={duration} onChange={(e) => setDuration(e.target.value.replace(/\D/g, ""))} inputMode="numeric" />
          </div>
          {!planId && (
            <div className="field">
              <label>Valor (R$)</label>
              <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="0,00" />
            </div>
          )}
        </div>

        {!appointment && (
          <div className="card" style={{ padding: 12, background: "var(--white)" }}>
            <label className="check-row">
              <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} />
              <span>
                <strong>Repetir toda semana</strong>
                <br />
                Para pacientes com horário fixo (ex.: terça e quinta às 8h).
              </span>
            </label>
            {repeat && (
              <div className="stack" style={{ marginTop: 12, gap: 10 }}>
                <div className="chip-row">
                  {WEEKDAYS.map((w, i) => (
                    <button
                      type="button"
                      key={w}
                      className={`chip ${weekdays.includes(i) ? "active" : ""}`}
                      onClick={() => toggleWeekday(i)}
                    >
                      {w}
                    </button>
                  ))}
                </div>
                <div className="field">
                  <label>Por quantas semanas</label>
                  <input value={weeks} onChange={(e) => setWeeks(e.target.value.replace(/\D/g, "").slice(0, 2))} inputMode="numeric" />
                </div>
                <p className="hint">
                  Serão criados {preview.length} atendimento{preview.length === 1 ? "" : "s"}
                  {preview.length > 0 && `, de ${formatDateISOToBR(preview[0])} a ${formatDateISOToBR(preview[preview.length - 1])}`}.
                </p>
              </div>
            )}
          </div>
        )}

        <div className="field">
          <label>Observações</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Ex.: levar maca, interfone 302" />
        </div>

        {conflicts.length > 0 && (
          <p style={{ color: "var(--amber)", fontSize: 13 }}>
            Atenção: já existe atendimento às {time} em {conflicts.map(formatDateISOToBR).join(", ")}.
          </p>
        )}

        <button className="btn btn-primary btn-block" type="submit" disabled={saving || (repeat && preview.length === 0)}>
          {saving ? "Salvando..." : appointment ? "Salvar alterações" : "Agendar"}
        </button>
      </form>
    </Sheet>
  );
}
