import { useState } from "react";
import { PageHeader } from "../components/PageHeader";
import type { Profile } from "../db/types";
import { maskCpf, moneyInput, parseMoney } from "../lib/logic";
import { maskPhone } from "../lib/phone";
import { useProfile } from "../lib/useProfile";
import { useToast } from "../contexts/ToastContext";

type Form = Omit<Profile, "id">;

export function ProfileScreen() {
  const { profile, loading, save } = useProfile();
  if (loading) return null;
  const { id: _id, ...initial } = profile;
  void _id;
  return <ProfileForm initial={initial} save={save} />;
}

function ProfileForm({ initial, save }: { initial: Form; save: (f: Form) => Promise<void> }) {
  const { show } = useToast();
  const [form, setForm] = useState<Form>(initial);
  const [goal, setGoal] = useState(moneyInput(initial.monthlyGoal));
  const [saving, setSaving] = useState(false);

  const set = (k: Exclude<keyof Form, "monthlyGoal">, v: string) => setForm({ ...form, [k]: v });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await save({ ...form, monthlyGoal: parseMoney(goal) || 0 });
      show("Dados salvos");
    } catch (err) {
      show(`Erro: ${(err as Error).message}`, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack">
      <PageHeader title="Dados profissionais" back />
      <p style={{ fontSize: 13, color: "var(--ink-soft)" }}>Estes dados aparecem nos recibos e relatórios em PDF. A meta mensal aparece no Painel.</p>
      <form className="card stack" onSubmit={submit}>
        <div className="field">
          <label>Nome</label>
          <input value={form.name} onChange={(e) => set("name", e.target.value)} />
        </div>
        <div className="grid-2">
          <div className="field">
            <label>CPF</label>
            <input value={form.cpf} onChange={(e) => set("cpf", maskCpf(e.target.value))} inputMode="numeric" />
          </div>
          <div className="field">
            <label>Crefito</label>
            <input value={form.crefito} onChange={(e) => set("crefito", e.target.value)} />
          </div>
        </div>
        <div className="grid-2">
          <div className="field">
            <label>Telefone</label>
            <input value={form.phone} onChange={(e) => set("phone", maskPhone(e.target.value))} inputMode="tel" />
          </div>
          <div className="field">
            <label>Chave Pix</label>
            <input value={form.pixKey} onChange={(e) => set("pixKey", e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label>E-mail</label>
          <input value={form.email} onChange={(e) => set("email", e.target.value)} type="email" />
        </div>
        <div className="field">
          <label>Endereço profissional (opcional)</label>
          <input value={form.address} onChange={(e) => set("address", e.target.value)} />
        </div>
        <div className="field">
          <label>Cidade (local do recibo)</label>
          <input value={form.city} onChange={(e) => set("city", e.target.value)} />
        </div>
        <div className="field">
          <label>Meta de faturamento mensal (R$)</label>
          <input value={goal} onChange={(e) => setGoal(e.target.value)} inputMode="decimal" placeholder="0,00" />
          <p className="hint">Aparece no Painel como um anel de progresso. Deixe vazio para não usar.</p>
        </div>
        <button className="btn btn-primary btn-block" type="submit" disabled={saving}>
          {saving ? "Salvando..." : "Salvar"}
        </button>
      </form>
    </div>
  );
}
