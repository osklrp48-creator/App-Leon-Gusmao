import { useState } from "react";
import { Sheet } from "../../components/Sheet";
import { uid } from "../../db/db";
import type { Revenue } from "../../db/types";
import { cloudRepo } from "../../lib/cloudRepo";
import { usePatients } from "../../lib/entityHooks";
import { todayISO } from "../../lib/format";
import { moneyInput, parseMoney } from "../../lib/logic";
import { useToast } from "../../contexts/ToastContext";

export function RevenueForm({ revenue, defaultPatientId, onClose }: { revenue?: Revenue; defaultPatientId?: string; onClose: () => void }) {
  const { show } = useToast();
  const { data: patients, loading } = usePatients();
  const [patientId, setPatientId] = useState(revenue?.patientId ?? defaultPatientId ?? "");
  const [description, setDescription] = useState(revenue?.description ?? "Sessão de fisioterapia");
  const [value, setValue] = useState(moneyInput(revenue?.value ?? 0));
  const [date, setDate] = useState(revenue?.date ?? todayISO());
  const [saving, setSaving] = useState(false);

  if (loading) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = parseMoney(value);
    if (Number.isNaN(v) || v <= 0) {
      show("Informe o valor", "error");
      return;
    }
    setSaving(true);
    try {
      if (revenue) {
        await cloudRepo.revenues.update(revenue.id, { patientId: patientId || null, description, value: v, date });
        show("Receita atualizada");
      } else {
        await cloudRepo.revenues.add({
          id: uid(),
          patientId: patientId || null,
          appointmentId: null,
          planId: null,
          refMonth: null,
          value: v,
          date,
          paidAt: null,
          paymentMethod: null,
          status: "Pendente",
          description: description.trim() || "Receita",
          receiptNumber: null,
          createdAt: new Date().toISOString(),
        });
        show("Receita lançada");
      }
      onClose();
    } catch (err) {
      show(`Não foi possível salvar: ${(err as Error).message}`, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet title={revenue ? "Editar receita" : "Nova receita"} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="field">
          <label>Paciente</label>
          <select value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="">Sem paciente (avulsa)</option>
            {[...patients]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </div>
        <div className="field">
          <label>Descrição</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} />
          <p className="hint">Aparece no recibo: "referente a ..."</p>
        </div>
        <div className="grid-2">
          <div className="field">
            <label>Valor (R$) *</label>
            <input value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" placeholder="0,00" />
          </div>
          <div className="field">
            <label>Vencimento</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        <button className="btn btn-primary btn-block" type="submit" disabled={saving}>
          {saving ? "Salvando..." : "Salvar"}
        </button>
      </form>
    </Sheet>
  );
}
