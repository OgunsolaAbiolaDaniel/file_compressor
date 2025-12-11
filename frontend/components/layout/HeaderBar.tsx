import { ShieldCheck } from "lucide-react";

const NAV_ITEMS = [
  { label: "Home", href: "/" },
  { label: "Compress", href: "/compress" },
  { label: "Convert", href: "/convert" },
  { label: "Organize", href: "/organize" },
  { label: "View & Edit", href: "/view-edit" },
  { label: "Editor", href: "/editor" },
];

export default function HeaderBar() {
  return (
    <header className=" bg-[rgba(250,243,225,0.95)] p-6 shadow-lg ring-1 ring-[#F5E7C6] backdrop-blur">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <a href="/" className="flex items-center gap-3 text-lg font-semibold text-[#222222]">
          <span className="flex h-10 w-10 items-center justify-center  bg-gradient-to-br from-[#FF6D1F] to-[#F5E7C6] text-white">
            P
          </span>
          PDF Studio
        </a>
        <nav className="flex flex-wrap gap-4 text-sm font-semibold text-[#222222]/70">
          {NAV_ITEMS.map((item) => (
            <a key={item.href} className="transition hover:text-[#222222]" href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>
        <span className="inline-flex items-center gap-2  border border-[#F5E7C6] px-4 py-1 text-xs font-semibold text-[#FF6D1F]">
          <ShieldCheck className="h-4 w-4" />
          100% Local
        </span>
      </div>
    </header>
  );
}
