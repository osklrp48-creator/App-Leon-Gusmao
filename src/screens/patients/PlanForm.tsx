import { useState } from "react";
import { Sheet } from "../../components/Sheet";
import { uid } from "../../db/db";
import type { Plan, PlanKind } from "../../db/types";
import { cloudRepo } from "../../lib/cloudRepo";
import { useServices } from "../../lib/entityHooks";
import { todayISO } from "../../lib/format";
import { chargeForPlan, moneyInput, parseMoney } from "../../lib/logic";
import { useToast } from "../../contexts/ToastContext";

interface Props {
  patientId: string;
  plan?: Plan;
  onClose: () => void;
}

export function PlanForm({ patientId, plan, onClose }: Props) {
  const { show } = useToast();
  const { data: services, loading } = useServices();
  const [kind, setKind] = useState<PlanKind>(plan?.kind ?? "Pacote");
  const [serviceId, setServiceId] = useState(plan?.serviceId ?? "");
  const [description, setDescription] = useState(plan?.description ?? "");
  const [sessions, setSessions] = useState(String(plan?.totalSessions ?? 10));
  const [price, setPrice] = useState(moneyInput(plan?.price ?? 0));
  const [startDate, setStartDate] = useState(plan?.startDate ?? todayISO());
  const [charge, setCharge] = useState(true);
  const [saving, setSaving] = useState(false);

  if (loading) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseMoney(price);
    if (Number.isNaN(value) || value <= 0) {
      show("Informe o valor", "error");
      return;
    }
    setSaving(true);
    try {
      const fields = {
        kind,
        serviceId: serviceId || null,
        description: description.trim(),
        totalSessions: kind === "Pacote" ? Math.max(1, Number(sessions) || 1) : 0,
        price: value,
        startDate,
      };
      if (plan) {
        await cloudRepo.plans.update(plan.id, fields);
        show("Plano atualizado");
      } else {
        const record: Plan = { id: uid(), patientId, ...fields, status: "Ativo", createdAt: new Date().toISOString() };
        await cloudRepo.plans.add(record);
        if (charge) await cloudRepo.revenues.add(chargeForPlan(record, kind === "Mensalidade" ? startDate.slice(0, 7) : null));
        show(charge ? "Plano criado · cobrança lançada no Financeiro" : "Plano criado");
      }
      onClose();
    } catch (err) {
      show(`Não foi possível salvar: ${(err as Error).message}`, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet title={plan ? "Editar plano" : "Novo pacote ou mensalidade"} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        {!plan && (
          <div className="tabs">
            {(["Pacote", "Mensalidade"] as PlanKind[]).map((k) => (
              <button type="button" key={k} className={kind === k ? "active" : ""} onClick={() => setKind(k)}>
                {k}
              </button>
            ))}
          </div>
        )}
        <p style={{ fontSize: 13, color: "var(--ink-soft)" }}>
          {kind === "Pacote"
            ? "Um valor fechado por um número de sessões. Cada atendimento realizado desconta uma sessão."
            : "Um valor fixo por mês, independente do número de sessões. A cobrança de cada mês é lançada no Financeiro."}
        </p>

        <div className="field">
          <label>Serviço</label>
          <select value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
            <option value="">Qualquer</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>Descrição (opcional)</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={kind === "Pacote" ? "Ex.: Pacote 10 sessões RPG" : "Ex.: Mensalidade 2x por semana"}
          />
        </div>

        <div className="grid-2">
          {kind === "Pacote" && (
            <div className="field">
              <label>Nº de sessões</label>
              <input value={sessions} onChange={(e) => setSessions(e.target.value.replace(/\D/g, ""))} inputMode="numeric" />
            </div>
          )}
          <div className="field">
            <label>{kind === "Pacote" ? "Valor total (R$)" : "Valor mensal (R$)"}</label>
            <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="0,00" />
          </div>
        </div>

        <div className="field">
          <label>Início</label>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
        </div>

        {!plan && (
          <label className="check-row">
            <input type="checkbox" checked={charge} onChange={(e) => setCharge(e.target.checked)} />
            <span>Lançar a cobrança {kind === "Mensalidade" ? "do primeiro mês" : "do pacote"} agora no Financeiro</span>
          </label>
        )}

        <button className="btn btn-primary btn-block" type="submit" disabled={saving}>
          {saving ? "Salvando..." : plan ? "Salvar" : "Criar plano"}
        </button>
      </form>
    </Sheet>
  );
}
