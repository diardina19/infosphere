import { useRef, useState } from "react";
import { Film } from "lucide-react";
import Modal from "../Modal";
import { formatDurasi, formatUkuran } from "../../utils/format";

const BATAS_BYTE = 700 * 1024 * 1024;

const inputClass =
  "w-full h-10 px-3 bg-white border border-line rounded-lg text-body text-ink placeholder:text-muted focus:outline-none focus:border-primary";

export default function TambahKontenModal({
  daftarPlaylist = [],
  onClose,
  onSubmit,
}) {
  const fileInput = useRef(null);

  const [judul, setJudul] = useState("");
  const [file, setFile] = useState(null);
  const [detik, setDetik] = useState(0);
  const [playlistIds, setPlaylistIds] = useState([]);
  const [error, setError] = useState("");
  const [sedangSimpan, setSedangSimpan] = useState(false);

  function togglePlaylist(id) {
    setPlaylistIds((lama) =>
      lama.includes(id) ? lama.filter((x) => x !== id) : [...lama, id]
    );
  }

  const handleFile = (e) => {
    const selected = e.target.files?.[0];

    // Agar file yang sama bisa dipilih kembali.
    e.target.value = "";

    if (!selected) return;

    if (selected.size > BATAS_BYTE) {
      setError("Ukuran video maksimal 700 MB.");
      return;
    }

    setFile(selected);
    setDetik(0);
    setError("");

    // Baca durasi video dari metadata file di browser.
    const video = document.createElement("video");
    const videoUrl = URL.createObjectURL(selected);

    video.preload = "metadata";

    video.onloadedmetadata = () => {
      if (Number.isFinite(video.duration)) {
        setDetik(Math.round(video.duration));
      }

      URL.revokeObjectURL(videoUrl);
    };

    video.onerror = () => {
      URL.revokeObjectURL(videoUrl);
    };

    video.src = videoUrl;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!judul.trim()) {
      setError("Judul wajib diisi.");
      return;
    }

    if (!file) {
      setError("Pilih file video terlebih dahulu.");
      return;
    }

    if (!detik) {
      setError("Durasi video belum terbaca. Tunggu sebentar atau pilih file lain.");
      return;
    }

    setSedangSimpan(true);
    setError("");

    try {
      await onSubmit({
        judul: judul.trim(),
        file,
        detik,
        playlistIds,
      });
    } catch (err) {
      setError(err.message || "Konten gagal disimpan.");
    } finally {
      setSedangSimpan(false);
    }
  };

  return (
    <Modal title="Tambah Konten" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="judul"
            className="block mb-1.5 text-body font-medium text-ink"
          >
            Judul
          </label>

          <input
            id="judul"
            type="text"
            value={judul}
            onChange={(e) => setJudul(e.target.value)}
            placeholder="Masukkan judul konten"
            className={inputClass}
          />
        </div>

        <div>
          <span className="block mb-1.5 text-body font-medium text-ink">
            Unggah File Video
          </span>

          <div className="flex items-center gap-3 p-3 bg-surface border border-line rounded-lg">
            <span className="w-14 h-10 rounded-md bg-tint text-primary flex items-center justify-center shrink-0">
              <Film size={18} />
            </span>

            <div className="min-w-0 flex-1">
              {file ? (
                <>
                  <p className="text-body font-medium text-ink truncate">
                    {file.name}
                  </p>

                  <p className="text-caption text-muted">
                    {formatUkuran(file.size)} · {detik ? formatDurasi(detik) : "--:--"}
                  </p>
                </>
              ) : (
                <p className="text-body text-muted">Belum ada file dipilih</p>
              )}
            </div>

            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={sedangSimpan}
              className="h-8 px-3 shrink-0 rounded-lg border border-line bg-white text-body font-medium text-ink hover:bg-surface disabled:opacity-40"
            >
              {file ? "Ganti File" : "Pilih File"}
            </button>

            <input
              ref={fileInput}
              type="file"
              accept="video/mp4,video/webm"
              onChange={handleFile}
              className="hidden"
            />
          </div>

          <p className="mt-1.5 text-caption text-muted">
            Format MP4 atau WebM, maksimal 700 MB.
          </p>
        </div>

        {/* Pilihan playlist */}
        <div>
          <label className="block mb-1.5 text-body font-medium text-ink">
            Masukkan ke playlist (opsional)
          </label>

          {daftarPlaylist.length === 0 ? (
            <p className="text-body text-muted">Belum ada playlist.</p>
          ) : (
            <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-line p-2">
              {daftarPlaylist.map((p) => (
                <label
                  key={p.id}
                  className="flex items-center gap-2 text-body text-ink"
                >
                  <input
                    type="checkbox"
                    checked={playlistIds.includes(p.id)}
                    onChange={() => togglePlaylist(p.id)}
                    disabled={p.tayang || sedangSimpan}
                  />

                  <span>{p.nama}</span>

                  {p.tayang && (
                    <span className="text-caption text-muted">
                      (sedang tayang)
                    </span>
                  )}
                </label>
              ))}
            </div>
          )}
        </div>

        {sedangSimpan && (
          <p className="text-caption text-muted">
            Mengunggah video, mohon tunggu. File besar bisa memakan waktu beberapa saat.
          </p>
        )}

        {error && <p className="text-caption text-danger">{error}</p>}

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={sedangSimpan}
            className="h-10 px-4 rounded-lg border border-line bg-white text-body font-semibold text-ink hover:bg-surface disabled:opacity-40"
          >
            Batalkan
          </button>

          <button
            type="submit"
            disabled={sedangSimpan}
            className="h-10 px-4 rounded-lg bg-primary hover:bg-dark text-white text-body font-semibold disabled:opacity-60"
          >
            {sedangSimpan ? "Menyimpan..." : "Simpan Konten"}
          </button>
        </div>
      </form>
    </Modal>
  );
}