import { useState } from "react";
import { User, Mail, Check } from "lucide-react";
import Modal from "../Modal";

export default function EditAkunModal({ currentAdmin, onClose, onSave }) {
  const [name, setName] = useState(currentAdmin?.name || "");
  const email = currentAdmin?.email || "";
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Nama lengkap tidak boleh kosong.");
      return;
    }

    setIsSubmitting(true);
    try {
      await onSave({
        name: name.trim(),
      });
    } catch (err) {
      setError(err.message || "Gagal memperbarui akun.");
      setIsSubmitting(false);
    }
  };

  return (
    <Modal title="Edit Akun Saya" onClose={onClose}>
      <p className="text-body text-muted -mt-2 mb-4">
        Perbarui nama akun Anda.
      </p>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-body">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Nama Lengkap */}
        <div>
          <label className="block text-body font-medium text-ink mb-1.5">
            Nama Lengkap <span className="text-danger">*</span>
          </label>
          <div className="relative">
            <User
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
            />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Masukkan nama lengkap Anda"
              className="w-full h-11 pl-11 pr-4 rounded-lg border border-line bg-white text-ink text-body placeholder:text-muted/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
              required
            />
          </div>
        </div>

        {/* Email (tidak dapat diubah) */}
        <div>
          <label className="block text-body font-medium text-ink mb-1.5">
            Alamat Email
          </label>
          <div className="relative">
            <Mail
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
            />
            <input
              type="email"
              value={email}
              disabled
              className="w-full h-11 pl-11 pr-4 rounded-lg border border-line bg-surface text-muted text-body cursor-not-allowed"
            />
          </div>
          <p className="mt-1 text-caption text-muted">
            Email tidak dapat diubah.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="pt-4 flex items-center justify-end gap-3 border-t border-line">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-lg border border-line bg-white text-ink text-body font-medium hover:bg-surface transition cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="h-10 px-5 rounded-lg bg-primary hover:bg-dark text-white text-body font-semibold inline-flex items-center gap-2 transition disabled:opacity-60 cursor-pointer shadow-sm"
          >
            {isSubmitting ? (
              <span>Menyimpan...</span>
            ) : (
              <>
                <Check size={16} />
                <span>Simpan Perubahan</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
