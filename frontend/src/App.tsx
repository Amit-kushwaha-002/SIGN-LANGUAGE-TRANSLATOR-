import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeSettingsProvider } from './context/ThemeSettingsContext';
import { AppLayout } from './layouts/AppLayout';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })),
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const TranslatorPage = lazy(() =>
  import('./pages/TranslatorPage').then((m) => ({ default: m.TranslatorPage })),
);
const TextToSignPage = lazy(() =>
  import('./pages/TextToSignPage').then((m) => ({ default: m.TextToSignPage })),
);
const VoiceToSignPage = lazy(() =>
  import('./pages/VoiceToSignPage').then((m) => ({ default: m.VoiceToSignPage })),
);
const LearnPage = lazy(() =>
  import('./pages/LearnPage').then((m) => ({ default: m.LearnPage })),
);
const DictionaryPage = lazy(() =>
  import('./pages/DictionaryPage').then((m) => ({ default: m.DictionaryPage })),
);
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })),
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);

function PageLoader() {
  return (
    <div className="p-8 text-center text-xs text-text-secondary">Loading view...</div>
  );
}

export function App() {
  return (
    <ThemeSettingsProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              <Route
                path="/dashboard"
                element={
                  <AppLayout>
                    <DashboardPage />
                  </AppLayout>
                }
              />
              <Route
                path="/translator"
                element={
                  <AppLayout>
                    <TranslatorPage />
                  </AppLayout>
                }
              />
              <Route
                path="/text-to-sign"
                element={
                  <AppLayout>
                    <TextToSignPage />
                  </AppLayout>
                }
              />
              <Route
                path="/voice-to-sign"
                element={
                  <AppLayout>
                    <VoiceToSignPage />
                  </AppLayout>
                }
              />
              <Route
                path="/learn"
                element={
                  <AppLayout>
                    <LearnPage />
                  </AppLayout>
                }
              />
              <Route
                path="/dictionary"
                element={
                  <AppLayout>
                    <DictionaryPage />
                  </AppLayout>
                }
              />
              <Route
                path="/history"
                element={
                  <AppLayout>
                    <HistoryPage />
                  </AppLayout>
                }
              />
              <Route
                path="/settings"
                element={
                  <AppLayout>
                    <SettingsPage />
                  </AppLayout>
                }
              />
              <Route
                path="/about"
                element={
                  <AppLayout>
                    <AboutPage />
                  </AppLayout>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeSettingsProvider>
  );
}

export default App;
