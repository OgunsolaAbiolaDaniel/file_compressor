import SectionLayout from "../../components/layout/SectionLayout";
import ConvertSection from "../../components/sections/ConvertSection";

const linkClass =
  " border border-[#F5E7C6] px-5 py-2 text-sm font-semibold text-[#222222] transition hover:border-[#FF6D1F] hover:text-[#FF6D1F]";

export default function ConvertPage() {
  return (
    <SectionLayout
      badge="Convert"
      title="Image and PDF conversions"
      description="Resize large photo sets, export gallery-ready PDFs, or turn PDF decks into JPG archives optimized for client reviews."
      actions={
        <>
          <a className={linkClass} href="/compress">
            Try compression
          </a>
          <a className={linkClass} href="/organize">
            Manage page order
          </a>
        </>
      }
    >
      <ConvertSection />
    </SectionLayout>
  );
}
