
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Navbar from "./components/Navbar";

import Register from "./pages/Register";
import Login from "./pages/Login";
import LoginSelection from "./pages/LoginSelection";
import ReportGarbage from "./pages/ReportGarbage";
import MyReports from "./pages/MyReports";
import AdminDashboard from "./pages/AdminDashboard";
import Home from "./pages/Home";
import Feedback from "./pages/Feedback";
import { LanguageProvider } from "./i18n/LanguageContext";

const isAdminSession = () => {
  if (!localStorage.getItem("token")) return false;

  try {
    return JSON.parse(localStorage.getItem("user") || "{}").role === "admin";
  } catch {
    return false;
  }
};

const isAuthenticatedSession = () => Boolean(localStorage.getItem("token"));

function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <Navbar />

        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/register" element={<Register />} />
          <Route path="/login" element={<LoginSelection />} />
          <Route path="/login/citizen" element={<Login role="user" />} />
          <Route path="/login/admin" element={<Login role="admin" />} />
          <Route path="/report" element={<ReportGarbage />} />
          <Route path="/my-reports" element={<MyReports />} />
          <Route
            path="/feedback"
            element={
              isAuthenticatedSession() ? (
                <Feedback />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />

          <Route
            path="/admin"
            element={
              isAdminSession() ? (
                <AdminDashboard />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
        </Routes>
      </BrowserRouter>
    </LanguageProvider>
  );
}

export default App;
