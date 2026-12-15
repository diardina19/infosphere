import { createContext } from "react";

export const NotifikasiDaftarContext = createContext({
  daftar: [],
  tutup: () => {},
});