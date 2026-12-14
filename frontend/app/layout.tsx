import type { Metadata } from "next";
import { AiBubble } from "@/components/ai/ai-bubble";
import { AiSessionProvider } from "@/components/ai/ai-session-context";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "CareerLens AI — AI Resume & Job Description Analyzer",
  description:
    "Candidate self-improvement platform for transparent skill coverage, resume evidence matching, gap analysis, and personalized learning roadmaps.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen antialiased font-sans">
        <AiSessionProvider>
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <main className="flex-1 min-w-0 pb-20 sm:pb-16">{children}</main>
            <Footer />
          </div>
          <AiBubble />
        </AiSessionProvider>
      </body>
    </html>
  );
}
