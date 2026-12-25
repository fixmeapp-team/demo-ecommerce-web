import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { useLanguage } from "@/shared/language/use-language";
import { makeMarketAddress } from "@/shared/market/market-address";
import { useOtherCarts } from "./other-carts";

/** Each market has its own cart. Whoever switched would otherwise think that the products are lost. */
export function OtherCartHint() {
  const { texts } = useLanguage();
  const otherCarts = useOtherCarts();
  return otherCarts.map(({ market, itemCount }) => (
    <NoticeMessage key={market.code} className="mb-4">
      {texts.cart.otherCart(itemCount, market.name)}{" "}
      <a className="underline underline-offset-4" href={makeMarketAddress(market, "/cart")}>
        {texts.cart.openOtherCart}
      </a>
    </NoticeMessage>
  ));
}
