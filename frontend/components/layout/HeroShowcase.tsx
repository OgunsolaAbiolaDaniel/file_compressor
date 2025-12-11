const FEATURE_GROUPS = [
  { label: "Compress", items: ["Files → ZIP", "Compress PDF"] },
  { label: "Convert", items: ["Images → PDF", "PDF → JPG"] },
  { label: "Organize", items: ["Merge & Split", "Extract Pages"] },
  { label: "View & Edit", items: ["Watermark", "Page Numbers", "Rotate/Delete"] },
];

export default function HeroShowcase() {
  return (
    <section className="grid gap-6 md:grid-cols-[1.2fr,0.8fr]">
      <div className=" bg-transparent p-8 shadow-lg ring-1 ring-[#F5E7C6]">
        <p className="text-xs font-semibold uppercase tracking-[0.4em] text-[#FF6D1F]">Work offline</p>
        <h1 className="mt-4 text-3xl font-semibold leading-tight text-[#222222] md:text-4xl">
          Professional <span className="text-[#FF6D1F]">PDF tools</span> for every workflow
        </h1>
        <p className="mt-4 text-base text-slate-600">
          Complete offline toolkit for compressing, converting, organizing, and editing PDFs. Your documents stay secure on your
          machine—no cloud uploads required.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a
            className=" bg-[#FF6D1F] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#F5E7C6] transition hover:-translate-y-0.5 hover:bg-[#222222]"
            href="/compress"
          >
            Get Started
          </a>
          <a
            className=" border border-slate-200 px-6 py-3 text-sm font-semibold text-slate-700 transition hover:border-[#F5E7C6] hover:text-[#FF6D1F]"
            href="/editor"
          >
            Explore Editor
          </a>
        </div>
      </div>
      <div className=" bg-transparent p-8 shadow-lg ring-1 ring-[#FAF3E1]">
        <h3 className="text-lg font-semibold text-[#222222]">Complete toolkit</h3>
        <div className="mt-5 space-y-5">
          {FEATURE_GROUPS.map((group) => (
            <div key={group.label} className=" border border-slate-100 p-4 text-sm">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">{group.label}</div>
              <div className="mt-1 text-slate-700">{group.items.join(" • ")}</div>
            </div>
          ))}
        </div>
        <div className="mt-6  border border-dashed border-slate-200 p-4 text-xs text-slate-500">
          <strong className="block text-slate-700">Coming soon:</strong>
          Office conversions, digital signatures, OCR text extraction, and batch processing.
        </div>
      </div>
    </section>
  );
}
