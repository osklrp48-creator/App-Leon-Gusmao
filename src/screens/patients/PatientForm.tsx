import { useState } from "react";
import { Sheet } from "../../components/Sheet";
import { uid } from "../../db/db";
import type { Patient, PatientProfile } from "../../db/types";
import { PATIENT_PROFILES } from "../../db/types";
import { cloudRepo } from "../../lib/cloudRepo";
import { maskCpf } from "../../lib/logic";
import { maskPhone } from "../../lib/phone";
import { useToast } from "../../contexts/ToastContext";

interface Props {
  patient?: Patient;
  onClose: () => void;
  onCreated?: (id: string) => void;
}

export function PatientForm({ patient, onClose, onCreated }: Props) {
  const { show } = useToast();
  const [name, setName] = useState(patient?.name ?? "");
  const [phone, setPhone] = useState(patient?.phone ?? "");
  const [birthDate, setBirthDate] = useState(patient?.birthDate ?? "");
  const [cpf, setCpf] = useState(patient?.cpf ?? "");
  const [address, setAddress] = useState(patient?.address ?? "");
  const [addressNotes, setAddressNotes] = useState(patient?.addressNotes ?? "");
  const [profile, setProfile] = useState<PatientProfile>(patient?.profile ?? "Idoso");
  const [responsibleName, setResponsibleName] = useState(patient?.responsibleName ?? "");
  const [responsiblePhone, setResponsiblePhone] = useState(patient?.responsiblePhone ?? "");
  const [notes, setNotes] = useState(patient?.notes ?? "");
  const [consent, setConsent] = useState(!!patient?.consentAt);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const consentAt = consent ? patient?.consentAt ?? new Date().toISOString() : null;
      const fields = {
        name: name.trim(),
        phone,
        birthDate,
        cpf,
        address: address.trim(),
        addressNotes: addressNotes.trim(),
        profile,
        responsibleName: responsibleName.trim(),
        responsiblePhone,
        notes: notes.trim(),
        consentAt,
      };
      if (patient) {
        await cloudRepo.patients.update(patient.id, fields);
        show("Paciente atualizado");
      } else {
        const id = uid();
        await cloudRepo.patients.add({ id, ...fields, active: true, createdAt: new Date().toISOString() });
        show("Paciente cadastrado");
        onCreated?.(id);
      }
      onClose();
    } catch (err) {
      show(`Não foi possível salvar: ${(err as Error).message}`, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet title={patient ? "Editar paciente" : "Novo paciente"} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="field">
          <label>Nome completo *</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required autoFocus={!patient} />
        </div>

        <div className="field">
          <label>Perfil</label>
          <div className="chip-row">
            {PATIENT_PROFILES.map((p) => (
              <button type="button" key={p} className={`chip ${profile === p ? "active" : ""}`} onClick={() => setProfile(p)}>
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="grid-2">
          <div className="field">
            <label>WhatsApp</label>
            <input value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} inputMode="tel" placeholder="(71) 99999-9999" />
          </div>
          <div className="field">
            <label>Nascimento</label>
            <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
          </div>
        </div>

        <div className="field">
          <label>CPF</label>
          <input value={cpf} onChange={(e) => setCpf(maskCpf(e.target.value))} inputMode="numeric" placeholder="000.000.000-00" />
          <p className="hint">Usado só no recibo (para reembolso do plano de saúde ou imposto de renda).</p>
        </div>

        <div className="field">
          <label>Endereço do atendimento</label>
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Rua, número, bairro, Salvador" />
        </div>
        <div className="field">
          <label>Referência / acesso</label>
          <input value={addressNotes} onChange={(e) => setAddressNotes(e.target.value)} placeholder="Apto, portaria, onde estacionar" />
        </div>

        <div className="grid-2">
          <div className="field">
            <label>Responsável / familiar</label>
            <input value={responsibleName} onChange={(e) => setResponsibleName(e.target.value)} />
          </div>
          <div className="field">
            <label>Telefone do responsável</label>
            <input value={responsiblePhone} onChange={(e) => setResponsiblePhone(maskPhone(e.target.value))} inputMode="tel" />
          </div>
        </div>

        <div className="field">
          <label>Observações gerais</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Ex.: prefere manhã, tem cachorro" />
          <p className="hint">Informações clínicas vão no prontuário, na ficha do paciente.</p>
        </div>

        <label className="check-row card" style={{ padding: 12 }}>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            O paciente (ou responsável) autorizou o registro dos seus dados de saúde para o acompanhamento
            fisioterapêutico, conforme a LGPD.
          </span>
        </label>

        <button className="btn btn-primary btn-block" type="submit" disabled={saving}>
          {saving ? "Salvando..." : patient ? "Salvar alterações" : "Cadastrar paciente"}
        </button>
      </form>
    </Sheet>
  );
}
