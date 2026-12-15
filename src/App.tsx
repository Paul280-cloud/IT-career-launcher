import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { RequireAuth } from "./components/RequireAuth";
import { AppLayout } from "./components/AppLayout";
import { WelcomeScreen } from "./screens/welcome/WelcomeScreen";
import { LogInScreen } from "./screens/auth/LogInScreen";
import { SignUpScreen } from "./screens/auth/SignUpScreen";
import { PlaceholderScreen } from "./screens/placeholders/PlaceholderScreen";

const OptimiserScreen = lazy(() => import("./screens/optimiser/OptimiserScreen").then((m) => ({ default: m.OptimiserScreen })));
const AnswersScreen = lazy(() => import("./screens/applications/AnswersScreen").then((m) => ({ default: m.AnswersScreen })));
const InterviewPrepScreen = lazy(() => import("./screens/interview/InterviewPrepScreen").then((m) => ({ default: m.InterviewPrepScreen })));
const ProfileScreen = lazy(() => import("./screens/profile/ProfileScreen").then((m) => ({ default: m.ProfileScreen })));
const MockInterviewScreen = lazy(() => import("./screens/interview/MockInterviewScreen").then((m) => ({ default: m.MockInterviewScreen })));
const CareerScreen = lazy(() => import("./screens/career/CareerScreen").then((m) => ({ default: m.CareerScreen })));
const AnalyticsScreen = lazy(() => import("./screens/analytics/AnalyticsScreen").then((m) => ({ default: m.AnalyticsScreen })));
const ApplyScreen = lazy(() => import("./screens/applications/ApplyScreen").then((m) => ({ default: m.ApplyScreen })));
const ImportCvScreen = lazy(() => import("./screens/profile/ImportCvScreen").then((m) => ({ default: m.ImportCvScreen })));
const DashboardScreen = lazy(() => import("./screens/dashboard/DashboardScreen").then((m) => ({ default: m.DashboardScreen })));
const ApplicationsScreen = lazy(() => import("./screens/applications/ApplicationsScreen").then((m) => ({ default: m.ApplicationsScreen })));
const JobsScreen = lazy(() => import("./screens/jobs/JobsScreen").then((m) => ({ default: m.JobsScreen })));
const AnalyseJobScreen = lazy(() => import("./screens/jobs/AnalyseJobScreen").then((m) => ({ default: m.AnalyseJobScreen })));
const CvsScreen = lazy(() => import("./screens/cvs/CvsScreen").then((m) => ({ default: m.CvsScreen })));
const CvDetailScreen = lazy(() => import("./screens/cvs/CvDetailScreen").then((m) => ({ default: m.CvDetailScreen })));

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
      <Suspense fallback={<p className="p-6 text-on-surface-variant">Loading…</p>}>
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
          path="/apply"
          element={
            <AuthedScreen>
              <ApplyScreen />
            </AuthedScreen>
          }
        />
        <Route
          path="/mock-interview"
          element={
            <AuthedScreen>
              <MockInterviewScreen />
            </AuthedScreen>
          }
        />
        <Route
          path="/career"
          element={
            <AuthedScreen>
              <CareerScreen />
            </AuthedScreen>
          }
        />
        <Route
          path="/analytics"
          element={
            <AuthedScreen>
              <AnalyticsScreen />
            </AuthedScreen>
          }
        />
        <Route
          path="/optimiser"
          element={
            <AuthedScreen>
              <OptimiserScreen />
            </AuthedScreen>
          }
        />
        <Route
          path="/answers"
          element={
            <AuthedScreen>
              <AnswersScreen />
            </AuthedScreen>
          }
        />
        <Route
          path="/interview-prep"
          element={
            <AuthedScreen>
              <InterviewPrepScreen />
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
      </Suspense>
    </AuthProvider>
  );
}
