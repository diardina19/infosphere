import { useEffect, useState } from 'react'
import {
  Monitor, Wifi, WifiOff, Search, Plus, Pencil, Trash2, ChevronLeft, ChevronRight, Copy, Download,
} from 'lucide-react'
import StatCard from '../components/StatCard'
import TvStatusBadge from '../components/TvStatusBadge'
import TvFormModal from '../components/TvFormModal'
import ConfirmModal from '../components/ConfirmModal'
import { useNotifikasi } from '../hooks/useNotifikasi'
import { getTv, tambahTv, ubahNamaTv, hapusTv } from '../services/tvService'
import { getPlayback } from '../services/playbackService'
import { formatIdTv } from '../utils/format'

const PER_HALAMAN = 8

function salinTeks(teks) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(teks)
  }

  return new Promise((resolve, reject) => {
    const area = document.createElement('textarea')
    area.value = teks
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()

    const berhasil = document.execCommand('copy')
    document.body.removeChild(area)

    if (berhasil) resolve()
    else reject(new Error('Gagal menyalin.'))
  })
}

const kodeTv = (tv) => tv.kode ?? formatIdTv(tv.id)
const alamatPlayer = (tv) => `${window.location.origin}/player?kode=${kodeTv(tv)}`

export default function Perangkat() {
  const tampilkanNotifikasi = useNotifikasi()
  const [daftar, setDaftar] = useState([])
  const [aktif, setAktif] = useState(null) // siaran yang sedang berjalan
  const [cari, setCari] = useState('')
  const [filter, setFilter] = useState('semua')
  const [halaman, setHalaman] = useState(1)
  const [formBuka, setFormBuka] = useState(false)
  const [dipilih, setDipilih] = useState(null) // null = tambah baru, isi = ubah nama
  const [hapusTarget, setHapusTarget] = useState(null)

  async function muat() {
    const [t, a] = await Promise.all([getTv(), getPlayback()])
    setDaftar(t)
    setAktif(a)
  }

  useEffect(() => {
    muat()
  }, [])

  const jumlahOnline = daftar.filter((t) => t.online).length
  const jumlahOffline = daftar.length - jumlahOnline

  const kata = cari.toLowerCase()
  const hasil = daftar.filter((t) => {
    const cocokKata = `${kodeTv(t)} ${t.nama} ${t.ip}`.toLowerCase().includes(kata)
    const cocokStatus =
      filter === 'semua' ||
      (filter === 'online' && t.online) ||
      (filter === 'offline' && !t.online)
    return cocokKata && cocokStatus
  })

  const totalHalaman = Math.max(1, Math.ceil(hasil.length / PER_HALAMAN))
  const halamanAktif = Math.min(halaman, totalHalaman)
  const awal = (halamanAktif - 1) * PER_HALAMAN
  const tampil = hasil.slice(awal, awal + PER_HALAMAN)

  function sedangTayang(id) {
    return Boolean(aktif && aktif.tvIds.includes(id))
  }

  function bukaTambah() {
    setDipilih(null)
    setFormBuka(true)
  }

  function bukaUbah(tv) {
    setDipilih(tv)
    setFormBuka(true)
  }

  async function handleSalinAlamat(tv) {
    const alamat = alamatPlayer(tv)

    try {
      await salinTeks(alamat)
    } catch {
      window.prompt('Salin alamat player ini:', alamat)
      return
    }

    const lokal = ['localhost', '127.0.0.1'].includes(window.location.hostname)
    if (lokal) {
      tampilkanNotifikasi(
        'Alamat memakai localhost sehingga tidak bisa dipakai di TV. Buka aplikasi lewat IP server, lalu salin lagi.',
        'info',
        'Alamat disalin'
      )
    } else {
      tampilkanNotifikasi(alamat, 'success', `Alamat player ${tv.nama} disalin`)
    }
  }

  function handleUnduhPintasan(tv) {
    const isi = [
      '@echo off',
      `start "" "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --kiosk --autoplay-policy=no-user-gesture-required --noerrdialogs --disable-infobars "${alamatPlayer(tv)}"`,
    ].join('\r\n')

    const url = URL.createObjectURL(new Blob([isi], { type: 'text/plain' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `Mulai-Player-${kodeTv(tv)}.bat`
    a.click()
    URL.revokeObjectURL(url)
  }

  // kalau service melempar error (nama/IP kembar), modal yang menampilkannya
  async function handleSimpan({ nama, ip }) {
    const sedangMengedit = Boolean(dipilih)
    if (dipilih) {
      await ubahNamaTv(dipilih.id, nama, ip)
    } else {
      await tambahTv({ nama, ip })
    }
    setFormBuka(false)
    tampilkanNotifikasi(
      sedangMengedit ? 'Berhasil mengedit TV' : 'Berhasil menambahkan TV'
    )
    try {
      await muat()
    } catch (err) {
      tampilkanNotifikasi(
        `Perubahan tersimpan, tetapi daftar TV gagal diperbarui: ${err.message}`,
        'info'
      )
    }
  }

  async function handleHapus() {
    if (!hapusTarget) return
    try {
      await hapusTv(hapusTarget.id)
    } catch (err) {
      tampilkanNotifikasi(err.message || 'Gagal menghapus TV.', 'error')
      return
    }

    setHapusTarget(null)
    tampilkanNotifikasi('Berhasil menghapus TV')
    try {
      await muat()
    } catch (err) {
      tampilkanNotifikasi(
        `TV berhasil dihapus, tetapi daftar gagal diperbarui: ${err.message}`,
        'info'
      )
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <StatCard label="Total perangkat" value={daftar.length} icon={Monitor} />
        <StatCard label="Online" value={jumlahOnline} icon={Wifi} iconClass="bg-success/10 text-success" />
        <StatCard label="Offline" value={jumlahOffline} icon={WifiOff} iconClass="bg-danger/10 text-danger" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={cari}
            onChange={(e) => {
              setCari(e.target.value)
              setHalaman(1)
            }}
            placeholder="Cari ID, nama, atau alamat IP..."
            className="h-10 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-body text-ink placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10"
          />
        </div>
        <select
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value)
            setHalaman(1)
          }}
          className="h-10 cursor-pointer rounded-lg border border-line bg-white px-3 pr-8 text-body text-ink focus:border-primary focus:outline-none"
        >
          <option value="semua">Semua status</option>
          <option value="online">Online</option>
          <option value="offline">Offline</option>
        </select>
        <button
          onClick={bukaTambah}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-primary px-4 text-body font-semibold text-white hover:bg-dark"
        >
          <Plus size={16} /> Tambah Perangkat
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-line bg-surface">
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                <th className="px-6 py-3 font-semibold">ID TV</th>
                <th className="px-5 py-3 font-semibold">Nama</th>
                <th className="px-5 py-3 font-semibold">Alamat IP</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="w-44 px-6 py-3 text-center font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {tampil.map((t) => (
                <tr key={t.id} className="border-b border-line last:border-b-0 hover:bg-surface/60">
                  <td className="px-6 py-4 font-mono text-body text-muted">{kodeTv(t)}</td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-tint text-primary">
                        <Monitor size={18} />
                      </span>
                      <span className="text-body font-semibold text-ink">{t.nama}</span>
                    </div>
                  </td>
                  <td className="px-5 py-4 font-mono text-body text-ink/70">{t.ip}</td>
                  <td className="px-5 py-4">
                    <TvStatusBadge online={t.online} />
                    {sedangTayang(t.id) && (
                      <span className="ml-2 text-caption text-success">Tayang</span>
                    )}
                  </td>
                                    <td className="px-6 py-4">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => handleSalinAlamat(t)}
                        aria-label={`Salin alamat player ${t.nama}`}
                        title="Salin alamat player"
                        className="cursor-pointer rounded-md p-2 text-muted hover:bg-surface hover:text-primary"
                      >
                        <Copy size={16} />
                      </button>
                      <button
                        onClick={() => handleUnduhPintasan(t)}
                        aria-label={`Unduh pintasan ${t.nama}`}
                        title="Unduh pintasan untuk komputer TV (Windows)"
                        className="cursor-pointer rounded-md p-2 text-muted hover:bg-surface hover:text-primary"
                      >
                        <Download size={16} />
                      </button>

                      <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />

                      <button
                        onClick={() => bukaUbah(t)}
                        aria-label={`Ubah nama ${t.nama}`}
                        title="Ubah nama"
                        className="cursor-pointer rounded-md p-2 text-muted hover:bg-surface hover:text-primary"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => setHapusTarget(t)}
                        disabled={sedangTayang(t.id)}
                        aria-label={`Hapus ${t.nama}`}
                        title={sedangTayang(t.id) ? 'Sedang tayang, hentikan dulu dari menu Playback' : 'Hapus'}
                        className="cursor-pointer rounded-md p-2 text-danger hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {tampil.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-14 text-center">
                    <Monitor size={32} className="mx-auto mb-3 text-muted/40" />
                    <p className="text-body font-medium text-muted">Perangkat tidak ditemukan.</p>
                    <p className="mt-1 text-caption text-muted">Coba ubah kata pencarian atau filter status.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-line px-6 py-4">
          <p className="text-caption text-muted">
            Menampilkan {hasil.length === 0 ? 0 : awal + 1}–{awal + tampil.length} dari {hasil.length} data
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
            {Array.from({ length: totalHalaman }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                onClick={() => setHalaman(n)}
                className={
                  'h-8 w-8 rounded-md text-body font-medium ' +
                  (n === halamanAktif
                    ? 'bg-primary text-white'
                    : 'border border-line text-muted hover:bg-surface')
                }
              >
                {n}
              </button>
            ))}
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

      {formBuka && (
        <TvFormModal tv={dipilih} onClose={() => setFormBuka(false)} onSubmit={handleSimpan} />
      )}

      {hapusTarget && (
        <ConfirmModal judul="Hapus perangkat" onClose={() => setHapusTarget(null)} onConfirm={handleHapus}>
          <p>
            Perangkat <strong className="font-semibold text-ink">{hapusTarget.nama}</strong> (
            {kodeTv(hapusTarget)}) akan dihapus dan tidak bisa terhubung lagi sampai
            didaftarkan ulang.
          </p>
        </ConfirmModal>
      )}
    </div>
  )
}