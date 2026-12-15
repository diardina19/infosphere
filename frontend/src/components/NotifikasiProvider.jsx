import {
  useCallback,
  useEffect,
  useState,
} from "react";
import { AlertCircle, Check, Info, X } from "lucide-react";
import { NotifikasiContext } from "../context/NotifikasiContext";

export function NotifikasiProvider({ children }) {
  const [notifikasi, setNotifikasi] = useState(null);

  const tampilkanNotifikasi = useCallback((pesan, jenis = "success", judul) => {
    setNotifikasi({ pesan, jenis, judul });
  }, []);

  useEffect(() => {
    if (!notifikasi) return;

    const timer = window.setTimeout(() => setNotifikasi(null), 3500);
    return () => window.clearTimeout(timer);
  }, [notifikasi]);

  const jenis = notifikasi?.jenis || "success";
  const ikon =
    jenis === "error" ? (
      <AlertCircle size={13} />
    ) : jenis === "info" ? (
      <Info size={13} />
    ) : (
      <Check size={13} />
    );
  const warna =
    jenis === "error"
      ? {
          kartu: "border-red-200 border-l-danger",
          ikon: "bg-danger text-white",
          judul: "text-danger",
          pesan: "text-ink/70",
        }
      : jenis === "info"
      ? {
          kartu: "border-blue-200 border-l-primary",
          ikon: "bg-primary text-white",
          judul: "text-primary",
          pesan: "text-ink/70",
        }
      : {
          kartu: "border-emerald-200 border-l-emerald-500",
          ikon: "bg-emerald-600 text-white",
          judul: "text-emerald-800",
          pesan: "text-ink/70",
        };
  const judul =
    notifikasi?.judul ||
    (jenis === "error" ? "Gagal" : jenis === "info" ? "Informasi" : "Berhasil!");

  return (
    <NotifikasiContext.Provider value={tampilkanNotifikasi}>
      {children}
      {notifikasi && (
        <div
          role={jenis === "error" ? "alert" : "status"}
          aria-live={jenis === "error" ? "assertive" : "polite"}
          className={`fixed right-5 top-20 z-[60] flex w-fit min-w-[240px] max-w-[calc(100vw-2rem)] items-start gap-2.5 rounded-md border border-l-4 bg-white py-2.5 pl-3 pr-2.5 shadow-md sm:max-w-md ${warna.kartu}`}
        >
          <span
            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${warna.ikon}`}
          >
            {ikon}
          </span>
          <div className="min-w-0 flex-1">
            <p className={`text-xs font-semibold leading-4 ${warna.judul}`}>
              {judul}
            </p>
            <p className={`text-[11px] leading-4 ${warna.pesan}`}>
              {notifikasi.pesan}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setNotifikasi(null)}
            aria-label="Tutup notifikasi"
            className="rounded p-0.5 text-muted hover:bg-black/5"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </NotifikasiContext.Provider>
  );
}
