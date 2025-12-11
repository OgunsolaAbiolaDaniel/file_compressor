import SectionLayout from "../../components/layout/SectionLayout";
import EditorWorkspace from "../../components/sections/EditorWorkspace";

const linkClass =
  " border border-[#F5E7C6] px-5 py-2 text-sm font-semibold text-[#222222] transition hover:border-[#FF6D1F] hover:text-[#FF6D1F]";

export default function EditorPage() {
  return (
    <SectionLayout
      badge="Editor"
      title="Advanced preview & inline edits"
      description="Upload a PDF, preview it instantly, queue rotations or deletions, then export your polished file as PDF or ZIP."
      actions={
        <>
          <a className={linkClass} href="/view-edit">
            Back to watermarks
          </a>
          <a className={linkClass} href="/organize">
            Need merging tools?
          </a>
        </>
      }
    >
      <EditorWorkspace />
    </SectionLayout>
  );
}
