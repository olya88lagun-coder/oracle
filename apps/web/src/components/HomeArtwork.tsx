import Image from "next/image";

// Pre-sized local artwork keeps the standalone server independent of an image optimizer.
const WIDTHS: Record<string, readonly number[]> = {
  "/hero.webp": [480, 800, 1440, 2400],
  "/portrait.webp": [640, 1672],
  ...Object.fromEntries(["compat", "lila", "matrix", "natal", "numerology", "tarot"].map((slug) => [`/practices/${slug}.webp`, [480, 800, 1200]])),
};

export function HomeArtwork({ src, sizes, className, eager = false }: {
  src: string;
  sizes: string;
  className?: string;
  eager?: boolean;
}) {
  const widths = WIDTHS[src];
  const image = <Image src={src} alt="" fill unoptimized sizes={sizes} className={className}
    loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} />;
  if (!widths) return image;
  const srcSet = widths.map((width, index) => `${index === widths.length - 1 ? src : src.replace(/\.webp$/, `-${width}.webp`)} ${width}w`).join(", ");
  return (
    <picture style={{ position: "absolute", inset: 0, display: "block", pointerEvents: "none" }}>
      <source type="image/webp" srcSet={srcSet} sizes={sizes} />
      {image}
    </picture>
  );
}
