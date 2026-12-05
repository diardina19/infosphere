import { Router } from 'express'
import pool from '../config/database.js'
import { verifyToken } from '../middleware/auth.js'
import { ambilKonten } from '../services/playbackService.js'

const router = Router()

router.use('/riwayat', verifyToken)

const JENIS = ['play', 'stop', 'disconnect', 'reconnect', 'sync', 'error']
const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/

const SELECT_DASAR = `
  SELECT r.id_riwayat, r.id_playback, r.id_tv, r.id_admin, r.jenis_aktivitas,
         r.waktu_aktivitas, r.keterangan, r.judul_konten,
         t.kode_tv, t.nama_tv, a.nama_admin,
         p.id_playlist, p.waktu_mulai, pl.nama_playlist
  FROM riwayat_playback r
  JOIN playback p ON p.id_playback = r.id_playback
  JOIN playlist pl ON pl.id_playlist = p.id_playlist
  LEFT JOIN tv t ON t.id_tv = r.id_tv
  LEFT JOIN admin a ON a.id_admin = r.id_admin`

// Menghitung konten yang sedang tayang pada saat kejadian.
// Playlist diputar berulang tanpa jeda sejak waktu_mulai.
function hitungKonten(konten, waktuMulai, waktuAktivitas) {
  const total = konten.reduce((jumlah, k) => jumlah + Number(k.durasi), 0)
  if (total <= 0) return null

  const selisih = Math.max(0, (new Date(waktuAktivitas) - new Date(waktuMulai)) / 1000)
  let sisa = selisih % total

  for (const k of konten) {
    if (sisa < Number(k.durasi)) return k.judul_konten
    sisa -= Number(k.durasi)
  }
  return null
}

// Menambahkan kolom konten_tayang ke setiap baris riwayat
async function perkaya(rows) {
  const peta = new Map()
  for (const id of new Set(rows.map((r) => r.id_playlist))) {
    peta.set(id, await ambilKonten(id))
  }

  return rows.map(({ judul_konten, id_playlist, waktu_mulai, ...sisa }) => ({
    ...sisa,
    konten_tayang:
      judul_konten ?? hitungKonten(peta.get(id_playlist) || [], waktu_mulai, sisa.waktu_aktivitas),
  }))
}

// Daftar riwayat
// Query: halaman, batas, id_tv, id_playback, jenis, dari (YYYY-MM-DD), sampai (YYYY-MM-DD)
router.get('/riwayat', async (req, res) => {
  try {
    const { id_tv, id_playback, jenis, dari, sampai } = req.query
    const halaman = Math.max(1, parseInt(req.query.halaman, 10) || 1)
    const batas = Math.min(100, Math.max(1, parseInt(req.query.batas, 10) || 20))

    const kondisi = []
    const nilai = []

    if (id_tv) {
      kondisi.push('r.id_tv = ?')
      nilai.push(Number(id_tv))
    }
    if (id_playback) {
      kondisi.push('r.id_playback = ?')
      nilai.push(Number(id_playback))
    }
    if (jenis) {
      if (!JENIS.includes(jenis)) {
        return res.status(400).json({ pesan: 'Jenis aktivitas tidak valid.' })
      }
      kondisi.push('r.jenis_aktivitas = ?')
      nilai.push(jenis)
    }
    if (dari) {
      if (!POLA_TANGGAL.test(dari)) {
        return res.status(400).json({ pesan: 'Format tanggal dari harus YYYY-MM-DD.' })
      }
      kondisi.push('r.waktu_aktivitas >= ?')
      nilai.push(`${dari} 00:00:00`)
    }
    if (sampai) {
      if (!POLA_TANGGAL.test(sampai)) {
        return res.status(400).json({ pesan: 'Format tanggal sampai harus YYYY-MM-DD.' })
      }
      kondisi.push('r.waktu_aktivitas <= ?')
      nilai.push(`${sampai} 23:59:59.999`)
    }

    const where = kondisi.length > 0 ? `WHERE ${kondisi.join(' AND ')}` : ''

    const [hitung] = await pool.query(
      `SELECT COUNT(*) AS total FROM riwayat_playback r ${where}`,
      nilai
    )

    const [rows] = await pool.query(
      `${SELECT_DASAR}
       ${where}
       ORDER BY r.waktu_aktivitas DESC, r.id_riwayat DESC
       LIMIT ? OFFSET ?`,
      [...nilai, batas, (halaman - 1) * batas]
    )

    res.json({
      data: await perkaya(rows),
      halaman,
      batas,
      total: hitung[0].total,
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal mengambil riwayat.' })
  }
})

// Detail satu riwayat
router.get('/riwayat/:id', async (req, res) => {
  try {
    const [rows] = await pool.query(`${SELECT_DASAR} WHERE r.id_riwayat = ?`, [req.params.id])
    if (rows.length === 0) {
      return res.status(404).json({ pesan: 'Riwayat tidak ditemukan.' })
    }

    const [data] = await perkaya(rows)
    res.json({ data })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal mengambil riwayat.' })
  }
})

export default router