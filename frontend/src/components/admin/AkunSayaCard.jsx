import { Pencil, KeyRound } from "lucide-react";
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
    <div className="bg-white border border-line rounded-2xl shadow-card p-5">
      <h3 className="text-card font-bold text-ink">Profil Saya</h3>

      <div className="mt-5 flex flex-col items-center text-center">
        <div className="w-16 h-16 rounded-full bg-tint border border-primary/15 flex items-center justify-center">
          <span className="text-card font-bold text-primary">{initials}</span>
        </div>

        <h2 className="mt-3 text-card font-bold text-ink leading-tight">
          {currentAdmin.name}
        </h2>
        <p className="mt-0.5 text-body text-muted break-all">{currentAdmin.email}</p>
      </div>

      <div className="mt-5 pt-4 border-t border-line flex items-center justify-between gap-2 text-caption text-muted">
        <span>Bergabung sejak</span>
        <span className="font-medium text-ink">{formatTanggal(currentAdmin.createdAt)}</span>
      </div>

      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={onEditClick}
          className="flex-1 h-10 px-2 rounded-lg border border-line bg-white hover:bg-surface text-ink text-body font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition cursor-pointer"
        >
          <Pencil size={15} />
          <span>Edit akun</span>
        </button>
        <button
          type="button"
          onClick={onChangePasswordClick}
          className="flex-1 h-10 px-2 rounded-lg border border-line bg-white hover:bg-surface text-ink text-body font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition cursor-pointer"
        >
          <KeyRound size={15} />
          <span>Ubah password</span>
        </button>
      </div>
    </div>
  );
}