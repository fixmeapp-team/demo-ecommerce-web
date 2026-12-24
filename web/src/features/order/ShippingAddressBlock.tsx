import type { Order } from "@/shared/api/contract-models";
import { DEFAULT_COUNTRY, formatPhoneNumber } from "@/shared/form/phone-number";
import { formatCountry } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";

type ShippingAddressBlockProps = { shippingAddress: Order["shipping_address"]; orderNote: string | null };

export function ShippingAddressBlock({ shippingAddress, orderNote }: ShippingAddressBlockProps) {
  const { texts, languageCode } = useLanguage();
  const addressLines = [
    shippingAddress.recipient_name,
    formatPhoneNumber(shippingAddress.phone),
    shippingAddress.address_line_1,
    shippingAddress.address_line_2,
    [shippingAddress.city, shippingAddress.region, shippingAddress.postal_code].filter(Boolean).join(", "),
    shippingAddress.country_code === DEFAULT_COUNTRY
      ? null
      : formatCountry(shippingAddress.country_code, languageCode),
  ].filter(Boolean);
  return (
    <section className="rounded-panel border border-line bg-surface p-4 wrap-anywhere sm:p-6">
      <h2 className="mb-2 text-xl font-semibold">{texts.checkout.addressTitle}</h2>
      <address className="not-italic">
        {addressLines.map((addressLine, lineIndex) => (
          <div key={lineIndex}>{addressLine}</div>
        ))}
      </address>
      {orderNote && (
        <p className="mt-3 whitespace-pre-line text-ink-soft">
          {texts.checkout.orderNote}: {orderNote}
        </p>
      )}
    </section>
  );
}
