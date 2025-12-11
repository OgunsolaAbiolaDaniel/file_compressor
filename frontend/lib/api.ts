export const API_BASE = process.env.NEXT_PUBLIC_BACKEND_BASE ?? "http://127.0.0.1:8000";

export const endpoints = {
  compress: process.env.NEXT_PUBLIC_COMPRESSOR_API ?? `${API_BASE}/api/compress`,
  bulkCompress: `${API_BASE}/api/compress/multi`,
  compressPdf: `${API_BASE}/api/pdf/compress`,
  imagesToPdf: process.env.NEXT_PUBLIC_IMAGES_TO_PDF_API ?? `${API_BASE}/api/images-to-pdf`,
  pdfUpload: process.env.NEXT_PUBLIC_PDF_UPLOAD_API ?? `${API_BASE}/api/pdf/upload`,
  pdfSave: process.env.NEXT_PUBLIC_PDF_SAVE_API ?? `${API_BASE}/api/pdf/save`,
  pdfPreviewBase: process.env.NEXT_PUBLIC_PDF_PREVIEW_BASE ?? API_BASE,
  pdfMerge: `${API_BASE}/api/pdf/merge`,
  pdfSplit: `${API_BASE}/api/pdf/split`,
  pdfExtract: `${API_BASE}/api/pdf/extract`,
  pdfWatermark: `${API_BASE}/api/pdf/watermark`,
  pdfPageNumbers: `${API_BASE}/api/pdf/page-numbers`,
  pdfToJpg: `${API_BASE}/api/pdf/to-jpg`,
};

export async function submitFormData(url: string, formData: FormData): Promise<Response> {
  const response = await fetch(url, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    let message = "Request failed.";
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) message = payload.error;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  return response;
}

export async function submitJson<T extends object>(url: string, payload: T): Promise<Response> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let message = "Request failed.";
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  return response;
}
