import { Routes, Route, Navigate } from "react-router-dom";

import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import HostelFees from "./pages/HostelFees";
import Students from "./pages/Students";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Fee from "./pages/Fee";
import StudentFees from "./pages/StudentFees";
import UnknownPayments from "./pages/UnknownPayments";
import FeeStats from "./pages/FeeStatistics";


function App() {

  const token = localStorage.getItem("token");

  return (
    <Routes>

      {/* Auth Pages */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Protected Pages */}

      <Route
        path="/dashboard"
        element={
          token
            ? <Layout pageTitle="Dashboard"><Dashboard /></Layout>
            : <Navigate to="/login" />
        }
      />
      
      <Route
        path="/fee"
        element={
          token
            ? <Layout pageTitle="Fee"><Fee /></Layout>
            : <Navigate to="/login" />
        }
      />

      <Route
        path="/hostel-expenses"
        element={
          token
            ? <Layout pageTitle="Hostel Expenses"><HostelFees /></Layout>
            : <Navigate to="/login" />
        }
      />

      <Route path="/fee-stats" element={token
            ? <Layout pageTitle="Fee Statistics"><FeeStats /></Layout>
            : <Navigate to="/login" />} />

      <Route
        path="/students"
        element={
          token
            ? <Layout pageTitle="Students"><Students /></Layout>
            : <Navigate to="/login" />
        }
      />

      <Route
        path="/student-fees"
        element={
          token
            ? <Layout pageTitle="Student Fees"><StudentFees /></Layout>
            : <Navigate to="/login" />
        }
      />

      <Route
        path="/unknown-payments"
        element={
          token
            ? <Layout pageTitle="Unknown Payments"><UnknownPayments /></Layout>
            : <Navigate to="/login" />
        }
      />

      {/* Default Route */}
      <Route path="*" element={<Navigate to="/login" />} />

    </Routes>
  );
}

export default App;
