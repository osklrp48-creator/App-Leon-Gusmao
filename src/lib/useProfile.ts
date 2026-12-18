import type { Profile } from "../db/types";
import { EMPTY_PROFILE } from "../db/types";
import { uid } from "../db/db";
import { cloudRepo } from "./cloudRepo";
import { useProfileRows } from "./entityHooks";

export function useProfile() {
  const { data, loading } = useProfileRows();
  const row = data[0];
  const profile: Profile = { id: row?.id ?? "", ...EMPTY_PROFILE, ...stripEmpty(row) };
  const save = async (patch: Omit<Profile, "id">) => {
    if (row) await cloudRepo.profile.update(row.id, patch);
    else await cloudRepo.profile.add({ id: uid(), ...patch });
  };
  return { profile, loading, save, saved: !!row };
}

function stripEmpty(row: Profile | undefined): Partial<Profile> {
  if (!row) return {};
  const out: Partial<Profile> = {};
  for (const [k, v] of Object.entries(row)) if (v !== "" && v !== null) (out as Record<string, unknown>)[k] = v;
  return out;
}
