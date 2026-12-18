import { db, uid } from "../db/db";
import { supabase } from "./supabaseClient";
import type {
  Appointment,
  ClinicalRecord,
  Expense,
  Patient,
  Plan,
  Profile,
  Revenue,
  Service,
} from "../db/types";
import { DEFAULT_SERVICES } from "../db/types";

// O app usa camelCase; o Postgres usa snake_case. A conversão é automática
// (campo a campo, só no primeiro nível — o jsonb "data" do prontuário fica
// como está). Campos numeric voltam do Postgres como número ou texto,
// então são normalizados com Number().

type Row = Record<string, unknown>;

const toSnake = (k: string) => k.replace(/[A-Z0-9]+/g, (m) => `_${m.toLowerCase()}`);
const toCamel = (k: string) => k.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

function rowToEntity<T>(row: Row, numeric: string[]): T {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === "user_id") continue;
    const key = toCamel(k);
    out[key] = numeric.includes(key) && v !== null ? Number(v) : v;
  }
  return out as T;
}

function entityToRow(entity: Row): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(entity)) {
    if (v === undefined) continue;
    out[toSnake(k)] = v;
  }
  return out;
}

function check(result: { error: { message: string } | null }) {
  if (result.error) throw new Error(result.error.message);
}

export interface Repo<T extends { id: string }> {
  table: string;
  mapRow: (row: Row) => T;
  mirror?: (rows: T[]) => Promise<void>;
  add: (item: T) => Promise<void>;
  addMany: (items: T[]) => Promise<void>;
  update: (id: string, patch: Partial<T>) => Promise<void>;
  remove: (id: string) => Promise<void>;
  removeWhere: (column: keyof T & string, value: string) => Promise<void>;
  list: () => Promise<T[]>;
}

function makeRepo<T extends { id: string }>(
  table: string,
  numeric: string[] = [],
  mirror?: (rows: T[]) => Promise<void>
): Repo<T> {
  const mapRow = (row: Row) => rowToEntity<T>(row, numeric);
  return {
    table,
    mapRow,
    mirror,
    async add(item) {
      check(await supabase.from(table).insert(entityToRow(item as Row)));
    },
    async addMany(items) {
      if (items.length === 0) return;
      check(await supabase.from(table).insert(items.map((i) => entityToRow(i as Row))));
    },
    async update(id, patch) {
      const row = entityToRow(patch as Row);
      delete row.id;
      delete row.created_at;
      check(await supabase.from(table).update(row).eq("id", id));
    },
    async remove(id) {
      check(await supabase.from(table).delete().eq("id", id));
    },
    async removeWhere(column, value) {
      check(await supabase.from(table).delete().eq(toSnake(column), value));
    },
    async list() {
      const { data, error } = await supabase.from(table).select("*");
      if (error) throw new Error(error.message);
      return ((data ?? []) as Row[]).map(mapRow);
    },
  };
}

// Espelho local (IndexedDB) só do necessário para o service worker montar
// os lembretes: consultas e nomes de pacientes. Nada de prontuário.
async function mirrorPatients(rows: Patient[]) {
  await db.transaction("rw", db.patients, async () => {
    await db.patients.clear();
    await db.patients.bulkPut(rows.map((p) => ({ id: p.id, name: p.name })));
  });
}

async function mirrorAppointments(rows: Appointment[]) {
  await db.transaction("rw", db.appointments, async () => {
    await db.appointments.clear();
    await db.appointments.bulkPut(
      rows.map((a) => ({
        id: a.id,
        patientId: a.patientId,
        date: a.date,
        time: a.time,
        status: a.status,
        notified60: a.notified60,
        notified30: a.notified30,
      }))
    );
  });
}

export const cloudRepo = {
  profile: makeRepo<Profile>("profile", ["monthlyGoal"]),
  patients: makeRepo<Patient>("patients", [], mirrorPatients),
  services: makeRepo<Service>("services", ["price", "durationMin"]),
  plans: makeRepo<Plan>("plans", ["price", "totalSessions"]),
  appointments: makeRepo<Appointment>("appointments", ["price", "durationMin"], mirrorAppointments),
  revenues: makeRepo<Revenue>("revenues", ["value", "receiptNumber"]),
  expenses: makeRepo<Expense>("expenses", ["value"]),
  clinical: makeRepo<ClinicalRecord>("clinical_records", ["pain"]),
};

export const ALL_TABLES = Object.values(cloudRepo).map((r) => r.table);

export async function seedDefaultServices(): Promise<void> {
  const existing = await cloudRepo.services.list();
  if (existing.length > 0) return;
  const now = new Date().toISOString();
  await cloudRepo.services.addMany(DEFAULT_SERVICES.map((s) => ({ ...s, id: uid(), createdAt: now })));
}
