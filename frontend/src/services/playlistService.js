import { request } from './api'
import { formatDurasi } from '../utils/format'

// Playlist mana yang sedang tayang dan berapa TV yang dipakai
async function ambilSesiAktif() {
  const { data } = await request('/playback/aktif')
  const peta = new Map()

  for (const sesi of data) {
    const lama = peta.get(sesi.id_playlist) || { jumlahTv: 0 }
    peta.set(sesi.id_playlist, { jumlahTv: lama.jumlahTv + sesi.tv.length })
  }
  return peta
}

function petakanKonten(k) {
  return {
    id: k.id_konten,
    judul: k.judul_konten,
    detik: Number(k.durasi),
    durasi: formatDurasi(k.durasi),
  }
}

// Daftar semua playlist (ringkas, tanpa isi konten)
export async function getPlaylist() {
  const [daftar, aktif] = await Promise.all([request('/playlist'), ambilSesiAktif()])

  return daftar.data.map((p) => ({
    id: p.id_playlist,
    nama: p.nama_playlist,
    deskripsi: p.deskripsi,
    jumlahKonten: Number(p.jumlah_konten) || 0,
    totalDetik: Number(p.total_durasi) || 0,
    diperbarui: p.updated_at,
    tayang: aktif.has(p.id_playlist),
    jumlahTv: aktif.get(p.id_playlist)?.jumlahTv || 0,
  }))
}

// Detail satu playlist beserta isi kontennya (berurutan). Null jika tidak ada.
export async function getPlaylistById(id) {
  try {
    const [detail, aktif] = await Promise.all([request(`/playlist/${id}`), ambilSesiAktif()])
    const p = detail.data
    const konten = p.konten.map(petakanKonten)

    return {
      id: p.id_playlist,
      nama: p.nama_playlist,
      deskripsi: p.deskripsi,
      diperbarui: p.updated_at,
      konten,
      itemIds: konten.map((k) => k.id),
      jumlahKonten: konten.length,
      totalDetik: konten.reduce((jumlah, k) => jumlah + k.detik, 0),
      tayang: aktif.has(p.id_playlist),
      jumlahTv: aktif.get(p.id_playlist)?.jumlahTv || 0,
    }
  } catch (err) {
    if (err.status === 404) return null
    throw err
  }
}

export async function buatPlaylist(nama) {
  const { data } = await request('/playlist', {
    method: 'POST',
    body: { nama_playlist: nama },
  })
  return { id: data.id_playlist, nama: data.nama_playlist }
}

// Deskripsi lama dibawa agar tidak terhapus saat nama diubah
export async function ubahNama(id, nama) {
  const { data } = await request(`/playlist/${id}`)
  await request(`/playlist/${id}`, {
    method: 'PUT',
    body: { nama_playlist: nama, deskripsi: data.deskripsi },
  })
}

export async function hapusPlaylist(id) {
  await request(`/playlist/${id}`, { method: 'DELETE' })
}

// Tambah beberapa konten ke akhir playlist, sesuai urutan pilihan
export async function tambahItem(id, kontenIds) {
  const gagal = []

  for (const idKonten of kontenIds) {
    try {
      await request(`/playlist/${id}/konten`, {
        method: 'POST',
        body: { id_konten: idKonten },
      })
    } catch (err) {
      gagal.push(err.message)
    }
  }

  if (gagal.length > 0) {
    throw new Error(
      `${gagal.length} konten gagal ditambahkan: ${[...new Set(gagal)].join('; ')}`
    )
  }
}

export async function hapusItem(id, kontenId) {
  await request(`/playlist/${id}/konten/${kontenId}`, { method: 'DELETE' })
}