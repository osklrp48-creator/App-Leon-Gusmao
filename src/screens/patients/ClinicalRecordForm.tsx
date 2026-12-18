import { useState } from "react";
import { Sheet } from "../../components/Sheet";
import { uid } from "../../db/db";
import type { ClinicalData, ClinicalKind, ClinicalRecord } from "../../db/types";
import { cloudRepo } from "../../lib/cloudRepo";
import { CLINICAL_FIELDS } from "../../lib/clinicalFields";
import { todayISO } from "../../lib/format";
import { useToast } from "../../contexts/ToastContext";

interface Props {
  patientId: string;
  record?: ClinicalRecord;
  kind?: ClinicalKind;
  appointmentId?: string | null;
  date?: string;
  onClose: () => void;
}

export function ClinicalRecordForm({ patientId, record, kind: kindProp, appointmentId, date: dateProp, onClose }: Props) {
  const { show } = useToast();
  const [kind, setKind] = useState<ClinicalKind>(record?.kind ?? kindProp ?? "Evolução");
  const [date, setDate] = useState(record?.date ?? dateProp ?? todayISO());
  const [pain, setPain] = useState<number | null>(record?.pain ?? null);
  const [data, setData] = useState<ClinicalData>(record?.data ?? {});
  const [saving, setSaving] = useState(false);

  const set = (key: keyof ClinicalData, value: string) => setData((d) => ({ ...d, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const now = new Date().toISOString();
      // Guarda só os campos do tipo escolhido, sem textos vazios.
      const clean: ClinicalData = {};
      for (const f of CLINICAL_FIELDS[kind]) {
        const v = data[f.key]?.trim();
        if (v) clean[f.key] = v;
      }
      if (record) {
        await cloudRepo.clinical.update(record.id, { kind, date, pain, data: clean, updatedAt: now });
        show("Registro atualizado");
      } else {
        await cloudRepo.clinical.add({
          id: uid(),
          patientId,
          appointmentId: appointmentId ?? null,
          kind,
          date,
          pain,
          data: clean,
          createdAt: now,
          updatedAt: now,
        });
        show(kind === "Avaliação" ? "Avaliação registrada" : "Evolução registrada");
      }
      onClose();
    } catch (err) {
      show(`Não foi possível salvar: ${(err as Error).message}`, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet title={record ? `Editar ${kind.toLowerCase()}` : kind === "Avaliação" ? "Nova avaliação" : "Nova evolução"} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        {!record && (
          <div className="tabs">
            {(["Evolução", "Avaliação"] as ClinicalKind[]).map((k) => (
              <button type="button" key={k} className={kind === k ? "active" : ""} onClick={() => setKind(k)}>
                {k}
              </button>
            ))}
          </div>
        )}

        <div className="field">
          <label>Data</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>

        <div className="field">
          <label>Dor (EVA 0 a 10){pain !== null && ` · ${pain}`}</label>
          <div className="pain-scale">
            {Array.from({ length: 11 }, (_, i) => (
              <button type="button" key={i} className={pain === i ? "active" : ""} onClick={() => setPain(pain === i ? null : i)}>
                {i}
              </button>
            ))}
          </div>
        </div>

        {CLINICAL_FIELDS[kind].map((f) => (
          <div className="field" key={f.key}>
            <label>{f.label}</label>
            <textarea
              value={data[f.key] ?? ""}
              onChange={(e) => set(f.key, e.target.value)}
              rows={f.rows ?? 3}
              placeholder={f.placeholder}
            />
          </div>
        ))}

        <button className="btn btn-primary btn-block" type="submit" disabled={saving}>
          {saving ? "Salvando..." : "Salvar no prontuário"}
        </button>
      </form>
    </Sheet>
  );
}
