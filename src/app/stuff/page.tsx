import type { Metadata } from "next";
import StuffPage from "./StuffPage";

export const metadata: Metadata = {
  title: "jaredschulz / stuff",
  description: "Jared Schulz's place for random stuff",
};

export default function Page() {
  return <StuffPage />;
}
