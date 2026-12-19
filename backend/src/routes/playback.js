import { Router } from 'express'
import pool from '../config/database.js'
import { verifyToken } from '../middleware/auth.js'
import {
  terhubung,
  kirim,
  susunPayload,
  catatRiwayat,
  MIN_DETIK_SIARAN,
} from '../services/playbackService.js'

const router = Router()

router.use('/playback', verifyToken)

// Putar playlist di TV tujuan (FR-07 + FR-08)
// Body: { "id_playlist": 1, "id_tv": [1, 2] }
router.post('/playback/play', async (req, res) => {
  try {
    const { id_playlist, id_tv } = req.body || {}

    if (!id_playlist) {
      return res.status(400).json({ pesan: 'Playlist wajib dipilih.' })
    }
    if (!Array.isArray(id_tv) || id_tv.length === 0) {
      return res.status(400).json({ pesan: 'Pilih minimal satu TV tujuan.' })
    }

    const daftarTv = [...new Set(id_tv.map(Number))]
    if (daftarTv.some((n) => !Number.isInteger(n) || n <= 0)) {
      return res.status(400).json({ pesan: 'Daftar TV tidak valid.' })
    }

    const [playlist] = await pool.query(
      'SELECT id_playlist, nama_playlist FROM playlist WHERE id_playlist = ?',
      [id_playlist]
    )
    if (playlist.length === 0) {
      return res.status(404).json({ pesan: 'Playlist tidak ditemukan.' })
    }

    const [jumlah] = await pool.query(
      'SELECT COUNT(*) AS total FROM item_playlist WHERE id_playlist = ?',
      [id_playlist]
    )
    if (jumlah[0].total === 0) {
      return res.status(400).json({ pesan: 'Playlist masih kosong.' })
    }

    const [tvRows] = await pool.query(
      'SELECT id_tv, nama_tv FROM tv WHERE id_tv IN (?)',
      [daftarTv]
    )
    if (tvRows.length !== daftarTv.length) {
      return res.status(404).json({ pesan: 'Ada TV yang tidak ditemukan.' })
    }

    // TV offline tidak boleh ikut
    const offline = tvRows.filter((t) => !terhubung(t.id_tv))
    if (offline.length > 0) {
      return res.status(409).json({
        pesan: `TV offline: ${offline.map((t) => t.nama_tv).join(', ')}.`,
      })
    }

    // Satu TV hanya boleh ada di satu sesi berjalan
    const [sibuk] = await pool.query(
      `SELECT DISTINCT t.nama_tv
       FROM tv_tujuan tt
       JOIN playback p ON p.id_playback = tt.id_playback
       JOIN tv t ON t.id_tv = tt.id_tv
       WHERE p.status_playback = 'berjalan' AND tt.id_tv IN (?)`,
      [daftarTv]
    )
    if (sibuk.length > 0) {
      return res.status(409).json({
        pesan: `TV sedang menayangkan playlist lain: ${sibuk.map((t) => t.nama_tv).join(', ')}. Hentikan dulu pemutarannya.`,
      })
    }

    const idAdmin = req.admin.id_admin
    const sekarang = new Date()
    let idPlayback

    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()

      const [hasil] = await conn.query(
        "INSERT INTO playback (id_playlist, id_admin, waktu_mulai, status_playback) VALUES (?, ?, ?, 'berjalan')",
        [id_playlist, idAdmin, sekarang]
      )
      idPlayback = hasil.insertId

      for (const tv of tvRows) {
        await conn.query(
          "INSERT INTO tv_tujuan (id_playback, id_tv, status_sinkronisasi, last_sync_at) VALUES (?, ?, 'tersinkron', ?)",
          [idPlayback, tv.id_tv, sekarang]
        )
      }

      // Satu catatan untuk seluruh siaran, daftar TV-nya ada di tv_tujuan
      await catatRiwayat(
        {
          idPlayback,
          idAdmin,
          jenis: 'play',
          keterangan: `Playlist: ${playlist[0].nama_playlist} · ${tvRows.length} TV`,
        },
        conn
      )

      await conn.commit()
    } catch (err) {
      await conn.rollback()
      throw err
    } finally {
      conn.release()
    }

    // Kirim perintah ke TV setelah data tersimpan
    const payload = await susunPayload({
      id_playback: idPlayback,
      id_playlist: playlist[0].id_playlist,
      nama_playlist: playlist[0].nama_playlist,
      waktu_mulai: sekarang,
    })
    for (const tv of tvRows) {
      kirim(tv.id_tv, 'play', payload)
    }

    res.status(201).json({
      pesan: 'Playback dimulai.',
      data: { ...payload, tv: tvRows },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal memulai playback.' })
  }
})

// Hentikan sesi playback
router.post('/playback/:id/stop', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id_playback, status_playback, waktu_mulai FROM playback WHERE id_playback = ?',
      [req.params.id]
    )
    if (rows.length === 0) {
      return res.status(404).json({ pesan: 'Playback tidak ditemukan.' })
    }
    if (rows[0].status_playback !== 'berjalan') {
      return res.status(409).json({ pesan: 'Playback sudah berhenti.' })
    }

    const [daftarTv] = await pool.query(
      'SELECT id_tv FROM tv_tujuan WHERE id_playback = ?',
      [req.params.id]
    )

    // Siaran yang dihentikan terlalu cepat dianggap tidak sengaja dan tidak dicatat
    const detikBerjalan = (Date.now() - new Date(rows[0].waktu_mulai).getTime()) / 1000
    const terlaluSingkat = MIN_DETIK_SIARAN > 0 && detikBerjalan < MIN_DETIK_SIARAN

    const idAdmin = req.admin.id_admin
    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()

      if (terlaluSingkat) {
        const [hapus] = await conn.query(
          "DELETE FROM playback WHERE id_playback = ? AND status_playback = 'berjalan'",
          [req.params.id]
        )
        if (hapus.affectedRows === 0) {
          await conn.rollback()
          return res.status(409).json({ pesan: 'Playback sudah berhenti.' })
        }
      } else {
        const [hasil] = await conn.query(
          "UPDATE playback SET status_playback = 'berhenti', waktu_selesai = ? WHERE id_playback = ? AND status_playback = 'berjalan'",
          [new Date(), req.params.id]
        )
        if (hasil.affectedRows === 0) {
          await conn.rollback()
          return res.status(409).json({ pesan: 'Playback sudah berhenti.' })
        }

        await catatRiwayat(
          {
            idPlayback: req.params.id,
            idAdmin,
            jenis: 'stop',
            keterangan: 'Dihentikan oleh admin',
          },
          conn
        )
      }

      await conn.commit()
    } catch (err) {
      await conn.rollback()
      throw err
    } finally {
      conn.release()
    }

    for (const tv of daftarTv) {
      kirim(tv.id_tv, 'stop', { id_playback: Number(req.params.id) })
    }

    res.json({ pesan: 'Playback dihentikan.', dicatat: !terlaluSingkat })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal menghentikan playback.' })
  }
})

// Sesi yang sedang berjalan (untuk panel "Sedang diputar")
router.get('/playback/aktif', async (req, res) => {
  try {
    const [sesi] = await pool.query(
      `SELECT p.id_playback, p.id_playlist, pl.nama_playlist, p.waktu_mulai
       FROM playback p
       JOIN playlist pl ON pl.id_playlist = p.id_playlist
       WHERE p.status_playback = 'berjalan'
       ORDER BY p.id_playback DESC`
    )

    const hasil = []
    for (const s of sesi) {
      const payload = await susunPayload(s)
      const [tv] = await pool.query(
        `SELECT t.id_tv, t.kode_tv, t.nama_tv, t.status_koneksi, tt.status_sinkronisasi
         FROM tv_tujuan tt
         JOIN tv t ON t.id_tv = tt.id_tv
         WHERE tt.id_playback = ?`,
        [s.id_playback]
      )
      hasil.push({ ...payload, tv })
    }

    res.json({ data: hasil })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal mengambil data playback.' })
  }
})

export default router