"use client";

import { FilePlus2, Layers, ScissorsLineDashed, SplitSquareHorizontal } from "lucide-react";
import React, { FormEvent, useRef, useState } from "react";
import { endpoints, submitFormData } from "../../lib/api";
import { downloadFromResponse } from "../../lib/download";
import { createStatus, statusBoxClass } from "../../lib/status";
import { useDropPaste } from "../../hooks/useDropPaste";
import { useDownloadAcknowledgement } from "../../hooks/useDownloadAcknowledgement";
import DownloadModal from "../ui/DownloadModal";

export default function OrganizeSection() {
  const MERGE_STATUS_MESSAGE = "Stack PDFs in a single pass.";
  const SPLIT_STATUS_MESSAGE = "Slice PDFs into targeted chunks.";
  const EXTRACT_STATUS_MESSAGE = "Pull select pages into a new PDF.";
  const [mergeFiles, setMergeFiles] = useState<File[]>([]);
  const [mergeStatus, setMergeStatus] = useState(createStatus(MERGE_STATUS_MESSAGE));
  const mergeInputRef = useRef<HTMLInputElement | null>(null);

  const [splitFile, setSplitFile] = useState<File | null>(null);
  const [splitRanges, setSplitRanges] = useState("1-3,4-6");
  const [splitStatus, setSplitStatus] = useState(createStatus(SPLIT_STATUS_MESSAGE));
  const splitInputRef = useRef<HTMLInputElement | null>(null);

  const [extractFile, setExtractFile] = useState<File | null>(null);
  const [extractPages, setExtractPages] = useState("1,3-4");
  const [extractStatus, setExtractStatus] = useState(createStatus(EXTRACT_STATUS_MESSAGE));
  const extractInputRef = useRef<HTMLInputElement | null>(null);

  const {
    isDragging: isMergeDragging,
    handleDrop: handleMergeDrop,
    handleDragLeave: handleMergeDragLeave,
    handleDragOver: handleMergeDragOver,
    handlePaste: handleMergePaste,
  } = useDropPaste((files) => setMergeFiles((prev) => [...prev, ...Array.from(files)]));

  const {
    isDragging: isSplitDragging,
    handleDrop: handleSplitDrop,
    handleDragLeave: handleSplitDragLeave,
    handleDragOver: handleSplitDragOver,
    handlePaste: handleSplitPaste,
  } = useDropPaste((files) => setSplitFile(files[0]));

  const {
    isDragging: isExtractDragging,
    handleDrop: handleExtractDrop,
    handleDragLeave: handleExtractDragLeave,
    handleDragOver: handleExtractDragOver,
    handlePaste: handleExtractPaste,
  } = useDropPaste((files) => setExtractFile(files[0]));

  const downloadAck = useDownloadAcknowledgement();

  const fieldClass =
  "flex flex-col gap-1 text-sm font-semibold text-slate-600 [&>input]: [&>input]:border [&>input]:border-[#F5E7C6] [&>input]:px-3 [&>input]:py-2 [&>input]:text-[#222222] [&>input]:focus:border-[#FF6D1F] [&>input]:focus:outline-none [&>input]:focus:ring-2 [&>input]:focus:ring-[#FAF3E1]";

  const uploadBoxClass =
  "group flex cursor-pointer flex-col items-center justify-center  border border-dashed border-[#F5E7C6] px-3 py-6 text-sm font-semibold text-slate-600 hover:border-[#FF6D1F]";
  const cardClass = " border border-[#F5E7C6] bg-white p-5";

  const handleMerge = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mergeFiles.length < 2) {
      setMergeStatus({ tone: "error", message: "Upload two or more PDFs." });
      return;
    }
    setMergeStatus({ tone: "loading", message: "Merging..." });
    const formData = new FormData();
    mergeFiles.forEach((file) => formData.append("pdfs", file));
    try {
      const response = await submitFormData(endpoints.pdfMerge, formData);
      await downloadFromResponse(response, "merged.pdf");
      setMergeStatus({ tone: "success", message: "Merged PDF downloading." });
      downloadAck.show(() => {
        setMergeFiles([]);
        setMergeStatus(createStatus(MERGE_STATUS_MESSAGE));
      });
    } catch (error) {
      setMergeStatus({ tone: "error", message: error instanceof Error ? error.message : "Merge failed." });
    }
  };

  const handleSplit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!splitFile) {
      setSplitStatus({ tone: "error", message: "Upload a PDF first." });
      return;
    }
    setSplitStatus({ tone: "loading", message: "Splitting ranges..." });
    const formData = new FormData();
    formData.append("pdf", splitFile);
    formData.append("ranges", splitRanges);
    try {
      const response = await submitFormData(endpoints.pdfSplit, formData);
      await downloadFromResponse(response, "split-pages.zip");
      setSplitStatus({ tone: "success", message: "ZIP of split PDFs downloading." });
      downloadAck.show(() => {
        setSplitFile(null);
        setSplitRanges("1-3,4-6");
        setSplitStatus(createStatus(SPLIT_STATUS_MESSAGE));
      });
    } catch (error) {
      setSplitStatus({ tone: "error", message: error instanceof Error ? error.message : "Split failed." });
    }
  };

  const handleExtract = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!extractFile) {
      setExtractStatus({ tone: "error", message: "Upload a PDF first." });
      return;
    }
    setExtractStatus({ tone: "loading", message: "Extracting pages..." });
    const formData = new FormData();
    formData.append("pdf", extractFile);
    formData.append("pages", extractPages);
    try {
      const response = await submitFormData(endpoints.pdfExtract, formData);
      await downloadFromResponse(response, "extracted-pages.pdf");
      setExtractStatus({ tone: "success", message: "Extracted PDF downloading." });
      downloadAck.show(() => {
        setExtractFile(null);
        setExtractPages("1,3-4");
        setExtractStatus(createStatus(EXTRACT_STATUS_MESSAGE));
      });
    } catch (error) {
      setExtractStatus({ tone: "error", message: error instanceof Error ? error.message : "Extraction failed." });
    }
  };

  return (
    <section id="organize" className="border border-[#F5E7C6] bg-[#FAF3E1] p-6 shadow-lg">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.4em] text-[#FF6D1F]">Organize</p>
        <h2 className="text-2xl font-semibold text-[#222222]">Merge, split, and extract page ranges</h2>
      </div>
      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <div className={cardClass}>
          <h3 className="flex items-center gap-2 text-lg font-semibold text-[#222222]">
            <Layers className="h-5 w-5 text-[#FF6D1F]" />
            Merge PDFs
          </h3>
          <form onSubmit={handleMerge} className="mt-4 space-y-3">
            <div
              className={`${uploadBoxClass} ${isMergeDragging ? "border-[#FF6D1F] bg-[#FAF3E1] text-[#FF6D1F]" : ""}`}
              onClick={() => mergeInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onDragOver={handleMergeDragOver}
              onDragLeave={handleMergeDragLeave}
              onDrop={handleMergeDrop}
              onPaste={handleMergePaste}
            >
              <FilePlus2 className="h-6 w-6 text-[#FF6D1F]" />
              <span className="mt-2">
                {mergeFiles.length > 0 ? `${mergeFiles.length} file(s)` : "Add PDFs"}
              </span>
              <input
                ref={mergeInputRef}
                type="file"
                accept="application/pdf"
                multiple
                className="hidden"
                onChange={(e) =>
                  {
                    setMergeFiles((prev) => [...prev, ...Array.from(e.target.files ?? [])]);
                    e.target.value = "";
                  }
                }
              />
            </div>
            <button className="flex w-full items-center justify-center  bg-[#FF6D1F] px-4 py-3 text-sm font-semibold text-white hover:bg-[#222222]">
              <Layers className="mr-2 h-4 w-4" />
              Merge
            </button>
          </form>
          <div className={`${statusBoxClass(mergeStatus.tone)} mt-3`}>{mergeStatus.message}</div>
        </div>

        <div className={cardClass}>
          <h3 className="flex items-center gap-2 text-lg font-semibold text-[#222222]">
            <SplitSquareHorizontal className="h-5 w-5 text-[#FF6D1F]" />
            Split PDFs
          </h3>
          <form onSubmit={handleSplit} className="mt-4 space-y-3">
            <div
              className={`${uploadBoxClass} ${isSplitDragging ? "border-[#FF6D1F] bg-[#FAF3E1] text-[#FF6D1F]" : ""}`}
              onClick={() => splitInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onDragOver={handleSplitDragOver}
              onDragLeave={handleSplitDragLeave}
              onDrop={handleSplitDrop}
              onPaste={handleSplitPaste}
            >
              <FilePlus2 className="h-6 w-6 text-[#FF6D1F]" />
              <span className="mt-2">{splitFile ? splitFile.name : "Add PDF"}</span>
              <input
                ref={splitInputRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  setSplitFile(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
              />
            </div>
            <label className={fieldClass}>
              <span>Ranges (1-3,4-6)</span>
              <input type="text" value={splitRanges} onChange={(e) => setSplitRanges(e.target.value)} />
            </label>
            <button className="flex w-full items-center justify-center  border border-[#F5E7C6] px-4 py-3 text-sm font-semibold text-[#222222] transition hover:border-[#FF6D1F] hover:text-[#FF6D1F]">
              <SplitSquareHorizontal className="mr-2 h-4 w-4" />
              Split into parts
            </button>
          </form>
          <div className={`${statusBoxClass(splitStatus.tone)} mt-3`}>{splitStatus.message}</div>
        </div>

        <div className={cardClass}>
          <h3 className="flex items-center gap-2 text-lg font-semibold text-[#222222]">
            <ScissorsLineDashed className="h-5 w-5 text-[#FF6D1F]" />
            Extract pages
          </h3>
          <form onSubmit={handleExtract} className="mt-4 space-y-3">
            <div
              className={`${uploadBoxClass} ${isExtractDragging ? "border-[#FF6D1F] bg-[#FAF3E1] text-[#FF6D1F]" : ""}`}
              onClick={() => extractInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onDragOver={handleExtractDragOver}
              onDragLeave={handleExtractDragLeave}
              onDrop={handleExtractDrop}
              onPaste={handleExtractPaste}
            >
              <FilePlus2 className="h-6 w-6 text-[#FF6D1F]" />
              <span className="mt-2">{extractFile ? extractFile.name : "Add PDF"}</span>
              <input
                ref={extractInputRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  setExtractFile(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
              />
            </div>
            <label className={fieldClass}>
              <span>Pages (1,3-4)</span>
              <input type="text" value={extractPages} onChange={(e) => setExtractPages(e.target.value)} />
            </label>
            <button className="flex w-full items-center justify-center  border border-[#F5E7C6] px-4 py-3 text-sm font-semibold text-[#222222] transition hover:border-[#FF6D1F] hover:text-[#FF6D1F]">
              <ScissorsLineDashed className="mr-2 h-4 w-4" />
              Extract
            </button>
          </form>
          <div className={`${statusBoxClass(extractStatus.tone)} mt-3`}>{extractStatus.message}</div>
        </div>
      </div>

      <DownloadModal open={downloadAck.open} message={downloadAck.message} onConfirm={downloadAck.confirm} />
    </section>
  );
}
