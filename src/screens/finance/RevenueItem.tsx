import { useState } from "react";
import { Sheet } from "../../components/Sheet";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { EditIcon, FileTextIcon, TrashIcon } from "../../components/icons";
import type { Appointment, Patient, PaymentMethod, Revenue } from "../../db/types";
import { PAYMENT_METHODS } from "../../db/types";
import { cloudRepo } from "../../lib/cloudRepo";
import { formatDateISOToBR, todayISO } from "../../lib/format";
import { nextReceiptNumber } from "../../lib/logic";
import { useMoneyVisibility } from "../../lib/moneyVisibility";
import { buildReceiptPdf, shareOrDownloadPdf, slug } from "../../lib/pdf";
import { useProfile } from "../../lib/useProfile";
import { useToast } from "../../contexts/ToastContext";
import { RevenueForm } from "./RevenueForm";

interface Props {
  revenue: Revenue;
  patient?: Patient;
  allRevenues: Revenue[];
  appointments: Appointment[];
  showPatient?: boolean;
}

export function RevenueItem({ revenue: r, patient, allRevenues, appointments, showPatient = true }: Props) {
  const { show } = useToast();
  const { fmt } = useMoneyVisibility();
  const { profile } = useProfile();
  const [paying, setPaying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<null | "delete" | "undo">(null);
  const [busy, setBusy] = useState(false);

  const overdue = r.status === "Pendente" && r.date < todayISO();

  const receipt = async () => {
    setBusy(true);
    try {
      let number = r.receiptNumber;
      if (!number) {
        number = nextReceiptNumber(allRevenues);
        await cloudRepo.revenues.update(r.id, { receiptNumber: number });
      }
      const sessionDates = appointments
        .filter(
          (a) =>
            a.status === "Realizado" &&
            (a.revenueId === r.id ||
              (r.planId && a.planId === r.planId && (!r.refMonth || a.date.startsWith(r.refMonth))))
        )
        .map((a) => a.date)
        .sort();
      const blob = await buildReceiptPdf({ revenue: { ...r, receiptNumber: number }, patient, profile, sessionDates });
      await shareOrDownloadPdf(blob, `recibo-${String(number).padStart(4, "0")}-${slug(patient?.name ?? "avulso")}.pdf`);
    } catch (err) {
      show(`Erro ao gerar recibo: ${(err as Error).message}`, "error");
    } finally {
      setBusy(false);
    }
  };

  const undo = async () => {
    await cloudRepo.revenues.update(r.id, { status: "Pendente", paidAt: null, paymentMethod: null });
    setConfirm(null);
    show("Pagamento estornado");
  };

  const remove = async () => {
    // Desfaz o vínculo com o atendimento para ele não apontar para uma cobrança inexistente.
    if (r.appointmentId) await cloudRepo.appointments.update(r.appointmentId, { revenueId: null });
    await cloudRepo.revenues.remove(r.id);
    setConfirm(null);
    show("Receita removida");
  };

  return (
    <div className="list-item" style={{ padding: "12px 14px", alignItems: "flex-start", display: "block" }}>
      <div className="row-between" style={{ alignItems: "flex-start" }}>
        <div style={{ minWidth: 0 }}>
          <p style={{ fontWeight: 600, fontSize: 14.5 }}>
            {showPatient ? patient?.name ?? (r.patientId ? "Paciente removido" : "Receita avulsa") : r.description}
          </p>
          <p style={{ fontSize: 12.5, color: overdue ? "var(--red)" : "var(--ink-faint)" }}>
            {showPatient && `${r.description} · `}
            {r.status === "Pago" && r.paidAt
              ? `pago em ${formatDateISOToBR(r.paidAt)} · ${r.paymentMethod ?? ""}`
              : `${overdue ? "venceu" : "vence"} ${formatDateISOToBR(r.date)}`}
            {r.receiptNumber ? ` · recibo nº ${r.receiptNumber}` : ""}
          </p>
        </div>
        <span className="mono" style={{ fontWeight: 700, color: r.status === "Pago" ? "var(--green)" : "var(--pine-dark)" }}>
          {fmt(r.value)}
        </span>
      </div>
      <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: "wrap" }}>
        {r.status === "Pendente" ? (
          <button className="btn btn-sm btn-accent" onClick={() => setPaying(true)}>
            Receber
          </button>
        ) : (
          <>
            <button className="btn btn-sm btn-primary" onClick={receipt} disabled={busy}>
              <FileTextIcon width={14} height={14} /> {busy ? "Gerando..." : "Recibo"}
            </button>
            <button className="btn btn-sm btn-outline" onClick={() => setConfirm("undo")}>
              Estornar
            </button>
          </>
        )}
        <button className="icon-btn" onClick={() => setEditing(true)} aria-label="Editar">
          <EditIcon />
        </button>
        <button className="icon-btn" style={{ color: "var(--red)" }} onClick={() => setConfirm("delete")} aria-label="Excluir">
          <TrashIcon />
        </button>
      </div>

      {paying && <PaymentSheet revenue={r} onClose={() => setPaying(false)} />}
      {editing && <RevenueForm revenue={r} onClose={() => setEditing(false)} />}
      {confirm === "undo" && (
        <ConfirmDialog
          title="Estornar pagamento"
          message="A receita volta para 'a receber'. O número do recibo, se houver, é mantido."
          confirmLabel="Estornar"
          onConfirm={undo}
          onCancel={() => setConfirm(null)}
        />
      )}
      {confirm === "delete" && (
        <ConfirmDialog
          title="Excluir receita"
          message="Remove este lançamento do Financeiro. Não é possível desfazer."
          confirmLabel="Excluir"
          danger
          onConfirm={remove}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}

function PaymentSheet({ revenue, onClose }: { revenue: Revenue; onClose: () => void }) {
  const { show } = useToast();
  const { fmt } = useMoneyVisibility();
  const [date, setDate] = useState(todayISO());

  const choose = async (method: PaymentMethod) => {
    await cloudRepo.revenues.update(revenue.id, { status: "Pago", paymentMethod: method, paidAt: date });
    show("Pagamento registrado");
    onClose();
  };

  return (
    <Sheet title="Registrar pagamento" onClose={onClose}>
      <div className="stack">
        <p style={{ fontSize: 14, color: "var(--ink-soft)" }}>
          Como foi recebido o valor de <strong>{fmt(revenue.value)}</strong>?
        </p>
        <div className="field">
          <label>Data do pagamento</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="stack" style={{ gap: 8 }}>
          {PAYMENT_METHODS.map((m) => (
            <button key={m} className="btn btn-outline btn-block" onClick={() => choose(m)}>
              {m}
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
