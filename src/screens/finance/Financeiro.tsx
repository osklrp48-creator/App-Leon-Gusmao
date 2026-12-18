import { useState } from "react";
import { PageHeader } from "../../components/PageHeader";
import { ChevronLeftIcon, EditIcon, EyeIcon, EyeOffIcon, FileTextIcon, PlusIcon, TrashIcon, WalletIcon } from "../../components/icons";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import type { Expense } from "../../db/types";
import { cloudRepo } from "../../lib/cloudRepo";
import { useAppointments, useExpenses, usePatients, usePlans, useRevenues } from "../../lib/entityHooks";
import { currentMonthISO, formatDateISOToBR, monthLabel, todayISO } from "../../lib/format";
import { chargeForPlan, missingMonthlyCharges, planLabel } from "../../lib/logic";
import { useMoneyVisibility } from "../../lib/moneyVisibility";
import { buildMonthlyReportPdf, shareOrDownloadPdf } from "../../lib/pdf";
import { useProfile } from "../../lib/useProfile";
import { useToast } from "../../contexts/ToastContext";
import { ExpenseForm } from "./ExpenseForm";
import { RevenueForm } from "./RevenueForm";
import { RevenueItem } from "./RevenueItem";

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

type Tab = "receber" | "recebidos" | "despesas";

export function Financeiro() {
  const { show } = useToast();
  const { hidden, toggle, fmt } = useMoneyVisibility();
  const { profile } = useProfile();
  const [month, setMonth] = useState(currentMonthISO());
  const [tab, setTab] = useState<Tab>("receber");
  const [newRevenue, setNewRevenue] = useState(false);
  const [newExpense, setNewExpense] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | undefined>();
  const [deletingExpense, setDeletingExpense] = useState<Expense | undefined>();
  const [generating, setGenerating] = useState(false);

  const { data: revenues, loading: lr } = useRevenues();
  const { data: expenses, loading: le } = useExpenses();
  const { data: patients, loading: lp } = usePatients();
  const { data: plans, loading: lpl } = usePlans();
  const { data: appointments, loading: la } = useAppointments();

  if (lr || le || lp || lpl || la) return null;

  const patientById = new Map(patients.map((p) => [p.id, p]));
  const today = todayISO();

  const paidInMonth = revenues.filter((r) => r.status === "Pago" && (r.paidAt ?? r.date).startsWith(month));
  const pendingAll = revenues.filter((r) => r.status === "Pendente").sort((a, b) => a.date.localeCompare(b.date));
  const pendingInMonth = pendingAll.filter((r) => r.date.startsWith(month));
  const overdue = pendingAll.filter((r) => r.date < today);
  const expensesInMonth = expenses.filter((e) => e.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));

  const received = paidInMonth.reduce((s, r) => s + r.value, 0);
  const toReceive = pendingAll.reduce((s, r) => s + r.value, 0);
  const spent = expensesInMonth.reduce((s, e) => s + e.value, 0);

  const missing = missingMonthlyCharges(plans, revenues, month);

  const generateCharges = async () => {
    setGenerating(true);
    try {
      for (const p of missing) await cloudRepo.revenues.add(chargeForPlan(p, month));
      show(`${missing.length} mensalidade${missing.length === 1 ? "" : "s"} lançada${missing.length === 1 ? "" : "s"}`);
    } catch (err) {
      show(`Erro: ${(err as Error).message}`, "error");
    } finally {
      setGenerating(false);
    }
  };

  const exportPdf = async () => {
    const monthRevenues = revenues.filter((r) =>
      r.status === "Pago" ? (r.paidAt ?? r.date).startsWith(month) : r.date.startsWith(month)
    );
    const blob = await buildMonthlyReportPdf({
      monthISO: month,
      revenues: monthRevenues,
      expenses: expensesInMonth,
      appointments: appointments.filter((a) => a.date.startsWith(month)),
      patients,
      profile,
    });
    await shareOrDownloadPdf(blob, `relatorio-${month}.pdf`);
  };

  const deleteExpense = async () => {
    if (!deletingExpense) return;
    await cloudRepo.expenses.remove(deletingExpense.id);
    setDeletingExpense(undefined);
    show("Despesa removida");
  };

  const itemProps = { allRevenues: revenues, appointments };

  return (
    <div className="stack">
      <PageHeader
        title="Financeiro"
        action={
          <button className="icon-btn" onClick={toggle} aria-label={hidden ? "Mostrar valores" : "Ocultar valores"}>
            {hidden ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        }
      />

      <div className="row-between">
        <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mês anterior">
          <ChevronLeftIcon />
        </button>
        <span style={{ fontWeight: 700, color: "var(--pine-dark)" }}>{monthLabel(month)}</span>
        <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Próximo mês">
          <ChevronLeftIcon style={{ transform: "rotate(180deg)" }} />
        </button>
      </div>

      <div className="grid-2">
        <div className="kpi-card green">
          <div className="label">Recebido no mês</div>
          <div className="value">{fmt(received)}</div>
        </div>
        <div className="kpi-card amber">
          <div className="label">A receber (total)</div>
          <div className="value">{fmt(toReceive)}</div>
        </div>
        <div className="kpi-card wine">
          <div className="label">Despesas no mês</div>
          <div className="value">{fmt(spent)}</div>
        </div>
        <div className="kpi-card">
          <div className="label">Resultado do mês</div>
          <div className="value" style={{ color: received - spent < 0 ? "var(--red)" : undefined }}>
            {fmt(received - spent)}
          </div>
        </div>
      </div>

      {missing.length > 0 && (
        <div className="card" style={{ borderLeft: "4px solid var(--amber)" }}>
          <p style={{ fontWeight: 600 }}>Mensalidades de {monthLabel(month).toLowerCase()} ainda não lançadas</p>
          <p style={{ fontSize: 12.5, color: "var(--ink-soft)", marginTop: 4 }}>
            {missing.map((p) => `${patientById.get(p.patientId)?.name ?? "Paciente"} (${planLabel(p)})`).join(", ")}
          </p>
          <button className="btn btn-sm btn-primary" style={{ marginTop: 10 }} onClick={generateCharges} disabled={generating}>
            {generating ? "Lançando..." : "Lançar cobranças"}
          </button>
        </div>
      )}

      <div className="tabs">
        <button className={tab === "receber" ? "active" : ""} onClick={() => setTab("receber")}>
          A receber ({pendingAll.length})
        </button>
        <button className={tab === "recebidos" ? "active" : ""} onClick={() => setTab("recebidos")}>
          Recebidos
        </button>
        <button className={tab === "despesas" ? "active" : ""} onClick={() => setTab("despesas")}>
          Despesas
        </button>
      </div>

      {tab === "receber" && (
        <>
          {overdue.length > 0 && (
            <p style={{ fontSize: 12.5, color: "var(--red)" }}>
              {overdue.length} cobrança{overdue.length === 1 ? "" : "s"} vencida{overdue.length === 1 ? "" : "s"}.
            </p>
          )}
          {pendingAll.length === 0 ? (
            <Empty text="Nada a receber. Tudo em dia!" />
          ) : (
            <div className="card" style={{ padding: 0 }}>
              {pendingAll.map((r) => (
                <RevenueItem key={r.id} revenue={r} patient={r.patientId ? patientById.get(r.patientId) : undefined} {...itemProps} />
              ))}
            </div>
          )}
          {pendingInMonth.length !== pendingAll.length && (
            <p style={{ fontSize: 12, color: "var(--ink-faint)" }}>
              A lista mostra todas as cobranças em aberto, de qualquer mês.
            </p>
          )}
        </>
      )}

      {tab === "recebidos" &&
        (paidInMonth.length === 0 ? (
          <Empty text="Nenhum recebimento neste mês." />
        ) : (
          <div className="card" style={{ padding: 0 }}>
            {[...paidInMonth]
              .sort((a, b) => (b.paidAt ?? b.date).localeCompare(a.paidAt ?? a.date))
              .map((r) => (
                <RevenueItem key={r.id} revenue={r} patient={r.patientId ? patientById.get(r.patientId) : undefined} {...itemProps} />
              ))}
          </div>
        ))}

      {tab === "despesas" &&
        (expensesInMonth.length === 0 ? (
          <Empty text="Nenhuma despesa neste mês." />
        ) : (
          <div className="card" style={{ padding: 0 }}>
            {expensesInMonth.map((e) => (
              <div key={e.id} className="list-item" style={{ padding: "12px 14px" }}>
                <div>
                  <p style={{ fontWeight: 600, fontSize: 14.5 }}>{e.category}</p>
                  <p style={{ fontSize: 12.5, color: "var(--ink-faint)" }}>
                    {formatDateISOToBR(e.date)}
                    {e.description ? ` · ${e.description}` : ""}
                  </p>
                </div>
                <div className="row" style={{ gap: 0 }}>
                  <span className="mono" style={{ fontWeight: 700, color: "var(--red)", marginRight: 6 }}>
                    {fmt(e.value)}
                  </span>
                  <button className="icon-btn" onClick={() => setEditingExpense(e)} aria-label="Editar">
                    <EditIcon />
                  </button>
                  <button className="icon-btn" style={{ color: "var(--red)" }} onClick={() => setDeletingExpense(e)} aria-label="Excluir">
                    <TrashIcon />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ))}

      <div className="grid-2">
        <button className="btn btn-outline" onClick={() => setNewRevenue(true)}>
          <PlusIcon width={16} height={16} /> Receita
        </button>
        <button className="btn btn-outline" onClick={() => setNewExpense(true)}>
          <PlusIcon width={16} height={16} /> Despesa
        </button>
      </div>
      <button className="btn btn-ghost btn-block" onClick={exportPdf}>
        <FileTextIcon width={16} height={16} /> Relatório de {monthLabel(month).toLowerCase()} em PDF
      </button>

      {newRevenue && <RevenueForm onClose={() => setNewRevenue(false)} />}
      {newExpense && <ExpenseForm onClose={() => setNewExpense(false)} />}
      {editingExpense && <ExpenseForm expense={editingExpense} onClose={() => setEditingExpense(undefined)} />}
      {deletingExpense && (
        <ConfirmDialog
          title="Excluir despesa"
          message="Remove este lançamento. Não é possível desfazer."
          confirmLabel="Excluir"
          danger
          onConfirm={deleteExpense}
          onCancel={() => setDeletingExpense(undefined)}
        />
      )}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="empty">
      <WalletIcon />
      <p>{text}</p>
    </div>
  );
}
