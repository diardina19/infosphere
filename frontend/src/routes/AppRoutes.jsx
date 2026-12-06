import { Routes, Route } from "react-router-dom";
import LandingPage from "../pages/LandingPage";
import Login from "../pages/Login";
import LupaKataSandi from "../pages/LupaKataSandi";
import AdminLayout from "../layouts/AdminLayout";
import Dashboard from "../pages/Dashboard";
import Konten from "../pages/Konten";
import Perangkat from "../pages/Perangkat";
import Playback from '../pages/Playback';
import Playlist from '../pages/Playlist';
import PlaylistDetail from '../pages/PlaylistDetail';
import AkunAdmin from "../pages/AkunAdmin";
import History from '../pages/History'
import Player from '../pages/Player'


// Sementara, untuk halaman yang belum dibuat.
// Ganti elemen <Placeholder /> dengan halaman aslinya, misalnya <Konten />.
function Placeholder({ title }) {
  return (
    <div className="bg-white border border-line rounded-xl shadow-card p-6">
      <h1 className="text-card font-semibold">{title}</h1>
      <p className="mt-1 text-body text-muted">Halaman ini belum dibuat.</p>
    </div>
  );
}

function AppRoutes() {
  return (
    <Routes>
      {/* Halaman publik */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/lupa-kata-sandi" element={<LupaKataSandi />} />
      <Route path="/forgot-password" element={<LupaKataSandi />} />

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