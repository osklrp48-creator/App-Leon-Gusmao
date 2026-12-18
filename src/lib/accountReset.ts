import { db } from "../db/db";
import { ALL_TABLES } from "./cloudRepo";
import { supabase } from "./supabaseClient";

/**
 * "Esqueci meu PIN": o PIN é só uma trava local. Sai da conta neste
 * aparelho e limpa o cache local; ao entrar de novo, os dados voltam da nuvem.
 */
export async function signOutAndResetLocalLock(): Promise<void> {
  await supabase.auth.signOut();
  await db.delete();
  localStorage.clear();
  sessionStorage.clear();
  window.location.reload();
}

/** Configurações > "Apagar todos os dados": exclusão definitiva na nuvem e no aparelho. */
export async function wipeAllCloudAndLocalData(): Promise<void> {
  const { data } = await supabase.auth.getUser();
  const userId = data.user?.id;
  if (userId) {
    // Ordem importa por causa das chaves estrangeiras: dependentes primeiro.
    const order = ["clinical_records", "revenues", "appointments", "plans", "expenses", "services", "patients", "profile"];
    for (const table of order.filter((t) => ALL_TABLES.includes(t))) {
      const { error } = await supabase.from(table).delete().eq("user_id", userId);
      if (error) throw new Error(error.message);
    }
  }
  await supabase.auth.signOut();
  await db.delete();
  localStorage.clear();
  sessionStorage.clear();
  window.location.reload();
}
