import Link from "next/link";
import { Comparison } from "@/components/compare";

export const metadata = { title: "Compare properties", robots: { index: false } };

export default function ComparePage() {
  return <div className="container page compare-page">
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / <Link href="/explore">Explore</Link> / Compare</nav>
    <h1>Compare properties</h1>
    <p className="page-intro">Review the price, space and amenities of up to three listings side by side.</p>
    <Comparison />
  </div>;
}
