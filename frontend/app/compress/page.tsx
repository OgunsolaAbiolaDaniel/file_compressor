import SectionLayout from "../../components/layout/SectionLayout";
import CompressSection from "../../components/sections/CompressSection";

const linkClass =
  " border border-[#F5E7C6] px-5 py-2 text-sm font-semibold text-[#222222] transition hover:border-[#FF6D1F] hover:text-[#FF6D1F]";

export default function CompressPage() {
  return (
    <SectionLayout
      badge="Compress"
      title="High-ratio compression workflows"
      description="Stream your files through the native C deflater for ZIPs, PDF optimization, and multi-file bundles without leaving your machine."
      actions={
        <>
          <a className={linkClass} href="/convert">
            Go to converters
          </a>
          <a className={linkClass} href="/editor">
            Open editor workspace
          </a>
        </>
      }
    >
      <CompressSection />
    </SectionLayout>
  );
}
