"use client";

import { Archive, ChevronDown, FileArchive, FilePlus, FilePlus2, FolderArchive, Layers } from "lucide-react";
import React, { FormEvent, useState } from "react";
import { endpoints, submitFormData } from "../../lib/api";
import { downloadFromResponse } from "../../lib/download";
import { createStatus, statusBoxClass } from "../../lib/status";
import { useDropPaste } from "../../hooks/useDropPaste";
import { useDownloadAcknowledgement } from "../../hooks/useDownloadAcknowledgement";
import DownloadModal from "../ui/DownloadModal";

export default function CompressSection() {
  const ZIP_STATUS_MESSAGE = "Drop any file and get a lean ZIP.";
  const PDF_STATUS_MESSAGE = "Rebuild PDF streams for smaller exports.";
  const BULK_STATUS_MESSAGE = "Select multiple files, ship one ZIP.";

  const [zipFile, setZipFile] = useState<File | null>(null);
  const [zipLevel, setZipLevel] = useState("9");
  const [zipStatus, setZipStatus] = useState(createStatus(ZIP_STATUS_MESSAGE));

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfStatus, setPdfStatus] = useState(createStatus(PDF_STATUS_MESSAGE));
  const [bulkFiles, setBulkFiles] = useState<File[]>([]);
  const [bulkStatus, setBulkStatus] = useState(createStatus(BULK_STATUS_MESSAGE));
  const appendBulkFiles = (files: FileList | null) => {
    if (!files || !files.length) return;
    setBulkFiles((prev) => [...prev, ...Array.from(files)]);
  };
  const downloadAck = useDownloadAcknowledgement();

  const {
    isDragging: isZipDragging,
    handleDrop: handleZipDrop,
    handleDragLeave: handleZipDragLeave,
    handleDragOver: handleZipDragOver,
    handlePaste: handleZipPaste,
  } = useDropPaste((files) => setZipFile(files[0]));

  const {
    isDragging: isPdfDragging,
    handleDrop: handlePdfDrop,
    handleDragLeave: handlePdfDragLeave,
    handleDragOver: handlePdfDragOver,
    handlePaste: handlePdfPaste,
  } = useDropPaste((files) => setPdfFile(files[0]));

  const {
    isDragging: isBulkDragging,
    handleDrop: handleBulkDrop,
    handleDragLeave: handleBulkDragLeave,
    handleDragOver: handleBulkDragOver,
    handlePaste: handleBulkPaste,
  } = useDropPaste((files) => appendBulkFiles(files));

  const handleZip = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!zipFile) {
      setZipStatus({ tone: "error", message: "Choose a file first." });
      return;
    }
    setZipStatus({ tone: "loading", message: "Crunching data..." });
    const formData = new FormData();
    formData.append("file", zipFile);
    formData.append("level", zipLevel);
    try {
      const response = await submitFormData(endpoints.compress, formData);
      await downloadFromResponse(response, `${zipFile.name}.zip`);
      setZipStatus({ tone: "success", message: "Archive ready. Download started." });
      downloadAck.show(() => {
        setZipFile(null);
        setZipLevel("9");
        setZipStatus(createStatus(ZIP_STATUS_MESSAGE));
      });
    } catch (error) {
      setZipStatus({ tone: "error", message: error instanceof Error ? error.message : "Compression failed." });
    }
  };

  const handlePdfCompress = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!pdfFile) {
      setPdfStatus({ tone: "error", message: "Upload a PDF first." });
      return;
    }
    setPdfStatus({ tone: "loading", message: "Optimizing PDF..." });
    const formData = new FormData();
    formData.append("pdf", pdfFile);
    try {
      const response = await submitFormData(endpoints.compressPdf, formData);
      await downloadFromResponse(response, `${pdfFile.name.replace(/\.pdf$/i, "") || "document"}.compressed.pdf`);
      setPdfStatus({ tone: "success", message: "Optimized PDF downloading." });
      downloadAck.show(() => {
        setPdfFile(null);
        setPdfStatus(createStatus(PDF_STATUS_MESSAGE));
      });
    } catch (error) {
      setPdfStatus({ tone: "error", message: error instanceof Error ? error.message : "Optimization failed." });
    }
  };

  const handleBulkZip = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!bulkFiles.length) {
      setBulkStatus({ tone: "error", message: "Add at least one file." });
      return;
    }
    setBulkStatus({ tone: "loading", message: "Bundling everything into a single archive..." });
    const formData = new FormData();
    bulkFiles.forEach((file) => formData.append("files", file, file.name));
    try {
      const response = await submitFormData(endpoints.bulkCompress, formData);
      await downloadFromResponse(response, "bundle.zip");
      setBulkStatus({ tone: "success", message: "Archive ready. Downloading bundle.zip" });
      downloadAck.show(() => {
        setBulkFiles([]);
        setBulkStatus(createStatus(BULK_STATUS_MESSAGE));
      });
    } catch (error) {
      setBulkStatus({ tone: "error", message: error instanceof Error ? error.message : "Bulk compression failed." });
    }
  };

  const handleBulkInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    appendBulkFiles(event.target.files);
    event.target.value = "";
  };

  const cardClass = " border border-[#F5E7C6] bg-white p-5";
  const uploadBoxClass =
    "group flex cursor-pointer flex-col items-center justify-center  border border-dashed border-[#F5E7C6] px-3 py-6 text-sm font-semibold text-slate-600 hover:border-[#FF6D1F]";
  const levelOptions = [
    { value: "0", label: "0 - Store (fastest)" },
    { value: "3", label: "3 - Fast" },
    { value: "5", label: "5 - Balanced" },
    { value: "7", label: "7 - High" },
    { value: "9", label: "9 - Maximum" },
  ];

  return (
    <section id="compress" className="border border-[#F5E7C6] bg-[#FAF3E1] p-6 shadow-lg">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.4em] text-[#FF6D1F]">Compress</p>
          <h2 className="text-2xl font-semibold text-[#222222]">High-ratio ZIPs and PDF optimization</h2>
          <p className="text-sm text-slate-500">Max compression for large deliverables without cloud uploads.</p>
        </div>
      </div>
      <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <div className={cardClass}>
          <h3 className="flex items-center gap-2 text-lg font-semibold text-[#222222]">
            <Archive className="h-5 w-5 text-[#FF6D1F]" />
            Files → ZIP
          </h3>
          <p className="text-sm text-slate-500">Powered by the streaming C deflater.</p>
          <form onSubmit={handleZip} className="mt-4 space-y-3">
            <div
                className={`${uploadBoxClass} ${isZipDragging ? "border-[#FF6D1F] bg-[#FAF3E1] text-[#FF6D1F]" : ""}`}
                role="button"
                tabIndex={0}
                onDragOver={handleZipDragOver}
                onDragLeave={handleZipDragLeave}
                onDrop={handleZipDrop}
                onPaste={handleZipPaste}
                onClick={() => document.getElementById("zip-upload")?.click()}
              >
                <FilePlus className="h-6 w-6 text-[#FF6D1F] group-hover:scale-105" />
                <span className="mt-2">{zipFile ? zipFile.name : "Add file"}</span>
                <input id="zip-upload" type="file" className="hidden" onChange={(e) => setZipFile(e.target.files?.[0] ?? null)} />
              </div>
            <label className="flex flex-col gap-1 text-sm font-semibold text-slate-600">
              <span>Compression level</span>
              <div className="relative">
                <select
                  value={zipLevel}
                  onChange={(e) => setZipLevel(e.target.value)}
                  className="w-full appearance-none  border border-slate-200 bg-white px-4 py-2 pr-10 text-sm text-slate-800 focus:border-[#FF6D1F] focus:outline-none focus:ring-2 focus:ring-[#FAF3E1]"
                >
                  {levelOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </label>
              <button className="flex w-full items-center justify-center  bg-[#FF6D1F] px-4 py-3 text-sm font-semibold text-white shadow transition hover:-translate-y-0.5 hover:bg-[#222222]">
                <Archive className="mr-2 inline h-4 w-4" />
                Create ZIP
              </button>
            </form>
          <div className={`${statusBoxClass(zipStatus.tone)} mt-3`}>{zipStatus.message}</div>
        </div>

        <div className={`${cardClass} md:col-span-2 xl:col-span-1`}>
          <h3 className="flex items-center gap-2 text-lg font-semibold text-[#222222]">
            <FolderArchive className="h-5 w-5 text-[#FF6D1F]" />
            Multi-file bundle
          </h3>
          <p className="text-sm text-slate-500">Queue multiple uploads, drop folders, ship one archive.</p>
          <form onSubmit={handleBulkZip} className="mt-4 space-y-3">
            <div
              className={`flex min-h-[180px] flex-col items-center justify-center border border-dashed px-4 py-6 text-center text-sm font-semibold transition ${
                isBulkDragging ? "border-[#FF6D1F] bg-[#FAF3E1] text-[#FF6D1F]" : "border-slate-300 text-slate-600"
              }`}
              onDragOver={handleBulkDragOver}
              onDragLeave={handleBulkDragLeave}
              onDrop={handleBulkDrop}
              onClick={() => document.getElementById("bulk-upload")?.click()}
              onPaste={handleBulkPaste}
              role="button"
              tabIndex={0}
            >
              <Layers className="h-8 w-8 text-[#FF6D1F]" />
              <span className="mt-2">Drag &amp; drop files or click to select</span>
              <p className="mt-1 text-xs font-normal text-slate-500">Use shift / cmd select to multi-pick from your explorer.</p>
              <input id="bulk-upload" type="file" multiple className="hidden" onChange={handleBulkInput} />
            </div>
            {bulkFiles.length > 0 && (
              <div className=" border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Queued files</p>
                <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs text-slate-600">
                  {bulkFiles.map((file, index) => (
                    <li key={`${file.name}-${index}`} className="flex items-center justify-between border-b border-slate-100 pb-1 last:border-b-0 last:pb-0">
                      <span className="flex items-center gap-2">
                        <Layers className="h-3.5 w-3.5 text-[#FF6D1F]" />
                        {file.name}
                      </span>
                      <span className="text-[11px] text-slate-400">{(file.size / (1024 * 1024)).toFixed(1)} MB</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>{bulkFiles.length} file(s) ready</span>
                  <button type="button" className="text-[#FF6D1F] hover:text-[#FF6D1F]" onClick={() => setBulkFiles([])}>
                    Clear queue
                  </button>
                </div>
              </div>
            )}
            <button className="flex w-full items-center justify-center border border-slate-900 px-4 py-3 text-sm font-semibold text-[#222222] transition hover:bg-slate-900 hover:text-white">
              <FolderArchive className="mr-2 h-4 w-4" />
              Create bundle ZIP
            </button>
          </form>
          <div className={`${statusBoxClass(bulkStatus.tone)} mt-3`}>{bulkStatus.message}</div>
        </div>

        <div className={cardClass}>
          <h3 className="flex items-center gap-2 text-lg font-semibold text-[#222222]">
            <FileArchive className="h-5 w-5 text-[#FF6D1F]" />
            Compress PDF
          </h3>
          <p className="text-sm text-slate-500">Rewrites streams, keeps layout intact.</p>
          <form onSubmit={handlePdfCompress} className="mt-4 space-y-3">
            <div
                className={`${uploadBoxClass} ${isPdfDragging ? "border-[#FF6D1F] bg-[#FAF3E1] text-[#FF6D1F]" : ""}`}
                role="button"
                tabIndex={0}
                onDragOver={handlePdfDragOver}
                onDragLeave={handlePdfDragLeave}
                onDrop={handlePdfDrop}
                onPaste={handlePdfPaste}
                onClick={() => document.getElementById("pdf-upload")?.click()}
              >
                <FilePlus2 className="h-6 w-6 text-[#FF6D1F]" />
                <span className="mt-2">{pdfFile ? pdfFile.name : "Add PDF"}</span>
                <input id="pdf-upload" type="file" accept="application/pdf" className="hidden" onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)} />
              </div>
              <button className="flex w-full items-center justify-center  border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#F5E7C6] hover:text-[#FF6D1F]">
                <FileArchive className="mr-2 h-4 w-4" />
                Optimize PDF
              </button>
          </form>
          <div className={`${statusBoxClass(pdfStatus.tone)} mt-3`}>{pdfStatus.message}</div>
        </div>
      </div>

      <DownloadModal open={downloadAck.open} message={downloadAck.message} onConfirm={downloadAck.confirm} />
    </section>
  );
}
