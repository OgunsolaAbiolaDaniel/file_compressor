"use client";

import { FileImage, FilePlus2, ImagePlus, Images } from "lucide-react";
import React, { FormEvent, useState } from "react";
import { endpoints, submitFormData } from "../../lib/api";
import { downloadFromResponse } from "../../lib/download";
import { createStatus, statusBoxClass } from "../../lib/status";
import { useDropPaste } from "../../hooks/useDropPaste";
import { useDownloadAcknowledgement } from "../../hooks/useDownloadAcknowledgement";
import DownloadModal from "../ui/DownloadModal";

export default function ConvertSection() {
  const IMAGE_STATUS_MESSAGE = "Resize and merge scans into a sleek PDF.";
  const PDF_STATUS_MESSAGE = "Render each page into crisp JPGs.";
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePdfName, setImagePdfName] = useState("portfolio.pdf");
  const [maxDimension, setMaxDimension] = useState("1600");
  const [quality, setQuality] = useState("85");
  const [imageStatus, setImageStatus] = useState(createStatus(IMAGE_STATUS_MESSAGE));

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [dpi, setDpi] = useState("150");
  const [pdfStatus, setPdfStatus] = useState(createStatus(PDF_STATUS_MESSAGE));
  const downloadAck = useDownloadAcknowledgement();

  const {
    isDragging: isImagesDragging,
    handleDrop: handleImagesDrop,
    handleDragLeave: handleImagesDragLeave,
    handleDragOver: handleImagesDragOver,
    handlePaste: handleImagesPaste,
  } = useDropPaste((files) => setImageFiles((prev) => [...prev, ...Array.from(files)]));

  const {
    isDragging: isPdfDragging,
    handleDrop: handlePdfDrop,
    handleDragLeave: handlePdfDragLeave,
    handleDragOver: handlePdfDragOver,
    handlePaste: handlePdfPaste,
  } = useDropPaste((files) => setPdfFile(files[0]));

  const fieldClass =
    "flex flex-col gap-1 text-sm font-semibold text-slate-600 [&>input]: [&>input]:border [&>input]:border-[#F5E7C6] [&>input]:px-3 [&>input]:py-2 [&>input]:text-[#222222] [&>input]:focus:border-[#FF6D1F] [&>input]:focus:outline-none [&>input]:focus:ring-2 [&>input]:focus:ring-[#FAF3E1]";
  const cardClass = " border border-[#F5E7C6] bg-white p-5";
  const uploadBoxClass =
    "group flex cursor-pointer flex-col items-center justify-center  border border-dashed border-[#F5E7C6] px-3 py-6 text-sm font-semibold text-slate-600 hover:border-[#FF6D1F]";

  const handleImages = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (imageFiles.length === 0) {
      setImageStatus({ tone: "error", message: "Select images first." });
      return;
    }
    setImageStatus({ tone: "loading", message: "Building PDF..." });
    const formData = new FormData();
    imageFiles.forEach((file) => formData.append("images", file));
    formData.append("pdf_name", imagePdfName);
    formData.append("max_dimension", maxDimension);
    formData.append("quality", quality);
    try {
      const response = await submitFormData(endpoints.imagesToPdf, formData);
      await downloadFromResponse(response, imagePdfName || "images.pdf");
      setImageStatus({ tone: "success", message: "PDF ready. Check downloads." });
      downloadAck.show(() => {
        setImageFiles([]);
        setImagePdfName("portfolio.pdf");
        setMaxDimension("1600");
        setQuality("85");
        setImageStatus(createStatus(IMAGE_STATUS_MESSAGE));
      });
    } catch (error) {
      setImageStatus({ tone: "error", message: error instanceof Error ? error.message : "Conversion failed." });
    }
  };

  const handlePdfToJpg = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!pdfFile) {
      setPdfStatus({ tone: "error", message: "Upload a PDF first." });
      return;
    }
    setPdfStatus({ tone: "loading", message: "Rendering JPGs..." });
    const formData = new FormData();
    formData.append("pdf", pdfFile);
    formData.append("dpi", dpi);
    try {
      const response = await submitFormData(endpoints.pdfToJpg, formData);
      await downloadFromResponse(response, "pdf-pages.zip");
      setPdfStatus({ tone: "success", message: "ZIP of JPG pages downloading." });
      downloadAck.show(() => {
        setPdfFile(null);
        setDpi("150");
        setPdfStatus(createStatus(PDF_STATUS_MESSAGE));
      });
    } catch (error) {
      setPdfStatus({ tone: "error", message: error instanceof Error ? error.message : "Rendering failed." });
    }
  };

  return (
    <section id="convert" className="border border-[#F5E7C6] bg-[#FAF3E1] p-6 shadow-lg">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.4em] text-[#FF6D1F]">Convert</p>
        <h2 className="text-2xl font-semibold text-[#222222]">Images → PDF and PDF → JPG</h2>
        <p className="text-sm text-slate-500">Get share-ready decks or hand-off JPEG sets fast.</p>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div className={cardClass}>
          <h3 className="flex items-center gap-2 text-lg font-semibold text-[#222222]">
            <Images className="h-5 w-5 text-[#FF6D1F]" />
            Images → PDF
          </h3>
          <form onSubmit={handleImages} className="mt-4 space-y-3">
            <div
              className={`${uploadBoxClass} ${isImagesDragging ? "border-[#FF6D1F] bg-[#FAF3E1] text-[#FF6D1F]" : ""}`}
              onClick={() => document.getElementById("image-upload")?.click()}
              role="button"
              tabIndex={0}
              onDragOver={handleImagesDragOver}
              onDragLeave={handleImagesDragLeave}
              onDrop={handleImagesDrop}
              onPaste={handleImagesPaste}
            >
              <ImagePlus className="h-6 w-6 text-[#FF6D1F]" />
              <span className="mt-2">{imageFiles.length > 0 ? `${imageFiles.length} image(s)` : "Add images"}</span>
              <input
                id="image-upload"
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) =>
                  setImageFiles((prev) => [...prev, ...Array.from(e.target.files ?? [])])
                }
              />
            </div>
            <label className={fieldClass}>
              <span>PDF name</span>
              <input type="text" value={imagePdfName} onChange={(e) => setImagePdfName(e.target.value)} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className={fieldClass}>
                <span>Max dimension</span>
                <input type="number" min="400" max="4000" value={maxDimension} onChange={(e) => setMaxDimension(e.target.value)} />
              </label>
              <label className={fieldClass}>
                <span>Quality</span>
                <input type="number" min="40" max="95" value={quality} onChange={(e) => setQuality(e.target.value)} />
              </label>
            </div>
            <button className="flex w-full items-center justify-center  bg-[#FF6D1F] px-4 py-3 text-sm font-semibold text-white shadow transition hover:-translate-y-0.5 hover:bg-[#222222]">
              <Images className="mr-2 h-4 w-4" />
              Build PDF
            </button>
          </form>
          <div className={`${statusBoxClass(imageStatus.tone)} mt-3`}>{imageStatus.message}</div>
        </div>

        <div className={cardClass}>
          <h3 className="flex items-center gap-2 text-lg font-semibold text-[#222222]">
            <FileImage className="h-5 w-5 text-[#FF6D1F]" />
            PDF → JPG
          </h3>
          <form onSubmit={handlePdfToJpg} className="mt-4 space-y-3">
            <div
              className={`${uploadBoxClass} ${isPdfDragging ? "border-[#FF6D1F] bg-[#FAF3E1] text-[#FF6D1F]" : ""}`}
              onClick={() => document.getElementById("pdf-jpg")?.click()}
              role="button"
              tabIndex={0}
              onDragOver={handlePdfDragOver}
              onDragLeave={handlePdfDragLeave}
              onDrop={handlePdfDrop}
              onPaste={handlePdfPaste}
            >
              <FilePlus2 className="h-6 w-6 text-[#FF6D1F]" />
              <span className="mt-2">{pdfFile ? pdfFile.name : "Add PDF"}</span>
              <input id="pdf-jpg" type="file" accept="application/pdf" className="hidden" onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)} />
            </div>
            <label className={fieldClass}>
              <span>DPI</span>
              <input type="number" min="72" max="300" value={dpi} onChange={(e) => setDpi(e.target.value)} />
            </label>
            <button className="flex w-full items-center justify-center  border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#F5E7C6] hover:text-[#FF6D1F]">
              <FileImage className="mr-2 h-4 w-4" />
              Render JPG set
            </button>
          </form>
          <div className={`${statusBoxClass(pdfStatus.tone)} mt-3`}>{pdfStatus.message}</div>
        </div>
      </div>

      <DownloadModal open={downloadAck.open} message={downloadAck.message} onConfirm={downloadAck.confirm} />
    </section>
  );
}
