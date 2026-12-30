import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { menuItems } from "../layouts/menu";
import { logoutAdmin } from "../services/adminService";
import { useNotifikasi } from "../hooks/useNotifikasi";
import logoImg from "../assets/logo.png";

// Modal konfirmasi keluar
function ModalLogout({ onClose, onConfirm }) {
  // Tombol Escape menutup modal
  useEffect(() => {
    const tekan = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", tekan);
    return () => document.removeEventListener("keydown", tekan);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="judul-logout"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Latar */}
      <div className="absolute inset-0 bg-ink/50" onClick={onClose} />

      {/* Panel */}
      <div className="relative w-full max-w-sm rounded-2xl border border-line bg-white p-6 text-center shadow-2xl">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
          <LogOut size={22} />
        </span>

        <h3 id="judul-logout" className="mt-4 text-card font-semibold text-ink">
          Keluar dari akun?
        </h3>
        <p className="mt-1.5 text-body leading-relaxed text-muted">
          Anda perlu masuk kembali untuk mengakses InfoSphere. Siaran yang sedang
          berjalan tidak ikut berhenti.
        </p>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="h-10 flex-1 cursor-pointer rounded-lg border border-line text-body font-medium text-ink transition hover:bg-surface"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-10 flex-1 cursor-pointer rounded-lg bg-danger text-body font-semibold text-white transition hover:bg-danger/90"
          >
            Keluar
          </button>
        </div>
      </div>
    </div>
  );
}

// Sidebar
function Sidebar() {
  const navigate = useNavigate();
  const tampilkanNotifikasi = useNotifikasi();
  const [showLogout, setShowLogout] = useState(false);

  const handleConfirmLogout = () => {
    logoutAdmin();
    setShowLogout(false);
    navigate("/login");
    tampilkanNotifikasi("Anda telah keluar dari InfoSphere", "info", "Sampai jumpa");
  };

  return (
    <>
      <aside className="w-60 shrink-0 self-start sticky top-0 h-screen bg-dark text-white flex flex-col">
        {/* Brand */}
        <div className="h-18 px-6 flex items-center gap-3 border-b border-white/10">
          <img
            src={logoImg}
            alt="Logo InfoSphere"
            className="w-10 h-10 rounded-lg object-contain bg-white p-1 shadow-sm"
          />
          <span>
            <span className="block text-body font-semibold">InfoSphere</span>
            <span className="block text-caption text-white/60">Sistem Manajemen</span>
          </span>
        </div>

        {/* Menu */}
        <nav className="flex-1 px-4 py-6 overflow-y-auto">
          <ul className="space-y-1">
            {menuItems.map(({ label, path, icon: Icon }) => (
              <li key={path}>
                <NavLink
                  to={path}
                  className={({ isActive }) =>
                    "flex items-center gap-3 h-10 px-3 rounded-lg text-body font-medium " +
                    (isActive
                      ? "bg-white/10 text-white"
                      : "text-white/70 hover:bg-white/5 hover:text-white")
                  }
                >
                  <Icon size={18} />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {/* Logout */}
        <div className="px-4 py-4 border-t border-white/10">
          <button
            type="button"
            onClick={() => setShowLogout(true)}
            className="w-full flex items-center gap-3 h-10 px-3 rounded-lg text-body font-medium text-white/70 hover:bg-white/5 hover:text-white transition cursor-pointer"
          >
            <LogOut size={18} />
            Keluar
          </button>
        </div>
      </aside>

      {showLogout && (
        <ModalLogout
          onClose={() => setShowLogout(false)}
          onConfirm={handleConfirmLogout}
        />
      )}
    </>
  );
}

export default Sidebar;