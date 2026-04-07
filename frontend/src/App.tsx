import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "./hooks/useAuth";
import { ThemeProvider } from "./hooks/useTheme";
import Layout from "./components/Layout";
import LoginPage from "./pages/Login";
import DashboardPage from "./pages/Dashboard";
import OSListPage from "./pages/OSList";
import OSDetailPage from "./pages/OSDetail";
import ClientsPage from "./pages/Clients";
import VehiclesPage from "./pages/Vehicles";
import MechanicsPage from "./pages/Mechanics";
import FinancialPage from "./pages/Financial";
import CatalogPage from "./pages/Catalog";
import VehicleHistory from "./pages/VehicleHistory";
import Reports from "./pages/Reports";
import ScheduleConfig from "./pages/ScheduleConfig";
import AppointmentsList from "./pages/AppointmentsList";
import PublicBooking from "./pages/PublicBooking";
import PublicClientRegister from "./pages/PublicClientRegister";
import Profile from "./pages/Profile";
import UsersManagement from "./pages/UsersManagement";
import { DialogProvider } from "./hooks/useDialog";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", background: "#0A0A0C" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 36, marginBottom: 12 }}>⚙️</div>
        <div style={{ color: "#FF5C00", fontFamily: "sans-serif", fontSize: 14 }}>Carregando...</div>
      </div>
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ThemeProvider>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <DialogProvider>
        <BrowserRouter>
          <Toaster position="top-right" toastOptions={{
            style: { background: "#1E1E26", color: "#E8E8EC", border: "1px solid #2A2A30", borderRadius: 10 },
            success: { iconTheme: { primary: "#FF5C00", secondary: "#fff" } },
          }} />
          <Routes>
            <Route path="/agendar" element={<PublicBooking />} />
            <Route path="/cadastro" element={<PublicClientRegister />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="os" element={<OSListPage />} />
              <Route path="os/:id" element={<OSDetailPage />} />
              <Route path="clients" element={<ClientsPage />} />
              <Route path="vehicles" element={<VehiclesPage />} />
              <Route path="mechanics" element={<MechanicsPage />} />
              <Route path="financial" element={<FinancialPage />} />
              <Route path="catalog" element={<CatalogPage />} />
              <Route path="/veiculos/:id/historico" element={<VehicleHistory />} />
              <Route path="/relatorios" element={<Reports />} />
              <Route path="agendamentos" element={<AppointmentsList />} />
              <Route path="configuracoes/horarios" element={<ScheduleConfig />} />
              <Route path="perfil" element={<Profile />} />
              <Route path="usuarios" element={<UsersManagement />} />
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
        </DialogProvider>
      </AuthProvider>
    </QueryClientProvider>
    </ThemeProvider>
  );
}