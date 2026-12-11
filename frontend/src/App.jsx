import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import TeachersPage from "./pages/TeachersPage";
import ClassroomsPage from "./pages/ClassroomsPage";
import SemestersPage from "./pages/SemestersPage";
import TimeSlotsPage from "./pages/TimeSlotsPage";
import SubjectsPage from "./pages/SubjectsPage";
import AvailabilityPage from "./pages/AvailabilityPage";
import GeneratePage from "./pages/GeneratePage";
import TimetablesPage from "./pages/TimetablesPage";
import PublicTimetablePage from "./pages/PublicTimetablePage";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/view" element={<PublicTimetablePage />} />
          <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/teachers" element={<ProtectedRoute><TeachersPage /></ProtectedRoute>} />
          <Route path="/classrooms" element={<ProtectedRoute><ClassroomsPage /></ProtectedRoute>} />
          <Route path="/semesters" element={<ProtectedRoute><SemestersPage /></ProtectedRoute>} />
          <Route path="/time-slots" element={<ProtectedRoute><TimeSlotsPage /></ProtectedRoute>} />
          <Route path="/subjects" element={<ProtectedRoute><SubjectsPage /></ProtectedRoute>} />
          <Route path="/availability" element={<ProtectedRoute><AvailabilityPage /></ProtectedRoute>} />
          <Route path="/generate" element={<ProtectedRoute><GeneratePage /></ProtectedRoute>} />
          <Route path="/timetables" element={<ProtectedRoute><TimetablesPage /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
