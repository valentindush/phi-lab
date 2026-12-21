import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { SiteHeader } from "@/components/lab/site-header";
import "katex/dist/katex.min.css";
import "./globals.css";

// Drawn to keep look-alike characters apart, which matters on a page full of numbers.
const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: { default: "phi-lab", template: "%s | phi-lab" },
  description:
    "A virtual science lab for physics and chemistry. Set up an experiment, change the numbers, and see the working behind what happens.",
};

export const viewport: Viewport = {
  themeColor: "#fbfcf7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${atkinson.variable} antialiased`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="flex min-h-svh flex-col font-sans">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <SiteHeader />
          <main className="flex flex-1 flex-col">{children}</main>
        </ThemeProvider>
      </body>
    </html>
  );
}
