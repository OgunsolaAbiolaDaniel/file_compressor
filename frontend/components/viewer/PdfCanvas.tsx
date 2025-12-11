"use client";

import { memo, useEffect, useMemo, useState } from "react";

type ReactPdfModule = typeof import("react-pdf");

interface PdfCanvasProps {
  data: ArrayBuffer;
  pageNumber: number;
  zoom: number;
  onLoadSuccess: (payload: { numPages: number }) => void;
}

function PdfCanvasBase({ data, pageNumber, zoom, onLoadSuccess }: PdfCanvasProps) {
  const [pdfLib, setPdfLib] = useState<ReactPdfModule | null>(null);

  useEffect(() => {
    let mounted = true;
    import("react-pdf")
      .then((module) => {
        if (!mounted) {
          return;
        }
        module.pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${module.pdfjs.version}/pdf.worker.min.js`;
        setPdfLib(module);
      })
      .catch((error) => {
        console.error("Failed to load PDF viewer", error);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const clonedBuffer = useMemo(() => data.slice(0), [data]);
  const documentSource = useMemo(() => ({ data: clonedBuffer }), [clonedBuffer]);

  if (!pdfLib) {
    return <p className="text-center text-sm text-slate-500">Loading viewer...</p>;
  }

  const { Document, Page } = pdfLib;

  return (
    <Document file={documentSource} onLoadSuccess={onLoadSuccess} loading={<p className="text-center text-sm text-slate-500">Rendering PDF...</p>}>
      <Page pageNumber={pageNumber} scale={zoom / 100} renderAnnotationLayer={false} renderTextLayer={false} className="mx-auto bg-white shadow" />
    </Document>
  );
}

const PdfCanvas = memo(
  PdfCanvasBase,
  (prev, next) => prev.data === next.data && prev.pageNumber === next.pageNumber && prev.zoom === next.zoom && prev.onLoadSuccess === next.onLoadSuccess
);

export default PdfCanvas;
