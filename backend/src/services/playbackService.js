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

// conn boleh pool atau koneksi transaksi. idTv null = kejadian milik seluruh siaran.
export async function catatRiwayat(
  { idPlayback, idTv = null, idAdmin = null, jenis, keterangan = null },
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

// Pengaturan penjaga sesi dan riwayat (bisa diubah lewat .env, isi 0 untuk mematikan)
const MENIT_TERPUTUS = Number(process.env.SIARAN_TERPUTUS_MENIT ?? 10)
const JAM_MAKSIMAL = Number(process.env.SIARAN_BATAS_JAM ?? 24)
const HARI_SIMPAN = Number(process.env.RIWAYAT_SIMPAN_HARI ?? 90)
export const MIN_DETIK_SIARAN = Number(process.env.RIWAYAT_MIN_DETIK ?? 10)
const WAKTU_NYALA = Date.now()
let terakhirBersih = 0

// Menghentikan sesi oleh sistem (bukan admin), lalu mencatatnya di riwayat
export async function hentikanOtomatis(idPlayback, alasan) {
  const [daftarTv] = await pool.query(
    'SELECT id_tv FROM tv_tujuan WHERE id_playback = ?',
    [idPlayback]
  )

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()

    const [hasil] = await conn.query(
      "UPDATE playback SET status_playback = 'berhenti', waktu_selesai = ? WHERE id_playback = ? AND status_playback = 'berjalan'",
      [new Date(), idPlayback]
    )
    if (hasil.affectedRows === 0) {
      await conn.rollback()
      return false
    }

    await catatRiwayat({ idPlayback, jenis: 'stop', keterangan: alasan }, conn)

    await conn.commit()
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }

  for (const tv of daftarTv) {
    kirim(tv.id_tv, 'stop', { id_playback: Number(idPlayback) })
  }
  return true
}

export async function periksaSesi() {
  // Beri waktu TV menyambung kembali setelah server menyala
  if (Date.now() - WAKTU_NYALA < MENIT_TERPUTUS * 60000) return

  const [sesi] = await pool.query(
    "SELECT id_playback, waktu_mulai FROM playback WHERE status_playback = 'berjalan'"
  )

  for (const s of sesi) {
    // Aturan 1: melewati batas durasi maksimal
    if (JAM_MAKSIMAL > 0) {
      const berjalanMs = Date.now() - new Date(s.waktu_mulai).getTime()
      if (berjalanMs > JAM_MAKSIMAL * 3600000) {
        await hentikanOtomatis(
          s.id_playback,
          `Dihentikan otomatis: melewati batas ${JAM_MAKSIMAL} jam`
        )
        continue
      }
    }

    // Aturan 2: semua TV terputus cukup lama
    if (MENIT_TERPUTUS > 0) {
      const [tv] = await pool.query(
        `SELECT t.id_tv, t.last_seen_at
         FROM tv_tujuan tt
         JOIN tv t ON t.id_tv = tt.id_tv
         WHERE tt.id_playback = ?`,
        [s.id_playback]
      )

      if (tv.some((t) => terhubung(t.id_tv))) continue

      const terakhir = Math.max(
        0,
        ...tv.map((t) => (t.last_seen_at ? new Date(t.last_seen_at).getTime() : 0))
      )
      if (Date.now() - terakhir > MENIT_TERPUTUS * 60000) {
        await hentikanOtomatis(
          s.id_playback,
          `Dihentikan otomatis: semua TV terputus lebih dari ${MENIT_TERPUTUS} menit`
        )
      }
    }
  }
}

// Menghapus siaran selesai yang melewati masa simpan (tv_tujuan dan riwayat ikut terhapus)
export async function bersihkanRiwayatLama() {
  if (HARI_SIMPAN <= 0) return 0

  const batas = new Date(Date.now() - HARI_SIMPAN * 86400000)
  const [hasil] = await pool.query(
    "DELETE FROM playback WHERE status_playback = 'berhenti' AND COALESCE(waktu_selesai, waktu_mulai, created_at) < ?",
    [batas]
  )

  if (hasil.affectedRows > 0) {
    console.log(`Riwayat lama dihapus: ${hasil.affectedRows} siaran.`)
  }
  return hasil.affectedRows
}

export function mulaiPenjagaSesi() {
  setInterval(() => {
    periksaSesi().catch((err) => console.error('Gagal memeriksa sesi:', err.message))

    // Pembersihan riwayat berjalan sehari sekali
    if (Date.now() - terakhirBersih > 24 * 3600000) {
      terakhirBersih = Date.now()
      bersihkanRiwayatLama().catch((err) =>
        console.error('Gagal membersihkan riwayat:', err.message)
      )
    }
  }, 60000)
}