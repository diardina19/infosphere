import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Film, ListVideo, Monitor, ArrowRight, Radio } from "lucide-react";
import StatCard from "../components/StatCard";
import TvStatusBadge from "../components/TvStatusBadge";
import HasilBadge from "../components/HasilBadge";
import { getDataDashboard } from "../services/dashboardService";
import { formatDurasi, formatWaktu } from "../utils/format";

const KOSONG = {
  totalKonten: 0,
  totalPlaylist: 0,
  tv: [],
  siaran: null,
  siaranLain: 0,
  tvTayang: [],
  riwayat: [],
  ringkasan: { siaranHariIni: 0, durasiHariIni: 0, sedangTayang: 0 },
};

// Menentukan konten yang sedang diputar dari waktu mulai (playlist berulang)
function posisiSiaran(siaran, sekarang) {
  const total = siaran.konten.reduce((jumlah, k) => jumlah + k.detik, 0);
  if (total <= 0) return null;

  let sisa = Math.max(0, Math.floor((sekarang - siaran.mulai) / 1000)) % total;

  for (const k of siaran.konten) {
    if (sisa < k.detik) return { konten: k, posisi: sisa };
    sisa -= k.detik;
  }
  return null;
}

function Dashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState(KOSONG);
  const [sekarang, setSekarang] = useState(() => Date.now())
  const [memuat, setMemuat] = useState(true);
  const [pesanError, setPesanError] = useState("");

  const muat = useCallback(async (diam = false) => {
    try {
      setData(await getDataDashboard());
      setPesanError("");
    } catch (err) {
      if (!diam) setPesanError(err.message);
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    muat();
    const timer = setInterval(() => muat(true), 10000);
    return () => clearInterval(timer);
  }, [muat]);

  // Detak tiap detik agar progres siaran bergerak
  useEffect(() => {
    const timer = setInterval(() => setSekarang(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const { totalKonten, totalPlaylist, tv, siaran, siaranLain, tvTayang, riwayat, ringkasan } = data;

  const tvOnline = tv.filter((t) => t.online).length;
  const tvOffline = tv.length - tvOnline;
  const kini = siaran ? posisiSiaran(siaran, sekarang) : null;
  const persen = kini ? (kini.posisi / kini.konten.detik) * 100 : 0;

  return (
    <div className="space-y-6">
      {pesanError && (
        <p className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-2 text-body text-danger">
          {pesanError}
        </p>
      )}

      {/* Siaran yang sedang berjalan */}
      <section className="rounded-xl border border-line bg-white p-6 shadow-card">
        {siaran ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-success" />
                  </span>
                  <span className="text-caption font-semibold uppercase tracking-wider text-success">
                    Sedang tayang
                  </span>
                </div>
                <h2 className="mt-2 truncate text-xl font-semibold text-ink">
                  {siaran.namaPlaylist}
                </h2>
                <p className="mt-0.5 text-caption text-muted">
                  {siaran.tv.length} TV · sudah tayang{" "}
                  {formatDurasi((sekarang - siaran.mulai) / 1000)}
                  {siaranLain > 0 && ` · +${siaranLain} siaran lain`}
                </p>
              </div>

              <Link
                to="/playback"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-4 text-body font-semibold text-ink transition hover:bg-surface"
              >
                Kelola siaran
                <ArrowRight size={16} />
              </Link>
            </div>

            {kini && (
              <div className="mt-5">
                <div className="flex items-center justify-between gap-3 text-caption text-muted">
                  <span className="truncate">
                    Sedang diputar:{" "}
                    <span className="font-medium text-ink">{kini.konten.judul}</span>
                  </span>
                  <span className="shrink-0 font-mono">
                    {formatDurasi(kini.posisi)} / {formatDurasi(kini.konten.detik)}
                  </span>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-line">
                  <div
                    className="h-1.5 rounded-full bg-primary transition-all duration-500"
                    style={{ width: `${persen}%` }}
                  />
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-tint text-primary">
                <Radio size={20} />
              </span>
              <div>
                <h2 className="text-card font-semibold text-ink">
                  {memuat ? "Memuat data..." : "Tidak ada siaran yang berjalan"}
                </h2>
                <p className="mt-0.5 text-caption text-muted">
                  Pilih playlist dan TV, lalu putar dari menu Playback.
                </p>
              </div>
            </div>

            <Link
              to="/playback"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-body font-semibold text-white transition hover:bg-dark"
            >
              Mulai siaran
              <ArrowRight size={16} />
            </Link>
          </div>
        )}
      </section>

      {/* Kartu statistik */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <Link to="/konten" className="block transition hover:-translate-y-0.5">
          <StatCard label="Total konten" value={totalKonten} icon={Film} />
        </Link>

        <Link to="/playlist" className="block transition hover:-translate-y-0.5">
          <StatCard
            label="Total playlist"
            value={totalPlaylist}
            note={siaran ? "1 sedang tayang" : "Belum ada yang tayang"}
            noteClass={siaran ? "text-success font-medium" : "text-muted"}
            icon={ListVideo}
          />
        </Link>

        <Link to="/perangkat" className="block transition hover:-translate-y-0.5">
          <StatCard
            label="Total perangkat"
            value={tv.length}
            note={tvOffline > 0 ? `${tvOnline} online · ${tvOffline} offline` : `${tvOnline} online`}
            noteClass={tvOffline > 0 ? "text-danger font-medium" : "text-success font-medium"}
            icon={Monitor}
            iconClass="bg-success/10 text-success"
          />
        </Link>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Kiri: siaran terbaru */}
        <section className="overflow-hidden rounded-xl border border-line bg-white shadow-card lg:col-span-7">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <div>
              <h2 className="text-card font-semibold text-ink">Siaran terbaru</h2>
              <p className="mt-0.5 text-caption text-muted">
                Hari ini: {ringkasan.siaranHariIni} siaran · {formatDurasi(ringkasan.durasiHariIni)}
              </p>
            </div>
            <Link
              to="/history"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3.5 text-caption font-medium text-ink transition hover:bg-surface"
            >
              <span>Lihat semua</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <table className="w-full border-collapse text-left">
            <thead className="border-b border-line bg-surface">
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                <th className="px-6 py-3 font-semibold">Playlist</th>
                <th className="px-6 py-3 font-semibold">Mulai</th>
                <th className="px-6 py-3 text-right font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {riwayat.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => navigate("/history")}
                  className="cursor-pointer transition-colors hover:bg-surface/50"
                >
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-tint text-primary">
                        <ListVideo size={16} />
                      </span>
                      <div>
                        <p className="text-body font-semibold leading-tight text-ink">
                          {r.playlistNama}
                        </p>
                        <p className="mt-0.5 text-caption text-muted">
                          {r.jumlahTv} TV · {formatDurasi(r.detik)}
                          {r.jumlahTerputus > 0 && (
                            <span className="text-danger"> · {r.jumlahTerputus} terputus</span>
                          )}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-6 py-3 text-body text-muted">
                    {formatWaktu(r.mulai)}
                  </td>
                  <td className="whitespace-nowrap px-6 py-3 text-right">
                    <HasilBadge hasil={r.status} />
                  </td>
                </tr>
              ))}

              {riwayat.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-6 py-14 text-center">
                    <p className="text-body font-medium text-muted">
                      {memuat ? "Memuat data..." : "Belum ada siaran."}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        {/* Kanan: TV / perangkat */}
        <section className="overflow-hidden rounded-xl border border-line bg-white shadow-card lg:col-span-5">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <div>
              <h2 className="text-card font-semibold text-ink">TV / perangkat</h2>
              <p className="mt-0.5 text-caption text-muted">
                {tvOnline} dari {tv.length} terhubung
              </p>
            </div>
            <Link
              to="/perangkat"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3.5 text-caption font-medium text-ink transition hover:bg-surface"
            >
              <span>Kelola</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="max-h-[420px] overflow-y-auto">
            <table className="w-full border-collapse text-left">
              <tbody className="divide-y divide-line">
                {tv.map((t) => (
                  <tr key={t.id} className="transition-colors hover:bg-surface/50">
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-tint text-primary">
                          <Monitor size={16} />
                        </span>
                        <div>
                          <p className="text-body font-semibold leading-tight text-ink">
                            {t.nama}
                          </p>
                          <p className="mt-0.5 font-mono text-caption text-muted">{t.ip}</p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 text-right">
                      {tvTayang.includes(t.id) && (
                        <span className="mr-2 text-caption text-success">Tayang</span>
                      )}
                      <TvStatusBadge online={t.online} />
                    </td>
                  </tr>
                ))}

                {tv.length === 0 && (
                  <tr>
                    <td colSpan={2} className="px-6 py-14 text-center text-body text-muted">
                      {memuat ? "Memuat data..." : "Belum ada perangkat terdaftar."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Dashboard;