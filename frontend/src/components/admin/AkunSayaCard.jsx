import { Pencil, ShieldCheck, KeyRound } from "lucide-react";
import { formatTanggal } from "../../utils/format";

export default function AkunSayaCard({ currentAdmin, onEditClick, onChangePasswordClick }) {
  if (!currentAdmin) return null;

  const initials = (currentAdmin.name || "AD")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="bg-white border border-line rounded-2xl shadow-card p-6 flex flex-col items-center text-center h-full justify-between">
      {/* Bagian Atas: Header & Informasi Profil */}
      <div className="w-full flex flex-col items-center">
        {/* Judul Kartu */}
        <div className="w-full text-left pb-4 border-b border-line mb-6">
          <h3 className="text-card font-bold text-ink">Profil Saya</h3>
          <p className="text-caption text-muted">Akun administrator Anda saat ini</p>
        </div>

        {/* Avatar Inisial */}
        <div className="mb-4">
          <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-tint via-blue-50 to-[#dceaf5] border-2 border-primary/20 flex items-center justify-center shadow-inner">
            <span className="text-2xl font-bold text-primary tracking-wide">
              {initials}
            </span>
          </div>
        </div>

        {/* Identitas Admin */}
        <h2 className="text-section font-bold text-ink leading-tight">
          {currentAdmin.name}
        </h2>
        <p className="text-body text-muted mt-1 break-all">
          {currentAdmin.email}
        </p>

        {/* Badge Akun */}
        <div className="mt-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tint text-primary text-caption font-semibold border border-primary/15 shadow-2xs">
            <ShieldCheck size={13} />
            Akun Anda
          </span>
        </div>

        {/* Tanggal Bergabung */}
        <div className="w-full mt-6 pt-4 border-t border-line text-left text-caption">
          <div className="flex items-center justify-between text-muted gap-2">
            <span>Bergabung sejak:</span>
            <span className="font-medium text-ink">
              {formatTanggal(currentAdmin.createdAt)}
            </span>
          </div>
        </div>
      </div>

      {/* Bagian Bawah: Tombol Aksi */}
      <div className="w-full pt-6 space-y-2.5">
        <button
          type="button"
          onClick={onEditClick}
          className="w-full h-11 rounded-lg bg-surface hover:bg-tint text-primary hover:text-dark border border-line hover:border-primary/30 text-body font-semibold flex items-center justify-center gap-2 transition cursor-pointer shadow-2xs"
        >
          <Pencil size={16} />
          <span>Edit Akun Saya</span>
        </button>
        <button
          type="button"
          onClick={onChangePasswordClick}
          className="w-full h-11 rounded-lg bg-white hover:bg-surface text-ink hover:text-primary border border-line hover:border-primary/30 text-body font-semibold flex items-center justify-center gap-2 transition cursor-pointer shadow-2xs"
        >
          <KeyRound size={16} />
          <span>Ubah Password</span>
        </button>
      </div>
    </div>
  );
}
