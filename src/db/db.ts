import Dexie, { type Table } from "dexie";
import type { Appointment, Settings } from "./types";
import { DEFAULT_SETTINGS } from "./types";

/** Espelho mínimo para os lembretes do service worker (sem dados clínicos). */
export interface MirrorPatient {
  id: string;
  name: string;
}

export type MirrorAppointment = Pick<
  Appointment,
  "id" | "patientId" | "date" | "time" | "status" | "notified60" | "notified30"
>;

export class AppDB extends Dexie {
  patients!: Table<MirrorPatient, string>;
  appointments!: Table<MirrorAppointment, string>;
  settings!: Table<Settings, string>;

  constructor() {
    super("leon_fisio");
    this.version(1).stores({
      patients: "id",
      appointments: "id, date, status",
      settings: "id",
    });
  }
}

export const db = new AppDB();

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export async function ensureSettings(): Promise<Settings> {
  const existing = await db.settings.get("app");
  if (existing) return { ...DEFAULT_SETTINGS, ...existing };
  await db.settings.put(DEFAULT_SETTINGS);
  return DEFAULT_SETTINGS;
}
