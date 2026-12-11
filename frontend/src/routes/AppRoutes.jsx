import { Routes, Route, Navigate } from "react-router-dom";
import Login from "../pages/Login";
import LupaKataSandi from "../pages/LupaKataSandi";
import AdminLayout from "../layouts/AdminLayout";
import Dashboard from "../pages/Dashboard";
import Konten from "../pages/Konten";
import Perangkat from "../pages/Perangkat";
import Playback from "../pages/Playback";
import Playlist from "../pages/Playlist";
import PlaylistDetail from "../pages/PlaylistDetail";
import AkunAdmin from "../pages/AkunAdmin";
import History from "../pages/History";
import Player from "../pages/Player";

function AppRoutes() {
  return (
    <Routes>
      {/* Alamat utama langsung ke dashboard (yang belum login dialihkan ke login) */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      {/* Halaman publik */}
      <Route path="/login" element={<Login />} />
      <Route path="/lupa-kata-sandi" element={<LupaKataSandi />} />
      <Route path="/forgot-password" element={<LupaKataSandi />} />

      {/* Halaman player TV, tanpa login */}
      <Route path="/player" element={<Player />} />

      {/* Halaman admin: semua memakai sidebar + header */}
      <Route element={<AdminLayout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/konten" element={<Konten />} />
        <Route path="/playlist" element={<Playlist />} />
        <Route path="/playlist/:id" element={<PlaylistDetail />} />
        <Route path="/perangkat" element={<Perangkat />} />
        <Route path="/playback" element={<Playback />} />
        <Route path="/history" element={<History />} />
        <Route path="/akun-admin" element={<AkunAdmin />} />
      </Route>
    </Routes>
  );
}

export default AppRoutes;