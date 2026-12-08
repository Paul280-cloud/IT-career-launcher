import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { RequireAuth } from "./components/RequireAuth";
import { AppLayout } from "./components/AppLayout";
import { WelcomeScreen } from "./screens/welcome/WelcomeScreen";
import { LogInScreen } from "./screens/auth/LogInScreen";
import { SignUpScreen } from "./screens/auth/SignUpScreen";
import { ProfileScreen } from "./screens/profile/ProfileScreen";
import { DashboardScreen } from "./screens/dashboard/DashboardScreen";
import { PlaceholderScreen } from "./screens/placeholders/PlaceholderScreen";

function AuthedScreen({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <AppLayout>{children}</AppLayout>
    </RequireAuth>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<WelcomeScreen />} />
        <Route path="/login" element={<LogInScreen />} />
        <Route path="/signup" element={<SignUpScreen />} />

        <Route
          path="/dashboard"
          element={
            <AuthedScreen>
              <DashboardScreen />
            </AuthedScreen>
          }
        />
        <Route
          path="/profile"
          element={
            <AuthedScreen>
              <ProfileScreen />
            </AuthedScreen>
          }
        />
        <Route
          path="/jobs"
          element={
            <AuthedScreen>
              <PlaceholderScreen
                title="Find IT Jobs"
                note="Paste a job URL here to get an employer legitimacy check and a fit score, once that phase is built."
              />
            </AuthedScreen>
          }
        />
        <Route
          path="/analyse"
          element={
            <AuthedScreen>
              <PlaceholderScreen
                title="Analyse Job"
                note="A detailed breakdown of a single job posting against your profile will live here."
              />
            </AuthedScreen>
          }
        />
        <Route
          path="/cvs"
          element={
            <AuthedScreen>
              <PlaceholderScreen
                title="My CVs"
                note="Tailored CVs generated from your master profile, one per application, will be listed here."
              />
            </AuthedScreen>
          }
        />
        <Route
          path="/applications"
          element={
            <AuthedScreen>
              <PlaceholderScreen
                title="Applications"
                note="Track every application's status — analysed, submitted, interviewing, offer, closed."
              />
            </AuthedScreen>
          }
        />
        <Route
          path="/interview-prep"
          element={
            <AuthedScreen>
              <PlaceholderScreen
                title="Interview Preparation"
                note="Interview prep notes and mock interview practice will live here."
              />
            </AuthedScreen>
          }
        />
        <Route
          path="/settings"
          element={
            <AuthedScreen>
              <PlaceholderScreen
                title="Settings"
                note="Account and application preferences will live here."
              />
            </AuthedScreen>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
