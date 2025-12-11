import SectionLayout from "../../components/layout/SectionLayout";
import OrganizeSection from "../../components/sections/OrganizeSection";

const linkClass =
  " border border-[#F5E7C6] px-5 py-2 text-sm font-semibold text-[#222222] transition hover:border-[#FF6D1F] hover:text-[#FF6D1F]";

export default function OrganizePage() {
  return (
    <SectionLayout
      badge="Organize"
      title="Merge, split, and extract PDFs"
      description="Batch arrange decks by dragging multiple PDFs, define split ranges, or pull a handful of pages into new documents."
      actions={
        <>
          <a className={linkClass} href="/view-edit">
            Apply watermarks
          </a>
          <a className={linkClass} href="/editor">
            Open editor workspace
          </a>
        </>
      }
    >
      <OrganizeSection />
    </SectionLayout>
  );
}
