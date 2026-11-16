import type { CSSProperties, ImgHTMLAttributes } from "react";

type ImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "width" | "height"> & {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  fill?: boolean;
  priority?: boolean;
  unoptimized?: boolean;
  quality?: number;
};

// Hosts whose images the browser may load itself; any other is fetched by the site service (/api/image), so pages make no third-party requests.
const DIRECT = new Set(["cdn.playsunrise.net"]);

export function imageSrc(src: string): string {
  if (!/^https?:\/\//.test(src)) return src;
  try {
    return DIRECT.has(new URL(src).host) ? src : `/api/image?url=${encodeURIComponent(src)}`;
  } catch {
    return src;
  }
}

const FILL: CSSProperties = { position: "absolute", height: "100%", width: "100%", inset: 0 };

// The markup next/image wrote, without its resizing service: same box, lazy unless it is the page's priority image.
export default function Image({ src, alt, width, height, fill, priority, unoptimized: _unoptimized, quality: _quality, style, loading, ...rest }: ImageProps) {
  return (
    <img
      alt={alt}
      loading={loading ?? (priority ? "eager" : "lazy")}
      fetchPriority={priority ? "high" : undefined}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      decoding="async"
      style={{ ...(fill ? FILL : {}), color: "transparent", ...style }}
      src={imageSrc(src)}
      {...rest}
    />
  );
}
