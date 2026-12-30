import { useContext } from "react";
import { NotifikasiContext } from "../context/NotifikasiContext";

export function useNotifikasi() {
  const tampilkanNotifikasi = useContext(NotifikasiContext);
  if (!tampilkanNotifikasi) {
    throw new Error("useNotifikasi harus digunakan di dalam NotifikasiProvider.");
  }
  return tampilkanNotifikasi;
}
