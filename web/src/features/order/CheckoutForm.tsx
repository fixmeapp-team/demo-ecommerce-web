import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import type { CartLine } from "@/features/cart/use-cart";
import { ApiProblem } from "@/shared/api/api-problem";
import type { Order, User } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { TextAreaField, TextField } from "@/shared/components/FormField";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { showToast } from "@/shared/components/toast-store";
import { makeTextRules } from "@/shared/form/form-rules";
import { readPhoneNumber } from "@/shared/form/phone-number";
import { PhoneFields } from "@/shared/form/PhoneFields";
import { showFormProblem } from "@/shared/form/show-form-problem";
import { useLanguage } from "@/shared/language/use-language";
import {
  CHECKOUT_FIELDS,
  makeCheckoutValues,
  makeOrderBody,
  MAX_LENGTH_MAP,
  saveCheckoutDraft,
  type CheckoutValues,
} from "./checkout-form";
import { sendOrderAttempt, useReloadCart } from "./order-api";
import {
  describeCartLines,
  forgetOrderAttempt,
  isOutcomeUnknown,
  prepareOrderAttempt,
} from "./order-attempt";
import { OrderLines } from "./OrderLines";

type CheckoutFormProps = {
  currentUser: User;
  cartLines: CartLine[];
  totalPrice: number;
  currencyCode: string;
  onOrderPlaced: (placedOrder: Order) => void;
};

/** The messages about the cart: products out of stock or no longer sold, or an empty cart. */
function listCartMessages(thrownError: unknown): string[] {
  if (!(thrownError instanceof ApiProblem)) return [];
  return thrownError.fieldErrors
    .filter(({ field: fieldPath }) => fieldPath === "cart" || fieldPath.startsWith("cart."))
    .map(({ message: errorMessage }) => errorMessage);
}

export function CheckoutForm({
  currentUser,
  cartLines,
  totalPrice,
  currencyCode,
  onOrderPlaced,
}: CheckoutFormProps) {
  const { texts, languageCode } = useLanguage();
  const navigate = useNavigate();
  const reloadCart = useReloadCart();
  const { register, handleSubmit, setError, formState } = useForm<CheckoutValues>({
    defaultValues: makeCheckoutValues(currentUser, languageCode),
  });
  const addressErrors = formState.errors.shipping_address;

  const sendForm = handleSubmit(async (checkoutValues) => {
    saveCheckoutDraft({ userId: currentUser.id, checkoutValues });
    const orderAttempt = prepareOrderAttempt({
      userId: currentUser.id,
      orderBody: makeOrderBody(checkoutValues),
      cartText: describeCartLines(cartLines),
    });
    try {
      onOrderPlaced(await sendOrderAttempt(orderAttempt));
    } catch (thrownError) {
      if (!isOutcomeUnknown(thrownError)) forgetOrderAttempt();
      const cartMessages = listCartMessages(thrownError);
      if (cartMessages.length === 0) {
        showFormProblem(thrownError, { setError, fieldNames: CHECKOUT_FIELDS, texts });
        return;
      }
      showToast(cartMessages.join(" "), { isProblem: true });
      await reloadCart();
      await navigate("/cart");
    }
  });

  return (
    <form className="grid items-start gap-6 lg:grid-cols-[1fr_24rem]" noValidate onSubmit={sendForm}>
      <section className="flex flex-col gap-4 rounded-panel border border-line bg-surface p-4 sm:p-6">
        <h2 className="text-xl font-semibold">{texts.checkout.addressTitle}</h2>
        {formState.errors.root?.formProblem && (
          <NoticeMessage tone="danger">{formState.errors.root.formProblem.message}</NoticeMessage>
        )}
        <TextField
          autoComplete="name"
          error={addressErrors?.recipient_name?.message}
          label={texts.checkout.recipientName}
          {...register("shipping_address.recipient_name", makeTextRules(texts, MAX_LENGTH_MAP.recipientName))}
        />
        <PhoneFields
          countryInput={register("phone_country_code")}
          numberError={addressErrors?.phone?.message}
          numberInput={register("shipping_address.phone", {
            validate: (phoneText, { phone_country_code: countryCode }) =>
              readPhoneNumber(phoneText, countryCode) !== undefined || texts.form.wrongPhone,
          })}
        />
        <TextField
          autoComplete="address-line1"
          error={addressErrors?.address_line_1?.message}
          label={texts.checkout.streetLine}
          {...register("shipping_address.address_line_1", makeTextRules(texts, MAX_LENGTH_MAP.addressLine))}
        />
        <TextField
          autoComplete="address-line2"
          error={addressErrors?.address_line_2?.message}
          isOptional
          label={texts.checkout.districtLine}
          {...register(
            "shipping_address.address_line_2",
            makeTextRules(texts, MAX_LENGTH_MAP.addressLine, { isRequired: false }),
          )}
        />
        <TextField
          autoComplete="address-level1"
          error={addressErrors?.city?.message}
          label={texts.checkout.cityName}
          {...register("shipping_address.city", makeTextRules(texts, MAX_LENGTH_MAP.cityName))}
        />
        <TextAreaField
          error={formState.errors.note?.message}
          isOptional
          label={texts.checkout.orderNote}
          {...register("note", makeTextRules(texts, MAX_LENGTH_MAP.orderNote, { isRequired: false }))}
        />
      </section>
      <section className="flex flex-col gap-4 rounded-panel border border-line bg-surface p-4 sm:p-6">
        <h2 className="text-xl font-semibold">{texts.checkout.summaryTitle}</h2>
        <OrderLines
          currencyCode={currencyCode}
          orderLines={cartLines.map((cartLine) => ({
            lineId: cartLine.lineId,
            productName: cartLine.productName,
            quantity: cartLine.quantity,
            unitPrice: cartLine.unitPrice,
            lineTotal: cartLine.unitPrice * cartLine.quantity,
          }))}
          totalPrice={totalPrice}
        />
        <ActionButton isBusy={formState.isSubmitting} type="submit">
          {texts.checkout.placeOrder}
        </ActionButton>
        <p className="text-sm text-ink-soft">{texts.checkout.payNextText}</p>
      </section>
    </form>
  );
}
