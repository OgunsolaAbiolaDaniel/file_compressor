"use client";

import { Droplet, FilePlus2, Hash, Sparkles, Type } from "lucide-react";
import React, { FormEvent, useState } from "react";
import { endpoints, submitFormData } from "../../lib/api";
import { downloadFromResponse } from "../../lib/download";
import { createStatus, statusBoxClass } from "../../lib/status";
import { useDropPaste } from "../../hooks/useDropPaste";
import { useDownloadAcknowledgement } from "../../hooks/useDownloadAcknowledgement";
import DownloadModal from "../ui/DownloadModal";

const fieldClass =
  "flex flex-col gap-1 text-sm font-semibold text-slate-600 [&>input]: [&>input]:border [&>input]:border-[#F5E7C6] [&>input]:px-3 [&>input]:py-2 [&>input]:text-[#222222] [&>input]:focus:border-[#FF6D1F] [&>input]:focus:outline-none [&>input]:focus:ring-2 [&>input]:focus:ring-[#FAF3E1]";
const uploadBoxClass =
  "group flex cursor-pointer flex-col items-center justify-center  border border-dashed border-[#F5E7C6] px-3 py-6 text-sm font-semibold text-slate-600 hover:border-[#FF6D1F]";

export default function ViewEditSection() {
  const WATERMARK_STATUS_MESSAGE = "Brand docs with diagonal text.";
  const NUMBERS_STATUS_MESSAGE = "Add tidy numbering instantly.";
  const [watermarkFile, setWatermarkFile] = useState<File | null>(null);
  const [watermarkText, setWatermarkText] = useState("CONFIDENTIAL");
  const [watermarkAngle, setWatermarkAngle] = useState("45");
  const [watermarkOpacity, setWatermarkOpacity] = useState("0.2");
  const [watermarkStatus, setWatermarkStatus] = useState(createStatus(WATERMARK_STATUS_MESSAGE));

  const [numbersFile, setNumbersFile] = useState<File | null>(null);
  const [numbersPosition, setNumbersPosition] = useState<"top" | "bottom">("bottom");
  const [numbersFormat, setNumbersFormat] = useState("Page {current} of {total}");
  const [numbersStatus, setNumbersStatus] = useState(createStatus(NUMBERS_STATUS_MESSAGE));
  const downloadAck = useDownloadAcknowledgement();

  const {
    isDragging: isWatermarkDragging,
    handleDrop: handleWatermarkDrop,
    handleDragLeave: handleWatermarkDragLeave,
    handleDragOver: handleWatermarkDragOver,
    handlePaste: handleWatermarkPaste,
  } = useDropPaste((files) => setWatermarkFile(files[0]));

  const {
    isDragging: isNumbersDragging,
    handleDrop: handleNumbersDrop,
    handleDragLeave: handleNumbersDragLeave,
    handleDragOver: handleNumbersDragOver,
    handlePaste: handleNumbersPaste,
  } = useDropPaste((files) => setNumbersFile(files[0]));

  const valueOrError = (error: unknown, fallback: string) =>
    error instanceof Error ? error.message : fallback;

  const handleWatermark = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!watermarkFile) {
      setWatermarkStatus({ tone: "error", message: "Upload a PDF first." });
      return;
    }
    setWatermarkStatus({ tone: "loading", message: "Applying watermark..." });
    const formData = new FormData();
    formData.append("pdf", watermarkFile);
    formData.append("text", watermarkText);
    formData.append("angle", watermarkAngle);
    formData.append("opacity", watermarkOpacity);
    try {
      const response = await submitFormData(endpoints.pdfWatermark, formData);
      await downloadFromResponse(response, "watermarked.pdf");
      setWatermarkStatus({ tone: "success", message: "Watermarked PDF downloading." });
      downloadAck.show(() => {
        setWatermarkFile(null);
        setWatermarkText("CONFIDENTIAL");
        setWatermarkAngle("45");
        setWatermarkOpacity("0.2");
        setWatermarkStatus(createStatus(WATERMARK_STATUS_MESSAGE));
      });
    } catch (error) {
      setWatermarkStatus({ tone: "error", message: valueOrError(error, "Watermark failed.") });
    }
  };

  const handlePageNumbers = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!numbersFile) {
      setNumbersStatus({ tone: "error", message: "Upload a PDF first." });
      return;
    }
    setNumbersStatus({ tone: "loading", message: "Numbering pages..." });
    const formData = new FormData();
    formData.append("pdf", numbersFile);
    formData.append("position", numbersPosition);
    formData.append("format", numbersFormat);
    try {
      const response = await submitFormData(endpoints.pdfPageNumbers, formData);
      await downloadFromResponse(response, "numbered.pdf");
      setNumbersStatus({ tone: "success", message: "Numbered PDF downloading." });
      downloadAck.show(() => {
        setNumbersFile(null);
        setNumbersPosition("bottom");
        setNumbersFormat("Page {current} of {total}");
        setNumbersStatus(createStatus(NUMBERS_STATUS_MESSAGE));
      });
    } catch (error) {
      setNumbersStatus({ tone: "error", message: valueOrError(error, "Numbering failed.") });
    }
  };

  return (
    <section id="view-edit" className="border border-[#F5E7C6] bg-[#FAF3E1] p-6 shadow-lg">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.4em] text-[#FF6D1F]">View & Edit</p>
        <h2 className="text-2xl font-semibold text-[#222222]">Watermarks and precise numbering</h2>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div className=" border border-[#F5E7C6] bg-white p-5">
          <h3 className="flex items-center gap-2 text-lg font-semibold text-[#222222]">
            <Type className="h-5 w-5 text-[#FF6D1F]" />
            Watermark PDF
          </h3>
          <form onSubmit={handleWatermark} className="mt-4 space-y-3">
            <div
              className={`${uploadBoxClass} ${isWatermarkDragging ? "border-[#FF6D1F] bg-[#FAF3E1] text-[#FF6D1F]" : ""}`}
              onClick={() => document.getElementById("watermark-upload")?.click()}
              role="button"
              tabIndex={0}
              onDragOver={handleWatermarkDragOver}
              onDragLeave={handleWatermarkDragLeave}
              onDrop={handleWatermarkDrop}
              onPaste={handleWatermarkPaste}
            >
              <FilePlus2 className="h-6 w-6 text-[#FF6D1F]" />
              <span className="mt-2">{watermarkFile ? watermarkFile.name : "Add PDF"}</span>
              <input id="watermark-upload" type="file" accept="application/pdf" className="hidden" onChange={(e) => setWatermarkFile(e.target.files?.[0] ?? null)} />
            </div>
            <label className={fieldClass}>
              <span>Text</span>
              <input type="text" value={watermarkText} onChange={(e) => setWatermarkText(e.target.value)} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className={fieldClass}>
                <span>Angle</span>
                <input type="number" value={watermarkAngle} onChange={(e) => setWatermarkAngle(e.target.value)} />
              </label>
              <label className={fieldClass}>
                <span>Opacity (0-1)</span>
                <input type="number" min="0.05" max="0.8" step="0.05" value={watermarkOpacity} onChange={(e) => setWatermarkOpacity(e.target.value)} />
              </label>
            </div>
            <button className="flex w-full items-center justify-center  bg-[#FF6D1F] px-4 py-3 text-sm font-semibold text-white shadow transition hover:-translate-y-0.5 hover:bg-[#222222]">
              <Droplet className="mr-2 h-4 w-4" />
              Apply watermark
            </button>
          </form>
          <div className={`${statusBoxClass(watermarkStatus.tone)} mt-3`}>{watermarkStatus.message}</div>
        </div>

        <div className=" border border-[#F5E7C6] bg-white p-5">
          <h3 className="flex items-center gap-2 text-lg font-semibold text-[#222222]">
            <Hash className="h-5 w-5 text-[#FF6D1F]" />
            Add page numbers
          </h3>
          <form onSubmit={handlePageNumbers} className="mt-4 space-y-3">
            <div
              className={`${uploadBoxClass} ${isNumbersDragging ? "border-[#FF6D1F] bg-[#FAF3E1] text-[#FF6D1F]" : ""}`}
              onClick={() => document.getElementById("numbers-upload")?.click()}
              role="button"
              tabIndex={0}
              onDragOver={handleNumbersDragOver}
              onDragLeave={handleNumbersDragLeave}
              onDrop={handleNumbersDrop}
              onPaste={handleNumbersPaste}
            >
              <FilePlus2 className="h-6 w-6 text-[#FF6D1F]" />
              <span className="mt-2">{numbersFile ? numbersFile.name : "Add PDF"}</span>
              <input id="numbers-upload" type="file" accept="application/pdf" className="hidden" onChange={(e) => setNumbersFile(e.target.files?.[0] ?? null)} />
            </div>
            <label className={fieldClass}>
              <span>Format</span>
              <input type="text" value={numbersFormat} onChange={(e) => setNumbersFormat(e.target.value)} />
            </label>
            <div className="flex gap-4 text-sm font-semibold text-slate-600">
              <label className="flex items-center gap-2">
                <input type="radio" checked={numbersPosition === "top"} onChange={() => setNumbersPosition("top")} />
                Top
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" checked={numbersPosition === "bottom"} onChange={() => setNumbersPosition("bottom")} />
                Bottom
              </label>
            </div>
            <button className="flex w-full items-center justify-center  border border-[#F5E7C6] px-4 py-3 text-sm font-semibold text-[#222222] transition hover:border-[#FF6D1F] hover:text-[#FF6D1F]">
              <Hash className="mr-2 h-4 w-4" />
              Number pages
            </button>
          </form>
          <div className={`${statusBoxClass(numbersStatus.tone)} mt-3`}>{numbersStatus.message}</div>
        </div>
      </div>

      <div className="mt-6  border border-[#F5E7C6] bg-white p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-semibold text-[#222222]">
              <Sparkles className="h-5 w-5 text-[#FF6D1F]" />
              Need rotations or deletions?
            </h3>
            <p className="text-sm text-slate-500">Jump into the dedicated editor workspace for previews, rotations, deletions, and ZIP exports.</p>
          </div>
          <a
            className="inline-flex items-center justify-center  bg-[#FF6D1F] px-6 py-3 text-sm font-semibold text-white shadow transition hover:-translate-y-0.5 hover:bg-[#222222]"
            href="/editor"
          >
            <Sparkles className="mr-2 h-4 w-4" />
            Open editor workspace
          </a>
        </div>
      </div>

      <DownloadModal open={downloadAck.open} message={downloadAck.message} onConfirm={downloadAck.confirm} />
    </section>
  );
}
