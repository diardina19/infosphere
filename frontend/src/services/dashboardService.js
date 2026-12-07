import { request } from './api'
import { getRiwayat } from './riwayatService'

// Semua data yang dibutuhkan dashboard dalam satu panggilan
export async function getDataDashboard() {
  const [konten, playlist, tv, aktif, riwayat] = await Promise.all([
    request('/konten'),
    request('/playlist'),
    request('/tv'),
    request('/playback/aktif'),
    getRiwayat({ batas: 5 }),
  ])

  const sesi = aktif.data[0]
  // Selisih jam server dan jam browser, supaya progres akurat
  const selisih = sesi ? sesi.waktu_server - Date.now() : 0

  const siaran = sesi
    ? {
        id: sesi.id_playback,
        namaPlaylist: sesi.nama_playlist,
        mulai: new Date(sesi.waktu_mulai).getTime() - selisih,
        tv: sesi.tv.map((t) => ({ id: t.id_tv, nama: t.nama_tv })),
        konten: sesi.konten.map((k) => ({
          id: k.id_konten,
          judul: k.judul_konten,
          detik: Number(k.durasi),
        })),
      }
    : null

  return {
    totalKonten: konten.data.length,
    totalPlaylist: playlist.data.length,
    tv: tv.data.map((t) => ({
      id: t.id_tv,
      nama: t.nama_tv,
      ip: t.ip_address,
      online: t.status_koneksi === 'online',
    })),
    siaran,
    siaranLain: Math.max(0, aktif.data.length - 1),
    tvTayang: aktif.data.flatMap((s) => s.tv.map((t) => t.id_tv)),
    riwayat: riwayat.data,
    ringkasan: riwayat.ringkasan,
  }
}