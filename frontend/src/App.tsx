import { Routes, Route } from "react-router-dom";
import Dashboard from "./pages/dashboard/Dashboard";
import PublicLayout from "./layouts/publicLayout/PublicLayout";
import AuthLayout from "./layouts/authLayout/AuthLayout";
import AdminLayout from "./layouts/adminLayout/AdminLayout";
import Home from "./pages/home/Home";
import Catalog from "./pages/catalog/Catalog";
import Login from "./pages/login/Login";
import Register from "./pages/register/Register";
import VerifyEmail from "./pages/verifyEmail/VerifyEmail";
import ForgotPassword from "./pages/passwordReset/ForgotPassword";
import ResetPassword from "./pages/passwordReset/ResetPassword";
import Events from "./pages/events/Events";
import Community from "./pages/community/Community";
import AdminReviews from "./pages/adminReviews/AdminReviews";
import Activities from "./pages/activities/Activities";
import ScrollToTop from "./components/scrollToTop/ScrollToTop";

function App() {
  return (
    <div>
      <ScrollToTop />
      <main>
        <Routes>
          {/* layout per le pagine pubbliche */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/activities" element={<Activities />} />
          </Route>

          {/* layout per le pagine del login o registrazione */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
          </Route>

          {/* layot per l'area amministrativa*/}
          <Route element={<AdminLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/dashboard/events" element={<Events />} />
            <Route path="/dashboard/catalog" element={<Catalog />} />
            <Route path="/dashboard/community" element={<Community />} />
            <Route path="/dashboard/reviews" element={<AdminReviews />} />
          </Route>
        </Routes>
      </main>
    </div>
  );
}

export default App;
