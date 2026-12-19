import { useEffect } from "react";
import { HashRouter, Route, Routes } from "react-router-dom";
import { BottomNav } from "./components/BottomNav";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { LockProvider, useLock } from "./contexts/LockContext";
import { ToastProvider } from "./contexts/ToastContext";
import { ensureSettings } from "./db/db";
import { seedDefaultServices } from "./lib/cloudRepo";
import { AuthGate } from "./screens/auth/AuthGate";
import { NewPassword } from "./screens/auth/NewPassword";
import { PinLock } from "./screens/pin/PinLock";
import { PinSetup } from "./screens/pin/PinSetup";
import { Dashboard } from "./screens/Dashboard";
import { PatientsList } from "./screens/patients/PatientsList";
import { PatientDetail } from "./screens/patients/PatientDetail";
import { Agenda } from "./screens/agenda/Agenda";
import { Financeiro } from "./screens/finance/Financeiro";
import { Services } from "./screens/Services";
import { ProfileScreen } from "./screens/ProfileScreen";
import { Privacy } from "./screens/Privacy";
import { Settings } from "./screens/Settings";
import { More } from "./screens/More";

function Gate() {
  const { session, loading: authLoading, recovering } = useAuth();
  const { onboardingDone, unlocked } = useLock();

  useEffect(() => {
    ensureSettings();
  }, []);

  useEffect(() => {
    if (session) seedDefaultServices().catch((err) => console.error("Falha ao criar serviços padrão", err));
  }, [session?.user.id]);

  if (authLoading) return null;
  if (recovering && session) return <NewPassword />;
  if (!session) return <AuthGate />;
  if (!onboardingDone) return <PinSetup />;
  if (!unlocked) return <PinLock />;

  return (
    <HashRouter>
      <div className="app-shell">
        <main className="app-main">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/agenda" element={<Agenda />} />
            <Route path="/pacientes" element={<PatientsList />} />
            <Route path="/pacientes/:id" element={<PatientDetail />} />
            <Route path="/financeiro" element={<Financeiro />} />
            <Route path="/mais" element={<More />} />
            <Route path="/servicos" element={<Services />} />
            <Route path="/perfil" element={<ProfileScreen />} />
            <Route path="/privacidade" element={<Privacy />} />
            <Route path="/configuracoes" element={<Settings />} />
          </Routes>
        </main>
        <BottomNav />
      </div>
    </HashRouter>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <LockProvider>
          <Gate />
        </LockProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
