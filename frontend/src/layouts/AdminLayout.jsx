import { Navigate, Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import AreaNotifikasi from "../components/AreaNotifikasi";

// Kerangka semua halaman admin. Isi halaman tampil di <Outlet />.
function AdminLayout() {
  // Tanpa token, langsung ke halaman login
  if (!localStorage.getItem("infosphere_token")) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex min-h-screen bg-surface">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <Header />
        <main className="flex-1 p-8">
          <AreaNotifikasi />
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;