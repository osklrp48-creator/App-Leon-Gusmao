import { createClient } from "@supabase/supabase-js";

const url = import.meta.env?.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined;

export const RECOVERY_KEY = "leon_password_recovery";
export const AUTH_ERROR_KEY = "leon_auth_link_error";

// Links de "esqueci minha senha" chegam com os dados no hash da URL
// (#access_token=...&type=recovery). Guardamos a informação antes de o
// Supabase consumir o hash, para mostrar a tela de nova senha.
if (typeof window !== "undefined" && window.location.hash) {
  const params = new URLSearchParams(window.location.hash.replace(/^#\/?/, ""));
  if (params.get("type") === "recovery") sessionStorage.setItem(RECOVERY_KEY, "1");
  const linkError = params.get("error_description");
  if (linkError) sessionStorage.setItem(AUTH_ERROR_KEY, linkError.replace(/\+/g, " "));
}

export const isCloudConfigured = Boolean(url && anonKey);

// When env vars are missing (e.g. local dev without a .env file yet) we still
// export a client so imports don't crash; every call will simply fail until
// the project is configured. The app surfaces isCloudConfigured to show a
// clear setup message instead of cryptic network errors.
export const supabase = createClient(
  url || "https://placeholder.supabase.co",
  anonKey || "placeholder-anon-key"
);
