import { useState } from "react";
import { Sheet } from "../../components/Sheet";
import { uid } from "../../db/db";
import type { Expense } from "../../db/types";
import { EXPENSE_CATEGORIES } from "../../db/types";
import { cloudRepo } from "../../lib/cloudRepo";
import { todayISO } from "../../lib/format";
import { moneyInput, parseMoney } from "../../lib/logic";
import { useToast } from "../../contexts/ToastContext";

export function ExpenseForm({ expense, onClose }: { expense?: Expense; onClose: () => void }) {
  const { show } = useToast();
  const [category, setCategory] = useState(expense?.category ?? EXPENSE_CATEGORIES[0]);
  const [description, setDescription] = useState(expense?.description ?? "");
  const [value, setValue] = useState(moneyInput(expense?.value ?? 0));
  const [date, setDate] = useState(expense?.date ?? todayISO());
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = parseMoney(value);
    if (Number.isNaN(v) || v <= 0) {
      show("Informe o valor", "error");
      return;
    }
    setSaving(true);
    try {
      if (expense) {
        await cloudRepo.expenses.update(expense.id, { category, description: description.trim(), value: v, date });
        show("Despesa atualizada");
      } else {
        await cloudRepo.expenses.add({
          id: uid(),
          category,
          description: description.trim(),
          value: v,
          date,
          createdAt: new Date().toISOString(),
        });
        show("Despesa lançada");
      }
      onClose();
    } catch (err) {
      show(`Não foi possível salvar: ${(err as Error).message}`, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet title={expense ? "Editar despesa" : "Nova despesa"} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="field">
          <label>Categoria</label>
          <div className="chip-row">
            {EXPENSE_CATEGORIES.map((c) => (
              <button type="button" key={c} className={`chip ${category === c ? "active" : ""}`} onClick={() => setCategory(c)}>
                {c}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label>Descrição</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Opcional" />
        </div>
        <div className="grid-2">
          <div className="field">
            <label>Valor (R$) *</label>
            <input value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" placeholder="0,00" autoFocus={!expense} />
          </div>
          <div className="field">
            <label>Data</label>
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
