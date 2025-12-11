#!/usr/bin/env python3
"""
Minimal HTTP server that accepts file uploads, invokes the C compressor,
and streams the compressed archive back to the browser.
"""
from __future__ import annotations

import cgi
import io
import json
import os
import subprocess
import unicodedata
import urllib.parse
import zipfile
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from typing import Dict, List, Optional, Tuple
from uuid import uuid4
import time

import fitz  # PyMuPDF
from PIL import Image, UnidentifiedImageError
from PyPDF2 import PdfReader, PdfWriter
from reportlab.lib.colors import Color
from reportlab.pdfgen import canvas

BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = (BASE_DIR.parent / "uploads").resolve()
PDF_SESSION_DIR = UPLOAD_DIR / "pdf_sessions"
COMPRESSOR_BIN = (BASE_DIR / "bin" / "file_compressor").resolve()
HOST = os.environ.get("COMPRESSOR_HOST", "127.0.0.1")
PORT = int(os.environ.get("COMPRESSOR_PORT", "8000"))
UPLOAD_TTL_SECONDS = int(os.environ.get("UPLOAD_TTL_SECONDS", "7200"))
CLEANUP_INTERVAL_SECONDS = int(os.environ.get("UPLOAD_CLEAN_INTERVAL", "600"))

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
PDF_SESSION_DIR.mkdir(parents=True, exist_ok=True)


def cleanup_uploads(max_age_seconds: int = UPLOAD_TTL_SECONDS) -> int:
    """Remove leftover files older than max_age_seconds from upload directories."""
    now = time.time()
    removed = 0
    for directory in (UPLOAD_DIR, PDF_SESSION_DIR):
        if not directory.exists():
            continue
        for path in directory.iterdir():
            if not path.is_file():
                continue
            try:
                if now - path.stat().st_mtime >= max_age_seconds:
                    path.unlink(missing_ok=True)
                    removed += 1
            except OSError:
                continue
    return removed


def _int_from_form(value: Optional[str], default: int) -> int:
    if value is None:
        return default
    try:
        parsed = int(value)
    except ValueError:
        return default
    return max(0, min(9, parsed))


def _parse_page_list(value: str) -> List[int]:
    pages: List[int] = []
    if not value:
        return pages
    chunks = [chunk.strip() for chunk in value.split(",") if chunk.strip()]
    for chunk in chunks:
        if "-" in chunk:
            start_str, end_str = chunk.split("-", 1)
            try:
                start = int(start_str)
                end = int(end_str)
            except ValueError:
                continue
            if start > 0 and end >= start:
                pages.extend(range(start, end + 1))
        else:
            try:
                num = int(chunk)
            except ValueError:
                continue
            if num > 0:
                pages.append(num)
    return sorted(set(pages))


class CompressHandler(BaseHTTPRequestHandler):
    server_version = "CCompressor/0.1"
    last_cleanup = 0.0

    def log_message(self, fmt, *args):
        # Keep console noise down by printing to stdout.
        print("%s - - [%s] %s" % (self.address_string(), self.log_date_time_string(), fmt % args))

    def _set_cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")

    def _send_json(self, status: int, payload: dict):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self._set_cors_headers()
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(HTTPStatus.NO_CONTENT)
        self._set_cors_headers()
        self.end_headers()

    def do_GET(self):
        self._maybe_cleanup()
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path.startswith("/api/pdf/preview/"):
            session_id = parsed.path.split("/api/pdf/preview/", 1)[1]
            self._handle_pdf_preview(session_id)
            return

        self._send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})

    def do_POST(self):
        self._maybe_cleanup()
        if self.path == "/api/compress":
            self._handle_compress()
            return
        if self.path == "/api/compress/multi":
            self._handle_bulk_compress()
            return
        if self.path == "/api/images-to-pdf":
            self._handle_images_to_pdf()
            return
        if self.path == "/api/pdf/upload":
            self._handle_pdf_upload()
            return
        if self.path == "/api/pdf/save":
            self._handle_pdf_save()
            return
        if self.path == "/api/pdf/compress":
            self._handle_pdf_compress()
            return
        if self.path == "/api/pdf/merge":
            self._handle_pdf_merge()
            return
        if self.path == "/api/pdf/split":
            self._handle_pdf_split()
            return
        if self.path == "/api/pdf/extract":
            self._handle_pdf_extract()
            return
        if self.path == "/api/pdf/watermark":
            self._handle_pdf_watermark()
            return
        if self.path == "/api/pdf/page-numbers":
            self._handle_pdf_page_numbers()
            return
        if self.path == "/api/pdf/to-jpg":
            self._handle_pdf_to_jpg()
            return

        self._send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})

    def _maybe_cleanup(self):
        now = time.time()
        if now - CompressHandler.last_cleanup < CLEANUP_INTERVAL_SECONDS:
            return
        removed = cleanup_uploads()
        CompressHandler.last_cleanup = now
        if removed:
            print(f"[cleanup] Removed {removed} stale upload(s)")

    def _read_json_body(self) -> Optional[dict]:
        content_length = self.headers.get("Content-Length")
        if not content_length:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Missing Content-Length header"})
            return None
        try:
            length = int(content_length)
        except ValueError:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid Content-Length"})
            return None

        body = self.rfile.read(length)
        try:
            return json.loads(body.decode("utf-8"))
        except json.JSONDecodeError:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid JSON payload"})
            return None

    def _parse_multipart(self) -> Optional[cgi.FieldStorage]:
        content_type = self.headers.get("Content-Type")
        if not content_type or "multipart/form-data" not in content_type:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Expected multipart/form-data upload"})
            return None

        environ = {
            "REQUEST_METHOD": "POST",
            "CONTENT_TYPE": content_type,
        }
        if self.headers.get("Content-Length"):
            environ["CONTENT_LENGTH"] = self.headers.get("Content-Length")

        return cgi.FieldStorage(fp=self.rfile, headers=self.headers, environ=environ, keep_blank_values=True)

    def _save_upload(self, field: cgi.FieldStorage, destination: Path) -> None:
        with open(destination, "wb") as uploaded:
            while True:
                chunk = field.file.read(65536)
                if not chunk:
                    break
                uploaded.write(chunk)

    def _get_file_field(self, form: cgi.FieldStorage, names: Tuple[str, ...]) -> Optional[cgi.FieldStorage]:
        for name in names:
            if name in form:
                candidate = form[name]
                if isinstance(candidate, list):
                    for item in candidate:
                        if isinstance(item, cgi.FieldStorage) and getattr(item, "filename", ""):
                            return item
                elif isinstance(candidate, cgi.FieldStorage) and getattr(candidate, "filename", ""):
                    return candidate
        return None

    def _resolve_pdf_session(self, session_id: str) -> Optional[Path]:
        if not session_id or not session_id.isalnum():
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid session id"})
            return None
        pdf_path = PDF_SESSION_DIR / f"{session_id}.pdf"
        if not pdf_path.exists():
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Session not found"})
            return None
        return pdf_path

    def _make_overlay_page(self, width: float, height: float, draw_fn) -> "PdfReader":
        packet = io.BytesIO()
        c = canvas.Canvas(packet, pagesize=(width, height))
        draw_fn(c, width, height)
        c.save()
        packet.seek(0)
        return PdfReader(packet)

    def _content_disposition(self, filename: str) -> str:
        normalized = unicodedata.normalize("NFKD", filename)
        ascii_name = normalized.encode("ascii", "ignore").decode("ascii") or "download.bin"
        ascii_name = ascii_name.replace('"', "_")
        disposition = f'attachment; filename="{ascii_name}"'

        if ascii_name != filename:
            encoded = urllib.parse.quote(filename)
            disposition += f"; filename*=UTF-8''{encoded}"

        return disposition

    def _stream_file(self, file_path: Path, download_name: str, content_type: str, inline: bool = False) -> None:
        try:
            file_size = file_path.stat().st_size
            with open(file_path, "rb") as payload:
                self.send_response(HTTPStatus.OK)
                self._set_cors_headers()
                self.send_header("Content-Type", content_type)
                disposition = self._content_disposition(download_name)
                if inline:
                    disposition = disposition.replace("attachment", "inline", 1)
                self.send_header("Content-Disposition", disposition)
                self.send_header("Content-Length", str(file_size))
                self.end_headers()
                while True:
                    chunk = payload.read(65536)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
        except OSError as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Unable to stream file: {exc}"})

    def _handle_compress(self):
        form = self._parse_multipart()
        if form is None:
            return

        file_field = form["file"] if "file" in form else None
        if file_field is None or not getattr(file_field, "filename", ""):
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "File field 'file' is required"})
            return

        original_name = Path(file_field.filename).name or "upload.bin"
        unique_prefix = uuid4().hex
        input_path = UPLOAD_DIR / f"{unique_prefix}_{original_name}"

        try:
            self._save_upload(file_field, input_path)
        except OSError as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Failed to save upload: {exc}"})
            return

        level = _int_from_form(form.getfirst("level"), default=9)
        output_path = input_path.parent / f"{input_path.name}.zip"

        try:
            result = subprocess.run(
                [str(COMPRESSOR_BIN), str(input_path), str(output_path), str(level)],
                capture_output=True,
                text=True,
                check=False,
            )
        except FileNotFoundError:
            self._send_json(
                HTTPStatus.INTERNAL_SERVER_ERROR,
                {"error": f"Compressor binary not found at {COMPRESSOR_BIN}. Did you run `make`?"},
            )
            input_path.unlink(missing_ok=True)
            return

        if result.returncode != 0:
            error_message = result.stderr.strip() or "Compression failed"
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": error_message})
            input_path.unlink(missing_ok=True)
            output_path.unlink(missing_ok=True)
            return

        download_name = original_name + ".zip"
        self._stream_file(output_path, download_name, "application/zip")
        input_path.unlink(missing_ok=True)
        output_path.unlink(missing_ok=True)

    def _handle_bulk_compress(self):
        form = self._parse_multipart()
        if form is None:
            return

        fields = []
        for key in ("files", "file", "uploads", "bulk_files"):
            if key in form:
                candidate = form[key]
                if isinstance(candidate, list):
                    fields.extend(candidate)
                else:
                    fields.append(candidate)

        file_fields = [field for field in fields if getattr(field, "filename", "")]
        if not file_fields:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Upload at least one file using the 'files' field."})
            return

        unique_prefix = uuid4().hex
        saved_paths = []
        try:
            for index, field in enumerate(file_fields, start=1):
                original_name = Path(field.filename).name or f"file_{index}"
                destination = UPLOAD_DIR / f"{unique_prefix}_{index}_{original_name}"
                self._save_upload(field, destination)
                saved_paths.append((destination, original_name))
        except OSError as exc:
            for path, _ in saved_paths:
                path.unlink(missing_ok=True)
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Failed to save files: {exc}"})
            return

        archive_path = UPLOAD_DIR / f"{unique_prefix}.zip"
        try:
            with zipfile.ZipFile(archive_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
                for path, original in saved_paths:
                    archive.write(path, arcname=original)
        except Exception as exc:
            archive_path.unlink(missing_ok=True)
            for path, _ in saved_paths:
                path.unlink(missing_ok=True)
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Failed to create ZIP: {exc}"})
            return

        self._stream_file(archive_path, "bundle.zip", "application/zip")
        archive_path.unlink(missing_ok=True)
        for path, _ in saved_paths:
            path.unlink(missing_ok=True)

    def _handle_images_to_pdf(self):
        form = self._parse_multipart()
        if form is None:
            return

        fields = []
        if "images" in form:
            candidate = form["images"]
            fields = candidate if isinstance(candidate, list) else [candidate]

        image_fields = [field for field in fields if getattr(field, "filename", "")]
        if not image_fields:
            self._send_json(
                HTTPStatus.BAD_REQUEST,
                {"error": "At least one image must be provided in the 'images' field."},
            )
            return

        saved_paths: List[Path] = []
        unique_prefix = uuid4().hex

        try:
            for index, field in enumerate(image_fields, start=1):
                original_name = Path(field.filename).name or f"image_{index}.bin"
                destination = UPLOAD_DIR / f"{unique_prefix}_{original_name}"
                self._save_upload(field, destination)
                saved_paths.append(destination)
        except OSError as exc:
            for path in saved_paths:
                path.unlink(missing_ok=True)
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Failed to save images: {exc}"})
            return

        pdf_name = form.getfirst("pdf_name") or "images.pdf"
        pdf_name = Path(pdf_name).name or "images.pdf"
        if not pdf_name.lower().endswith(".pdf"):
            pdf_name += ".pdf"
        output_path = UPLOAD_DIR / f"{unique_prefix}.pdf"

        max_dimension = form.getfirst("max_dimension")
        quality = form.getfirst("quality")
        try:
            max_dimension_value = int(max_dimension) if max_dimension else 1600
        except ValueError:
            max_dimension_value = 1600
        try:
            quality_value = int(quality) if quality else 85
        except ValueError:
            quality_value = 85
        max_dimension_value = max(400, min(4000, max_dimension_value))
        quality_value = max(40, min(95, quality_value))

        try:
            images: List[Image.Image] = []
            for path in saved_paths:
                try:
                    img = Image.open(path)
                    img = img.convert("RGB")
                    img.thumbnail((max_dimension_value, max_dimension_value), Image.LANCZOS)
                    images.append(img)
                except UnidentifiedImageError:
                    raise ValueError(f"Unsupported image format: {path.name}")

            first, *rest = images
            first.save(
                output_path,
                format="PDF",
                resolution=150,
                save_all=True,
                append_images=rest,
                quality=quality_value,
            )
        except Exception as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"Failed to create PDF: {exc}"})
            output_path.unlink(missing_ok=True)
            for path in saved_paths:
                path.unlink(missing_ok=True)
            for image in images:
                image.close()
            return

        for image in images:
            image.close()

        self._stream_file(output_path, pdf_name, "application/pdf")
        output_path.unlink(missing_ok=True)
        for path in saved_paths:
            path.unlink(missing_ok=True)

    def _handle_pdf_compress(self):
        form = self._parse_multipart()
        if form is None:
            return

        field = self._get_file_field(form, ("pdf", "file"))
        if field is None:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "PDF file is required"})
            return

        input_path = UPLOAD_DIR / f"{uuid4().hex}_compress.pdf"
        try:
            self._save_upload(field, input_path)
        except OSError as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Unable to save PDF: {exc}"})
            input_path.unlink(missing_ok=True)
            return

        writer = PdfWriter()
        try:
            reader = PdfReader(str(input_path))
            for page in reader.pages:
                try:
                    page.compress_content_streams()
                except Exception:
                    pass
                writer.add_page(page)
        except Exception as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"Failed to process PDF: {exc}"})
            input_path.unlink(missing_ok=True)
            return

        output_path = input_path.with_suffix(".optimized.pdf")
        try:
            with open(output_path, "wb") as target:
                writer.write(target)
        except Exception as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Unable to write PDF: {exc}"})
            output_path.unlink(missing_ok=True)
            input_path.unlink(missing_ok=True)
            return

        download_name = Path(field.filename or "document.pdf").with_suffix(".compressed.pdf").name
        self._stream_file(output_path, download_name, "application/pdf")
        input_path.unlink(missing_ok=True)
        output_path.unlink(missing_ok=True)

    def _handle_pdf_merge(self):
        form = self._parse_multipart()
        if form is None:
            return

        fields = []
        if "pdfs" in form:
            candidate = form["pdfs"]
            fields = candidate if isinstance(candidate, list) else [candidate]
        else:
            for key in form:
                item = form[key]
                if isinstance(item, list):
                    fields.extend(item)
                else:
                    fields.append(item)
        pdf_fields = [field for field in fields if getattr(field, "filename", "").lower().endswith(".pdf")]
        if len(pdf_fields) < 2:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Upload at least two PDFs to merge"})
            return

        temp_paths: List[Path] = []
        writer = PdfWriter()
        try:
            for field in pdf_fields:
                tmp_path = UPLOAD_DIR / f"{uuid4().hex}_{Path(field.filename).name}"
                self._save_upload(field, tmp_path)
                temp_paths.append(tmp_path)
                reader = PdfReader(str(tmp_path))
                for page in reader.pages:
                    writer.add_page(page)
        except Exception as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"Failed to merge PDFs: {exc}"})
            for path in temp_paths:
                path.unlink(missing_ok=True)
            return

        output_path = UPLOAD_DIR / f"{uuid4().hex}_merged.pdf"
        try:
            with open(output_path, "wb") as merged:
                writer.write(merged)
        except Exception as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Unable to write merged PDF: {exc}"})
            output_path.unlink(missing_ok=True)
            for path in temp_paths:
                path.unlink(missing_ok=True)
            return

        self._stream_file(output_path, "merged.pdf", "application/pdf")
        output_path.unlink(missing_ok=True)
        for path in temp_paths:
            path.unlink(missing_ok=True)

    def _handle_pdf_split(self):
        form = self._parse_multipart()
        if form is None:
            return

        file_field = self._get_file_field(form, ("pdf",))
        if file_field is None:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "PDF file is required"})
            return

        ranges = form.getfirst("ranges") or ""
        input_path = UPLOAD_DIR / f"{uuid4().hex}_split_source.pdf"
        try:
            self._save_upload(file_field, input_path)
        except OSError as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Unable to save PDF: {exc}"})
            input_path.unlink(missing_ok=True)
            return

        try:
            reader = PdfReader(str(input_path))
        except Exception as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"Failed to read PDF: {exc}"})
            input_path.unlink(missing_ok=True)
            return

        total_pages = len(reader.pages)
        if not ranges:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Provide ranges like '1-3,4-5'"})
            input_path.unlink(missing_ok=True)
            return

        range_specs = [chunk.strip() for chunk in ranges.split(",") if chunk.strip()]
        if not range_specs:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "No valid ranges provided"})
            input_path.unlink(missing_ok=True)
            return

        zip_path = UPLOAD_DIR / f"{uuid4().hex}_splits.zip"
        try:
            with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
                part_index = 1
                for spec in range_specs:
                    if "-" not in spec:
                        self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"Invalid range '{spec}'"})
                        archive.close()
                        zip_path.unlink(missing_ok=True)
                        input_path.unlink(missing_ok=True)
                        return
                    start_str, end_str = spec.split("-", 1)
                    try:
                        start = int(start_str)
                        end = int(end_str)
                    except ValueError:
                        continue
                    start = max(1, start)
                    end = min(total_pages, end)
                    if start > end:
                        continue
                    writer = PdfWriter()
                    for idx in range(start - 1, end):
                        writer.add_page(reader.pages[idx])
                    part_path = input_path.with_name(f"{input_path.stem}_part_{part_index}.pdf")
                    with open(part_path, "wb") as part_file:
                        writer.write(part_file)
                    archive.write(part_path, arcname=f"part-{part_index}.pdf")
                    part_path.unlink(missing_ok=True)
                    part_index += 1
        except Exception as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Failed to split PDF: {exc}"})
            zip_path.unlink(missing_ok=True)
            input_path.unlink(missing_ok=True)
            return

        self._stream_file(zip_path, "split-pages.zip", "application/zip")
        zip_path.unlink(missing_ok=True)
        input_path.unlink(missing_ok=True)

    def _handle_pdf_extract(self):
        form = self._parse_multipart()
        if form is None:
            return

        file_field = self._get_file_field(form, ("pdf",))
        if file_field is None:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "PDF file is required"})
            return

        pages_value = form.getfirst("pages") or ""
        pages = _parse_page_list(pages_value)
        if not pages:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Provide pages like '1,3-5'"})
            return

        input_path = UPLOAD_DIR / f"{uuid4().hex}_extract_source.pdf"
        try:
            self._save_upload(file_field, input_path)
        except OSError as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Unable to save PDF: {exc}"})
            input_path.unlink(missing_ok=True)
            return

        try:
            reader = PdfReader(str(input_path))
        except Exception as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"Failed to read PDF: {exc}"})
            input_path.unlink(missing_ok=True)
            return

        writer = PdfWriter()
        for page_number in pages:
            if 1 <= page_number <= len(reader.pages):
                writer.add_page(reader.pages[page_number - 1])

        if len(writer.pages) == 0:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "No valid pages selected"})
            input_path.unlink(missing_ok=True)
            return

        output_path = input_path.with_suffix(".extract.pdf")
        try:
            with open(output_path, "wb") as target:
                writer.write(target)
        except Exception as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Unable to write PDF: {exc}"})
            output_path.unlink(missing_ok=True)
            input_path.unlink(missing_ok=True)
            return

        self._stream_file(output_path, "extracted-pages.pdf", "application/pdf")
        output_path.unlink(missing_ok=True)
        input_path.unlink(missing_ok=True)

    def _handle_pdf_watermark(self):
        form = self._parse_multipart()
        if form is None:
            return

        file_field = self._get_file_field(form, ("pdf",))
        text = form.getfirst("text") or ""
        if file_field is None or not text.strip():
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Provide a PDF and watermark text"})
            return

        opacity = form.getfirst("opacity")
        try:
            opacity_val = float(opacity) if opacity else 0.2
        except ValueError:
            opacity_val = 0.2
        opacity_val = max(0.05, min(0.8, opacity_val))

        angle_str = form.getfirst("angle")
        try:
            angle = float(angle_str) if angle_str else 45.0
        except ValueError:
            angle = 45.0

        input_path = UPLOAD_DIR / f"{uuid4().hex}_watermark_source.pdf"
        try:
            self._save_upload(file_field, input_path)
        except OSError as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Unable to save PDF: {exc}"})
            input_path.unlink(missing_ok=True)
            return

        try:
            reader = PdfReader(str(input_path))
        except Exception as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"Failed to read PDF: {exc}"})
            input_path.unlink(missing_ok=True)
            return

        writer = PdfWriter()
        gray = Color(0.5, 0.5, 0.5, alpha=opacity_val)

        for page in reader.pages:
            width = float(page.mediabox.width)
            height = float(page.mediabox.height)

            overlay_reader = self._make_overlay_page(
                width,
                height,
                lambda c, w, h: self._draw_watermark(c, w, h, text, angle, gray),
            )
            page.merge_page(overlay_reader.pages[0])
            writer.add_page(page)

        output_path = input_path.with_suffix(".watermarked.pdf")
        try:
            with open(output_path, "wb") as target:
                writer.write(target)
        except Exception as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Unable to write PDF: {exc}"})
            output_path.unlink(missing_ok=True)
            input_path.unlink(missing_ok=True)
            return

        self._stream_file(output_path, "watermarked.pdf", "application/pdf")
        output_path.unlink(missing_ok=True)
        input_path.unlink(missing_ok=True)

    def _draw_watermark(self, c: canvas.Canvas, width: float, height: float, text: str, angle: float, color: Color):
        c.saveState()
        c.setFillColor(color)
        c.setFont("Helvetica-Bold", 48)
        c.translate(width / 2, height / 2)
        c.rotate(angle)
        c.drawCentredString(0, 0, text)
        c.restoreState()

    def _handle_pdf_page_numbers(self):
        form = self._parse_multipart()
        if form is None:
            return

        file_field = self._get_file_field(form, ("pdf",))
        if file_field is None:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "PDF file is required"})
            return

        position = (form.getfirst("position") or "bottom").lower()
        font_size_str = form.getfirst("font_size")
        try:
            font_size = int(font_size_str) if font_size_str else 12
        except ValueError:
            font_size = 12

        format_str = form.getfirst("format") or "Page {current} of {total}"

        input_path = UPLOAD_DIR / f"{uuid4().hex}_pagenum_source.pdf"
        try:
            self._save_upload(file_field, input_path)
        except OSError as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Unable to save PDF: {exc}"})
            input_path.unlink(missing_ok=True)
            return

        try:
            reader = PdfReader(str(input_path))
        except Exception as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"Failed to read PDF: {exc}"})
            input_path.unlink(missing_ok=True)
            return

        total = len(reader.pages)
        writer = PdfWriter()
        for idx, page in enumerate(reader.pages, start=1):
            width = float(page.mediabox.width)
            height = float(page.mediabox.height)

            overlay_reader = self._make_overlay_page(
                width,
                height,
                lambda c, w, h, current=idx: self._draw_page_number(
                    c, w, h, current, total, position, font_size, format_str
                ),
            )
            page.merge_page(overlay_reader.pages[0])
            writer.add_page(page)

        output_path = input_path.with_suffix(".numbered.pdf")
        try:
            with open(output_path, "wb") as target:
                writer.write(target)
        except Exception as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Unable to write PDF: {exc}"})
            output_path.unlink(missing_ok=True)
            input_path.unlink(missing_ok=True)
            return

        self._stream_file(output_path, "numbered.pdf", "application/pdf")
        output_path.unlink(missing_ok=True)
        input_path.unlink(missing_ok=True)

    def _draw_page_number(
        self,
        c: canvas.Canvas,
        width: float,
        height: float,
        current: int,
        total: int,
        position: str,
        font_size: int,
        format_str: str,
    ):
        text = format_str.format(current=current, total=total)
        c.saveState()
        c.setFont("Helvetica", font_size)
        c.setFillColorRGB(0.2, 0.2, 0.2)
        y_offset = 30 if position == "bottom" else height - 40
        c.drawCentredString(width / 2, y_offset, text)
        c.restoreState()

    def _handle_pdf_to_jpg(self):
        form = self._parse_multipart()
        if form is None:
            return

        file_field = self._get_file_field(form, ("pdf",))
        if file_field is None:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "PDF file is required"})
            return

        dpi_str = form.getfirst("dpi")
        try:
            dpi = int(dpi_str) if dpi_str else 150
        except ValueError:
            dpi = 150

        input_path = UPLOAD_DIR / f"{uuid4().hex}_render_source.pdf"
        try:
            self._save_upload(file_field, input_path)
        except OSError as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Unable to save PDF: {exc}"})
            input_path.unlink(missing_ok=True)
            return

        zip_path = UPLOAD_DIR / f"{uuid4().hex}_images.zip"
        try:
            doc = fitz.open(str(input_path))
            with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
                for page_index in range(doc.page_count):
                    page = doc.load_page(page_index)
                    pix = page.get_pixmap(dpi=dpi)
                    image_path = input_path.with_name(f"{input_path.stem}_page_{page_index + 1}.jpg")
                    pix.save(str(image_path))
                    archive.write(image_path, arcname=image_path.name)
                    image_path.unlink(missing_ok=True)
            doc.close()
        except Exception as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"Failed to render PDF: {exc}"})
            zip_path.unlink(missing_ok=True)
            input_path.unlink(missing_ok=True)
            return

        self._stream_file(zip_path, "pdf-pages.zip", "application/zip")
        zip_path.unlink(missing_ok=True)
        input_path.unlink(missing_ok=True)

    def _handle_pdf_upload(self):
        form = self._parse_multipart()
        if form is None:
            return

        file_field = self._get_file_field(form, ("pdf", "file"))
        if file_field is None:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "PDF file is required"})
            return

        session_id = uuid4().hex
        destination = PDF_SESSION_DIR / f"{session_id}.pdf"
        try:
            self._save_upload(file_field, destination)
        except OSError as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Failed to save PDF: {exc}"})
            destination.unlink(missing_ok=True)
            return

        self._send_json(
            HTTPStatus.OK,
            {
                "session_id": session_id,
                "preview_path": f"/api/pdf/preview/{session_id}",
            },
        )

    def _handle_pdf_preview(self, session_id: str):
        pdf_path = self._resolve_pdf_session(session_id)
        if not pdf_path:
            return
        self._stream_file(pdf_path, f"preview_{session_id}.pdf", "application/pdf", inline=True)

    def _handle_pdf_save(self):
        payload = self._read_json_body()
        if payload is None:
            return

        session_id = payload.get("session_id")
        pdf_path = self._resolve_pdf_session(session_id)
        if not pdf_path:
            return

        actions = payload.get("actions", [])
        if not isinstance(actions, list):
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Actions must be a list"})
            return

        output_format = (payload.get("output_format") or "pdf").lower()
        if output_format not in {"pdf", "zip", "file"}:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "output_format must be 'pdf' or 'zip'"})
            return
        save_as = payload.get("save_as") or "edited.pdf"
        save_as_name = Path(save_as).name or "edited.pdf"
        if not save_as_name.lower().endswith(".pdf"):
            save_as_name += ".pdf"

        rotations: Dict[int, int] = {}
        deletions = set()

        for action in actions:
            if not isinstance(action, dict):
                continue
            action_type = action.get("type")
            pages = action.get("pages", [])
            if not isinstance(pages, list):
                continue
            normalized_pages = []
            for page in pages:
                if isinstance(page, int) and page > 0:
                    normalized_pages.append(page)
            if not normalized_pages:
                continue

            if action_type == "rotate":
                degrees = action.get("degrees", 90)
                if not isinstance(degrees, int):
                    continue
                for page in normalized_pages:
                    rotations[page] = (rotations.get(page, 0) + degrees) % 360
            elif action_type == "delete":
                deletions.update(normalized_pages)

        try:
            reader = PdfReader(str(pdf_path))
        except Exception as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"Unable to read PDF: {exc}"})
            return

        writer = PdfWriter()
        added_pages = 0
        total_pages = len(reader.pages)
        for index in range(total_pages):
            page_number = index + 1
            if page_number in deletions:
                continue
            page = reader.pages[index]
            rotation = rotations.get(page_number, 0)
            if rotation % 360 != 0:
                try:
                    page.rotate(rotation)
                except AttributeError:
                    # Fallback for older PyPDF2
                    if rotation > 0 and hasattr(page, "rotate_clockwise"):
                        page.rotate_clockwise(rotation)
                    elif rotation < 0 and hasattr(page, "rotate_counter_clockwise"):
                        page.rotate_counter_clockwise(abs(rotation))
            writer.add_page(page)
            added_pages += 1

        if added_pages == 0:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "No pages left after applying actions"})
            return

        output_pdf = PDF_SESSION_DIR / f"{session_id}_edited.pdf"
        try:
            with open(output_pdf, "wb") as target:
                writer.write(target)
        except Exception as exc:
            self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Failed to write PDF: {exc}"})
            output_pdf.unlink(missing_ok=True)
            return

        download_path = output_pdf
        download_name = save_as_name
        mime_type = "application/pdf"

        if output_format in {"zip", "file"}:
            archive_name = Path(save_as_name).with_suffix(".zip").name
            archive_path = output_pdf.with_suffix(".zip")
            try:
                with zipfile.ZipFile(archive_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
                    archive.write(output_pdf, arcname=save_as_name)
            except Exception as exc:
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": f"Failed to archive PDF: {exc}"})
                output_pdf.unlink(missing_ok=True)
                return
            download_path = archive_path
            download_name = archive_name
            mime_type = "application/zip"

        self._stream_file(download_path, download_name, mime_type)

        download_path.unlink(missing_ok=True)
        if download_path != output_pdf:
            output_pdf.unlink(missing_ok=True)
        pdf_path.unlink(missing_ok=True)


def run():
    if not COMPRESSOR_BIN.exists():
        raise SystemExit(f"Compressor binary not found at {COMPRESSOR_BIN}. Build it by running `make` in backend/src.")

    removed = cleanup_uploads()
    if removed:
        print(f"[cleanup] Removed {removed} stale upload(s) before start.")

    with HTTPServer((HOST, PORT), CompressHandler) as server:
        print(f"Server listening at http://{HOST}:{PORT}")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nShutting down.")


if __name__ == "__main__":
    run()
