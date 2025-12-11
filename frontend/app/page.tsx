import { Archive, Droplet, Images, Layers, Sparkles } from "lucide-react";
import HeroShowcase from "../components/layout/HeroShowcase";

const FEATURE_LINKS = [
  {
    title: "Compression studio",
    description: "Zip any files, optimize PDFs, or bundle entire folders with drag-and-drop.",
    href: "/compress",
    icon: Archive,
  },
  {
    title: "Converters",
    description: "Flip between image sets and PDFs or render JPG exports in one click.",
    href: "/convert",
    icon: Images,
  },
  {
    title: "Organize pages",
    description: "Merge decks, split chapters, and extract just the pages you need.",
    href: "/organize",
    icon: Layers,
  },
  {
    title: "View & annotate",
    description: "Apply watermarks or page numbers with brand-ready presets.",
    href: "/view-edit",
    icon: Droplet,
  },
  {
    title: "Editor workspace",
    description: "Preview PDFs, rotate/delete pages, and export as PDF or ZIP.",
    href: "/editor",
    icon: Sparkles,
  },
];

export default function Page() {
  return (
    <div className="space-y-10">
      <HeroShowcase />
      <section className="grid gap-6 md:grid-cols-2">
        {FEATURE_LINKS.map(({ title, description, href, icon: Icon }) => (
          <a
            key={href}
            href={href}
            className="flex flex-col gap-3  border border-[#F5E7C6] bg-[#FAF3E1] p-6 shadow-lg transition hover:-translate-y-0.5 hover:border-[#FF6D1F] hover:shadow-xl"
          >
            <Icon className="h-6 w-6 text-[#FF6D1F]" />
            <div>
              <h2 className="text-xl font-semibold text-[#222222]">{title}</h2>
              <p className="text-sm text-[#222222]/70">{description}</p>
            </div>
            <span className="text-sm font-semibold text-[#FF6D1F]">Open workspace →</span>
          </a>
        ))}
      </section>
    </div>
  );
}
