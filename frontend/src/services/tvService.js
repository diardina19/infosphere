const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
const STORAGE_KEY_TOKEN = 'infosphere_token'


class BackendUnavailableError extends Error {}

function mapTv(row) {
  return {
    id: row.id_tv,
    kode: row.kode_tv,
    nama: row.nama_tv,
    ip: row.ip_address || '',
    online: row.status_koneksi === 'online',
  }
}

async function request(path, options = {}) {
  const token = localStorage.getItem(STORAGE_KEY_TOKEN)
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  }

  let res
  try {
    res = await fetch(`${API_URL}${path}`, { ...options, headers })
  } catch {
    throw new BackendUnavailableError('Server backend belum aktif.')
  }

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data.pesan || 'Terjadi kesalahan pada server.')
    err.status = res.status
    throw err
  }

  return data
}

export async function getTv() {
  const token = localStorage.getItem(STORAGE_KEY_TOKEN)
  if (!token) return []

  try {
    const res = await request('/tv')
    return (res.data || []).map(mapTv)
  } catch (err) {
    if (err instanceof BackendUnavailableError || err.status === 401) {
      return []
    }
    throw err
  }
}

export async function tambahTv({ nama, ip }) {
  const res = await request('/tv', {
    method: 'POST',
    body: JSON.stringify({
      nama_tv: nama.trim(),
      ip_address: ip.trim(),
    }),
  })
  return mapTv(res.data)
}

export async function ubahNamaTv(id, nama, ip) {
  const res = await request(`/tv/${id}`, {
    method: 'PUT',
    body: JSON.stringify({
      nama_tv: nama.trim(),
      ip_address: ip.trim(),
    }),
  })
  return mapTv(res.data)
}

export async function hapusTv(id) {
  await request(`/tv/${id}`, {
    method: 'DELETE',
  })
}
