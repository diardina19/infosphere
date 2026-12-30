const API_URL = import.meta.env.VITE_API_URL || '/api'

// Alamat server tanpa /api, dipakai untuk file video (/uploads/...)
export const SERVER_URL = API_URL.replace(/\/api\/?$/, '')

// Kunci yang sama dengan yang dipakai adminService.js
const KUNCI_TOKEN = 'infosphere_token'
const KUNCI_ADMIN = 'infosphere_current_admin'

function sesiBerakhir() {
  localStorage.removeItem(KUNCI_TOKEN)
  localStorage.removeItem(KUNCI_ADMIN)
  window.location.href = '/login'
}

export async function request(path, { method = 'GET', body } = {}) {
  const headers = {}
  const token = localStorage.getItem(KUNCI_TOKEN)
  const adalahFormData = body instanceof FormData

  if (token) headers.Authorization = `Bearer ${token}`
  // Untuk FormData, biarkan browser yang mengisi Content-Type
  if (body !== undefined && !adalahFormData) headers['Content-Type'] = 'application/json'

  let res
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : adalahFormData ? body : JSON.stringify(body),
    })
  } catch {
    throw new Error('Server backend belum aktif.')
  }

  const json = await res.json().catch(() => ({}))

  // Token tidak ada atau kedaluwarsa: hapus sesi dan kembali ke halaman login
  if (res.status === 401) {
    sesiBerakhir()
    throw new Error(json.pesan || 'Sesi berakhir. Silakan login kembali.')
  }

  if (!res.ok) {
    const err = new Error(json.pesan || 'Terjadi kesalahan pada server.')
    err.status = res.status
    throw err
  }

  return json
}

// Mengunduh berkas dari endpoint yang butuh login (misalnya rekap Excel)
export async function unduhBerkas(path, namaCadangan = 'unduhan') {
  const token = localStorage.getItem(KUNCI_TOKEN)

  let res
  try {
    res = await fetch(`${API_URL}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
  } catch {
    throw new Error('Server backend belum aktif.')
  }

  if (res.status === 401) {
    sesiBerakhir()
    throw new Error('Sesi berakhir. Silakan login kembali.')
  }

  if (!res.ok) {
    const json = await res.json().catch(() => ({}))
    throw new Error(json.pesan || 'Gagal mengunduh berkas.')
  }

  const blob = await res.blob()
  const disposisi = res.headers.get('Content-Disposition') || ''
  const cocok = disposisi.match(/filename="?([^";]+)"?/)
  const nama = cocok ? cocok[1] : namaCadangan

  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nama
  a.click()
  URL.revokeObjectURL(url)
}