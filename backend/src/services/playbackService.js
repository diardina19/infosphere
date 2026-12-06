import pool from '../config/database.js'

// Koneksi SSE yang sedang terbuka: id_tv -> response
const koneksi = new Map()

export function daftarkan(idTv, res) {
  const lama = koneksi.get(idTv)
  koneksi.set(idTv, res)
  if (lama && lama !== res) lama.end()
}

// Mengembalikan true kalau koneksi ini memang koneksi aktif TV tersebut
export function lepaskan(idTv, res) {
  if (koneksi.get(idTv) === res) {
    koneksi.delete(idTv)
    return true
  }
  return false
}

export function terhubung(idTv) {
  return koneksi.has(idTv)
}

export function kirimKeRes(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
}

export function kirim(idTv, event, data) {
  const res = koneksi.get(idTv)
  if (!res) return false
  kirimKeRes(res, event, data)
  return true
}

export async function ambilKonten(idPlaylist) {
  const [rows] = await pool.query(
    `SELECT k.id_konten, k.judul_konten, k.durasi, k.lokasi_file AS url
     FROM item_playlist ip
     JOIN konten k ON k.id_konten = ip.id_konten
     WHERE ip.id_playlist = ?
     ORDER BY ip.urutan ASC`,
    [idPlaylist]
  )
  return rows
}

// Data yang dikirim ke player agar bisa menghitung posisi putar sendiri
export async function susunPayload(sesi) {
  return {
    id_playback: sesi.id_playback,
    id_playlist: sesi.id_playlist,
    nama_playlist: sesi.nama_playlist,
    waktu_mulai: new Date(sesi.waktu_mulai).toISOString(),
    waktu_server: Date.now(),
    konten: await ambilKonten(sesi.id_playlist),
  }
}

// Sesi berjalan yang melibatkan TV ini (kalau ada)
export async function ambilSesiAktifTv(idTv) {
  const [rows] = await pool.query(
    `SELECT p.id_playback, p.id_playlist, p.waktu_mulai, pl.nama_playlist
     FROM tv_tujuan tt
     JOIN playback p ON p.id_playback = tt.id_playback
     JOIN playlist pl ON pl.id_playlist = p.id_playlist
     WHERE tt.id_tv = ? AND p.status_playback = 'berjalan'
     LIMIT 1`,
    [idTv]
  )
  return rows[0] || null
}

// conn boleh pool atau koneksi transaksi
export async function catatRiwayat(
  { idPlayback, idTv, idAdmin = null, jenis, keterangan = null },
  conn = pool
) {
  await conn.query(
    `INSERT INTO riwayat_playback
       (id_playback, id_tv, id_admin, jenis_aktivitas, waktu_aktivitas, keterangan)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [idPlayback, idTv, idAdmin, jenis, new Date(), keterangan]
  )
}

// Dipanggil saat server menyala: koneksi lama pasti sudah putus
export async function resetStatusTv() {
  try {
    await pool.query("UPDATE tv SET status_koneksi = 'offline'")
  } catch (err) {
    console.error('Gagal mereset status TV:', err.message)
  }
}