import { useState } from "react";
import { Link } from "react-router-dom";
import { PageHeader } from "../../components/PageHeader";
import { ChevronDownIcon, PlusIcon, SearchIcon, UsersIcon } from "../../components/icons";
import type { PatientProfile } from "../../db/types";
import { PATIENT_PROFILES } from "../../db/types";
import { useAppointments, usePatients } from "../../lib/entityHooks";
import { formatDateISOToBR, todayISO } from "../../lib/format";
import { ageFrom } from "../../lib/logic";
import { normalizeSearch } from "../../lib/search";
import { PatientForm } from "./PatientForm";

export function PatientsList() {
  const { data: patients, loading } = usePatients();
  const { data: appointments, loading: la } = useAppointments();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<PatientProfile | "Todos" | "Inativos">("Todos");
  const [showForm, setShowForm] = useState(false);

  if (loading || la) return null;

  const today = todayISO();
  const nextByPatient = new Map<string, string>();
  for (const a of appointments) {
    if (a.status !== "Agendado" || a.date < today) continue;
    const cur = nextByPatient.get(a.patientId);
    if (!cur || a.date < cur) nextByPatient.set(a.patientId, a.date);
  }

  const q = normalizeSearch(query);
  const list = patients
    .filter((p) => (filter === "Inativos" ? !p.active : p.active))
    .filter((p) => filter === "Todos" || filter === "Inativos" || p.profile === filter)
    .filter((p) => !q || normalizeSearch(p.name).includes(q) || p.phone.replace(/\D/g, "").includes(q.replace(/\D/g, "") || "§"))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="stack">
      <PageHeader title="Pacientes" />
      <div className="search-box">
        <SearchIcon />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nome ou telefone..." />
      </div>
      <div className="chip-row">
        {(["Todos", ...PATIENT_PROFILES, "Inativos"] as const).map((f) => (
          <button key={f} className={`chip ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)}>
            {f}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="empty">
          <UsersIcon />
          <p>{patients.length === 0 ? "Nenhum paciente cadastrado ainda." : "Nenhum paciente encontrado."}</p>
        </div>
      ) : (
        <div className="card" style={{ padding: 0 }}>
          {list.map((p) => {
            const age = ageFrom(p.birthDate);
            const next = nextByPatient.get(p.id);
            return (
              <Link key={p.id} to={`/pacientes/${p.id}`} className="list-item" style={{ padding: "13px 16px" }}>
                <div>
                  <p style={{ fontWeight: 600 }}>{p.name}</p>
                  <p style={{ fontSize: 12.5, color: "var(--ink-faint)" }}>
                    {p.profile}
                    {age !== null ? ` · ${age} anos` : ""}
                    {next ? ` · próximo: ${formatDateISOToBR(next).slice(0, 5)}` : ""}
                    {!p.consentAt ? " · sem consentimento" : ""}
                  </p>
                </div>
                <ChevronDownIcon style={{ transform: "rotate(-90deg)", width: 18, height: 18, color: "var(--ink-faint)" }} />
              </Link>
            );
          })}
        </div>
      )}

      <button className="fab" onClick={() => setShowForm(true)} aria-label="Novo paciente">
        <PlusIcon />
      </button>
      {showForm && <PatientForm onClose={() => setShowForm(false)} />}
    </div>
  );
}
