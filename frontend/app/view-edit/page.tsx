import SectionLayout from "../../components/layout/SectionLayout";
import ViewEditSection from "../../components/sections/ViewEditSection";

const linkClass =
  " border border-[#F5E7C6] px-5 py-2 text-sm font-semibold text-[#222222] transition hover:border-[#FF6D1F] hover:text-[#FF6D1F]";

export default function ViewEditPage() {
  return (
    <SectionLayout
      badge="View & Edit"
      title="Page labeling and watermarking"
      description="Add professional watermarks or precise numbering layouts before handing off PDFs to clients."
      actions={
        <>
          <a className={linkClass} href="/editor">
            Launch editor workspace
          </a>
          <a className={linkClass} href="/compress">
            Back to compression
          </a>
        </>
      }
    >
      <ViewEditSection />
    </SectionLayout>
  );
}
