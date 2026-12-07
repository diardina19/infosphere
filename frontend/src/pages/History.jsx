import { useCallback, useEffect, useRef, useState } from 'react'
import { Search, Download, Eye, Radio, Clock, Play, ChevronLeft, ChevronRight } from 'lucide-react'
import StatCard from '../components/StatCard'
import HasilBadge from '../components/HasilBadge'
import RiwayatDetailModal from '../components/RiwayatDetailModal'
import { getRiwayat } from '../services/riwayatService'
import { getDaftarTv } from '../services/playbackService'
import { formatDurasi, formatWaktu } from '../utils/format'

const PER_HALAMAN = 10

function eksporCsv(baris) {
  const kepala = ['Mulai', 'Selesai', 'Playlist', 'Jumlah TV', 'TV terputus', 'Durasi', 'Status', 'Dijalankan oleh']
  const isi = baris.map((r) => [
    formatWaktu(r.mulai),
    r.selesai ? formatWaktu(r.selesai) : '-',
    r.playlistNama,
    r.jumlahTv,
    r.jumlahTerputus,
    formatDurasi(r.detik),
    r.status === 'tayang' ? 'Sedang tayang' : 'Selesai',
    r.admin ?? '-',
  ])
  const csv = [kepala, ...isi]
    .map((b) => b.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
    .join('\n')

  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'riwayat-playback.csv'
  a.click()
  URL.revokeObjectURL(url)
}

export default function History() {
  const [daftar, setDaftar] = useState([])
  const [total, setTotal] = useState(0)
  const [ringkasan, setRingkasan] = useState({ siaranHariIni: 0, durasiHariIni: 0, sedangTayang: 0 })
  const [daftarTv, setDaftarTv] = useState([])

  const [cari, setCari] = useState('')
  const [cariTunda, setCariTunda] = useState('')
  const [tanggal, setTanggal] = useState('')
  const [status, setStatus] = useState('semua')
  const [idTv, setIdTv] = useState('semua')
  const [halaman, setHalaman] = useState(1)

  const [detailId, setDetailId] = useState(null)
  const [memuat, setMemuat] = useState(true)
  const [mengekspor, setMengekspor] = useState(false)
  const [pesanError, setPesanError] = useState('')
  const urutan = useRef(0)

  const filter = { cari: cariTunda, tanggal, status, idTv }

  // Pencarian ditunda sebentar agar tidak memanggil server di setiap ketikan
  useEffect(() => {
    const timer = setTimeout(() => {
      setCariTunda(cari)
      setHalaman(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [cari])

  useEffect(() => {
    getDaftarTv().then(setDaftarTv).catch(() => {})
  }, [])

  const muat = useCallback(
    async (diam = false) => {
      const nomor = ++urutan.current
      try {
        const hasil = await getRiwayat({
          halaman,
          batas: PER_HALAMAN,
          cari: cariTunda,
          tanggal,
          status,
          idTv,
        })
        if (nomor !== urutan.current) return // ada permintaan yang lebih baru

        setDaftar(hasil.data)
        setTotal(hasil.total)
        setRingkasan(hasil.ringkasan)
        setPesanError('')
      } catch (err) {
        if (!diam && nomor === urutan.current) setPesanError(err.message)
      } finally {
        if (nomor === urutan.current) setMemuat(false)
      }
    },
    [halaman, cariTunda, tanggal, status, idTv]
  )

  useEffect(() => {
    muat()
  }, [muat])

  // Segarkan tiap 10 detik agar siaran yang berjalan ikut terbarui
  useEffect(() => {
    const timer = setInterval(() => muat(true), 10000)
    return () => clearInterval(timer)
  }, [muat])

  const totalHalaman = Math.max(1, Math.ceil(total / PER_HALAMAN))
  const halamanAktif = Math.min(halaman, totalHalaman)
  const awal = (halamanAktif - 1) * PER_HALAMAN

  useEffect(() => {
    if (halaman > totalHalaman) setHalaman(totalHalaman)
  }, [halaman, totalHalaman])

  const inputKelas =
    'h-10 rounded-lg border border-line bg-white px-3 text-body text-ink focus:border-primary focus:outline-none'

  function ubahFilter(setter) {
    return (e) => {
      setter(e.target.value)
      setHalaman(1)
    }
  }

  // Ekspor semua hasil yang cocok dengan filter, bukan hanya halaman ini
  async function handleEkspor() {
    setMengekspor(true)
    setPesanError('')

    try {
      const semua = []
      let h = 1

      while (true) {
        const hasil = await getRiwayat({ ...filter, halaman: h, batas: 100 })
        semua.push(...hasil.data)
        if (hasil.data.length === 0 || semua.length >= hasil.total) break
        h++
      }

      eksporCsv(semua)
    } catch (err) {
      setPesanError(err.message)
    } finally {
      setMengekspor(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <StatCard label="Siaran hari ini" value={ringkasan.siaranHariIni} icon={Radio} />
        <StatCard
          label="Durasi tayang hari ini"
          value={formatDurasi(ringkasan.durasiHariIni)}
          icon={Clock}
        />
        <StatCard
          label="Sedang tayang"
          value={ringkasan.sedangTayang}
          icon={Play}
          iconClass="bg-success/10 text-success"
        />
      </div>

      {pesanError && (
        <p className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-2 text-body text-danger">
          {pesanError}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nama playlist..."
            className={`${inputKelas} w-full pl-9 placeholder:text-muted`}
          />
        </div>

        <input type="date" value={tanggal} onChange={ubahFilter(setTanggal)} className={inputKelas} />

        <select value={idTv} onChange={ubahFilter(setIdTv)} className={`${inputKelas} cursor-pointer`}>
          <option value="semua">Semua perangkat</option>
          {daftarTv.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nama}
            </option>
          ))}
        </select>

        <select value={status} onChange={ubahFilter(setStatus)} className={`${inputKelas} cursor-pointer`}>
          <option value="semua">Semua status</option>
          <option value="tayang">Sedang tayang</option>
          <option value="selesai">Selesai</option>
        </select>

        <button
          onClick={handleEkspor}
          disabled={total === 0 || mengekspor}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-line bg-white px-4 text-body font-semibold text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Download size={16} /> {mengekspor ? 'Mengekspor...' : 'Ekspor CSV'}
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-line bg-surface">
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                <th className="px-6 py-3 font-semibold">Mulai</th>
                <th className="px-5 py-3 font-semibold">Playlist</th>
                <th className="px-5 py-3 font-semibold">TV</th>
                <th className="px-5 py-3 font-semibold">Durasi</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Detail</th>
              </tr>
            </thead>
            <tbody>
              {daftar.map((r) => (
                <tr key={r.id} className="border-b border-line last:border-b-0 hover:bg-surface/60">
                  <td className="px-6 py-4 text-body text-muted">{formatWaktu(r.mulai)}</td>
                  <td className="px-5 py-4 text-body font-medium text-ink">{r.playlistNama}</td>
                  <td className="px-5 py-4 text-body text-muted">
                    {r.jumlahTv} TV
                    {r.jumlahTerputus > 0 && (
                      <span className="ml-2 text-caption text-danger">
                        · {r.jumlahTerputus} terputus
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4 font-mono text-body text-muted">{formatDurasi(r.detik)}</td>
                  <td className="px-5 py-4">
                    <HasilBadge hasil={r.status} />
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end">
                      <button
                        onClick={() => setDetailId(r.id)}
                        aria-label="Lihat detail"
                        title="Lihat detail"
                        className="cursor-pointer rounded-md p-2 text-muted hover:bg-surface hover:text-primary"
                      >
                        <Eye size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {daftar.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-14 text-center">
                    <p className="text-body font-medium text-muted">
                      {memuat ? 'Memuat data...' : 'Belum ada riwayat siaran.'}
                    </p>
                    {!memuat && (
                      <p className="mt-1 text-caption text-muted">
                        Riwayat muncul setelah ada siaran yang diputar dari menu Playback.
                      </p>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-line px-6 py-4">
          <p className="text-caption text-muted">
            Menampilkan {total === 0 ? 0 : awal + 1}–{awal + daftar.length} dari {total} data
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setHalaman(halamanAktif - 1)}
              disabled={halamanAktif === 1}
              aria-label="Halaman sebelumnya"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line text-muted hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-caption text-muted">
              Halaman {halamanAktif} dari {totalHalaman}
            </span>
            <button
              onClick={() => setHalaman(halamanAktif + 1)}
              disabled={halamanAktif === totalHalaman}
              aria-label="Halaman berikutnya"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line text-muted hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {detailId !== null && (
        <RiwayatDetailModal idPlayback={detailId} onClose={() => setDetailId(null)} />
      )}
    </div>
  )
}