"use client";

import dynamic from "next/dynamic";
import {
  Download,
  ExternalLink,
  FilePlus2,
  LayoutGrid,
  Minus,
  MousePointer,
  Plus,
  RefreshCcw,
  Search,
  SkipBack,
  SkipForward,
  Sparkles,
} from "lucide-react";
import React, { useCallback, useMemo, useState } from "react";
import { endpoints, submitFormData, submitJson } from "../../lib/api";
import { downloadFromResponse } from "../../lib/download";
import { createStatus, statusBoxClass } from "../../lib/status";
import { useDropPaste } from "../../hooks/useDropPaste";
import { useDownloadAcknowledgement } from "../../hooks/useDownloadAcknowledgement";
import DownloadModal from "../ui/DownloadModal";

const PdfCanvas = dynamic(() => import("../viewer/PdfCanvas"), { ssr: false });
type EditorAction = {
  id: string;
  type: "rotate" | "delete";
  pages: string;
  degrees?: number;
};

const parsePages = (input: string) =>
  input
    .split(",")
    .map((chunk) => chunk.trim())
    .filter(Boolean);

const generateId = () => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const fieldClass =
  "flex flex-col gap-1 text-sm font-semibold text-slate-600 [&>input]:border [&>input]:border-[#F5E7C6] [&>input]:px-3 [&>input]:py-2 [&>input]:text-[#222222] [&>input]:focus:border-[#FF6D1F] [&>input]:focus:outline-none [&>input]:focus:ring-2 [&>input]:focus:ring-[#FAF3E1]";
const uploadBoxClass =
  "group flex cursor-pointer flex-col items-center justify-center border border-dashed border-[#F5E7C6] px-3 py-6 text-sm font-semibold text-slate-600 hover:border-[#FF6D1F]";

export default function EditorWorkspace() {
  const DEFAULT_EDITOR_MESSAGE = "Upload a PDF to preview & edit.";
  const valueOrError = useCallback(
    (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback),
    []
  );
  const [editorPdf, setEditorPdf] = useState<File | null>(null);
  const [editorSession, setEditorSession] = useState<string | null>(null);
  const [editorPreview, setEditorPreview] = useState<string | null>(null);
  const [editorPreviewBase, setEditorPreviewBase] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [showPagePicker, setShowPagePicker] = useState(false);
  const [totalPages, setTotalPages] = useState(1);
  const [rotateInput, setRotateInput] = useState("");
  const [deleteInput, setDeleteInput] = useState("");
  const [editorActions, setEditorActions] = useState<EditorAction[]>([]);
  const [editorOutputFormat, setEditorOutputFormat] = useState<"pdf" | "zip">("pdf");
  const [editorSaveAs, setEditorSaveAs] = useState("edited.pdf");
  const [editorStatus, setEditorStatus] = useState(createStatus(DEFAULT_EDITOR_MESSAGE));
  const [pdfData, setPdfData] = useState<ArrayBuffer | null>(null);
  const downloadAck = useDownloadAcknowledgement();

  const formattedActions = useMemo(
    () =>
      editorActions.map((action, index) => ({
        id: action.id,
        label:
          action.type === "rotate"
            ? `${action.degrees && action.degrees < 0 ? "Rotate left" : "Rotate right"} → ${action.pages}`
            : `Delete pages ${action.pages}`,
        index,
      })),
    [editorActions]
  );

  const loadLocalPdfData = useCallback(
    async (file: File) => {
      try {
        const buffer = await file.arrayBuffer();
        setPdfData(buffer);
        setCurrentPage(1);
        setZoom(100);
        return buffer;
      } catch (error) {
        setEditorStatus({ tone: "error", message: valueOrError(error, "Unable to read PDF.") });
        return null;
      }
    },
    [valueOrError]
  );

  const uploadEditorPdf = useCallback(
    async (file: File | null) => {
      if (!file) {
        setEditorStatus({ tone: "error", message: "Choose a PDF." });
        return;
      }
      setEditorPdf(file);
      const buffer = await loadLocalPdfData(file);
      if (!buffer) return;
      setEditorStatus({ tone: "loading", message: "Syncing with editor backend..." });
      const formData = new FormData();
      formData.append("pdf", file);
      try {
        const response = await submitFormData(endpoints.pdfUpload, formData);
        const data = (await response.json()) as { session_id: string; preview_path: string; pages?: { id: string; poster: string }[] };
        const previewUrl = new URL(data.preview_path, endpoints.pdfPreviewBase).toString();
        setEditorSession(data.session_id);
        setEditorPreviewBase(previewUrl);
        setEditorPreview(`${previewUrl}?t=${Date.now()}`);
        setCurrentPage(1);
        setZoom(100);
        setEditorActions([]);
        setEditorStatus({ tone: "success", message: "Preview ready. Queue edits below." });
      } catch (error) {
        setEditorStatus({ tone: "error", message: valueOrError(error, "Upload failed.") });
      }
    },
    [loadLocalPdfData, valueOrError]
  );

  const {
    isDragging: isEditorDragging,
    handleDrop: handleEditorDrop,
    handleDragLeave: handleEditorDragLeave,
    handleDragOver: handleEditorDragOver,
    handlePaste: handleEditorPaste,
  } = useDropPaste((files) => {
    const file = files[0];
    if (file) void uploadEditorPdf(file);
  });

  const queueRotate = (direction: "left" | "right") => {
    if (!rotateInput.trim()) {
      setEditorStatus({ tone: "error", message: "Provide pages to rotate." });
      return;
    }
    setEditorActions((prev) => [
      ...prev,
      { id: generateId(), type: "rotate", pages: rotateInput.trim(), degrees: direction === "left" ? -90 : 90 },
    ]);
    setRotateInput("");
  };

  const queueDelete = () => {
    if (!deleteInput.trim()) {
      setEditorStatus({ tone: "error", message: "Provide pages to delete." });
      return;
    }
    setEditorActions((prev) => [...prev, { id: generateId(), type: "delete", pages: deleteInput.trim() }]);
    setDeleteInput("");
  };

  const resetEditorState = () => {
    setEditorPdf(null);
    setEditorSession(null);
    setEditorPreview(null);
    setEditorPreviewBase(null);
    setCurrentPage(1);
    setZoom(100);
    setRotateInput("");
    setDeleteInput("");
    setEditorActions([]);
    setEditorOutputFormat("pdf");
    setEditorSaveAs("edited.pdf");
    setEditorStatus(createStatus(DEFAULT_EDITOR_MESSAGE));
    setPdfData(null);
  };

  const applyEditorActions = async () => {
    if (!editorSession) {
      setEditorStatus({ tone: "error", message: "Upload a PDF first." });
      return;
    }
    if (editorActions.length === 0) {
      setEditorStatus({ tone: "error", message: "Queue at least one action." });
      return;
    }
    setEditorStatus({ tone: "loading", message: "Applying edits..." });
    const payload = {
      session_id: editorSession,
      actions: editorActions.map((action) => ({
        type: action.type,
        pages: parsePages(action.pages)
          .map((value) => Number(value))
          .filter((num) => Number.isFinite(num)),
        degrees: action.degrees,
      })),
      output_format: editorOutputFormat,
      save_as: editorSaveAs,
    };
    try {
      const response = await submitJson(endpoints.pdfSave, payload);
      const fallback = editorOutputFormat === "pdf" ? editorSaveAs : "edited.zip";
      await downloadFromResponse(response, fallback);
      setEditorStatus({ tone: "success", message: "Download started. Session cleared." });
      downloadAck.show(() => resetEditorState());
    } catch (error) {
      setEditorStatus({ tone: "error", message: valueOrError(error, "Save failed.") });
    }
  };

  // rendering handled by react-pdf Document/Page

  const handleRefreshPreview = () => {
    if (!editorPreviewBase) return;
    setEditorPreview(`${editorPreviewBase}?t=${Date.now()}`);
  };

  const handlePreviewClick = () => {
    if (!editorPdf) {
      setEditorStatus({ tone: "error", message: "Choose a PDF." });
      return;
    }
    void uploadEditorPdf(editorPdf);
  };

  // removed pending upload effect

  const handleDownloadPreview = async () => {
    if (!editorPreviewBase) return;
    try {
      const response = await fetch(editorPreviewBase);
      if (!response.ok) throw new Error("Unable to download preview.");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = editorSaveAs || "preview.pdf";
      anchor.click();
      URL.revokeObjectURL(objectUrl);
      anchor.remove();
    } catch (error) {
      setEditorStatus({ tone: "error", message: valueOrError(error, "Download failed.") });
    }
  };

  const handleDocumentLoadSuccess = useCallback(({ numPages }: { numPages: number }) => {
    setTotalPages(numPages);
    setCurrentPage((prev) => Math.min(prev, numPages));
  }, []);

  return (
    <section className=" border border-[#F5E7C6] bg-[#FAF3E1] p-6 shadow-lg">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.4em] text-[#FF6D1F]">Editor Workspace</p>
          <h2 className="text-2xl font-semibold text-[#222222]">Preview pages, rotate, delete, and export</h2>
        </div>
        <div className="text-sm text-slate-500">
          Session IDs are stored locally and cleared after download for privacy.
        </div>
      </div>

      <div className="mt-6">
        <label
          htmlFor="editor-upload"
          className={`${uploadBoxClass} flex w-full cursor-pointer flex-col items-center justify-center border border-dashed border-[#F5E7C6] px-3 py-6 text-sm font-semibold text-slate-600 transition ${
            isEditorDragging ? "border-[#FF6D1F] bg-[#FAF3E1] text-[#FF6D1F]" : ""
          }`}
          onDragOver={handleEditorDragOver}
          onDragLeave={handleEditorDragLeave}
          onDrop={handleEditorDrop}
          onPaste={handleEditorPaste}
        >
          <FilePlus2 className="h-6 w-6 text-[#FF6D1F]" />
          <span className="mt-2">{editorPdf ? editorPdf.name : "Upload & preview PDF"}</span>
          {editorPdf && (
            <button
              type="button"
              className="mt-3 border border-[#FF6D1F] px-4 py-2 text-xs font-semibold text-[#FF6D1F] hover:bg-[#FF6D1F] hover:text-white"
              onClick={(event) => {
                event.preventDefault();
                handlePreviewClick();
              }}
            >
              Preview
            </button>
          )}
        </label>
        <input
          id="editor-upload"
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            if (file) {
              void uploadEditorPdf(file);
            }
            event.target.value = "";
          }}
        />
      </div>

      {pdfData && (
        <div className="mt-6 border border-[#F5E7C6] bg-white p-4 shadow-lg">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2 border border-[#F5E7C6] bg-[#FAF3E1] px-4 py-2 text-xs text-[#222222]">
              <div className="relative">
                <button className="flex items-center gap-1 border border-[#F5E7C6] px-2 py-1" onClick={() => setShowPagePicker((prev) => !prev)}>
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                {showPagePicker && (
                  <div className="absolute z-10 mt-2 max-h-64 w-40 overflow-auto border border-[#F5E7C6] bg-white shadow-lg">
                    {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
                      <button
                        key={pageNumber}
                        className={`flex w-full items-center gap-3 px-3 py-2 text-xs ${currentPage === pageNumber ? "bg-[#FAF3E1]" : ""}`}
                        onClick={() => {
                          setCurrentPage(pageNumber);
                          setShowPagePicker(false);
                        }}
                      >
                        <span className="inline-flex h-6 w-6 items-center justify-center border border-[#F5E7C6]">{pageNumber}</span>
                        <span>Page {pageNumber}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button className="flex items-center gap-1 border border-[#F5E7C6] px-2 py-1" onClick={() => setShowPagePicker(false)}>
                <Search className="h-3.5 w-3.5" />
              </button>
              <button className="flex items-center gap-1 border border-[#F5E7C6] px-2 py-1" onClick={() => setCurrentPage(1)}>
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <button className="flex items-center gap-1 border border-[#F5E7C6] px-2 py-1" onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}>
                <MousePointer className="h-3.5 w-3.5" />
              </button>
              <button className="flex items-center gap-1 border border-[#F5E7C6] px-2 py-1" onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}>
                <SkipForward className="h-3.5 w-3.5" />
              </button>
              <div className="flex items-center gap-1 border border-[#F5E7C6] px-2 py-1">
                <input
                  className="w-12 border border-[#F5E7C6] px-1 py-0.5 text-center text-xs"
                  value={currentPage}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    if (!Number.isNaN(value)) setCurrentPage(Math.min(Math.max(value, 1), totalPages));
                  }}
                />
                <span>of {totalPages}</span>
              </div>
              <button className="flex items-center gap-1 border border-[#F5E7C6] px-2 py-1" onClick={() => setZoom((prev) => Math.max(prev - 10, 25))}>
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button className="flex items-center gap-1 border border-[#F5E7C6] px-2 py-1" onClick={() => setZoom((prev) => Math.min(prev + 10, 400))}>
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button className="ml-2 flex items-center gap-1 border border-[#F5E7C6] px-4 py-1">
                Automatic Zoom ({zoom}%)
              </button>
              <div className="ml-auto flex items-center gap-2">
                <button className="flex items-center gap-1 border border-[#F5E7C6] px-2 py-1" onClick={handleDownloadPreview}>
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
                <button className="flex items-center gap-1 border border-[#F5E7C6] px-2 py-1" onClick={() => editorPreview && window.open(editorPreview, "_blank", "noopener,noreferrer")}>
                  <ExternalLink className="h-3.5 w-3.5" /> Open
                </button>
                <button className="flex items-center gap-1 border border-[#F5E7C6] px-2 py-1" onClick={handleRefreshPreview}>
                  <RefreshCcw className="h-3.5 w-3.5" /> Refresh
                </button>
              </div>
            </div>

            <div className="border border-[#F5E7C6] bg-[#FAF3E1] p-4 shadow-inner">
              <PdfCanvas data={pdfData} pageNumber={currentPage} zoom={zoom} onLoadSuccess={handleDocumentLoadSuccess} />
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className=" border border-[#F5E7C6] bg-white p-4">
          <h4 className="text-sm font-semibold text-slate-700">Rotate pages</h4>
          <label className={fieldClass}>
            <span>Pages (1,3-4)</span>
            <input type="text" value={rotateInput} onChange={(e) => setRotateInput(e.target.value)} />
          </label>
          <div className="mt-3 flex gap-3">
              <button type="button" className=" border border-[#F5E7C6] px-4 py-2 text-sm font-semibold text-[#222222]" onClick={() => queueRotate("left")}>
                Rotate left
              </button>
              <button type="button" className=" border border-[#F5E7C6] px-4 py-2 text-sm font-semibold text-[#222222]" onClick={() => queueRotate("right")}>
                Rotate right
              </button>
            </div>

          <h4 className="mt-6 text-sm font-semibold text-slate-700">Delete pages</h4>
          <label className={fieldClass}>
            <span>Pages</span>
            <input type="text" value={deleteInput} onChange={(e) => setDeleteInput(e.target.value)} />
          </label>
          <button type="button" className="mt-3  border border-[#F5E7C6] px-4 py-2 text-sm font-semibold text-[#222222]" onClick={queueDelete}>
            Queue deletion
          </button>
        </div>

        <div className=" border border-[#F5E7C6] bg-white p-4">
          <h4 className="text-sm font-semibold text-slate-700">Queued actions</h4>
          {formattedActions.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No actions yet.</p>
          ) : (
            <ul className="mt-2 space-y-2 text-sm text-slate-700">
              {formattedActions.map((action, index) => (
                <li key={action.id} className="flex items-center justify-between  border border-[#F5E7C6] px-3 py-2">
                  <span>
                    {index + 1}. {action.label}
                  </span>
                  <button
                    type="button"
                    className=" border border-[#F5E7C6] px-3 py-1 text-xs font-semibold text-[#FF6D1F]"
                    onClick={() => setEditorActions((prev) => prev.filter((item) => item.id !== action.id))}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}

          <label className={`${fieldClass} mt-4`}>
            <span>Save as</span>
            <input type="text" value={editorSaveAs} onChange={(e) => setEditorSaveAs(e.target.value)} />
          </label>

          <div className="mt-3 flex gap-4 text-sm font-semibold text-slate-600">
            <label className="flex items-center gap-2">
              <input type="radio" checked={editorOutputFormat === "pdf"} onChange={() => setEditorOutputFormat("pdf")} />
              PDF
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" checked={editorOutputFormat === "zip"} onChange={() => setEditorOutputFormat("zip")} />
              ZIP
            </label>
          </div>

          <div className="mt-4 flex gap-3">
              <button type="button" className=" border border-[#F5E7C6] px-4 py-2 text-sm font-semibold text-[#222222]" onClick={() => setEditorActions([])}>
                Clear actions
              </button>
            <button type="button" className="flex items-center justify-center  bg-[#FF6D1F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#222222]" onClick={applyEditorActions}>
              <Sparkles className="mr-2 h-4 w-4" />
              Apply & download
            </button>
          </div>
        </div>
      </div>

      <div className={`${statusBoxClass(editorStatus.tone)} mt-6`}>{editorStatus.message}</div>
      <DownloadModal open={downloadAck.open} message={downloadAck.message} onConfirm={downloadAck.confirm} />
    </section>
  );
}
