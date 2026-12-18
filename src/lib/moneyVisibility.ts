import { useSyncExternalStore } from "react";
import { formatCurrency } from "./format";

const KEY = "leon_money_hidden";
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

let hidden = read();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function toggle() {
  hidden = !hidden;
  try {
    localStorage.setItem(KEY, hidden ? "1" : "0");
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

/** Estado compartilhado (Painel + Financeiro) para ocultar valores em R$. */
export function useMoneyVisibility() {
  const isHidden = useSyncExternalStore(subscribe, () => hidden, () => false);
  const fmt = (value: number) => (isHidden ? "R$ ••••" : formatCurrency(value));
  return { hidden: isHidden, toggle, fmt };
}
