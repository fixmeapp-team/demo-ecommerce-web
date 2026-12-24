import { useState } from "react";
import { joinClasses } from "./join-classes";
import { ShopIcon } from "./ShopIcon";

type ProductImageProps = { imageUrl: string | null; productName: string; className?: string };

/** A square picture. Without one, or when it does not load, a drawing takes its place. */
export function ProductImage({ imageUrl, productName, className }: ProductImageProps) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const boxClasses = joinClasses(
    "aspect-square w-full rounded-control bg-brand-soft object-cover",
    className,
  );
  if (imageUrl === null || imageUrl === brokenUrl) {
    return (
      <div aria-label={productName} className={joinClasses(boxClasses, "grid place-items-center")} role="img">
        <ShopIcon className="size-1/4 text-brand" iconName="bag" />
      </div>
    );
  }
  return (
    <img
      alt={productName}
      className={boxClasses}
      loading="lazy"
      src={imageUrl}
      onError={() => setBrokenUrl(imageUrl)}
    />
  );
}
