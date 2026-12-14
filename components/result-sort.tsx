"use client";
import { useRouter } from "next/navigation";
export function ResultSort({ query }: { query: Record<string, string> }) {
  const router = useRouter();
  return <label className="result-sort"><span>Sort by</span>
    <select aria-label="Sort by" value={query.sort ?? "latest"} onChange={event => {
      const next = new URLSearchParams(query);
      next.delete("page");
      if (event.target.value === "latest") next.delete("sort");
      else next.set("sort", event.target.value);
      router.push(next.size ? "/explore?" + next : "/explore", { scroll: false });
    }}>
      <option value="latest">Newest first</option>
      <option value="priceAsc">Price: low to high</option>
      <option value="priceDesc">Price: high to low</option>
      <option value="areaAsc">Area: small to large</option>
      <option value="areaDesc">Area: large to small</option>
    </select>
  </label>;
}
