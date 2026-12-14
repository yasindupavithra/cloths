import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "FitOn.lk — Sri Lanka's AI Virtual Try-On Unisex Fashion Marketplace",
  description:
    "Shop Sri Lankan unisex clothing brands with exact body measurement fit matching and Hybrid Live Camera AR + AI Virtual Try-On.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#141413]">
        <AppProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <footer className="border-t border-[#E7E4DC] bg-white mt-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#66635E]">
              <div>
                <span className="font-editorial text-lg font-semibold text-[#141413]">FitOn.lk</span>
                <span className="ml-2">· Sri Lanka&apos;s Multi-Vendor AI Fashion Marketplace</span>
              </div>
              <div className="flex items-center gap-6">
                <span>Unisex Local Brands</span>
                <span>·</span>
                <span>Exact Measurement Fit</span>
                <span>·</span>
                <span>Islandwide Delivery (LKR)</span>
              </div>
            </div>
          </footer>
        </AppProvider>
      </body>
    </html>
  );
}
