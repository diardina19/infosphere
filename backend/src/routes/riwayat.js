import { Router } from 'express'
import ExcelJS from 'exceljs'
import pool from '../config/database.js'
import { verifyToken } from '../middleware/auth.js'
import { ambilKonten } from '../services/playbackService.js'

const router = Router()

router.use('/riwayat', verifyToken)

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/
const STATUS_SIARAN = { tayang: 'berjalan', selesai: 'berhenti' }
const BATAS_EKSPOR = 5000

const DARI_SESI = `
  FROM playback p
  JOIN playlist pl ON pl.id_playlist = p.id_playlist
  LEFT JOIN admin a ON a.id_admin = p.id_admin`

function labelStatus(statusPlayback) {
  return statusPlayback === 'berjalan' ? 'tayang' : 'selesai'
}

function hitungDurasi(mulai, selesai) {
  const akhir = selesai ? new Date(selesai).getTime() : Date.now()
  return Math.max(0, Math.round((akhir - new Date(mulai).getTime()) / 1000))
}

// Konten yang sedang tayang pada saat kejadian (playlist diputar berulang)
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

// Menyusun syarat pencarian siaran dari query. Mengembalikan { error } jika salah.
function bangunFilter(q) {
  const { cari, dari, sampai, status, id_tv } = q
  const kondisi = ['p.waktu_mulai IS NOT NULL']
  const nilai = []

  if (cari) {
    kondisi.push('pl.nama_playlist LIKE ?')
    nilai.push(`%${cari}%`)
  }
  if (dari) {
    if (!POLA_TANGGAL.test(dari)) return { error: 'Format tanggal "dari" harus YYYY-MM-DD.' }
    kondisi.push('p.waktu_mulai >= ?')
    nilai.push(`${dari} 00:00:00`)
  }
  if (sampai) {
    if (!POLA_TANGGAL.test(sampai)) return { error: 'Format tanggal "sampai" harus YYYY-MM-DD.' }
    kondisi.push('p.waktu_mulai <= ?')
    nilai.push(`${sampai} 23:59:59.999`)
  }
  if (dari && sampai && dari > sampai) {
    return { error: 'Tanggal "dari" tidak boleh setelah tanggal "sampai".' }
  }
  if (status) {
    if (!STATUS_SIARAN[status]) return { error: 'Status tidak valid.' }
    kondisi.push('p.status_playback = ?')
    nilai.push(STATUS_SIARAN[status])
  }
  if (id_tv) {
    kondisi.push(
      'EXISTS (SELECT 1 FROM tv_tujuan t2 WHERE t2.id_playback = p.id_playback AND t2.id_tv = ?)'
    )
    nilai.push(Number(id_tv))
  }

  return { where: `WHERE ${kondisi.join(' AND ')}`, nilai }
}

// Daftar siaran (satu baris per sesi playback)
// Query: halaman, batas, cari, dari, sampai, status (tayang|selesai), id_tv
router.get('/riwayat/sesi', async (req, res) => {
  try {
    const filter = bangunFilter(req.query)
    if (filter.error) {
      return res.status(400).json({ pesan: filter.error })
    }

    const halaman = Math.max(1, parseInt(req.query.halaman, 10) || 1)
    const batas = Math.min(100, Math.max(1, parseInt(req.query.batas, 10) || 10))

    const [hitung] = await pool.query(
      `SELECT COUNT(*) AS total ${DARI_SESI} ${filter.where}`,
      filter.nilai
    )

    const [rows] = await pool.query(
      `SELECT p.id_playback, p.waktu_mulai, p.waktu_selesai, p.status_playback,
              pl.nama_playlist, a.nama_admin,
              (SELECT COUNT(*) FROM tv_tujuan tt WHERE tt.id_playback = p.id_playback) AS jumlah_tv,
              (SELECT COUNT(DISTINCT r.id_tv) FROM riwayat_playback r
                WHERE r.id_playback = p.id_playback AND r.jenis_aktivitas = 'disconnect') AS jumlah_terputus
       ${DARI_SESI}
       ${filter.where}
       ORDER BY p.waktu_mulai DESC, p.id_playback DESC
       LIMIT ? OFFSET ?`,
      [...filter.nilai, batas, (halaman - 1) * batas]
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

// ---------- Ekspor Excel ----------

function formatJam(detik) {
  const total = Math.max(0, Math.round(detik))
  const dua = (n) => String(n).padStart(2, '0')
  return `${dua(Math.floor(total / 3600))}:${dua(Math.floor((total % 3600) / 60))}:${dua(total % 60)}`
}

// Excel menyimpan waktu tanpa zona, jadi waktu lokal dikoreksi agar tampil sama
function keExcel(waktu) {
  if (!waktu) return null
  const d = new Date(waktu)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
}

const LABEL_KEJADIAN = {
  disconnect: 'TV terputus',
  reconnect: 'TV tersambung kembali',
}

const WARNA_KEPALA = 'FF003B70'
const GARIS = { style: 'thin', color: { argb: 'FFD9E1E8' } }

function rapikanLembar(lembar, jumlahKolom) {
  const kepala = lembar.getRow(1)
  kepala.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  kepala.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WARNA_KEPALA } }
  kepala.alignment = { vertical: 'middle' }
  kepala.height = 24

  lembar.eachRow((baris) => {
    baris.eachCell((sel) => {
      sel.border = { top: GARIS, bottom: GARIS, left: GARIS, right: GARIS }
      if (baris.number > 1) sel.alignment = { vertical: 'middle', wrapText: true }
    })
  })

  lembar.views = [{ state: 'frozen', ySplit: 1 }]
  lembar.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: jumlahKolom },
  }
}

// Rekap Excel: Ringkasan, Daftar Siaran, dan Gangguan. Memakai filter yang sama dengan daftar.
router.get('/riwayat/sesi/ekspor', async (req, res) => {
  try {
    const filter = bangunFilter(req.query)
    if (filter.error) {
      return res.status(400).json({ pesan: filter.error })
    }

    const [sesi] = await pool.query(
      `SELECT p.id_playback, p.waktu_mulai, p.waktu_selesai, p.status_playback,
              pl.nama_playlist, a.nama_admin
       ${DARI_SESI}
       ${filter.where}
       ORDER BY p.waktu_mulai DESC, p.id_playback DESC
       LIMIT ?`,
      [...filter.nilai, BATAS_EKSPOR]
    )

    const ids = sesi.map((s) => s.id_playback)
    const tvPerSesi = new Map()
    const gangguan = []

    if (ids.length > 0) {
      const [tv] = await pool.query(
        `SELECT tt.id_playback, t.nama_tv
         FROM tv_tujuan tt
         JOIN tv t ON t.id_tv = tt.id_tv
         WHERE tt.id_playback IN (?)
         ORDER BY t.id_tv ASC`,
        [ids]
      )
      for (const t of tv) {
        const daftar = tvPerSesi.get(t.id_playback) || []
        daftar.push(t.nama_tv)
        tvPerSesi.set(t.id_playback, daftar)
      }

      const [kejadian] = await pool.query(
        `SELECT r.id_playback, r.jenis_aktivitas, r.waktu_aktivitas, t.nama_tv
         FROM riwayat_playback r
         LEFT JOIN tv t ON t.id_tv = r.id_tv
         WHERE r.id_playback IN (?) AND r.jenis_aktivitas IN ('disconnect', 'reconnect')
         ORDER BY r.waktu_aktivitas ASC, r.id_riwayat ASC`,
        [ids]
      )
      gangguan.push(...kejadian)
    }

    const namaPlaylist = new Map(sesi.map((s) => [s.id_playback, s.nama_playlist]))
    const jumlahPutusPerSesi = new Map()
    for (const g of gangguan) {
      if (g.jenis_aktivitas === 'disconnect') {
        jumlahPutusPerSesi.set(g.id_playback, (jumlahPutusPerSesi.get(g.id_playback) || 0) + 1)
      }
    }

    const durasiSesi = sesi.map((s) => hitungDurasi(s.waktu_mulai, s.waktu_selesai))
    const totalDurasi = durasiSesi.reduce((jumlah, d) => jumlah + d, 0)
    const totalPutus = [...jumlahPutusPerSesi.values()].reduce((jumlah, n) => jumlah + n, 0)

    const buku = new ExcelJS.Workbook()
    buku.creator = 'InfoSphere'
    buku.created = new Date()

    // Lembar 1: Ringkasan
    const { dari, sampai, cari, status } = req.query
    const periode =
      dari && sampai
        ? `${dari} s.d. ${sampai}`
        : dari
          ? `Mulai ${dari}`
          : sampai
            ? `Sampai ${sampai}`
            : 'Semua waktu'

    const ringkasan = buku.addWorksheet('Ringkasan')
    ringkasan.columns = [{ width: 34 }, { width: 36 }]
    ringkasan.addRow(['Rekap Riwayat Playback InfoSphere'])
    ringkasan.getRow(1).font = { bold: true, size: 14, color: { argb: WARNA_KEPALA } }
    ringkasan.addRow([])

    const baris = [
      ['Periode', periode],
      ['Filter playlist', cari || 'Semua'],
      ['Filter status', status === 'tayang' ? 'Sedang tayang' : status === 'selesai' ? 'Selesai' : 'Semua'],
      ['Dicetak oleh', req.admin?.email || '-'],
      ['Waktu cetak', keExcel(new Date())],
      [],
      ['Total siaran', sesi.length],
      ['Total durasi tayang', formatJam(totalDurasi)],
      ['Rata-rata durasi per siaran', formatJam(sesi.length ? totalDurasi / sesi.length : 0)],
      ['Siaran yang mengalami gangguan', jumlahPutusPerSesi.size],
      ['Total kejadian TV terputus', totalPutus],
    ]
    for (const b of baris) ringkasan.addRow(b)

    ringkasan.eachRow((r, nomor) => {
      if (nomor >= 3 && r.getCell(1).value) r.getCell(1).font = { bold: true }
    })
    ringkasan.getCell('B7').numFmt = 'dd/mm/yyyy hh:mm'
    ringkasan.getColumn(2).alignment = { horizontal: 'left' }

    if (sesi.length >= BATAS_EKSPOR) {
      ringkasan.addRow([])
      ringkasan.addRow([`Catatan: rekap dibatasi ${BATAS_EKSPOR} siaran terbaru. Persempit rentang tanggal untuk data lainnya.`])
    }

    // Lembar 2: Daftar Siaran
    const daftar = buku.addWorksheet('Daftar Siaran')
    daftar.columns = [
      { header: 'No', key: 'no', width: 6 },
      { header: 'Mulai', key: 'mulai', width: 19 },
      { header: 'Selesai', key: 'selesai', width: 19 },
      { header: 'Playlist', key: 'playlist', width: 28 },
      { header: 'Jumlah TV', key: 'jumlahTv', width: 11 },
      { header: 'TV', key: 'tv', width: 34 },
      { header: 'TV Terputus', key: 'putus', width: 13 },
      { header: 'Durasi', key: 'durasi', width: 12 },
      { header: 'Status', key: 'status', width: 15 },
      { header: 'Dijalankan Oleh', key: 'admin', width: 26 },
    ]
    sesi.forEach((s, i) => {
      const namaTv = tvPerSesi.get(s.id_playback) || []
      daftar.addRow({
        no: i + 1,
        mulai: keExcel(s.waktu_mulai),
        selesai: keExcel(s.waktu_selesai),
        playlist: s.nama_playlist,
        jumlahTv: namaTv.length,
        tv: namaTv.join(', '),
        putus: jumlahPutusPerSesi.get(s.id_playback) || 0,
        durasi: formatJam(durasiSesi[i]),
        status: s.status_playback === 'berjalan' ? 'Sedang tayang' : 'Selesai',
        admin: s.nama_admin || '-',
      })
    })
    daftar.getColumn('mulai').numFmt = 'dd/mm/yyyy hh:mm'
    daftar.getColumn('selesai').numFmt = 'dd/mm/yyyy hh:mm'
    rapikanLembar(daftar, 10)

    // Lembar 3: Gangguan
    const lembarGangguan = buku.addWorksheet('Gangguan')
    lembarGangguan.columns = [
      { header: 'Waktu', key: 'waktu', width: 19 },
      { header: 'Playlist', key: 'playlist', width: 28 },
      { header: 'TV', key: 'tv', width: 22 },
      { header: 'Kejadian', key: 'kejadian', width: 26 },
    ]
    for (const g of gangguan) {
      lembarGangguan.addRow({
        waktu: keExcel(g.waktu_aktivitas),
        playlist: namaPlaylist.get(g.id_playback) || '-',
        tv: g.nama_tv || '-',
        kejadian: LABEL_KEJADIAN[g.jenis_aktivitas] || g.jenis_aktivitas,
      })
    }
    if (gangguan.length === 0) {
      lembarGangguan.addRow({ waktu: null, playlist: 'Tidak ada gangguan pada periode ini.', tv: '', kejadian: '' })
    }
    lembarGangguan.getColumn('waktu').numFmt = 'dd/mm/yyyy hh:mm:ss'
    rapikanLembar(lembarGangguan, 4)

    const namaBerkas = `riwayat-playback-${new Date().toISOString().slice(0, 10)}.xlsx`
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )
    res.setHeader('Content-Disposition', `attachment; filename="${namaBerkas}"`)

    await buku.xlsx.write(res)
    res.end()
  } catch (err) {
    console.error(err)
    if (!res.headersSent) {
      res.status(500).json({ pesan: 'Gagal membuat rekap Excel.' })
    } else {
      res.end()
    }
  }
})

// ---------- Detail siaran ----------

// Info, TV yang ikut (beserta gangguannya), dan kronologi kejadian
router.get('/riwayat/sesi/:id', async (req, res) => {
  try {
    const [sesi] = await pool.query(
      `SELECT p.id_playback, p.id_playlist, p.waktu_mulai, p.waktu_selesai, p.status_playback,
              pl.nama_playlist, a.nama_admin
       ${DARI_SESI}
       WHERE p.id_playback = ?`,
      [req.params.id]
    )
    if (sesi.length === 0) {
      return res.status(404).json({ pesan: 'Siaran tidak ditemukan.' })
    }
    const s = sesi[0]

    const [tv] = await pool.query(
      `SELECT t.id_tv, t.kode_tv, t.nama_tv
       FROM tv_tujuan tt
       JOIN tv t ON t.id_tv = tt.id_tv
       WHERE tt.id_playback = ?
       ORDER BY t.id_tv ASC`,
      [req.params.id]
    )

    const [mentah] = await pool.query(
      `SELECT r.id_riwayat, r.id_tv, r.jenis_aktivitas, r.waktu_aktivitas,
              r.judul_konten, r.keterangan, t.nama_tv
       FROM riwayat_playback r
       LEFT JOIN tv t ON t.id_tv = r.id_tv
       WHERE r.id_playback = ?
       ORDER BY r.waktu_aktivitas ASC, r.id_riwayat ASC`,
      [req.params.id]
    )

    const konten = await ambilKonten(s.id_playlist)
    const akhir = s.waktu_selesai ? new Date(s.waktu_selesai).getTime() : Date.now()

    const terbuka = new Map() // id_tv -> waktu mulai terputus (ms)
    const putus = new Map() // id_tv -> { kali, detik }
    const sudah = new Set()
    const kejadian = []

    for (const r of mentah) {
      const waktuMs = new Date(r.waktu_aktivitas).getTime()

      // Play dan Stop milik seluruh siaran, cukup tampil satu kali
      const serentak = r.jenis_aktivitas === 'play' || r.jenis_aktivitas === 'stop'
      if (serentak) {
        if (sudah.has(r.jenis_aktivitas)) continue
        sudah.add(r.jenis_aktivitas)
      }

      let lama = null

      if (r.jenis_aktivitas === 'disconnect' && r.id_tv) {
        terbuka.set(r.id_tv, waktuMs)
        const h = putus.get(r.id_tv) || { kali: 0, detik: 0 }
        h.kali += 1
        putus.set(r.id_tv, h)
      }

      if (r.jenis_aktivitas === 'reconnect' && r.id_tv && terbuka.has(r.id_tv)) {
        lama = Math.max(0, Math.round((waktuMs - terbuka.get(r.id_tv)) / 1000))
        terbuka.delete(r.id_tv)
        const h = putus.get(r.id_tv)
        if (h) h.detik += lama
      }

      // Alasan hanya ditampilkan untuk penghentian oleh sistem
      const alasan =
        r.jenis_aktivitas === 'stop' && r.keterangan && r.keterangan !== 'Dihentikan oleh admin'
          ? r.keterangan
          : null

      kejadian.push({
        id_riwayat: r.id_riwayat,
        jenis: r.jenis_aktivitas,
        waktu: r.waktu_aktivitas,
        nama_tv: serentak ? null : r.nama_tv,
        konten_tayang:
          r.judul_konten ?? hitungKonten(konten, s.waktu_mulai, r.waktu_aktivitas),
        lama_detik: lama,
        alasan,
      })
    }

    // TV yang masih terputus saat siaran berakhir dihitung sampai akhir siaran
    for (const [idTv, mulaiPutus] of terbuka) {
      const h = putus.get(idTv)
      if (h) h.detik += Math.max(0, Math.round((akhir - mulaiPutus) / 1000))
    }

    const dataTv = tv.map((t) => {
      const h = putus.get(t.id_tv)
      return {
        id_tv: t.id_tv,
        kode_tv: t.kode_tv,
        nama_tv: t.nama_tv,
        terputus: h ? h.kali : 0,
        lama_terputus_detik: h ? h.detik : 0,
        masih_terputus: terbuka.has(t.id_tv),
      }
    })

    res.json({
      data: {
        id_playback: s.id_playback,
        nama_playlist: s.nama_playlist,
        nama_admin: s.nama_admin,
        status: labelStatus(s.status_playback),
        waktu_mulai: s.waktu_mulai,
        waktu_selesai: s.waktu_selesai,
        durasi_detik: hitungDurasi(s.waktu_mulai, s.waktu_selesai),
        gangguan: {
          jumlah: dataTv.reduce((jumlah, t) => jumlah + t.terputus, 0),
          lama_detik: dataTv.reduce((jumlah, t) => jumlah + t.lama_terputus_detik, 0),
        },
        tv: dataTv,
        kejadian,
      },
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ pesan: 'Gagal mengambil detail siaran.' })
  }
})

export default router