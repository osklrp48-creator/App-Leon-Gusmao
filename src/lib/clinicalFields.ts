import type { ClinicalData, ClinicalKind } from "../db/types";

export interface ClinicalField {
  key: keyof ClinicalData;
  label: string;
  placeholder?: string;
  rows?: number;
}

export const CLINICAL_FIELDS: Record<ClinicalKind, ClinicalField[]> = {
  Avaliação: [
    { key: "complaint", label: "Queixa principal", placeholder: "O que trouxe o paciente ao atendimento", rows: 2 },
    { key: "history", label: "História clínica", placeholder: "História da doença atual, antecedentes, cirurgias, quedas", rows: 4 },
    { key: "medications", label: "Medicamentos em uso", rows: 2 },
    { key: "exams", label: "Exames complementares", placeholder: "Imagem, laudos, encaminhamento médico", rows: 2 },
    { key: "physicalExam", label: "Exame físico", placeholder: "Inspeção, palpação, ADM, força, testes especiais, marcha, equilíbrio", rows: 5 },
    { key: "diagnosis", label: "Diagnóstico cinético-funcional", rows: 3 },
    { key: "goals", label: "Objetivos do tratamento", rows: 3 },
    { key: "plan", label: "Plano terapêutico", placeholder: "Condutas, frequência, número de sessões previsto", rows: 3 },
  ],
  Evolução: [
    { key: "subjective", label: "Relato do paciente", placeholder: "Como chegou, o que mudou desde a última sessão", rows: 3 },
    { key: "procedures", label: "Condutas realizadas", placeholder: "Técnicas aplicadas (osteopatia, RPG, dry needling, exercícios...)", rows: 4 },
    { key: "response", label: "Resposta ao tratamento", rows: 3 },
    { key: "homeCare", label: "Orientações para casa", rows: 2 },
  ],
};

export function recordSummary(kind: ClinicalKind, data: ClinicalData): string {
  const first = CLINICAL_FIELDS[kind].map((f) => data[f.key]).find((v) => v && v.trim());
  return first ? first.trim().split("\n")[0] : "Sem anotações";
}
