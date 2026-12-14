import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/layout/Layout';
import { Dashboard } from './pages/Dashboard';
import { FactoryDashboard } from './pages/FactoryDashboard';
import { SectorDashboard } from './pages/SectorDashboard';
import { Letters } from './pages/Letters';
import { Secretariat } from './pages/Secretariat';
import { HR } from './pages/HR';
import { Meetings } from './pages/Meetings';
import { Tasks } from './pages/Tasks';
import { Contracts } from './pages/Contracts';
import { Procurement } from './pages/Procurement';
import { Assets } from './pages/Assets';
import { Support } from './pages/Support';
import { Documents } from './pages/Documents';
import { Notifications } from './pages/Notifications';
import { SearchPage } from './pages/Search';
import { AIAssistant } from './pages/AIAssistant';
import { Workflows } from './pages/Workflows';
import { Reports } from './pages/Reports';
import { Forms } from './pages/Forms';
import { Backup } from './pages/Backup';
import { SystemControl } from './pages/SystemControl';
import { Users } from './pages/Users';
import { Settings } from './pages/Settings';
import { Login } from './pages/Login';
import { Cartable } from './pages/Cartable';
import { AuditLog } from './pages/AuditLog';
import { Analytics } from './pages/Analytics';
import { Insights } from './pages/Insights';
import { Scan } from './pages/Scan';
import { Integrations } from './pages/Integrations';
import { Verify } from './pages/Verify';
import { Appearance } from './pages/Appearance';
import { CEODashboard } from './pages/CEODashboard';
import { AICenter } from './pages/AICenter';
import { OrgStructure } from './pages/OrgStructure';
import { Roadmap } from './pages/Roadmap';
import { TrainingCenter } from './pages/TrainingCenter';
import { Quality } from './pages/Quality';
import { EnterpriseModulePage } from './pages/EnterpriseModule';
import { enterpriseModules } from './data/enterpriseModules';

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/verify/:code" element={<Verify />} />
            <Route path="/verify" element={<Verify />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/dashboard/factory" element={<FactoryDashboard />} />
                <Route path="/dashboard/sector/:sector" element={<SectorDashboard />} />
                <Route path="/dashboard/ceo" element={<CEODashboard />} />
                <Route path="/org" element={<OrgStructure />} />
                <Route path="/roadmap" element={<Roadmap />} />
                <Route path="/training" element={<TrainingCenter />} />
                <Route path="/quality" element={<Quality />} />
                <Route path="/ai/hub" element={<AICenter />} />
                {enterpriseModules.map((module) => (
                  <Route key={module.id} path={module.path} element={<EnterpriseModulePage moduleId={module.id} />} />
                ))}
                <Route path="/letters" element={<Letters />} />
                <Route path="/secretariat" element={<Secretariat />} />
                <Route path="/documents" element={<Documents />} />
                <Route path="/hr" element={<HR />} />
                <Route path="/meetings" element={<Meetings />} />
                <Route path="/tasks" element={<Tasks />} />
                <Route path="/contracts" element={<Contracts />} />
                <Route path="/procurement" element={<Procurement />} />
                <Route path="/assets" element={<Assets />} />
                <Route path="/support" element={<Support />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/ai" element={<AIAssistant />} />
                <Route path="/workflows" element={<Workflows />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/forms" element={<Forms />} />
                <Route path="/backup" element={<Backup />} />
                <Route path="/system" element={<SystemControl />} />
                <Route path="/users" element={<Users />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/appearance" element={<Appearance />} />
                <Route path="/cartable" element={<Cartable />} />
                <Route path="/audit" element={<AuditLog />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/insights" element={<Insights />} />
                <Route path="/scan" element={<Scan />} />
                <Route path="/integrations" element={<Integrations />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AppProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}