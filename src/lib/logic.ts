import { uid } from "../db/db";
import type { Appointment, Patient, Plan, Revenue, Service } from "../db/types";
import { cloudRepo } from "./cloudRepo";
import { addDaysISO, formatDateISOToBR, monthLabel, weekdayLabel } from "./format";

export function parseMoney(text: string): number {
  const clean = text.replace(/[^\d,.-]/g, "");
  // "1.234,56" -> 1234.56 ; "150,5" -> 150.5 ; "150.50" -> 150.5
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  const n = parseFloat(normalized);
  return Number.isFinite(n) ? n : NaN;
}

export function moneyInput(value: number): string {
  return value ? value.toFixed(2).replace(".", ",") : "";
}

// ---------- links externos ----------

export function whatsappLink(phone: string, message: string): string {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function confirmationMessage(patient: Patient, a: Appointment): string {
  const first = patient.name.split(" ")[0];
  return (
    `Olá, ${first}! Aqui é o Léon Gusmão, fisioterapeuta. ` +
    `Passando para confirmar nosso atendimento ${weekdayLabel(a.date).toLowerCase()}, ` +
    `${formatDateISOToBR(a.date)}, às ${a.time}. Posso confirmar?`
  );
}

export function mapsLink(address: string): string {
  return `https://maps.apple.com/?q=${encodeURIComponent(address)}`;
}

export function wazeLink(address: string): string {
  return `https://waze.com/ul?q=${encodeURIComponent(address)}&navigate=yes`;
}

// ---------- agenda ----------

export interface RepeatOptions {
  /** 0 = domingo ... 6 = sábado */
  weekdays: number[];
  weeks: number;
}

/** Gera as datas de uma série semanal a partir da data inicial (inclusive). */
export function seriesDates(start: string, opts: RepeatOptions): string[] {
  const dates: string[] = [];
  const end = addDaysISO(start, opts.weeks * 7);
  for (let d = start; d < end; d = addDaysISO(d, 1)) {
    const [y, m, day] = d.split("-").map(Number);
    if (opts.weekdays.includes(new Date(y, m - 1, day).getDay())) dates.push(d);
  }
  return dates;
}

/** Marca como realizado. Sessão avulsa gera uma cobrança pendente; sessão de pacote/mensalidade não. */
export async function completeAppointment(a: Appointment, price: number, serviceName: string): Promise<void> {
  const now = new Date().toISOString();
  let revenueId: string | null = a.revenueId;
  if (!a.planId && !revenueId && price > 0) {
    revenueId = uid();
    await cloudRepo.revenues.add({
      id: revenueId,
      patientId: a.patientId,
      appointmentId: a.id,
      planId: null,
      refMonth: null,
      value: price,
      date: a.date,
      paidAt: null,
      paymentMethod: null,
      status: "Pendente",
      description: serviceName || "Sessão de fisioterapia",
      receiptNumber: null,
      createdAt: now,
    });
  }
  await cloudRepo.appointments.update(a.id, { status: "Realizado", price, revenueId, updatedAt: now });
}

/** Volta o atendimento para "Agendado", removendo a cobrança avulsa se ainda não foi paga. */
export async function reopenAppointment(a: Appointment, revenue?: Revenue): Promise<"ok" | "paid"> {
  if (revenue && revenue.status === "Pago") return "paid";
  if (revenue) await cloudRepo.revenues.remove(revenue.id);
  await cloudRepo.appointments.update(a.id, {
    status: "Agendado",
    revenueId: null,
    updatedAt: new Date().toISOString(),
  });
  return "ok";
}

// ---------- pacotes e mensalidades ----------

export interface PlanUsage {
  used: number;
  scheduled: number;
  remaining: number;
}

export function planUsage(plan: Plan, appointments: Appointment[]): PlanUsage {
  const mine = appointments.filter((a) => a.planId === plan.id);
  const used = mine.filter((a) => a.status === "Realizado").length;
  const scheduled = mine.filter((a) => a.status === "Agendado").length;
  return { used, scheduled, remaining: Math.max(0, plan.totalSessions - used) };
}

export function planLabel(plan: Plan): string {
  if (plan.kind === "Pacote") return plan.description || `Pacote de ${plan.totalSessions} sessões`;
  return plan.description || "Mensalidade";
}

export function chargeForPlan(plan: Plan, refMonth: string | null): Revenue {
  return {
    id: uid(),
    patientId: plan.patientId,
    appointmentId: null,
    planId: plan.id,
    refMonth,
    value: plan.price,
    date: refMonth ? `${refMonth}-${String(Math.min(28, Number(plan.startDate.slice(8, 10)))).padStart(2, "0")}` : plan.startDate,
    paidAt: null,
    paymentMethod: null,
    status: "Pendente",
    description:
      plan.kind === "Mensalidade" && refMonth
        ? `Mensalidade de ${monthLabel(refMonth).toLowerCase()}`
        : planLabel(plan),
    receiptNumber: null,
    createdAt: new Date().toISOString(),
  };
}

/** Mensalidades ativas que ainda não têm cobrança lançada no mês informado. */
export function missingMonthlyCharges(plans: Plan[], revenues: Revenue[], month: string): Plan[] {
  return plans.filter(
    (p) =>
      p.kind === "Mensalidade" &&
      p.status === "Ativo" &&
      p.startDate.slice(0, 7) <= month &&
      !revenues.some((r) => r.planId === p.id && r.refMonth === month)
  );
}

// ---------- recibos ----------

export function nextReceiptNumber(revenues: Revenue[]): number {
  return revenues.reduce((max, r) => Math.max(max, r.receiptNumber ?? 0), 0) + 1;
}

const UNITS = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const TENS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const HUNDREDS = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

function below1000(n: number): string {
  if (n === 0) return "";
  if (n === 100) return "cem";
  const parts: string[] = [];
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (h) parts.push(HUNDREDS[h]);
  if (rest) {
    if (rest < 20) parts.push(UNITS[rest]);
    else {
      const t = Math.floor(rest / 10);
      const u = rest % 10;
      parts.push(u ? `${TENS[t]} e ${UNITS[u]}` : TENS[t]);
    }
  }
  return parts.join(" e ");
}

function integerInWords(n: number): string {
  if (n === 0) return "zero";
  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1000);
  const rest = n % 1000;
  const parts: string[] = [];
  if (millions) parts.push(millions === 1 ? "um milhão" : `${below1000(millions)} milhões`);
  if (thousands) parts.push(thousands === 1 ? "mil" : `${below1000(thousands)} mil`);
  if (rest) parts.push(below1000(rest));
  if (parts.length === 1) return parts[0];
  const last = parts.pop()!;
  const joiner = rest > 0 && (rest < 100 || rest % 100 === 0) ? " e " : " ";
  return parts.join(" ") + joiner + last;
}

/** Valor por extenso em reais. Ex.: 150.5 -> "cento e cinquenta reais e cinquenta centavos". */
export function moneyInWords(value: number): string {
  const cents = Math.round(value * 100);
  const reais = Math.floor(cents / 100);
  const c = cents % 100;
  const parts: string[] = [];
  if (reais > 0) {
    const ofPrefix = reais >= 1_000_000 && reais % 1_000_000 === 0 ? " de" : "";
    parts.push(`${integerInWords(reais)}${ofPrefix} ${reais === 1 ? "real" : "reais"}`);
  }
  if (c > 0) parts.push(`${integerInWords(c)} ${c === 1 ? "centavo" : "centavos"}`);
  if (parts.length === 0) return "zero reais";
  return parts.join(" e ");
}

export function serviceName(services: Service[], id: string | null): string {
  return services.find((s) => s.id === id)?.name ?? "Sessão de fisioterapia";
}

export function ageFrom(birthDate: string): number | null {
  if (!birthDate) return null;
  const [y, m, d] = birthDate.split("-").map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--;
  return age;
}

export function maskCpf(raw: string): string {
  const d = raw.replace(/\D/g, "").slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}
