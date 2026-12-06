import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import { Providers } from "@/components/providers";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const serif = Instrument_Serif({ variable: "--font-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: "Overlap: cold emails, warmed by what you share",
  description:
    "Find the Indian startup founders you have the most in common with, and send each one a short, true, personal email. Every line is backed by a fact.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} ${serif.variable} h-full antialiased`}>
      <head>
        {/* apply saved theme before paint */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var s=JSON.parse(localStorage.getItem("overlap:v1")||"{}");if(s.theme==="dark")document.documentElement.classList.add("dark")}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col relative">
        <div className="relative z-10 flex flex-col min-h-full flex-1">
          <Providers>{children}</Providers>
        </div>
        <Toaster position="bottom-center" toastOptions={{ style: { background: "var(--card)", color: "var(--ink)", border: "1px solid var(--line)" } }} />
      </body>
    </html>
  );
}
