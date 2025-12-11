import type { ReactNode } from "react";

interface SectionLayoutProps {
  badge: string;
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
}

export default function SectionLayout({ badge, title, description, actions, children }: SectionLayoutProps) {
  return (
    <div className="space-y-8">
      <div className=" bg-transparent p-8 shadow-lg ring-1 ring-[#F5E7C6]">
        <p className="text-xs font-semibold uppercase tracking-[0.4em] text-[#FF6D1F]">{badge}</p>
        <h1 className="mt-3 text-3xl font-semibold text-[#222222]">{title}</h1>
        <p className="mt-2 max-w-3xl text-base text-[#222222]/80">{description}</p>
        {actions && <div className="mt-4 flex flex-wrap gap-3 text-[#222222]">{actions}</div>}
      </div>
      {children}
    </div>
  );
}
