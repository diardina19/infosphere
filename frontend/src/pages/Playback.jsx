import { useEffect, useState } from 'react'
import { Play, Square, Film } from 'lucide-react'
import ConfirmModal from '../components/ConfirmModal'
import { useNotifikasi } from '../hooks/useNotifikasi'
import {
  getDaftarTv,
  getDaftarPlaylist,
  getPlayback,
  mulaiPlayback,
  hentikanPlayback,
} from '../services/playbackService'
import { formatDurasi } from '../utils/format'

export default function Playback() {
  const tampilkanNotifikasi = useNotifikasi()
  const [tvs, setTvs] = useState([])
  const [daftarPlaylist, setDaftarPlaylist] = useState([])
  const [aktif, setAktif] = useState(null)
  const [playlistId, setPlaylistId] = useState('')
  const [tvIds, setTvIds] = useState([])
  const [sekarang, setSekarang] = useState(() => Date.now())
  const [konfirmasiGanti, setKonfirmasiGanti] = useState(false)
  const [pesanError, setPesanError] = useState('')

  // Muat data awal
  useEffect(() => {
    let batal = false

    async function muat() {
      try {
        const [t, p, a] = await Promise.all([getDaftarTv(), getDaftarPlaylist(), getPlayback()])
        if (batal) return
        setTvs(t)
        setDaftarPlaylist(p)
        setAktif(a)
        if (a) {
          setPlaylistId(String(a.playlistId))
          setTvIds(a.tvIds)
        }
      } catch (err) {
        if (!batal) setPesanError(err.message)
      }
    }

    muat()
    return () => {
      batal = true
    }
  }, [])

  // Segarkan status TV dan sesi tiap 5 detik
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const [t, a] = await Promise.all([getDaftarTv(), getPlayback()])
        setTvs(t)
        setAktif(a)
      } catch {
        // dicoba lagi pada putaran berikutnya
      }
    }, 5000)
    return () => clearInterval(timer)
  }, [])

  // detak tiap 1 detik supaya progres ikut bergerak
  useEffect(() => {
    const timer = setInterval(() => setSekarang(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const tvOnline = tvs.filter((t) => t.online)

  const playlistAktif = aktif ? daftarPlaylist.find((p) => p.id === aktif.playlistId) : null
  const playlistTerpilih = daftarPlaylist.find((p) => p.id === Number(playlistId))
  const playlistAntrean = playlistAktif || playlistTerpilih
  const antrean = playlistAntrean ? playlistAntrean.konten : []

  // hitung konten mana yang sedang diputar dari waktu mulai
  const durasiItem = antrean.map((k) => k.detik)
  const totalDurasi = durasiItem.reduce((jumlah, d) => jumlah + d, 0)
  let indeks = 0
  let posisi = 0
  if (aktif && totalDurasi > 0) {
    let sisa = Math.max(0, Math.floor((sekarang - aktif.mulai) / 1000)) % totalDurasi
    while (sisa >= durasiItem[indeks]) {
      sisa -= durasiItem[indeks]
      indeks++
    }
    posisi = sisa
  }
  const kini = antrean[indeks]
  const durasiKini = durasiItem[indeks] || 0
  const persen = durasiKini > 0 ? (posisi / durasiKini) * 100 : 0

  function toggleTv(id) {
    setTvIds((lama) => (lama.includes(id) ? lama.filter((x) => x !== id) : [...lama, id]))
  }

  async function jalankan() {
    const menggantiSiaran = Boolean(aktif)
    setPesanError('')
    setKonfirmasiGanti(false)
    try {
      const baru = await mulaiPlayback(Number(playlistId), tvIds)
      setAktif(baru)
      tampilkanNotifikasi(
        menggantiSiaran ? 'Siaran berhasil diganti' : 'Siaran berhasil dimulai'
      )
    } catch (err) {
      setPesanError(err.message)
    }
  }

  function handlePutar() {
    if (aktif) setKonfirmasiGanti(true)
    else jalankan()
  }

  async function handleHentikan() {
    setPesanError('')
    try {
      await hentikanPlayback()
      setAktif(null)
      tampilkanNotifikasi('Siaran berhasil dihentikan')
    } catch (err) {
      setPesanError(err.message)
    }
  }

  function labelAntrean(i) {
    if (!aktif) return `Urutan ${i + 1}`
    if (i === indeks) return 'Sedang diputar'
    if (i === (indeks + 1) % antrean.length) return 'Berikutnya'
    return `Urutan ${i + 1}`
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-white p-5 shadow-card">
        <div className="min-w-[200px] flex-1">
          <p className="text-card font-semibold text-ink">Pilih tujuan siaran</p>
          <p className="mt-0.5 text-caption text-muted">
            Pilih playlist dan perangkat, lalu putar secara serentak.
          </p>
        </div>
        <select
          value={playlistId}
          onChange={(e) => setPlaylistId(e.target.value)}
          className="h-10 w-64 cursor-pointer rounded-lg border border-line bg-white px-3 text-body text-ink focus:border-primary focus:outline-none"
        >
          <option value="">Pilih playlist</option>
          {daftarPlaylist.map((p) => (
            <option key={p.id} value={p.id} disabled={p.konten.length === 0}>
              {p.nama}
              {p.konten.length === 0 ? ' (kosong)' : ''}
              {aktif && aktif.playlistId === p.id ? ' (sedang tayang)' : ''}
            </option>
          ))}
        </select>
        <button
          onClick={handlePutar}
          disabled={!playlistId || tvIds.length === 0}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-primary px-4 text-body font-semibold text-white hover:bg-dark disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Play size={16} /> Putar
        </button>
      </div>

      {pesanError && (
        <p className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-2 text-body text-danger">
          {pesanError}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_1fr]">
               <div className="self-start overflow-hidden rounded-xl border border-line bg-white shadow-card">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div>
              <p className="text-card font-semibold text-ink">Perangkat</p>
              <p className="text-caption text-muted">
                {tvIds.length} dipilih · {tvOnline.length} dari {tvs.length} online
              </p>
            </div>
            <button
              onClick={() => setTvIds(tvOnline.map((t) => t.id))}
              disabled={tvOnline.length === 0}
              className="cursor-pointer text-caption font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-40 disabled:no-underline"
            >
              Pilih semua online
            </button>
          </div>

          {tvs.length === 0 && (
            <p className="px-4 py-8 text-center text-body text-muted">
              Belum ada perangkat. Tambahkan lewat menu TV / Perangkat.
            </p>
          )}

          {tvs.map((t) => (
            <label
              key={t.id}
              className={`flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0 ${
                t.online ? 'cursor-pointer hover:bg-surface' : 'cursor-not-allowed'
              } ${tvIds.includes(t.id) ? 'bg-tint' : ''}`}
            >
              <input
                type="checkbox"
                checked={tvIds.includes(t.id)}
                onChange={() => toggleTv(t.id)}
                disabled={!t.online}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-body font-medium text-ink">{t.nama}</p>
                <p className="font-mono text-caption text-muted">{t.ip}</p>
              </div>
              {aktif && aktif.tvIds.includes(t.id) && (
                <span className="text-caption font-medium text-success">Tayang</span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 text-caption font-medium ${
                  t.online ? 'text-success' : 'text-muted'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${t.online ? 'bg-success' : 'bg-danger'}`}
                />
                {t.online ? 'Online' : 'Offline'}
              </span>
            </label>
          ))}

          {tvs.length > 0 && tvOnline.length === 0 && (
            <p className="border-t border-line px-4 py-3 text-caption text-muted">
              TV online setelah halaman player-nya dibuka.
            </p>
          )}
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-line bg-white p-5 shadow-card">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <p className="text-card font-semibold text-ink">Sedang diputar</p>
                <p className="mt-0.5 text-caption text-muted">
                  {aktif && playlistAktif
                    ? `${playlistAktif.nama} · serentak di ${aktif.tvIds.length} TV`
                    : 'Belum ada siaran yang berjalan'}
                </p>
              </div>
              {aktif && (
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-success/10 px-2.5 py-0.5 text-caption font-medium text-success">
                    Live
                  </span>
                  <button
                    onClick={handleHentikan}
                    className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-body font-semibold text-ink hover:bg-surface"
                  >
                    <Square size={14} /> Hentikan
                  </button>
                </div>
              )}
            </div>

            <div className="relative flex aspect-video max-h-[380px] w-full items-center justify-center overflow-hidden rounded-lg bg-dark">
              {aktif && kini && kini.url ? (
                <video
                  key={kini.id}
                  src={kini.url}
                  autoPlay
                  muted
                  playsInline
                  onLoadedMetadata={(e) => {
                    e.currentTarget.currentTime = posisi
                  }}
                  className="h-full w-full object-contain"
                />
              ) : (
                <Film size={48} className="text-white/30" />
              )}
              {kini && aktif && (
                <p className="absolute bottom-3 left-4 text-body font-semibold text-white drop-shadow">
                  {kini.judul}
                </p>
              )}
            </div>

            <div className="mt-3 flex items-center gap-3 text-caption text-muted">
              <span>{formatDurasi(aktif ? posisi : 0)}</span>
              <div className="h-1.5 flex-1 rounded-full bg-line">
                <div
                  className="h-1.5 rounded-full bg-primary"
                  style={{ width: `${aktif ? persen : 0}%` }}
                />
              </div>
              <span>{formatDurasi(aktif ? durasiKini : 0)}</span>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-line bg-white shadow-card">
            <div className="border-b border-line px-5 py-3">
              <p className="text-card font-semibold text-ink">Antrean playback</p>
            </div>
            {antrean.length === 0 && (
              <p className="px-5 py-8 text-center text-body text-muted">
                Pilih playlist untuk melihat antreannya.
              </p>
            )}
            {antrean.map((k, i) => {
              const sedangDiputar = aktif && i === indeks
              return (
                <div
                  key={k.id}
                  className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-b-0"
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded text-caption font-semibold ${
                      sedangDiputar ? 'bg-primary text-white' : 'bg-surface text-muted'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <div className="flex-1">
                    <p className="text-body font-medium text-ink">{k.judul}</p>
                    <p className={`text-caption ${sedangDiputar ? 'text-success' : 'text-muted'}`}>
                      {labelAntrean(i)}
                    </p>
                  </div>
                  <span className="text-body text-muted">{formatDurasi(k.detik)}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {konfirmasiGanti && (
        <ConfirmModal
          judul="Ganti siaran?"
          labelKonfirmasi="Ganti siaran"
          onClose={() => setKonfirmasiGanti(false)}
          onConfirm={jalankan}
        >
          <p>Siaran yang sedang berjalan akan dihentikan dan diganti dengan playlist yang dipilih.</p>
        </ConfirmModal>
      )}
    </div>
  )
}