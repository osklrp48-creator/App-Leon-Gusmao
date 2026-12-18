import { jsPDF } from "jspdf";
import type { Appointment, ClinicalRecord, Expense, Patient, Plan, Profile, Revenue, Service } from "../db/types";
import { formatCurrency, formatDateISOToBR, longDateLabel, monthLabel, todayISO } from "./format";
import { ageFrom, moneyInWords, planLabel, serviceName } from "./logic";
import { CLINICAL_FIELDS } from "./clinicalFields";

const PINE = "#0E3A34";
const AQUA = "#3E9C90";
const INK_SOFT = "#5A6662";
const LINE: [number, number, number] = [230, 220, 203];

let logoCache: string | null | undefined;

async function loadLogo(): Promise<string | null> {
  if (logoCache !== undefined) return logoCache;
  try {
    const res = await fetch("/brand/logo-fundo-claro.png");
    const blob = await res.blob();
    logoCache = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    logoCache = null;
  }
  return logoCache;
}

class Writer {
  doc = new jsPDF({ unit: "pt", format: "a4" });
  margin = 48;
  y = 56;
  width = this.doc.internal.pageSize.getWidth();
  height = this.doc.internal.pageSize.getHeight();

  ensure(needed: number) {
    if (this.y + needed > this.height - 48) {
      this.doc.addPage();
      this.y = 56;
    }
  }

  async header(title: string, subtitle?: string) {
    const logo = await loadLogo();
    if (logo) {
      // 900x501 -> mantém a proporção
      this.doc.addImage(logo, "PNG", this.margin, this.y - 20, 108, 60);
    }
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(15);
    this.doc.setTextColor(PINE);
    this.doc.text(title, this.width - this.margin, this.y, { align: "right" });
    if (subtitle) {
      this.doc.setFont("helvetica", "normal");
      this.doc.setFontSize(10.5);
      this.doc.setTextColor(AQUA);
      this.doc.text(subtitle, this.width - this.margin, this.y + 16, { align: "right" });
    }
    this.y += 56;
    this.doc.setDrawColor(...LINE);
    this.doc.line(this.margin, this.y, this.width - this.margin, this.y);
    this.y += 24;
  }

  section(title: string) {
    this.ensure(34);
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(12);
    this.doc.setTextColor(PINE);
    this.doc.text(title, this.margin, this.y);
    this.y += 6;
    this.doc.setDrawColor(...LINE);
    this.doc.line(this.margin, this.y, this.width - this.margin, this.y);
    this.y += 16;
  }

  row(left: string, right: string) {
    this.ensure(18);
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(10);
    this.doc.setTextColor(30, 36, 34);
    const maxLeft = this.width - this.margin * 2 - 90;
    const lines = this.doc.splitTextToSize(left, maxLeft) as string[];
    this.doc.text(lines, this.margin, this.y);
    this.doc.text(right, this.width - this.margin, this.y, { align: "right" });
    this.y += 14 * lines.length + 3;
  }

  paragraph(text: string, size = 10.5) {
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(size);
    this.doc.setTextColor(30, 36, 34);
    const lines = this.doc.splitTextToSize(text, this.width - this.margin * 2) as string[];
    for (const line of lines) {
      this.ensure(size + 6);
      this.doc.text(line, this.margin, this.y);
      this.y += size + 5;
    }
  }

  labelValue(label: string, value: string) {
    if (!value.trim()) return;
    this.ensure(30);
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(INK_SOFT);
    this.doc.text(label.toUpperCase(), this.margin, this.y);
    this.y += 13;
    this.paragraph(value, 10.5);
    this.y += 4;
  }

  footer(text: string) {
    const pages = this.doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      this.doc.setPage(i);
      this.doc.setFont("helvetica", "normal");
      this.doc.setFontSize(8);
      this.doc.setTextColor(INK_SOFT);
      this.doc.text(text, this.margin, this.height - 24);
      this.doc.text(`${i}/${pages}`, this.width - this.margin, this.height - 24, { align: "right" });
    }
  }
}

function professionalLine(profile: Profile): string {
  return [profile.name, profile.crefito && `Crefito ${profile.crefito}`, profile.phone].filter(Boolean).join(" · ");
}

// ---------- recibo ----------

export async function buildReceiptPdf(params: {
  revenue: Revenue;
  patient: Patient | undefined;
  profile: Profile;
  sessionDates: string[];
}): Promise<Blob> {
  const { revenue, patient, profile, sessionDates } = params;
  const w = new Writer();
  const number = String(revenue.receiptNumber ?? 0).padStart(4, "0");
  await w.header("RECIBO", `Nº ${number}`);

  w.doc.setFont("helvetica", "bold");
  w.doc.setFontSize(22);
  w.doc.setTextColor(PINE);
  w.doc.text(formatCurrency(revenue.value), w.width - w.margin, w.y, { align: "right" });
  w.y += 34;

  const payer = patient?.responsibleName && ageFrom(patient.birthDate) !== null && (ageFrom(patient.birthDate) ?? 99) < 18
    ? patient.responsibleName
    : patient?.name ?? "—";
  const payerCpf = patient?.cpf ? `, CPF ${patient.cpf}` : "";
  const sessions =
    sessionDates.length > 0
      ? ` Sessões realizadas em: ${sessionDates.map(formatDateISOToBR).join(", ")}.`
      : "";
  const beneficiary =
    patient && payer !== patient.name ? ` Paciente atendido: ${patient.name}.` : "";

  w.paragraph(
    `Recebi de ${payer}${payerCpf} a importância de ${formatCurrency(revenue.value)} ` +
      `(${moneyInWords(revenue.value)}), referente a ${revenue.description.toLowerCase() || "serviços de fisioterapia"}.` +
      beneficiary +
      sessions,
    12
  );
  w.y += 8;
  if (revenue.paymentMethod) w.paragraph(`Forma de pagamento: ${revenue.paymentMethod}.`, 11);
  w.paragraph("Para clareza, firmo o presente recibo, dando plena quitação do valor acima.", 11);
  w.y += 24;

  const paidAt = revenue.paidAt || todayISO();
  w.paragraph(`${profile.city || "Salvador - BA"}, ${longDateLabel(paidAt)} de ${paidAt.slice(0, 4)}.`, 11);
  w.y += 56;

  const cx = w.width / 2;
  w.doc.setDrawColor(PINE);
  w.doc.line(cx - 130, w.y, cx + 130, w.y);
  w.y += 16;
  w.doc.setFont("helvetica", "bold");
  w.doc.setFontSize(11);
  w.doc.setTextColor(PINE);
  w.doc.text(profile.name || "Léon Gusmão", cx, w.y, { align: "center" });
  w.y += 14;
  w.doc.setFont("helvetica", "normal");
  w.doc.setFontSize(10);
  w.doc.setTextColor(INK_SOFT);
  const ids = ["Fisioterapeuta", profile.crefito && `Crefito ${profile.crefito}`, profile.cpf && `CPF ${profile.cpf}`]
    .filter(Boolean)
    .join(" · ");
  w.doc.text(ids, cx, w.y, { align: "center" });
  if (profile.address) {
    w.y += 13;
    w.doc.text(profile.address, cx, w.y, { align: "center" });
  }

  w.footer(professionalLine(profile));
  return w.doc.output("blob");
}

// ---------- relatório mensal ----------

export async function buildMonthlyReportPdf(params: {
  monthISO: string;
  revenues: Revenue[];
  expenses: Expense[];
  appointments: Appointment[];
  patients: Patient[];
  profile: Profile;
}): Promise<Blob> {
  const { monthISO, revenues, expenses, appointments, patients, profile } = params;
  const nameById = new Map(patients.map((p) => [p.id, p.name]));
  const w = new Writer();
  await w.header("Relatório mensal", monthLabel(monthISO));

  const received = revenues.filter((r) => r.status === "Pago").reduce((s, r) => s + r.value, 0);
  const pending = revenues.filter((r) => r.status === "Pendente").reduce((s, r) => s + r.value, 0);
  const spent = expenses.reduce((s, e) => s + e.value, 0);
  const done = appointments.filter((a) => a.status === "Realizado").length;
  const missed = appointments.filter((a) => a.status === "Faltou").length;

  const cards: [string, string][] = [
    ["Recebido", formatCurrency(received)],
    ["A receber", formatCurrency(pending)],
    ["Despesas", formatCurrency(spent)],
    ["Resultado", formatCurrency(received - spent)],
  ];
  const cw = (w.width - w.margin * 2 - 30) / 4;
  cards.forEach(([label, value], i) => {
    const x = w.margin + i * (cw + 10);
    w.doc.setDrawColor(...LINE);
    w.doc.roundedRect(x, w.y, cw, 52, 6, 6, "S");
    w.doc.setFont("helvetica", "normal");
    w.doc.setFontSize(8);
    w.doc.setTextColor(INK_SOFT);
    w.doc.text(label.toUpperCase(), x + 9, w.y + 18);
    w.doc.setFont("helvetica", "bold");
    w.doc.setFontSize(11.5);
    w.doc.setTextColor(PINE);
    w.doc.text(value, x + 9, w.y + 37);
  });
  w.y += 74;

  w.row(`Atendimentos realizados: ${done}`, "");
  w.row(`Faltas: ${missed}`, "");
  w.y += 8;

  const byMethod = new Map<string, number>();
  for (const r of revenues.filter((r) => r.status === "Pago")) {
    const k = r.paymentMethod ?? "Não informado";
    byMethod.set(k, (byMethod.get(k) ?? 0) + r.value);
  }
  w.section("Recebido por forma de pagamento");
  if (byMethod.size === 0) w.row("Nenhum recebimento no mês", "");
  for (const [k, v] of byMethod) w.row(k, formatCurrency(v));
  w.y += 8;

  const byCat = new Map<string, number>();
  for (const e of expenses) byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.value);
  w.section("Despesas por categoria");
  if (byCat.size === 0) w.row("Nenhuma despesa no mês", "");
  for (const [k, v] of byCat) w.row(k, formatCurrency(v));
  w.y += 8;

  w.section("Receitas do mês");
  if (revenues.length === 0) w.row("Nenhuma receita lançada", "");
  for (const r of [...revenues].sort((a, b) => a.date.localeCompare(b.date))) {
    const who = r.patientId ? nameById.get(r.patientId) ?? "Paciente removido" : "Avulso";
    w.row(`${formatDateISOToBR(r.date)} · ${who} · ${r.description} (${r.status})`, formatCurrency(r.value));
  }
  w.y += 8;

  w.section("Despesas do mês");
  if (expenses.length === 0) w.row("Nenhuma despesa lançada", "");
  for (const e of [...expenses].sort((a, b) => a.date.localeCompare(b.date))) {
    w.row(`${formatDateISOToBR(e.date)} · ${e.category}${e.description ? ` · ${e.description}` : ""}`, formatCurrency(e.value));
  }

  w.footer(`${professionalLine(profile)} · gerado em ${formatDateISOToBR(todayISO())}`);
  return w.doc.output("blob");
}

// ---------- prontuário do paciente (cópia para o titular — LGPD art. 18) ----------

export async function buildPatientRecordPdf(params: {
  patient: Patient;
  records: ClinicalRecord[];
  appointments: Appointment[];
  plans: Plan[];
  services: Service[];
  profile: Profile;
}): Promise<Blob> {
  const { patient, records, appointments, plans, services, profile } = params;
  const w = new Writer();
  await w.header("Prontuário fisioterapêutico", patient.name);

  w.section("Identificação");
  const age = ageFrom(patient.birthDate);
  w.labelValue("Nome", patient.name);
  w.labelValue("Nascimento", patient.birthDate ? `${formatDateISOToBR(patient.birthDate)}${age !== null ? ` (${age} anos)` : ""}` : "");
  w.labelValue("CPF", patient.cpf);
  w.labelValue("Telefone", patient.phone);
  w.labelValue("Endereço", [patient.address, patient.addressNotes].filter(Boolean).join(" — "));
  w.labelValue("Perfil", patient.profile);
  w.labelValue("Responsável", [patient.responsibleName, patient.responsiblePhone].filter(Boolean).join(" · "));
  w.labelValue("Consentimento LGPD", patient.consentAt ? `Registrado em ${formatDateISOToBR(patient.consentAt.slice(0, 10))}` : "Não registrado");

  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  for (const r of sorted) {
    w.section(`${r.kind} · ${formatDateISOToBR(r.date)}`);
    if (r.pain !== null) w.labelValue("Dor (EVA 0–10)", String(r.pain));
    for (const f of CLINICAL_FIELDS[r.kind]) w.labelValue(f.label, r.data[f.key] ?? "");
  }
  if (sorted.length === 0) {
    w.section("Registros clínicos");
    w.paragraph("Nenhum registro clínico.");
  }

  if (plans.length > 0) {
    w.section("Pacotes e mensalidades");
    for (const p of plans) w.row(`${planLabel(p)} · desde ${formatDateISOToBR(p.startDate)} (${p.status})`, formatCurrency(p.price));
  }

  const history = appointments.filter((a) => a.status !== "Cancelado").sort((a, b) => a.date.localeCompare(b.date));
  if (history.length > 0) {
    w.section("Histórico de atendimentos");
    for (const a of history) w.row(`${formatDateISOToBR(a.date)} ${a.time} · ${serviceName(services, a.serviceId)}`, a.status);
  }

  w.footer(`${professionalLine(profile)} · documento confidencial · gerado em ${formatDateISOToBR(todayISO())}`);
  return w.doc.output("blob");
}

export async function shareOrDownloadPdf(blob: Blob, filename: string): Promise<void> {
  const file = new File([blob], filename, { type: "application/pdf" });
  const nav = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean };
  if (nav.canShare && nav.canShare({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch {
      // cancelado — cai para o download
    }
  }
  downloadBlob(blob, filename);
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function slug(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
}
