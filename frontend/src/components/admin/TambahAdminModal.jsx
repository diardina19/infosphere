import { useState } from "react";
import { Eye, EyeOff, RefreshCw } from "lucide-react";
import Modal from "../Modal";

function generatePassword(length = 10) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

const PASSWORD_MINIMAL = 8;

function kelasInput(adaError) {
  return (
    "w-full h-10 px-3 rounded-lg border bg-white text-ink text-body placeholder:text-muted focus:outline-none focus:ring-2 transition " +
    (adaError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-line focus:border-primary focus:ring-primary/10")
  );
}

export default function TambahAdminModal({ onClose, onAdd }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const newErrors = {};

    if (!name.trim()) {
      newErrors.name = "Nama lengkap wajib diisi.";
    }

    if (!email.trim()) {
      newErrors.email = "Alamat email wajib diisi.";
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        newErrors.email = "Format email tidak valid.";
      }
    }

    if (!password) {
      newErrors.password = "Password awal wajib diisi.";
    } else if (password.length < PASSWORD_MINIMAL) {
      newErrors.password = `Password minimal ${PASSWORD_MINIMAL} karakter.`;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await onAdd({
        name: name.trim(),
        email: email.trim(),
        password,
      });
    } catch (err) {
      setErrors({ form: err.message });
      setIsSubmitting(false);
    }
  };

  const handleAutoGenerate = () => {
    setPassword(generatePassword(10));
    setShowPassword(true);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.password;
      return next;
    });
  };

  return (
    <Modal title="Tambah Admin Baru" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Nama Lengkap */}
        <div>
          <label htmlFor="admin-nama" className="block text-body font-medium text-ink mb-1.5">
            Nama lengkap
          </label>
          <input
            id="admin-nama"
            type="text"
            autoComplete="off"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
            }}
            placeholder="Contoh: Maya Lestari"
            className={kelasInput(errors.name)}
          />
          {errors.name && <p className="mt-1 text-caption text-danger">{errors.name}</p>}
        </div>

        {/* Email */}
        <div>
          <label htmlFor="admin-email" className="block text-body font-medium text-ink mb-1.5">
            Alamat email
          </label>
          <input
            id="admin-email"
            type="email"
            autoComplete="off"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
            }}
            placeholder="nama@perusahaan.com"
            className={kelasInput(errors.email)}
          />
          {errors.email && <p className="mt-1 text-caption text-danger">{errors.email}</p>}
        </div>

        {/* Password Awal */}
        <div>
          <label htmlFor="admin-password" className="block text-body font-medium text-ink mb-1.5">
            Password awal
          </label>
          <div className="relative">
            <input
              id="admin-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
              }}
              placeholder={`Minimal ${PASSWORD_MINIMAL} karakter`}
              className={kelasInput(errors.password) + " pr-20"}
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
              <button
                type="button"
                onClick={handleAutoGenerate}
                title="Buat otomatis"
                aria-label="Buat password otomatis"
                className="p-1.5 text-muted hover:text-primary hover:bg-surface rounded-md cursor-pointer transition"
              >
                <RefreshCw size={14} />
              </button>
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                className="p-1.5 text-muted hover:text-ink cursor-pointer transition"
              >
                {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>
          {errors.password ? (
            <p className="mt-1 text-caption text-danger">{errors.password}</p>
          ) : (
            <p className="mt-1.5 text-caption text-muted">
              Dikirim ke email admin baru lewat undangan. Sarankan ia menggantinya setelah login pertama.
            </p>
          )}
        </div>

        {/* Pesan error dari server (contoh: email sudah dipakai) */}
        {errors.form && <p className="text-caption text-danger">{errors.form}</p>}

        {/* Tombol aksi */}
        <div className="pt-1 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="h-10 px-4 rounded-lg border border-line bg-white text-ink text-body font-medium hover:bg-surface transition cursor-pointer disabled:opacity-40"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="h-10 px-5 rounded-lg bg-primary hover:bg-dark text-white text-body font-semibold transition disabled:opacity-60 cursor-pointer"
          >
            {isSubmitting ? "Menambahkan..." : "Tambah Admin"}
          </button>
        </div>
      </form>
    </Modal>
  );
}