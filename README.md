## Run This Project Locally
@author Abiola Ogunsola


This project was built with the aid of chatgpt using agentic ai concept i guess
the aim of this project is to avoid unnecessary payment of cash to perform some operations on pdfs.. some features 
trust me out of frustration of not getting a free online tool i decided to use my subscription of gpt 5(main agent) and claude 4.5 sonnet and lovable for (styling) ..
this is free to use just give me a like on my profile if this turns out to be helpful ...


this can be cloned and run locally and enjoyed .. 



This repo contains two pieces you run on your own machine:

| Layer       | Location                            | Requirements                          |
|-------------|-------------------------------------|---------------------------------------|
| Backend API | `backend/compressor` + C binary     | Python 3.9+, `pip`, make, gcc/clang   |
| Frontend UI | `frontend` (Next.js + Tailwind)     | Node.js 18+ with npm                  |

Follow these steps after cloning the repository.

---

### 1. Build the compressor binary

```bash
cd backend/src
make
```

This creates `backend/compressor/bin/file_compressor`. Keep it in place; the Python server calls it for ZIP compression.

---

### 2. Start the backend server

```bash
cd ../compressor
python3 -m venv .venv
source .venv/bin/activate           # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python server.py
```

- The server listens on `http://127.0.0.1:8000`.
- APIs exposed include `/api/compress`, `/api/pdf/compress`, `/api/images-to-pdf`, `/api/pdf/to-jpg`, `/api/pdf/merge`, `/api/pdf/split`, `/api/pdf/extract`, `/api/pdf/watermark`, `/api/pdf/page-numbers`, `/api/pdf/upload`, `/api/pdf/preview/<session_id>`, and `/api/pdf/save`.
- Keep this terminal running while you use the app.

---

### 3. Run the frontend

Open a new terminal (backend still running) and do:

```bash
cd frontend
npm install
npm run dev
```

Visit `http://127.0.0.1:3000` in your browser. All sections (Compress, Convert, Organize, View & Edit, Editor Workspace) call the backend you just started.

---

### 4. Optional environment overrides

If your backend runs on another host/port, create `frontend/.env.local`:

```
NEXT_PUBLIC_BACKEND_BASE=http://192.168.1.50:9000
NEXT_PUBLIC_COMPRESSOR_API=$NEXT_PUBLIC_BACKEND_BASE/api/compress
NEXT_PUBLIC_IMAGES_TO_PDF_API=$NEXT_PUBLIC_BACKEND_BASE/api/images-to-pdf
NEXT_PUBLIC_PDF_UPLOAD_API=$NEXT_PUBLIC_BACKEND_BASE/api/pdf/upload
NEXT_PUBLIC_PDF_SAVE_API=$NEXT_PUBLIC_BACKEND_BASE/api/pdf/save
NEXT_PUBLIC_PDF_PREVIEW_BASE=$NEXT_PUBLIC_BACKEND_BASE
```

Restart `npm run dev` after editing environment variables.

---

### 5. Common issues

- **`python: command not found`** – Use `python3` instead.
- **`Compressor binary not found`** – Re-run `make` inside `backend/src`.
- **`ModuleNotFoundError`** – Reactivate the virtual environment and run `pip install -r requirements.txt`.
- **Frontend requests fail** – Confirm the backend terminal shows “Server listening at http://127.0.0.1:8000” and that both processes are still running.

Once both servers are up, you can drag/drop files into the UI, perform conversions, and download the results entirely offline.
