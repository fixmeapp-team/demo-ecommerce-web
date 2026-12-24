import { Link } from "react-router";
import { ShopIcon } from "@/shared/components/ShopIcon";
import { useLanguage } from "@/shared/language/use-language";
import { useCartCount } from "./use-cart";

/** In the header, with the number of units in the cart. */
export function CartLink() {
  const { texts } = useLanguage();
  const itemCount = useCartCount();
  return (
    <Link
      aria-label={texts.cart.linkLabel(itemCount)}
      className="relative grid size-11 place-items-center rounded-control hover:bg-brand-soft"
      to="/cart"
    >
      <ShopIcon iconName="bag" />
      {itemCount > 0 && (
        <span className="absolute top-0 right-0 min-w-5 rounded-full bg-brand px-1 text-center text-xs leading-5 font-bold text-white">
          {itemCount}
        </span>
      )}
    </Link>
  );
}
