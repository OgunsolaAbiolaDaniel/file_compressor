"use client";

interface DownloadModalProps {
  open: boolean;
  message?: string;
  onConfirm: () => void;
}

export default function DownloadModal({ open, message = "Thanks for downloading!", onConfirm }: DownloadModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="w-full max-w-sm border border-[#F5E7C6] bg-[#FAF3E1] p-6 shadow-2xl">
        <h3 className="text-lg font-semibold text-[#222222]">Download ready</h3>
        <p className="mt-2 text-sm text-[#222222]">{message}</p>
        <button
          type="button"
          className="mt-4 w-full border border-[#FF6D1F] bg-[#FF6D1F] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#222222]"
          onClick={onConfirm}
        >
          OK
        </button>
      </div>
    </div>
  );
}
