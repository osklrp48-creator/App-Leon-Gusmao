import { useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { Sheet } from "../components/Sheet";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { EditIcon, PlusIcon, TrashIcon } from "../components/icons";
import { uid } from "../db/db";
import type { Service } from "../db/types";
import { cloudRepo } from "../lib/cloudRepo";
import { useServices } from "../lib/entityHooks";
import { formatCurrency } from "../lib/format";
import { moneyInput, parseMoney } from "../lib/logic";
import { useToast } from "../contexts/ToastContext";

export function Services() {
  const { data: services, loading } = useServices();
  const { show } = useToast();
  const [editing, setEditing] = useState<Service | "new" | null>(null);
  const [deleting, setDeleting] = useState<Service | null>(null);

  if (loading) return null;

  return (
    <div className="stack">
      <PageHeader title="Serviços e valores" back />
      <p style={{ fontSize: 13, color: "var(--ink-soft)" }}>
        O valor e a duração preenchem automaticamente o agendamento. Dá para mudar em cada atendimento.
      </p>
      <div className="card" style={{ padding: 0 }}>
        {[...services]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((s) => (
            <div key={s.id} className="list-item" style={{ padding: "12px 14px" }}>
              <div>
                <p style={{ fontWeight: 600 }}>{s.name}</p>
                <p style={{ fontSize: 12.5, color: "var(--ink-faint)" }}>
                  {s.durationMin} min · {s.price > 0 ? formatCurrency(s.price) : "valor não definido"}
                </p>
              </div>
              <div className="row" style={{ gap: 0 }}>
                <button className="icon-btn" onClick={() => setEditing(s)} aria-label="Editar">
                  <EditIcon />
                </button>
                <button className="icon-btn" style={{ color: "var(--red)" }} onClick={() => setDeleting(s)} aria-label="Excluir">
                  <TrashIcon />
                </button>
              </div>
            </div>
          ))}
      </div>
      <button className="btn btn-primary btn-block" onClick={() => setEditing("new")}>
        <PlusIcon width={16} height={16} /> Novo serviço
      </button>
      {editing && <ServiceForm service={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          title="Excluir serviço"
          message="Atendimentos antigos continuam no histórico, só sem o nome do serviço."
          confirmLabel="Excluir"
          danger
          onConfirm={async () => {
            await cloudRepo.services.remove(deleting.id);
            setDeleting(null);
            show("Serviço excluído");
          }}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

function ServiceForm({ service, onClose }: { service?: Service; onClose: () => void }) {
  const { show } = useToast();
  const [name, setName] = useState(service?.name ?? "");
  const [price, setPrice] = useState(moneyInput(service?.price ?? 0));
  const [duration, setDuration] = useState(String(service?.durationMin ?? 60));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const fields = { name: name.trim(), price: parseMoney(price) || 0, durationMin: Number(duration) || 60 };
    if (service) await cloudRepo.services.update(service.id, fields);
    else await cloudRepo.services.add({ id: uid(), ...fields, createdAt: new Date().toISOString() });
    show("Serviço salvo");
    onClose();
  };

  return (
    <Sheet title={service ? "Editar serviço" : "Novo serviço"} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="field">
          <label>Nome *</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="grid-2">
          <div className="field">
            <label>Valor padrão (R$)</label>
            <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="0,00" />
          </div>
          <div className="field">
            <label>Duração (min)</label>
            <input value={duration} onChange={(e) => setDuration(e.target.value.replace(/\D/g, ""))} inputMode="numeric" />
          </div>
        </div>
        <button className="btn btn-primary btn-block" type="submit">
          Salvar
        </button>
      </form>
    </Sheet>
  );
}
