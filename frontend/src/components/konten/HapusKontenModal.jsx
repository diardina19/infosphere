import Modal from "../Modal";

function HapusKontenModal({
  item,
  pesanError = "",
  sedangProses = false,
  onClose,
  onConfirm,
}) {
  return (
    <Modal title="Hapus konten?" onClose={onClose}>
      <p className="text-body text-ink">
        Hapus konten “{item.judul}”?
      </p>

      {item.jumlahPlaylist > 0 && (
        <p className="mt-3 text-body text-muted">
          Konten ini masih digunakan di {item.jumlahPlaylist} playlist. Keluarkan
          dari playlist terlebih dahulu.
        </p>
      )}

      {pesanError && <p className="mt-3 text-caption text-danger">{pesanError}</p>}

      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={sedangProses}
          className="h-10 px-4 rounded-lg border border-line bg-white text-body font-semibold text-ink hover:bg-surface disabled:opacity-40"
        >
          Batalkan
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={sedangProses}
          className="h-10 px-4 rounded-lg bg-danger hover:opacity-90 text-white text-body font-semibold disabled:opacity-60"
        >
          {sedangProses ? "Menghapus..." : "Hapus"}
        </button>
      </div>
    </Modal>
  );
}

export default HapusKontenModal;