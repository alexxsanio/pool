import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Research Desk",
  description: "Research a topic with adjustable search breadth and summary depth.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
