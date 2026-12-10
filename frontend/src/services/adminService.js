// Service untuk mengelola autentikasi dan akun administrator InfoSphere melalui API backend.

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
const STORAGE_KEY_TOKEN = "infosphere_token";
const STORAGE_KEY_CURRENT = "infosphere_current_admin";

class BackendUnavailableError extends Error {}

function mapAdmin(row) {
  return {
    id: row.id_admin,
    name: row.nama_admin,
    email: row.email,
    createdAt: row.created_at,
  };
}

function saveCurrentAdmin(admin) {
  localStorage.setItem(STORAGE_KEY_CURRENT, JSON.stringify(admin));
  window.dispatchEvent(new CustomEvent("admin-profile-updated", { detail: admin }));
  return admin;
}

async function request(path, options = {}) {
  const token = localStorage.getItem(STORAGE_KEY_TOKEN);
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch {
    throw new BackendUnavailableError("Server backend belum aktif.");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.pesan || "Terjadi kesalahan pada server.");
    err.status = res.status;
    throw err;
  }

  return data;
}

export async function cekUndangan(token) {
  const res = await request(`/auth/undangan?token=${encodeURIComponent(token)}`);
  return res.data;
}

export async function kirimOtpLupaSandi(email) {
  return request("/auth/lupa-sandi", {
    method: "POST",
    body: JSON.stringify({ email: email.trim() }),
  });
}

export async function verifikasiOtpLupaSandi({ email, otp }) {
  const res = await request("/auth/verifikasi-otp", {
    method: "POST",
    body: JSON.stringify({ email: email.trim(), otp }),
  });
  return res.data.reset_token;
}

export async function resetSandiDenganOtp({ resetToken, passwordBaru }) {
  return request("/auth/reset-sandi", {
    method: "POST",
    body: JSON.stringify({
      reset_token: resetToken,
      password_baru: passwordBaru,
    }),
  });
}

export async function loginAdmin({ email, password }) {
  const res = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: email.trim(), password }),
  });

  localStorage.setItem(STORAGE_KEY_TOKEN, res.data.token);
  const admin = mapAdmin(res.data.admin);
  return saveCurrentAdmin(admin);
}

export function getCurrentAdmin() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CURRENT);
    if (raw) return JSON.parse(raw);
  } catch (err) {
    console.error("Gagal membaca current admin dari storage:", err);
  }
  return null;
}

export function logoutAdmin() {
  localStorage.removeItem(STORAGE_KEY_TOKEN);
  localStorage.removeItem(STORAGE_KEY_CURRENT);
}

export async function fetchCurrentAdmin() {
  const token = localStorage.getItem(STORAGE_KEY_TOKEN);
  if (!token) return getCurrentAdmin();

  try {
    const res = await request("/auth/me");
    const admin = mapAdmin(res.data);
    return saveCurrentAdmin(admin);
  } catch (err) {
    if (err instanceof BackendUnavailableError || err.status === 401) {
      return getCurrentAdmin();
    }
    throw err;
  }
}

export async function getAdminList() {
  const token = localStorage.getItem(STORAGE_KEY_TOKEN);
  if (!token) return [];

  try {
    const res = await request("/admin");
    return (res.data || []).map((row) => mapAdmin(row));
  } catch (err) {
    if (err instanceof BackendUnavailableError || err.status === 401) {
      return [];
    }
    throw err;
  }
}

export async function tambahAdmin({ name, email, password }) {
  const res = await request("/admin", {
    method: "POST",
    body: JSON.stringify({
      nama_admin: name.trim(),
      email: email.trim(),
      password,
    }),
  });
  return {
    ...mapAdmin(res.data),
    emailTerkirim: Boolean(res.email_terkirim),
  };
}

export async function updateCurrentAdmin({ name }) {
  const res = await request("/admin/profil", {
    method: "PUT",
    body: JSON.stringify({
      nama_admin: name.trim(),
    }),
  });

  const admin = mapAdmin(res.data);
  return saveCurrentAdmin(admin);
}

export async function changePassword(passwordLama, passwordBaru) {
  const current = getCurrentAdmin();
  if (!current) {
    throw new Error("Sesi login tidak ditemukan. Silakan login ulang.");
  }

  const res = await request("/admin/profil", {
    method: "PUT",
    body: JSON.stringify({
      nama_admin: current.name,
      password_lama: passwordLama,
      password_baru: passwordBaru,
    }),
  });

  const admin = mapAdmin(res.data);
  return saveCurrentAdmin(admin);
}
