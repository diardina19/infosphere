import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Plus, Pencil, X, Film } from 'lucide-react'
import StatusBadge from '../components/StatusBadge'
import PlaylistModal from '../components/PlaylistModal'
import PilihKontenModal from '../components/PilihKontenModal'
import { useNotifikasi } from '../hooks/useNotifikasi'
import { getPlaylistById, ubahNama, tambahItem, hapusItem } from '../services/playlistService'
import { getKonten } from '../services/kontenService'
import { formatDurasi, statusPlaylist } from '../utils/format'

export default function PlaylistDetail() {
  const { id } = useParams()
  const playlistId = Number(id)
  const navigate = useNavigate()
  const tampilkanNotifikasi = useNotifikasi()

  const [playlist, setPlaylist] = useState(undefined) // undefined = memuat, null = tidak ketemu
  const [daftarKonten, setDaftarKonten] = useState([])
  const [modalNama, setModalNama] = useState(false)
  const [modalPilih, setModalPilih] = useState(false)
  const [pesanError, setPesanError] = useState('')

  async function muat() {
    try {
      const [p, k] = await Promise.all([getPlaylistById(playlistId), getKonten()])
      setPlaylist(p)
      setDaftarKonten(k)
      setPesanError('')
    } catch (err) {
      setPesanError(err.message)
      setPlaylist((lama) => (lama === undefined ? null : lama))
    }
  }

  useEffect(() => {
    muat()
  }, [playlistId])

  if (playlist === undefined) return null

  if (playlist === null) {
    return (
      <div className="space-y-3">
        <p className="text-[#66727E]">{pesanError || 'Playlist tidak ditemukan.'}</p>
        <button onClick={() => navigate('/playlist')} className="text-sm font-semibold text-[#003B70]">
          Kembali ke daftar playlist
        </button>
      </div>
    )
  }

  const isi = playlist.konten
  const kontenTersedia = daftarKonten.filter((k) => !playlist.itemIds.includes(k.id))
  const terkunci = playlist.tayang

  // Error dari tiga fungsi berikut dilempar agar tampil di dalam modal
  async function handleUbahNama(nama) {
    await ubahNama(playlistId, nama)
    setModalNama(false)
    await muat()
    tampilkanNotifikasi('Playlist berhasil diedit')
  }

  async function handleTambah(ids) {
    try {
      await tambahItem(playlistId, ids)
    } finally {
      await muat()
    }
    setModalPilih(false)
    tampilkanNotifikasi('Konten berhasil ditambahkan ke playlist')
  }

  async function handleHapusItem(kontenId) {
    try {
      await hapusItem(playlistId, kontenId)
      await muat()
      tampilkanNotifikasi('Konten berhasil dihapus dari playlist')
    } catch (err) {
      setPesanError(err.message)
    }
  }

  return (
    <div className="space-y-4">
      <button
        onClick={() => navigate('/playlist')}
        className="flex items-center gap-1 text-sm text-[#66727E] hover:text-[#003B70]"
      >
        <ArrowLeft size={16} /> Kembali ke playlist
      </button>

      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-semibold text-[#17212B]">{playlist.nama}</h2>
            <StatusBadge status={statusPlaylist(playlist)} />
          </div>
          <p className="mt-1 text-sm text-[#66727E]">
            {isi.length} konten · total durasi {formatDurasi(playlist.totalDetik)}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setModalNama(true)}
            className="flex items-center gap-2 rounded-md border border-[#D9E1E8] bg-white px-4 py-2 text-sm font-semibold text-[#17212B] hover:bg-[#F5F7F9]"
          >
            <Pencil size={16} /> Ubah nama
          </button>
          <button
            onClick={() => setModalPilih(true)}
            disabled={terkunci}
            className="flex items-center gap-2 rounded-md bg-[#003B70] px-4 py-2 text-sm font-semibold text-white hover:bg-[#002B50] disabled:opacity-40"
          >
            <Plus size={16} /> Tambah konten
          </button>
        </div>
      </div>

      {pesanError && (
        <p className="rounded-md border border-[#C94C4C]/30 bg-[#C94C4C]/10 px-4 py-2 text-sm text-[#C94C4C]">
          {pesanError}
        </p>
      )}

      {terkunci && (
        <div className="rounded-md bg-[#D99A2B]/10 px-4 py-3 text-sm text-[#17212B]">
          Playlist ini sedang tayang di {playlist.jumlahTv} TV. Hentikan dulu dari menu Playback untuk mengubah isinya.
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-[#D9E1E8] bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F5F7F9] text-xs uppercase text-[#66727E]">
            <tr>
              <th className="w-12 px-4 py-3 font-medium">No</th>
              <th className="px-4 py-3 font-medium">Konten</th>
              <th className="px-4 py-3 font-medium">Durasi</th>
              <th className="px-4 py-3 text-right font-medium">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D9E1E8]">
            {isi.map((k, i) => (
              <tr key={k.id}>
                <td className="px-4 py-3 text-[#66727E]">{i + 1}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-16 items-center justify-center rounded bg-[#D9E1E8] text-[#66727E]">
                      <Film size={18} />
                    </div>
                    <p className="font-medium text-[#17212B]">{k.judul}</p>
                  </div>
                </td>
                <td className="px-4 py-3 text-[#66727E]">{k.durasi}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => handleHapusItem(k.id)}
                      disabled={terkunci}
                      aria-label="Keluarkan dari playlist"
                      className="p-1.5 text-[#C94C4C] hover:opacity-80 disabled:opacity-40"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {isi.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-[#66727E]">
                  Playlist masih kosong. Klik "Tambah konten" untuk memilih konten.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modalNama && (
        <PlaylistModal playlist={playlist} onClose={() => setModalNama(false)} onSubmit={handleUbahNama} />
      )}
      {modalPilih && (
        <PilihKontenModal
          kontenTersedia={kontenTersedia}
          onClose={() => setModalPilih(false)}
          onSubmit={handleTambah}
        />
      )}
    </div>
  )
}