import "./globals.css";
import type { Metadata } from "next";
import HeaderBar from "../components/layout/HeaderBar";

export const metadata: Metadata = {
  title: "PDF Studio",
  description: "Offline PDF compression, conversion, and editing toolkit.",
};

interface LayoutProps {
  children: React.ReactNode;
}

export default function RootLayout({ children }: LayoutProps) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gradient-to-b from-[#FAF3E1] via-white to-[#F5E7C6] text-[#222222]">
        <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-10 md:py-12">
          <HeaderBar />

          <main className="space-y-10">{children}</main>

          <footer className=" bg-[rgba(245,231,198,0.9)] p-6 text-sm text-[#222222]/80 shadow-lg ring-1 ring-[#F5E7C6]">
            <p>Professional PDF toolkit with complete offline functionality. Roadmap: Office document conversions, digital signatures, OCR extraction, and advanced batch workflows.</p>
            <p className="mt-3 text-[#FF6D1F]">
              Crafted by <span className="font-semibold">Alioth</span> —{" "}
              <a className="underline hover:text-[#222222]" href="https://github.com/OgunsolaAbiolaDaniel" target="_blank" rel="noreferrer">
                @OgunsolaAbiolaDaniel
              </a>
            </p>
          </footer>
        </div>
      </body>
    </html>
  );
}
