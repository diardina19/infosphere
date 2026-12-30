import { request, SERVER_URL } from "./api";
import { formatDurasi, formatUkuran } from "../utils/format";

// Bentuk konten yang dipakai halaman. Nama field lama (judul, durasi, ukuran,
// tanggal, status, url) dipertahankan agar halaman lain tidak rusak.
function petakanKonten(k) {
  const byte = Number(k.ukuran_file) || 0;

  return {
    id: k.id_konten,
    judul: k.judul_konten,
    namaFile: k.nama_file,
    detik: Number(k.durasi),
    durasi: formatDurasi(k.durasi),
    ukuran: Math.max(1, Math.round(byte / 1024 / 1024)),
    ukuranByte: byte,
    ukuranTeks: formatUkuran(byte),
    tanggal: k.created_at,
    status: "aktif",
    url: `${SERVER_URL}${k.lokasi_file}`,
    jumlahPlaylist: Number(k.jumlah_playlist) || 0,
  };
}

// Ambil semua konten dari backend.
export async function getKonten() {
  const { data } = await request("/konten");
  return data.map(petakanKonten);
}

// Daftar playlist untuk pilihan di form tambah konten.
// Playlist yang sedang tayang ditandai agar tidak bisa dipilih.
export async function getPlaylistUntukKonten() {
  const [playlist, aktif] = await Promise.all([
    request("/playlist"),
    request("/playback/aktif"),
  ]);

  const sedangTayang = new Set(aktif.data.map((s) => s.id_playlist));

  return playlist.data.map((p) => ({
    id: p.id_playlist,
    nama: p.nama_playlist,
    tayang: sedangTayang.has(p.id_playlist),
  }));
}

// Unggah konten, lalu masukkan ke playlist yang dipilih (opsional).
// Hasil: { konten, gagal: [{ id, pesan }] } untuk playlist yang gagal diisi.
export async function tambahKonten({ judul, file, detik, playlistIds = [] }) {
  const form = new FormData();
  form.append("judul_konten", judul);
  form.append("durasi", String(detik));
  form.append("video", file);

  const { data } = await request("/konten", { method: "POST", body: form });
  const konten = petakanKonten(data);

  const gagal = [];
  for (const idPlaylist of playlistIds) {
    try {
      await request(`/playlist/${idPlaylist}/konten`, {
        method: "POST",
        body: { id_konten: konten.id },
      });
    } catch (err) {
      gagal.push({ id: idPlaylist, pesan: err.message });
    }
  }

  return { konten, gagal };
}

// Hapus konten. Ditolak backend (409) jika masih dipakai di playlist.
export async function hapusKonten(id) {
  await request(`/konten/${id}`, { method: "DELETE" });
  return true;
}