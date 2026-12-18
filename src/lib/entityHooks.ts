import { cloudRepo, type Repo } from "./cloudRepo";
import { useCloudCollection } from "./useCloudCollection";

function hookFor<T extends { id: string }>(repo: Repo<T>) {
  return () => useCloudCollection<Record<string, unknown>, T>({ table: repo.table, mapRow: repo.mapRow, mirror: repo.mirror });
}

export const useProfileRows = hookFor(cloudRepo.profile);
export const usePatients = hookFor(cloudRepo.patients);
export const useServices = hookFor(cloudRepo.services);
export const usePlans = hookFor(cloudRepo.plans);
export const useAppointments = hookFor(cloudRepo.appointments);
export const useRevenues = hookFor(cloudRepo.revenues);
export const useExpenses = hookFor(cloudRepo.expenses);
export const useClinicalRecords = hookFor(cloudRepo.clinical);
