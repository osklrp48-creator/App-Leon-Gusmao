import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { PageHeader } from "../../components/PageHeader";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { CarIcon, EditIcon, FileTextIcon, PhoneIcon, PlusIcon, TrashIcon } from "../../components/icons";
import type { ClinicalKind, ClinicalRecord, Plan } from "../../db/types";
import { cloudRepo } from "../../lib/cloudRepo";
import { recordSummary, CLINICAL_FIELDS } from "../../lib/clinicalFields";
import { formatDateISOToBR, todayISO } from "../../lib/format";
import { ageFrom, mapsLink, planLabel, planUsage, whatsappLink } from "../../lib/logic";
import { useMoneyVisibility } from "../../lib/moneyVisibility";
import { buildPatientRecordPdf, shareOrDownloadPdf, slug } from "../../lib/pdf";
import { useProfile } from "../../lib/useProfile";
import { useToast } from "../../contexts/ToastContext";
import { AppointmentCard } from "../agenda/AppointmentCard";
import { AppointmentForm } from "../agenda/AppointmentForm";
import { useAgendaData } from "../agenda/useAgendaData";
import { RevenueForm } from "../finance/RevenueForm";
import { RevenueItem } from "../finance/RevenueItem";
import { ClinicalRecordForm } from "./ClinicalRecordForm";
import { PatientForm } from "./PatientForm";
import { PlanForm } from "./PlanForm";

type Tab = "prontuario" | "agenda" | "financeiro";

export function PatientDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { show } = useToast();
  const { fmt } = useMoneyVisibility();
  const { profile } = useProfile();
  const data = useAgendaData();
  const [tab, setTab] = useState<Tab>("prontuario");
  const [editing, setEditing] = useState(false);
  const [newRecord, setNewRecord] = useState<ClinicalKind | null>(null);
  const [editingRecord, setEditingRecord] = useState<ClinicalRecord | undefined>();
  const [openRecord, setOpenRecord] = useState<string | null>(null);
  const [newAppointment, setNewAppointment] = useState(false);
  const [planForm, setPlanForm] = useState<Plan | "new" | null>(null);
  const [newRevenue, setNewRevenue] = useState(false);
  const [confirm, setConfirm] = useState<null | "delete" | "deactivate" | { record: ClinicalRecord } | { closePlan: Plan }>(null);
  const [deleteText, setDeleteText] = useState("");

  if (data.loading) return null;
  const patient = data.patientById.get(id);
  if (!patient) {
    return (
      <div className="stack">
        <PageHeader title="Paciente" back />
        <div className="empty">
          <p>Paciente não encontrado.</p>
        </div>
      </div>
    );
  }

  const records = data.records.filter((r) => r.patientId === id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const appointments = data.appointments.filter((a) => a.patientId === id);
  const plans = data.plans.filter((p) => p.patientId === id).sort((a, b) => b.startDate.localeCompare(a.startDate));
  const revenues = data.revenues.filter((r) => r.patientId === id).sort((a, b) => b.date.localeCompare(a.date));
  const today = todayISO();
  const upcoming = appointments.filter((a) => a.date >= today && a.status === "Agendado").sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const past = appointments.filter((a) => !(a.date >= today && a.status === "Agendado")).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const pendingTotal = revenues.filter((r) => r.status === "Pendente").reduce((s, r) => s + r.value, 0);
  const age = ageFrom(patient.birthDate);

  const exportPdf = async () => {
    const blob = await buildPatientRecordPdf({ patient, records, appointments, plans, services: data.services, profile });
    await shareOrDownloadPdf(blob, `prontuario-${slug(patient.name)}.pdf`);
  };

  const deletePatient = async () => {
    try {
      // Revenues ficam com patient_id nulo pela FK; removemos para não sobrar dado pessoal.
      for (const r of revenues) await cloudRepo.revenues.remove(r.id);
      await cloudRepo.patients.remove(patient.id); // prontuário, agenda e planos saem em cascata
      show("Paciente e todos os dados dele foram apagados");
      navigate("/pacientes", { replace: true });
    } catch (err) {
      show(`Erro: ${(err as Error).message}`, "error");
    }
  };

  const toggleActive = async () => {
    await cloudRepo.patients.update(patient.id, { active: !patient.active });
    setConfirm(null);
    show(patient.active ? "Paciente arquivado" : "Paciente reativado");
  };

  return (
    <div className="stack">
      <PageHeader
        title={patient.name.split(" ")[0]}
        back
        action={
          <button className="icon-btn" onClick={() => setEditing(true)} aria-label="Editar paciente">
            <EditIcon />
          </button>
        }
      />

      <div className="card">
        <h2 style={{ fontSize: 20 }}>{patient.name}</h2>
        <p style={{ fontSize: 13, color: "var(--ink-faint)", marginTop: 2 }}>
          {patient.profile}
          {age !== null ? ` · ${age} anos` : ""}
          {!patient.active ? " · arquivado" : ""}
        </p>
        {patient.address && (
          <p style={{ fontSize: 13.5, marginTop: 8 }}>
            {patient.address}
            {patient.addressNotes && <span style={{ color: "var(--ink-faint)" }}> · {patient.addressNotes}</span>}
          </p>
        )}
        {patient.responsibleName && (
          <p style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 6 }}>
            Responsável: {patient.responsibleName} {patient.responsiblePhone}
          </p>
        )}
        {patient.notes && <p style={{ fontSize: 13, color: "var(--ink-soft)", marginTop: 6, fontStyle: "italic" }}>{patient.notes}</p>}
        {!patient.consentAt && (
          <p style={{ fontSize: 12.5, color: "var(--amber)", marginTop: 8 }}>
            Consentimento LGPD não registrado. Edite o cadastro após a autorização do paciente.
          </p>
        )}
        <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: "wrap" }}>
          {patient.phone && (
            <a className="btn btn-sm btn-outline" href={whatsappLink(patient.phone, `Olá, ${patient.name.split(" ")[0]}! `)} target="_blank" rel="noreferrer">
              <PhoneIcon width={14} height={14} /> WhatsApp
            </a>
          )}
          {patient.phone && (
            <a className="btn btn-sm btn-outline" href={`tel:${patient.phone.replace(/\D/g, "")}`}>
              Ligar
            </a>
          )}
          {patient.address && (
            <a className="btn btn-sm btn-outline" href={mapsLink(patient.address)} target="_blank" rel="noreferrer">
              <CarIcon width={14} height={14} /> Mapa
            </a>
          )}
          <button className="btn btn-sm btn-primary" onClick={() => setNewAppointment(true)}>
            <PlusIcon width={14} height={14} /> Agendar
          </button>
        </div>
      </div>

      <div className="tabs">
        <button className={tab === "prontuario" ? "active" : ""} onClick={() => setTab("prontuario")}>
          Prontuário
        </button>
        <button className={tab === "agenda" ? "active" : ""} onClick={() => setTab("agenda")}>
          Atendimentos
        </button>
        <button className={tab === "financeiro" ? "active" : ""} onClick={() => setTab("financeiro")}>
          Financeiro
        </button>
      </div>

      {tab === "prontuario" && (
        <>
          <div className="grid-2">
            <button className="btn btn-outline" onClick={() => setNewRecord("Avaliação")}>
              <PlusIcon width={16} height={16} /> Avaliação
            </button>
            <button className="btn btn-primary" onClick={() => setNewRecord("Evolução")}>
              <PlusIcon width={16} height={16} /> Evolução
            </button>
          </div>
          {records.length === 0 ? (
            <div className="empty">
              <FileTextIcon />
              <p>Nenhum registro ainda. Comece pela avaliação.</p>
            </div>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {records.map((r) => {
                const open = openRecord === r.id;
                return (
                  <div key={r.id} className="card" onClick={() => setOpenRecord(open ? null : r.id)} style={{ cursor: "pointer" }}>
                    <div className="row-between">
                      <div className="row" style={{ gap: 8 }}>
                        <span className={`pill ${r.kind === "Avaliação" ? "pill-wine" : "pill-neutral"}`}>{r.kind}</span>
                        <span className="mono" style={{ fontSize: 13, fontWeight: 700 }}>
                          {formatDateISOToBR(r.date)}
                        </span>
                      </div>
                      {r.pain !== null && <span style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>Dor {r.pain}/10</span>}
                    </div>
                    {!open && <p style={{ fontSize: 13.5, color: "var(--ink-soft)", marginTop: 6 }}>{recordSummary(r.kind, r.data)}</p>}
                    {open && (
                      <div onClick={(e) => e.stopPropagation()}>
                        {CLINICAL_FIELDS[r.kind].map((f) =>
                          r.data[f.key] ? (
                            <div className="record-field" key={f.key}>
                              <div className="k">{f.label}</div>
                              <div className="v">{r.data[f.key]}</div>
                            </div>
                          ) : null
                        )}
                        <div className="row" style={{ gap: 8, marginTop: 12 }}>
                          <button className="btn btn-sm btn-outline" onClick={() => setEditingRecord(r)}>
                            <EditIcon width={14} height={14} /> Editar
                          </button>
                          <button className="btn btn-sm btn-danger" onClick={() => setConfirm({ record: r })}>
                            <TrashIcon width={14} height={14} /> Excluir
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === "agenda" && (
        <>
          <p className="section-title">Próximos ({upcoming.length})</p>
          {upcoming.length === 0 && <p style={{ fontSize: 13, color: "var(--ink-faint)" }}>Nenhum atendimento agendado.</p>}
          {upcoming.map((a) => (
            <AppointmentCard key={a.id} {...data.cardProps(a)} showDate showPatientLink={false} />
          ))}
          <p className="section-title">Histórico ({past.length})</p>
          {past.length === 0 && <p style={{ fontSize: 13, color: "var(--ink-faint)" }}>Sem histórico ainda.</p>}
          {past.slice(0, 30).map((a) => (
            <AppointmentCard key={a.id} {...data.cardProps(a)} showDate showPatientLink={false} />
          ))}
        </>
      )}

      {tab === "financeiro" && (
        <>
          <div className="row-between">
            <p className="section-title">Pacotes e mensalidades</p>
            <button className="btn btn-sm btn-ghost" onClick={() => setPlanForm("new")}>
              <PlusIcon width={14} height={14} /> Novo
            </button>
          </div>
          {plans.length === 0 && (
            <p style={{ fontSize: 13, color: "var(--ink-faint)" }}>Sem pacote ou mensalidade. As sessões são cobradas avulsas.</p>
          )}
          {plans.map((p) => {
            const u = planUsage(p, data.appointments);
            return (
              <div key={p.id} className="card">
                <div className="row-between" style={{ alignItems: "flex-start" }}>
                  <div>
                    <p style={{ fontWeight: 600 }}>{planLabel(p)}</p>
                    <p style={{ fontSize: 12.5, color: "var(--ink-faint)" }}>
                      {p.kind} · {fmt(p.price)}
                      {p.kind === "Mensalidade" ? "/mês" : ""} · desde {formatDateISOToBR(p.startDate)}
                    </p>
                  </div>
                  <span className={`pill ${p.status === "Ativo" ? "pill-green" : "pill-neutral"}`}>{p.status}</span>
                </div>
                {p.kind === "Pacote" && (
                  <div style={{ marginTop: 10 }}>
                    <div className="progress">
                      <div style={{ width: `${Math.min(100, (u.used / Math.max(1, p.totalSessions)) * 100)}%` }} />
                    </div>
                    <p style={{ fontSize: 12.5, color: u.remaining <= 1 && p.status === "Ativo" ? "var(--red)" : "var(--ink-soft)", marginTop: 6 }}>
                      {u.used} de {p.totalSessions} sessões realizadas · {u.remaining} restante{u.remaining === 1 ? "" : "s"}
                      {u.scheduled ? ` · ${u.scheduled} agendada${u.scheduled === 1 ? "" : "s"}` : ""}
                    </p>
                  </div>
                )}
                <div className="row" style={{ gap: 8, marginTop: 10 }}>
                  <button className="btn btn-sm btn-outline" onClick={() => setPlanForm(p)}>
                    Editar
                  </button>
                  {p.status === "Ativo" ? (
                    <button className="btn btn-sm btn-outline" onClick={() => setConfirm({ closePlan: p })}>
                      Encerrar
                    </button>
                  ) : (
                    <button className="btn btn-sm btn-outline" onClick={() => cloudRepo.plans.update(p.id, { status: "Ativo" })}>
                      Reativar
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          <div className="row-between">
            <p className="section-title">Cobranças {pendingTotal > 0 && `· ${fmt(pendingTotal)} a receber`}</p>
            <button className="btn btn-sm btn-ghost" onClick={() => setNewRevenue(true)}>
              <PlusIcon width={14} height={14} /> Nova
            </button>
          </div>
          {revenues.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--ink-faint)" }}>Nenhuma cobrança.</p>
          ) : (
            <div className="card" style={{ padding: 0 }}>
              {revenues.map((r) => (
                <RevenueItem key={r.id} revenue={r} patient={patient} allRevenues={data.revenues} appointments={data.appointments} showPatient={false} />
              ))}
            </div>
          )}
        </>
      )}

      <div>
        <p className="section-title">Dados do paciente (LGPD)</p>
        <div className="card stack" style={{ marginTop: 8, gap: 8 }}>
          <button className="btn btn-outline btn-block" onClick={exportPdf}>
            <FileTextIcon width={16} height={16} /> Exportar prontuário em PDF
          </button>
          <button className="btn btn-outline btn-block" onClick={() => setConfirm("deactivate")}>
            {patient.active ? "Arquivar paciente (alta)" : "Reativar paciente"}
          </button>
          <button className="btn btn-danger btn-block" onClick={() => setConfirm("delete")}>
            <TrashIcon width={16} height={16} /> Apagar paciente e todos os dados
          </button>
        </div>
      </div>

      {editing && <PatientForm patient={patient} onClose={() => setEditing(false)} />}
      {newRecord && <ClinicalRecordForm patientId={id} kind={newRecord} onClose={() => setNewRecord(null)} />}
      {editingRecord && <ClinicalRecordForm patientId={id} record={editingRecord} onClose={() => setEditingRecord(undefined)} />}
      {newAppointment && <AppointmentForm defaultPatientId={id} onClose={() => setNewAppointment(false)} />}
      {planForm && <PlanForm patientId={id} plan={planForm === "new" ? undefined : planForm} onClose={() => setPlanForm(null)} />}
      {newRevenue && <RevenueForm defaultPatientId={id} onClose={() => setNewRevenue(false)} />}

      {confirm === "deactivate" && (
        <ConfirmDialog
          title={patient.active ? "Arquivar paciente" : "Reativar paciente"}
          message={
            patient.active
              ? "O paciente sai da lista principal e da agenda nova, mas o prontuário e o histórico continuam guardados."
              : "O paciente volta para a lista principal."
          }
          confirmLabel={patient.active ? "Arquivar" : "Reativar"}
          onConfirm={toggleActive}
          onCancel={() => setConfirm(null)}
        />
      )}
      {confirm && typeof confirm === "object" && "record" in confirm && (
        <ConfirmDialog
          title={`Excluir ${confirm.record.kind.toLowerCase()}`}
          message="O registro sai do prontuário. Não é possível desfazer."
          confirmLabel="Excluir"
          danger
          onConfirm={async () => {
            await cloudRepo.clinical.remove(confirm.record.id);
            setConfirm(null);
            show("Registro excluído");
          }}
          onCancel={() => setConfirm(null)}
        />
      )}
      {confirm && typeof confirm === "object" && "closePlan" in confirm && (
        <ConfirmDialog
          title="Encerrar plano"
          message="O plano deixa de aparecer para novos agendamentos e mensalidades. O histórico é mantido."
          confirmLabel="Encerrar"
          onConfirm={async () => {
            await cloudRepo.plans.update(confirm.closePlan.id, { status: "Encerrado" });
            setConfirm(null);
            show("Plano encerrado");
          }}
          onCancel={() => setConfirm(null)}
        />
      )}
      {confirm === "delete" && (
        <div className="center-overlay" onClick={() => setConfirm(null)}>
          <div className="center-card stack" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: 18 }}>Apagar todos os dados</h3>
            <p style={{ fontSize: 13.5, color: "var(--ink-soft)" }}>
              Remove definitivamente o cadastro, o prontuário, a agenda, os planos e as cobranças de{" "}
              <strong>{patient.name}</strong>. Use para atender um pedido de exclusão do paciente (LGPD).
            </p>
            <p style={{ fontSize: 12.5, color: "var(--amber)" }}>
              Atenção: o COFFITO (Resolução 414/2012) exige guardar o prontuário por um prazo mínimo. Na dúvida,
              exporte o PDF antes ou apenas arquive o paciente.
            </p>
            <input
              value={deleteText}
              onChange={(e) => setDeleteText(e.target.value.toUpperCase())}
              placeholder="Digite APAGAR"
              style={{ textAlign: "center", fontWeight: 700, border: "1.5px solid var(--line)", borderRadius: 10, padding: 12 }}
            />
            <div className="row">
              <button className="btn btn-outline btn-block" onClick={() => setConfirm(null)}>
                Voltar
              </button>
              <button className="btn btn-danger btn-block" disabled={deleteText !== "APAGAR"} onClick={deletePatient}>
                Apagar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
