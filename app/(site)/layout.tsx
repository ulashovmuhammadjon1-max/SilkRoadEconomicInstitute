import { ViewTransition } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";

/** Layout for the SREI institute pages (header, page transitions, footer). */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <ViewTransition>
        <main id="main" className="flex-1">
          {children}
        </main>
      </ViewTransition>
      <Footer />
    </>
  );
}
