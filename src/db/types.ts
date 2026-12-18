export type AppointmentStatus = "Agendado" | "Realizado" | "Faltou" | "Cancelado";

export type PaymentMethod = "Pix" | "Dinheiro" | "Cartão de débito" | "Cartão de crédito" | "Transferência";

export type RevenueStatus = "Pendente" | "Pago";

export type PatientProfile = "Idoso" | "Atleta" | "Adulto" | "Criança";

export type PlanKind = "Pacote" | "Mensalidade";

export type PlanStatus = "Ativo" | "Encerrado";

export type ClinicalKind = "Avaliação" | "Evolução";

export interface Patient {
  id: string;
  name: string;
  phone: string;
  birthDate: string; // YYYY-MM-DD ou ""
  cpf: string;
  address: string;
  addressNotes: string; // ponto de referência, portaria, estacionamento
  profile: PatientProfile;
  responsibleName: string;
  responsiblePhone: string;
  notes: string;
  /** Data/hora em que o paciente (ou responsável) consentiu com o uso dos dados (LGPD). */
  consentAt: string | null;
  active: boolean;
  createdAt: string;
}

export interface Service {
  id: string;
  name: string;
  price: number;
  durationMin: number;
  createdAt: string;
}

/** Pacote de sessões ou mensalidade contratada por um paciente. */
export interface Plan {
  id: string;
  patientId: string;
  serviceId: string | null;
  kind: PlanKind;
  description: string;
  /** Só para pacotes: quantas sessões foram contratadas. */
  totalSessions: number;
  /** Valor total do pacote, ou valor mensal da mensalidade. */
  price: number;
  startDate: string;
  status: PlanStatus;
  createdAt: string;
}

export interface Appointment {
  id: string;
  patientId: string;
  serviceId: string | null;
  planId: string | null;
  seriesId: string | null;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  durationMin: number;
  status: AppointmentStatus;
  /** Valor da sessão avulsa (ignorado quando a sessão faz parte de pacote/mensalidade). */
  price: number;
  notes: string;
  revenueId: string | null;
  notified60: boolean;
  notified30: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Revenue {
  id: string;
  patientId: string | null;
  appointmentId: string | null;
  planId: string | null;
  /** Para mensalidades: mês de referência YYYY-MM. */
  refMonth: string | null;
  value: number;
  date: string; // data de competência / vencimento
  paidAt: string | null; // YYYY-MM-DD
  paymentMethod: PaymentMethod | null;
  status: RevenueStatus;
  description: string;
  receiptNumber: number | null;
  createdAt: string;
}

export interface Expense {
  id: string;
  date: string;
  value: number;
  category: string;
  description: string;
  createdAt: string;
}

export interface ClinicalRecord {
  id: string;
  patientId: string;
  appointmentId: string | null;
  kind: ClinicalKind;
  date: string;
  /** Escala de dor (EVA) de 0 a 10, ou null se não avaliada. */
  pain: number | null;
  data: ClinicalData;
  createdAt: string;
  updatedAt: string;
}

/** Campos do prontuário. Avaliação usa os primeiros, evolução usa os últimos. */
export interface ClinicalData {
  // Avaliação
  complaint?: string; // queixa principal
  history?: string; // história da doença atual / pregressa
  medications?: string;
  exams?: string; // exames complementares
  physicalExam?: string; // inspeção, palpação, ADM, força, testes
  diagnosis?: string; // diagnóstico cinético-funcional
  goals?: string; // objetivos
  plan?: string; // plano terapêutico / conduta
  // Evolução
  subjective?: string; // como o paciente chegou / relato
  procedures?: string; // técnicas e condutas aplicadas
  response?: string; // resposta ao tratamento / observações
  homeCare?: string; // orientações domiciliares
}

/** Dados do profissional usados nos recibos (um registro por conta). */
export interface Profile {
  id: string;
  name: string;
  cpf: string;
  crefito: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  pixKey: string;
  /** Meta de faturamento mensal (R$), mostrada no Painel. 0 = sem meta. */
  monthlyGoal: number;
}

export interface Settings {
  id: "app";
  onboardingDone: boolean;
  pinHash: string | null;
  pinSalt: string | null;
  /** Minutos em segundo plano até pedir o PIN de novo. 0 = só ao reabrir o app. */
  autoLockMinutes: number;
  notificationsEnabledAt: string | null;
}

export const DEFAULT_SETTINGS: Settings = {
  id: "app",
  onboardingDone: false,
  pinHash: null,
  pinSalt: null,
  autoLockMinutes: 5,
  notificationsEnabledAt: null,
};

export const EMPTY_PROFILE: Omit<Profile, "id"> = {
  name: "Léon Gusmão",
  cpf: "",
  crefito: "290902-F",
  phone: "",
  email: "",
  address: "",
  city: "Salvador - BA",
  pixKey: "",
  monthlyGoal: 0,
};

// Horários de atendimento, a cada 30 minutos, das 06:00 às 21:00.
export const TIME_SLOTS: string[] = [];
for (let h = 6; h <= 21; h++) {
  TIME_SLOTS.push(`${String(h).padStart(2, "0")}:00`);
  if (h < 21) TIME_SLOTS.push(`${String(h).padStart(2, "0")}:30`);
}

export const PAYMENT_METHODS: PaymentMethod[] = [
  "Pix",
  "Dinheiro",
  "Cartão de débito",
  "Cartão de crédito",
  "Transferência",
];

export const PATIENT_PROFILES: PatientProfile[] = ["Idoso", "Atleta", "Adulto", "Criança"];

export const EXPENSE_CATEGORIES = [
  "Combustível",
  "Estacionamento",
  "Uber / 99",
  "Material descartável",
  "Equipamentos",
  "Cursos",
  "Crefito / anuidade",
  "Marketing",
  "Impostos",
  "Outros",
];

export const DEFAULT_SERVICES: Omit<Service, "id" | "createdAt">[] = [
  { name: "Avaliação fisioterapêutica", price: 0, durationMin: 60 },
  { name: "Fisioterapia domiciliar", price: 0, durationMin: 60 },
  { name: "Osteopatia", price: 0, durationMin: 60 },
  { name: "RPG", price: 0, durationMin: 60 },
  { name: "Dry needling", price: 0, durationMin: 45 },
  { name: "Fisioterapia esportiva", price: 0, durationMin: 60 },
];
