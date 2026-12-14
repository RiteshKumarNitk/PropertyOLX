import Image from "next/image";

const optimizable = (src: string) => /^\/(photos|api\/v1\/media)\/[^?]+$/.test(src) || /^https:\/\/res\.cloudinary\.com\//.test(src);

/** Listing photograph: optimized and responsive when the source is known, plain lazy image otherwise. */
export function Photo({ src, alt, sizes, priority = false, className }: { src: string; alt: string; sizes: string; priority?: boolean; className?: string }) {
  if (optimizable(src)) return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={className} style={{ objectFit: "cover" }} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} className={className} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />;
}
