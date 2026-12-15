import { useCallback, useMemo, useRef, useState } from "react";
import { NotifikasiContext } from "../context/NotifikasiContext";
import { NotifikasiDaftarContext } from "../context/NotifikasiDaftarContext";

const DURASI = { success: 4000, error: 6000, info: 5000 };
const LAMA_ANIMASI = 300;

export function NotifikasiProvider({ children }) {
  const [daftar, setDaftar] = useState([]);
  const nomor = useRef(0);

  const hapus = useCallback((id) => {
    setDaftar((lama) => lama.filter((n) => n.id !== id));
  }, []);

  // Menandai keluar dulu agar sempat beranimasi menutup, lalu dihapus
  const tutup = useCallback(
    (id) => {
      setDaftar((lama) => lama.map((n) => (n.id === id ? { ...n, keluar: true } : n)));
      setTimeout(() => hapus(id), LAMA_ANIMASI);
    },
    [hapus]
  );

  const tampilkanNotifikasi = useCallback(
    (pesan, jenis = "success", judul) => {
      const id = ++nomor.current;
      // Paling banyak 3 notifikasi tampil bersamaan
      setDaftar((lama) => [...lama, { id, pesan, jenis, judul, keluar: false }].slice(-3));
      setTimeout(() => tutup(id), DURASI[jenis] ?? DURASI.success);
    },
    [tutup]
  );

  const nilaiDaftar = useMemo(() => ({ daftar, tutup }), [daftar, tutup]);

  return (
    <NotifikasiContext.Provider value={tampilkanNotifikasi}>
      <NotifikasiDaftarContext.Provider value={nilaiDaftar}>
        {children}
      </NotifikasiDaftarContext.Provider>
    </NotifikasiContext.Provider>
  );
}