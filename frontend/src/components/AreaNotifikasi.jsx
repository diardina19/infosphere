import { useContext, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { NotifikasiDaftarContext } from "../context/NotifikasiDaftarContext";

const GAYA = {
  success: {
    ikon: CheckCircle2,
    judul: "Berhasil",
    kartu: "border-success/30 bg-success/10",
    warnaIkon: "text-success",
  },
  error: {
    ikon: AlertCircle,
    judul: "Gagal",
    kartu: "border-danger/30 bg-danger/10",
    warnaIkon: "text-danger",
  },
  info: {
    ikon: Info,
    judul: "Informasi",
    kartu: "border-primary/20 bg-tint",
    warnaIkon: "text-primary",
  },
};

function Item({ item, onTutup }) {
  const gaya = GAYA[item.jenis] || GAYA.success;
  const Ikon = gaya.ikon;
  const [masuk, setMasuk] = useState(false);

  // Memicu animasi membuka setelah elemen tampil pertama kali
  useEffect(() => {
    const bingkai = requestAnimationFrame(() => setMasuk(true));
    return () => cancelAnimationFrame(bingkai);
  }, []);

  const terbuka = masuk && !item.keluar;

  return (
    <div
      className={`grid transition-all duration-300 ease-out ${
        terbuka ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
      }`}
    >
      <div className="overflow-hidden">
        <div
          role={item.jenis === "error" ? "alert" : "status"}
          aria-live={item.jenis === "error" ? "assertive" : "polite"}
          className={`mb-4 flex items-start gap-3 rounded-lg border px-4 py-3 ${gaya.kartu}`}
        >
          <Ikon size={20} className={`mt-0.5 shrink-0 ${gaya.warnaIkon}`} />

          <div className="min-w-0 flex-1">
            <p className="text-body font-semibold leading-5 text-ink">
              {item.judul || gaya.judul}
            </p>
            <p className="mt-0.5 text-body leading-5 text-ink/75">{item.pesan}</p>
          </div>

          <button
            type="button"
            onClick={onTutup}
            aria-label="Tutup notifikasi"
            className="shrink-0 cursor-pointer rounded-md p-1 text-muted hover:bg-black/5 hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

// Letakkan komponen ini di bagian atas area konten setiap layout
export default function AreaNotifikasi() {
  const { daftar, tutup } = useContext(NotifikasiDaftarContext);

  return (
    <div>
      {daftar.map((item) => (
        <Item key={item.id} item={item} onTutup={() => tutup(item.id)} />
      ))}
    </div>
  );
}