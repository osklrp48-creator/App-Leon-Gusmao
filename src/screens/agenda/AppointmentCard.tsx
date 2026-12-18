import { useState } from "react";
import { Sheet } from "../../components/Sheet";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import type { Appointment, Patient, Plan, Revenue, Service } from "../../db/types";
import { cloudRepo } from "../../lib/cloudRepo";
import { formatDateISOToBR, todayISO } from "../../lib/format";
import {
  completeAppointment,
  confirmationMessage,
  mapsLink,
  moneyInput,
  parseMoney,
  planLabel,
  reopenAppointment,
  wazeLink,
  whatsappLink,
} from "../../lib/logic";
import { useMoneyVisibility } from "../../lib/moneyVisibility";
import { CarIcon, CheckIcon, EditIcon, FileTextIcon, PhoneIcon, TrashIcon, XIcon } from "../../components/icons";
import { useToast } from "../../contexts/ToastContext";
import { AppointmentForm } from "./AppointmentForm";
import { ClinicalRecordForm } from "../patients/ClinicalRecordForm";
import { Link } from "react-router-dom";

export const STATUS_PILL: Record<string, string> = {
  Agendado: "pill-blue",
  Realizado: "pill-green",
  Faltou: "pill-amber",
  Cancelado: "pill-red",
};

interface Props {
  appointment: Appointment;
  patient?: Patient;
  service?: Service;
  plan?: Plan;
  revenue?: Revenue;
  hasRecord: boolean;
  showDate?: boolean;
  showPatientLink?: boolean;
}

export function AppointmentCard({ appointment: a, patient, service, plan, revenue, hasRecord, showDate, showPatientLink = true }: Props) {
  const { show } = useToast();
  const { fmt } = useMoneyVisibility();
  const [editing, setEditing] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [routeOpen, setRouteOpen] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);
  const [confirm, setConfirm] = useState<null | "missed" | "cancel" | "delete" | "reopen">(null);

  const setStatus = async (status: Appointment["status"], msg: string) => {
    await cloudRepo.appointments.update(a.id, { status, updatedAt: new Date().toISOString() });
    setConfirm(null);
    show(msg);
  };

  const remove = async (scope: "one" | "future") => {
    try {
      if (scope === "future" && a.seriesId) {
        const all = await cloudRepo.appointments.list();
        const targets = all.filter((x) => x.seriesId === a.seriesId && x.date >= a.date && x.status === "Agendado");
        for (const t of targets) await cloudRepo.appointments.remove(t.id);
        show(`${targets.length} atendimentos removidos`);
      } else {
        if (revenue && revenue.status === "Pendente") await cloudRepo.revenues.remove(revenue.id);
        await cloudRepo.appointments.remove(a.id);
        show("Atendimento removido");
      }
    } catch (err) {
      show(`Erro: ${(err as Error).message}`, "error");
    }
    setConfirm(null);
  };

  const reopen = async () => {
    const result = await reopenAppointment(a, revenue);
    setConfirm(null);
    if (result === "paid") show("Este atendimento já foi pago. Estorne o pagamento no Financeiro antes.", "error");
    else show("Atendimento voltou para agendado");
  };

  const isPast = a.date < todayISO();
  const address = patient?.address ?? "";

  return (
    <div className="card">
      <div className="row-between" style={{ alignItems: "flex-start" }}>
        <div style={{ minWidth: 0 }}>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <span className="mono" style={{ fontWeight: 700, color: "var(--wine)", fontSize: 13.5 }}>
              {a.time}
            </span>
            <span style={{ fontSize: 12, color: "var(--ink-faint)" }}>{a.durationMin} min</span>
            <span className={`pill ${STATUS_PILL[a.status]}`}>{a.status}</span>
          </div>
          {showPatientLink && patient ? (
            <Link to={`/pacientes/${patient.id}`} style={{ textDecoration: "none" }}>
              <p style={{ fontWeight: 600, fontSize: 15.5, marginTop: 5 }}>{patient.name}</p>
            </Link>
          ) : (
            <p style={{ fontWeight: 600, fontSize: 15.5, marginTop: 5 }}>{patient?.name ?? "Paciente removido"}</p>
          )}
          <p style={{ fontSize: 12.5, color: "var(--ink-faint)" }}>
            {service?.name ?? "Atendimento"}
            {showDate ? ` · ${formatDateISOToBR(a.date)}` : ""}
            {plan ? ` · ${planLabel(plan)}` : a.price > 0 ? ` · ${fmt(a.price)}` : ""}
          </p>
          {address && a.status === "Agendado" && (
            <p style={{ fontSize: 12.5, color: "var(--ink-soft)", marginTop: 3 }}>{address}</p>
          )}
          {a.notes && (
            <p style={{ fontSize: 12.5, color: "var(--ink-soft)", marginTop: 4, fontStyle: "italic" }}>{a.notes}</p>
          )}
        </div>
        <div className="row" style={{ gap: 0 }}>
          <button className="icon-btn" onClick={() => setEditing(true)} aria-label="Editar">
            <EditIcon />
          </button>
          <button className="icon-btn" style={{ color: "var(--red)" }} onClick={() => setConfirm("delete")} aria-label="Excluir">
            <TrashIcon />
          </button>
        </div>
      </div>

      <div className="row" style={{ flexWrap: "wrap", marginTop: 12, gap: 8 }}>
        {a.status === "Agendado" && (
          <>
            <button className="btn btn-sm btn-primary" onClick={() => setCompleting(true)}>
              <CheckIcon width={14} height={14} /> Realizado
            </button>
            {patient?.phone && !isPast && (
              <a
                className="btn btn-sm btn-outline"
                href={whatsappLink(patient.phone, confirmationMessage(patient, a))}
                target="_blank"
                rel="noreferrer"
                style={{ textDecoration: "none" }}
              >
                <PhoneIcon width={14} height={14} /> Confirmar
              </a>
            )}
            {address && (
              <button className="btn btn-sm btn-outline" onClick={() => setRouteOpen(true)}>
                <CarIcon width={14} height={14} /> Rota
              </button>
            )}
            <button className="btn btn-sm btn-outline" onClick={() => setConfirm("missed")}>
              Faltou
            </button>
            <button className="btn btn-sm btn-outline" onClick={() => setConfirm("cancel")}>
              <XIcon width={14} height={14} /> Cancelar
            </button>
          </>
        )}

        {a.status === "Realizado" && (
          <>
            <button className={`btn btn-sm ${hasRecord ? "btn-outline" : "btn-accent"}`} onClick={() => setRecordOpen(true)}>
              <FileTextIcon width={14} height={14} /> {hasRecord ? "Evolução registrada" : "Registrar evolução"}
            </button>
            {revenue && (
              <span className={`pill ${revenue.status === "Pago" ? "pill-green" : "pill-amber"}`} style={{ alignSelf: "center" }}>
                {revenue.status === "Pago" ? "Pago" : `A receber ${fmt(revenue.value)}`}
              </span>
            )}
          </>
        )}

        {a.status !== "Agendado" && (
          <button className="link-btn" onClick={() => setConfirm("reopen")}>
            Voltar para agendado
          </button>
        )}
      </div>

      {editing && <AppointmentForm appointment={a} onClose={() => setEditing(false)} />}
      {completing && (
        <CompleteSheet
          appointment={a}
          plan={plan}
          serviceName={service?.name ?? ""}
          onClose={() => setCompleting(false)}
          onDone={() => {
            setCompleting(false);
            setRecordOpen(true);
          }}
        />
      )}
      {recordOpen && patient && (
        <ClinicalRecordForm patientId={patient.id} appointmentId={a.id} date={a.date} onClose={() => setRecordOpen(false)} />
      )}
      {routeOpen && (
        <Sheet title="Abrir rota" onClose={() => setRouteOpen(false)}>
          <div className="stack" style={{ gap: 8 }}>
            <p style={{ fontSize: 14, color: "var(--ink-soft)" }}>{address}</p>
            {patient?.addressNotes && <p style={{ fontSize: 13, color: "var(--ink-faint)" }}>{patient.addressNotes}</p>}
            <a className="btn btn-outline btn-block" href={mapsLink(address)} target="_blank" rel="noreferrer">
              Apple Mapas
            </a>
            <a className="btn btn-outline btn-block" href={wazeLink(address)} target="_blank" rel="noreferrer">
              Waze
            </a>
            <a
              className="btn btn-outline btn-block"
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
              target="_blank"
              rel="noreferrer"
            >
              Google Maps
            </a>
          </div>
        </Sheet>
      )}

      {confirm === "missed" && (
        <ConfirmDialog
          title="Paciente faltou"
          message={plan?.kind === "Pacote" ? "A sessão não será descontada do pacote." : "Nenhuma cobrança será gerada para este atendimento."}
          confirmLabel="Marcar falta"
          onConfirm={() => setStatus("Faltou", "Falta registrada")}
          onCancel={() => setConfirm(null)}
        />
      )}
      {confirm === "cancel" && (
        <ConfirmDialog
          title="Cancelar atendimento"
          message="O horário fica marcado como cancelado no histórico."
          confirmLabel="Cancelar atendimento"
          danger
          onConfirm={() => setStatus("Cancelado", "Atendimento cancelado")}
          onCancel={() => setConfirm(null)}
        />
      )}
      {confirm === "reopen" && (
        <ConfirmDialog
          title="Voltar para agendado"
          message="Se houver uma cobrança pendente deste atendimento, ela será removida."
          confirmLabel="Voltar"
          onConfirm={reopen}
          onCancel={() => setConfirm(null)}
        />
      )}
      {confirm === "delete" &&
        (a.seriesId && a.status === "Agendado" ? (
          <div className="center-overlay" onClick={() => setConfirm(null)}>
            <div className="center-card stack" onClick={(e) => e.stopPropagation()}>
              <h3 style={{ fontSize: 18 }}>Excluir atendimento</h3>
              <p style={{ color: "var(--ink-soft)", fontSize: 14 }}>Este atendimento faz parte de uma série semanal.</p>
              <button className="btn btn-danger btn-block" onClick={() => remove("one")}>
                Excluir só este
              </button>
              <button className="btn btn-danger btn-block" onClick={() => remove("future")}>
                Excluir este e os próximos
              </button>
              <button className="btn btn-outline btn-block" onClick={() => setConfirm(null)}>
                Voltar
              </button>
            </div>
          </div>
        ) : (
          <ConfirmDialog
            title="Excluir atendimento"
            message="O registro sai da agenda. Uma cobrança pendente deste atendimento também é removida; pagamentos já recebidos continuam no Financeiro."
            confirmLabel="Excluir"
            danger
            onConfirm={() => remove("one")}
            onCancel={() => setConfirm(null)}
          />
        ))}
    </div>
  );
}

function CompleteSheet({
  appointment,
  plan,
  serviceName,
  onClose,
  onDone,
}: {
  appointment: Appointment;
  plan?: Plan;
  serviceName: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const { show } = useToast();
  const [price, setPrice] = useState(moneyInput(appointment.price));
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = plan ? 0 : parseMoney(price);
    if (!plan && (Number.isNaN(value) || value < 0)) return;
    setSaving(true);
    try {
      await completeAppointment(appointment, value, serviceName);
      show(plan ? "Sessão registrada no plano" : value > 0 ? "Realizado · cobrança lançada no Financeiro" : "Atendimento realizado");
      onDone();
    } catch (err) {
      show(`Erro: ${(err as Error).message}`, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet title="Atendimento realizado" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        {plan ? (
          <p style={{ fontSize: 14, color: "var(--ink-soft)" }}>
            Esta sessão faz parte de <strong>{planLabel(plan)}</strong>. Nenhuma cobrança nova será gerada.
          </p>
        ) : (
          <div className="field">
            <label>Valor da sessão (R$)</label>
            <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="0,00" autoFocus />
            <p className="hint">Uma cobrança pendente é lançada no Financeiro. Deixe 0 se for cortesia.</p>
          </div>
        )}
        <button className="btn btn-primary btn-block" type="submit" disabled={saving}>
          {saving ? "Salvando..." : "Confirmar e registrar evolução"}
        </button>
      </form>
    </Sheet>
  );
}
