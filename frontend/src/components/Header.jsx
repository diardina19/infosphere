import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Home, ChevronRight, ChevronDown, User, LogOut } from "lucide-react";
import { menuItems } from "../layouts/menu";
import { getCurrentAdmin, logoutAdmin } from "../services/adminService";

function Header() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  // Judul halaman, termasuk halaman turunan seperti /playlist/3
  const current = menuItems.find(
    (item) => pathname === item.path || pathname.startsWith(item.path + "/")
  );

  const [currentUser, setCurrentUser] = useState(() => getCurrentAdmin());
  const [menuBuka, setMenuBuka] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleUpdate = (e) => {
      if (e.detail) {
        setCurrentUser(e.detail);
      }
    };
    window.addEventListener("admin-profile-updated", handleUpdate);
    return () => {
      window.removeEventListener("admin-profile-updated", handleUpdate);
    };
  }, []);

  // Tutup menu saat klik di luar atau menekan Escape
  useEffect(() => {
    if (!menuBuka) return;

    const klikLuar = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuBuka(false);
      }
    };
    const tekanTombol = (e) => {
      if (e.key === "Escape") setMenuBuka(false);
    };

    document.addEventListener("mousedown", klikLuar);
    document.addEventListener("keydown", tekanTombol);
    return () => {
      document.removeEventListener("mousedown", klikLuar);
      document.removeEventListener("keydown", tekanTombol);
    };
  }, [menuBuka]);

  const userName = currentUser?.name || "Admin";
  const initials = userName
    .split(" ")
    .map((word) => word[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

    function handleKeluar() {
    logoutAdmin();
    setMenuBuka(false);
    navigate("/login");
  }

  return (
    <header className="sticky top-0 z-10 h-18 bg-white border-b border-line px-8 flex items-center justify-between">
      <div className="flex items-center gap-2 text-body text-muted">
        <Home size={16} />
        <ChevronRight size={14} />
        <span className="font-medium text-ink">{current ? current.label : ""}</span>
      </div>

      <div ref={menuRef} className="relative">
        <button
          type="button"
          onClick={() => setMenuBuka((buka) => !buka)}
          aria-haspopup="menu"
          aria-expanded={menuBuka}
          className="flex items-center gap-3 rounded-lg px-2 py-1.5 cursor-pointer hover:bg-surface"
        >
          <span className="w-9 h-9 rounded-full bg-tint text-primary text-caption font-semibold flex items-center justify-center">
            {initials}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-body font-medium text-ink">{userName}</span>
            <ChevronDown
              size={14}
              className={`text-muted transition-transform ${menuBuka ? "rotate-180" : ""}`}
            />
          </span>
        </button>

        {menuBuka && (
          <div
            role="menu"
            className="absolute right-0 top-full mt-2 w-60 overflow-hidden rounded-xl border border-line bg-white shadow-card"
          >
            <div className="border-b border-line px-4 py-3">
              <p className="truncate text-body font-semibold text-ink">{userName}</p>
              {currentUser?.email && (
                <p className="truncate text-caption text-muted">{currentUser.email}</p>
              )}
            </div>

            <Link
              to="/akun-admin"
              role="menuitem"
              onClick={() => setMenuBuka(false)}
              className="flex items-center gap-3 px-4 py-2.5 text-body text-ink hover:bg-surface"
            >
              <User size={16} className="text-muted" />
              Akun admin
            </Link>

            <button
              type="button"
              role="menuitem"
              onClick={handleKeluar}
              className="flex w-full items-center gap-3 border-t border-line px-4 py-2.5 text-left text-body text-danger hover:bg-surface cursor-pointer"
            >
              <LogOut size={16} />
              Keluar
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

export default Header;