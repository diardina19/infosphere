import { useCallback, useEffect, useState } from "react";
import {
  Film,
  CheckCircle2,
  HardDrive,
  Search,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import StatCard from "../components/StatCard";
import TambahKontenModal from "../components/konten/TambahKontenModal";
import HapusKontenModal from "../components/konten/HapusKontenModal";
import { useNotifikasi } from "../hooks/useNotifikasi";

import {
  getKonten,
  getPlaylistUntukKonten,
  tambahKonten,
  hapusKonten,
} from "../services/kontenService";
import { formatUkuran } from "../utils/format";

const PER_HALAMAN = 10;

function formatTanggal(waktu) {
  const tanggal = new Date(waktu);

  if (Number.isNaN(tanggal.getTime())) return "-";

  return tanggal.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function Konten() {
  const tampilkanNotifikasi = useNotifikasi();
  const [daftar, setDaftar] = useState([]);
  const [daftarPlaylist, setDaftarPlaylist] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [memuat, setMemuat] = useState(true);
  const [pesanError, setPesanError] = useState("");
  const [pesanInfo, setPesanInfo] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [errorHapus, setErrorHapus] = useState("");
  const [sedangHapus, setSedangHapus] = useState(false);

  // Ambil data konten dan playlist dari backend.
  const muatData = useCallback(async () => {
    try {
      const [dataKonten, dataPlaylist] = await Promise.all([
        getKonten(),
        getPlaylistUntukKonten(),
      ]);

      setDaftar(dataKonten);
      setDaftarPlaylist(dataPlaylist);
      setPesanError("");
    } catch (error) {
      setPesanError(error.message);
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    muatData();
  }, [muatData]);

  const total = daftar.length;
  const dipakai = daftar.filter((k) => k.jumlahPlaylist > 0).length;
  const totalByte = daftar.reduce((jumlah, k) => jumlah + k.ukuranByte, 0);

  const keyword = search.toLowerCase();
  const filtered = daftar.filter((item) =>
    item.judul.toLowerCase().includes(keyword)
  );

  const totalHalaman = Math.max(1, Math.ceil(filtered.length / PER_HALAMAN));
  const halamanAktif = Math.min(page, totalHalaman);
  const tampil = filtered.slice(
    (halamanAktif - 1) * PER_HALAMAN,
    halamanAktif * PER_HALAMAN
  );

  // Tambah konten dari modal. Error dilempar agar tampil di dalam modal.
  const handleTambah = async (data) => {
    const { gagal } = await tambahKonten(data);

    await muatData();
    setShowAdd(false);

    if (gagal.length > 0) {
      const namaPlaylist = (id) =>
        daftarPlaylist.find((p) => p.id === id)?.nama ?? `Playlist ${id}`;

      tampilkanNotifikasi(
        "Konten berhasil ditambahkan, tetapi ada playlist yang belum diperbarui.",
        "info"
      );
      setPesanInfo(
        "Konten tersimpan, tetapi belum masuk ke: " +
          gagal.map((g) => `${namaPlaylist(g.id)} (${g.pesan})`).join("; ") +
          "."
      );
    } else {
      setPesanInfo("");
      tampilkanNotifikasi("Konten berhasil ditambahkan");
    }
  };

  function bukaHapus(item) {
    setErrorHapus("");
    setDeleteTarget(item);
  }

  function tutupHapus() {
    setDeleteTarget(null);
    setErrorHapus("");
  }

  const handleDelete = async () => {
    if (!deleteTarget) return;

    setSedangHapus(true);
    setErrorHapus("");

    try {
      await hapusKonten(deleteTarget.id);
      await muatData();
      setDeleteTarget(null);
      tampilkanNotifikasi("Konten berhasil dihapus");
    } catch (error) {
      setErrorHapus(error.message);
    } finally {
      setSedangHapus(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Kartu ringkasan */}
      <div className="grid gap-6 md:grid-cols-3">
        <StatCard label="Total konten" value={total} icon={Film} />

        <StatCard
          label="Dipakai di playlist"
          value={dipakai}
          icon={CheckCircle2}
        />

        <StatCard
          label="Penyimpanan terpakai"
          value={formatUkuran(totalByte)}
          note={`${total} file`}
          icon={HardDrive}
        />
      </div>

      {pesanError && (
        <p className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-2 text-body text-danger">
          {pesanError}
        </p>
      )}

      {pesanInfo && (
        <p className="rounded-lg border border-line bg-surface px-4 py-2 text-body text-ink">
          {pesanInfo}
        </p>
      )}

      {/* Pencarian dan tombol tambah */}
      <div className="flex gap-4">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />

          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari judul..."
            className="w-full h-10 pl-9 pr-3 bg-white border border-line rounded-lg text-body text-ink placeholder:text-muted focus:outline-none focus:border-primary"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="h-10 px-4 inline-flex items-center gap-2 rounded-lg bg-primary hover:bg-dark text-white text-body font-semibold"
        >
          <Plus size={16} />
          Tambah Konten
        </button>
      </div>

      {/* Tabel konten */}
      <div className="bg-white border border-line rounded-xl shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-surface border-b border-line">
              <tr className="text-caption uppercase tracking-wider text-muted">
                <th className="px-5 py-3 font-normal">Konten</th>
                <th className="px-5 py-3 font-normal">Durasi</th>
                <th className="px-5 py-3 font-normal">Ukuran</th>
                <th className="px-5 py-3 font-normal">Tanggal upload</th>
                <th className="px-5 py-3 font-normal text-right">Aksi</th>
              </tr>
            </thead>

            <tbody>
              {tampil.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-line last:border-b-0 hover:bg-surface/60"
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <span className="w-14 h-10 rounded-md bg-tint text-primary flex items-center justify-center shrink-0">
                        <Film size={18} />
                      </span>

                      <div>
                        <p className="text-body font-medium text-ink">
                          {item.judul}
                        </p>
                        <p className="text-caption text-muted">
                          {item.namaFile}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-4 text-body text-muted">
                    {item.durasi}
                  </td>

                  <td className="px-5 py-4 text-body text-muted">
                    {item.ukuranTeks}
                  </td>

                  <td className="px-5 py-4 text-body text-muted">
                    {formatTanggal(item.tanggal)}
                  </td>

                  <td className="px-5 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => bukaHapus(item)}
                      aria-label={`Hapus ${item.judul}`}
                      className="p-2 rounded-md text-danger hover:bg-danger/10"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}

              {tampil.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-12 text-center text-body text-muted"
                  >
                    {memuat
                      ? "Memuat data..."
                      : daftar.length === 0
                      ? "Belum ada konten."
                      : "Konten tidak ditemukan."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer tabel */}
        <div className="px-5 py-4 border-t border-line flex items-center justify-between">
          <p className="text-caption text-muted">
            Menampilkan {tampil.length} dari {filtered.length} data
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage(Math.max(1, halamanAktif - 1))}
              aria-label="Halaman sebelumnya"
              className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-line text-muted hover:bg-surface"
            >
              <ChevronLeft size={16} />
            </button>

            {Array.from({ length: totalHalaman }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPage(n)}
                className={
                  "w-8 h-8 rounded-md text-body font-medium " +
                  (halamanAktif === n
                    ? "bg-primary text-white"
                    : "border border-line text-muted hover:bg-surface")
                }
              >
                {n}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setPage(Math.min(totalHalaman, halamanAktif + 1))}
              aria-label="Halaman berikutnya"
              className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-line text-muted hover:bg-surface"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Modal tambah konten */}
      {showAdd && (
        <TambahKontenModal
          daftarPlaylist={daftarPlaylist}
          onClose={() => setShowAdd(false)}
          onSubmit={handleTambah}
        />
      )}

      {/* Modal hapus konten */}
      {deleteTarget && (
        <HapusKontenModal
          item={deleteTarget}
          pesanError={errorHapus}
          sedangProses={sedangHapus}
          onClose={tutupHapus}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}

export default Konten;