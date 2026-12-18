import type { Appointment } from "../../db/types";
import { useAppointments, useClinicalRecords, usePatients, usePlans, useRevenues, useServices } from "../../lib/entityHooks";

/** Carrega tudo que o cartão de atendimento precisa, com índices por id. */
export function useAgendaData() {
  const appointments = useAppointments();
  const patients = usePatients();
  const services = useServices();
  const plans = usePlans();
  const revenues = useRevenues();
  const records = useClinicalRecords();

  const loading = [appointments, patients, services, plans, revenues, records].some((r) => r.loading);
  const patientById = new Map(patients.data.map((p) => [p.id, p]));
  const serviceById = new Map(services.data.map((s) => [s.id, s]));
  const planById = new Map(plans.data.map((p) => [p.id, p]));
  const revenueById = new Map(revenues.data.map((r) => [r.id, r]));
  const recordAppointments = new Set(records.data.map((r) => r.appointmentId).filter(Boolean) as string[]);

  const cardProps = (a: Appointment) => ({
    appointment: a,
    patient: patientById.get(a.patientId),
    service: a.serviceId ? serviceById.get(a.serviceId) : undefined,
    plan: a.planId ? planById.get(a.planId) : undefined,
    revenue: a.revenueId ? revenueById.get(a.revenueId) : undefined,
    hasRecord: recordAppointments.has(a.id),
  });

  return {
    loading,
    appointments: appointments.data,
    patients: patients.data,
    plans: plans.data,
    revenues: revenues.data,
    records: records.data,
    services: services.data,
    patientById,
    cardProps,
  };
}
