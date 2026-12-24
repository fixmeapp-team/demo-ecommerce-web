import { useState } from "react";
import { joinClasses } from "./join-classes";
import { ShopIcon } from "./ShopIcon";

type ProductImageProps = {
  imageUrl: string | null; /** Empty when the name is written next to the picture. */
  productName: string;
  className?: string;
};

/** A square picture. Without one, or when it does not load, a drawing takes its place. */
export function ProductImage({ imageUrl, productName, className }: ProductImageProps) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const boxClasses = joinClasses(
    "aspect-square w-full rounded-control bg-brand-soft object-cover",
    className,
  );
  if (imageUrl === null || imageUrl === brokenUrl) {
    const nameProps =
      productName === "" ? { "aria-hidden": true } : { "aria-label": productName, role: "img" };
    return (
      <div {...nameProps} className={joinClasses(boxClasses, "grid place-items-center")}>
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
