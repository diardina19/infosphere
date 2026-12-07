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

const STATUS_SIARAN = { tayang: 'berjalan', selesai: 'berhenti' }

function labelStatus(statusPlayback) {
  return statusPlayback === 'berjalan' ? 'tayang' : 'selesai'
}

function hitungDurasi(mulai, selesai) {
  const akhir = selesai ? new Date(selesai).getTime() : Date.now()
  return Math.max(0, Math.round((akhir - new Date(mulai).getTime()) / 1000))
}

// Daftar siaran (satu baris per sesi playback)
// Query: halaman, batas, cari (nama playlist), tanggal (YYYY-MM-DD), status (tayang|selesai), id_tv
router.get('/riwayat/sesi', async (req, res) => {
  try {
    const { cari, tanggal, status, id_tv } = req.query
    const halaman = Math.max(1, parseInt(req.query.halaman, 10) || 1)
    const batas = Math.min(100, Math.max(1, parseInt(req.query.batas, 10) || 10))

    const kondisi = ['p.waktu_mulai IS NOT NULL']
    const nilai = []

    if (cari) {
      kondisi.push('pl.nama_playlist LIKE ?')
      nilai.push(`%${cari}%`)
    }
    if (tanggal) {
      if (!POLA_TANGGAL.test(tanggal)) {
        return res.status(400).json({ pesan: 'Format tanggal harus YYYY-MM-DD.' })
      }
      kondisi.push('p.waktu_mulai >= ? AND p.waktu_mulai <= ?')
      nilai.push(`${tanggal} 00:00:00`, `${tanggal} 23:59:59.999`)
    }
    if (status) {
      if (!STATUS_SIARAN[status]) {
        return res.status(400).json({ pesan: 'Status tidak valid.' })
      }
      kondisi.push('p.status_playback = ?')
      nilai.push(STATUS_SIARAN[status])
    }
    if (id_tv) {
      kondisi.push(
        'EXISTS (SELECT 1 FROM tv_tujuan t2 WHERE t2.id_playback = p.id_playback AND t2.id_tv = ?)'
      )
      nilai.push(Number(id_tv))
    }

    const where = `WHERE ${kondisi.join(' AND ')}`

    const [hitung] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM playback p
       JOIN playlist pl ON pl.id_playlist = p.id_playlist
       ${where}`,
      nilai
    )

    const [rows] = await pool.query(
      `SELECT p.id_playback, p.waktu_mulai, p.waktu_selesai, p.status_playback,
              pl.nama_playlist, a.nama_admin,
              (SELECT COUNT(*) FROM tv_tujuan tt WHERE tt.id_playback = p.id_playback) AS jumlah_tv,
              (SELECT COUNT(DISTINCT r.id_tv) FROM riwayat_playback r
                WHERE r.id_playback = p.id_playback AND r.jenis_aktivitas = 'disconnect') AS jumlah_terputus
       FROM playback p
       JOIN playlist pl ON pl.id_playlist = p.id_playlist
       LEFT JOIN admin a ON a.id_admin = p.id_admin
       ${where}
       ORDER BY p.waktu_mulai DESC, p.id_playback DESC
       LIMIT ? OFFSET ?`,
      [...nilai, batas, (halaman - 1) * batas]
    )

    // Ringkasan hari ini (tidak ikut filter)
    const awalHari = new Date()
    awalHari.setHours(0, 0, 0, 0)

    const [hariIni] = await pool.query(
      'SELECT waktu_mulai, waktu_selesai FROM playback WHERE waktu_mulai >= ?',
      [awalHari]
    )
    const [aktif] = await pool.query(
      "SELECT COUNT(*) AS total FROM playback WHERE status_playback = 'berjalan'"
    )

    res.json({
      data: rows.map((r) => ({
        id_playback: r.id_playback,
        nama_playlist: r.nama_playlist,
        nama_admin: r.nama_admin,
        status: labelStatus(r.status_playback),
        waktu_mulai: r.waktu_mulai,
        waktu_selesai: r.waktu_selesai,
        durasi_detik: hitungDurasi(r.waktu_mulai, r.waktu_selesai),
        jumlah_tv: Number(r.jumlah_tv),
        jumlah_terputus: Number(r.jumlah_terputus),
      })),
      halaman,
      batas,
      total: hitung[0].total,
      ringkasan: {
        siaran_hari_ini: hariIni.length,
        durasi_hari_ini: hariIni.reduce(
          (jumlah, r) => jumlah + hitungDurasi(r.waktu_mulai, r.waktu_selesai),
          0
        ),
        sedang_tayang: aktif[0].total,
      },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal mengambil riwayat siaran.' })
  }
})

// Detail satu siaran: info, TV yang ikut, dan kronologi kejadian
router.get('/riwayat/sesi/:id', async (req, res) => {
  try {
    const [sesi] = await pool.query(
      `SELECT p.id_playback, p.id_playlist, p.waktu_mulai, p.waktu_selesai, p.status_playback,
              pl.nama_playlist, a.nama_admin
       FROM playback p
       JOIN playlist pl ON pl.id_playlist = p.id_playlist
       LEFT JOIN admin a ON a.id_admin = p.id_admin
       WHERE p.id_playback = ?`,
      [req.params.id]
    )
    if (sesi.length === 0) {
      return res.status(404).json({ pesan: 'Siaran tidak ditemukan.' })
    }
    const s = sesi[0]

    const [tv] = await pool.query(
      `SELECT t.id_tv, t.kode_tv, t.nama_tv,
              (SELECT COUNT(*) FROM riwayat_playback r
                WHERE r.id_playback = tt.id_playback AND r.id_tv = t.id_tv
                  AND r.jenis_aktivitas = 'disconnect') AS jumlah_terputus
       FROM tv_tujuan tt
       JOIN tv t ON t.id_tv = tt.id_tv
       WHERE tt.id_playback = ?
       ORDER BY t.id_tv ASC`,
      [req.params.id]
    )

    const [mentah] = await pool.query(
      `SELECT r.id_riwayat, r.jenis_aktivitas, r.waktu_aktivitas, r.judul_konten, t.nama_tv
       FROM riwayat_playback r
       LEFT JOIN tv t ON t.id_tv = r.id_tv
       WHERE r.id_playback = ?
       ORDER BY r.waktu_aktivitas ASC, r.id_riwayat ASC`,
      [req.params.id]
    )

    const konten = await ambilKonten(s.id_playlist)

    // Play dan Stop dicatat serentak untuk tiap TV, jadi cukup tampilkan satu kali
    const sudah = new Set()
    const kejadian = []
    for (const r of mentah) {
      const serentak = r.jenis_aktivitas === 'play' || r.jenis_aktivitas === 'stop'
      if (serentak) {
        if (sudah.has(r.jenis_aktivitas)) continue
        sudah.add(r.jenis_aktivitas)
      }

      kejadian.push({
        id_riwayat: r.id_riwayat,
        jenis: r.jenis_aktivitas,
        waktu: r.waktu_aktivitas,
        nama_tv: serentak ? null : r.nama_tv,
        konten_tayang:
          r.judul_konten ?? hitungKonten(konten, s.waktu_mulai, r.waktu_aktivitas),
      })
    }

    res.json({
      data: {
        id_playback: s.id_playback,
        nama_playlist: s.nama_playlist,
        nama_admin: s.nama_admin,
        status: labelStatus(s.status_playback),
        waktu_mulai: s.waktu_mulai,
        waktu_selesai: s.waktu_selesai,
        durasi_detik: hitungDurasi(s.waktu_mulai, s.waktu_selesai),
        tv: tv.map((t) => ({
          id_tv: t.id_tv,
          kode_tv: t.kode_tv,
          nama_tv: t.nama_tv,
          jumlah_terputus: Number(t.jumlah_terputus),
        })),
        kejadian,
      },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal mengambil detail siaran.' })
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