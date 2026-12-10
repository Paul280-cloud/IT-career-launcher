import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { RequireAuth } from "./components/RequireAuth";
import { AppLayout } from "./components/AppLayout";
import { WelcomeScreen } from "./screens/welcome/WelcomeScreen";
import { LogInScreen } from "./screens/auth/LogInScreen";
import { SignUpScreen } from "./screens/auth/SignUpScreen";
import { ProfileScreen } from "./screens/profile/ProfileScreen";
import { ImportCvScreen } from "./screens/profile/ImportCvScreen";
import { DashboardScreen } from "./screens/dashboard/DashboardScreen";
import { ApplicationsScreen } from "./screens/applications/ApplicationsScreen";
import { PlaceholderScreen } from "./screens/placeholders/PlaceholderScreen";
import { JobsScreen } from "./screens/jobs/JobsScreen";
import { AnalyseJobScreen } from "./screens/jobs/AnalyseJobScreen";
import { CvsScreen } from "./screens/cvs/CvsScreen";
import { CvDetailScreen } from "./screens/cvs/CvDetailScreen";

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
          path="/profile/import"
          element={
            <AuthedScreen>
              <ImportCvScreen />
            </AuthedScreen>
          }
        />
        <Route
          path="/jobs"
          element={
            <AuthedScreen>
              <JobsScreen />
            </AuthedScreen>
          }
        />
        <Route
          path="/analyse/:jobId"
          element={
            <AuthedScreen>
              <AnalyseJobScreen />
            </AuthedScreen>
          }
        />
        <Route
          path="/analyse"
          element={
            <AuthedScreen>
              <PlaceholderScreen
                title="Analyse Job"
                note="Pick a job from Find IT Jobs to see its full breakdown."
              />
            </AuthedScreen>
          }
        />
        <Route
          path="/cvs"
          element={
            <AuthedScreen>
              <CvsScreen />
            </AuthedScreen>
          }
        />
        <Route
          path="/cvs/:cvId"
          element={
            <AuthedScreen>
              <CvDetailScreen />
            </AuthedScreen>
          }
        />
        <Route
          path="/applications"
          element={
            <AuthedScreen>
              <ApplicationsScreen />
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
