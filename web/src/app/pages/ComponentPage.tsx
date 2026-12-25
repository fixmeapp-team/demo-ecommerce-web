import { useState } from "react";
import { ActionButton, ButtonLink } from "@/shared/components/ActionButton";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { DataTable } from "@/shared/components/DataTable";
import { CheckboxField, SelectField, TextAreaField, TextField } from "@/shared/components/FormField";
import { MoneyText } from "@/shared/components/MoneyText";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { EmptyState, LoadingState, ProblemState } from "@/shared/components/PageState";
import { ProductImage } from "@/shared/components/ProductImage";
import { QuantityField } from "@/shared/components/QuantityField";
import { StatusBadge } from "@/shared/components/StatusBadge";
import { showToast } from "@/shared/components/toast-store";

const LONG_NAME = "Averylongproductnamewithoutspaces".repeat(8).slice(0, 255);

/** Every shared component in its states. For developers: only in development, in English only. */
export function ComponentPage() {
  const [sampleQuantity, setSampleQuantity] = useState(1);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  return (
    <div className="flex flex-col gap-10 [&_section]:flex [&_section]:flex-col [&_section]:gap-4">
      <PageHeading title="Components">
        <ActionButton look="secondary">Page action</ActionButton>
      </PageHeading>

      <section>
        <h2 className="text-xl font-semibold">Buttons</h2>
        <div className="flex flex-wrap gap-3">
          <ActionButton>Primary</ActionButton>
          <ActionButton look="secondary">Secondary</ActionButton>
          <ActionButton look="danger">Danger</ActionButton>
          <ActionButton look="plain">Plain</ActionButton>
          <ActionButton isBusy>Busy</ActionButton>
          <ActionButton disabled>Disabled</ActionButton>
          <ButtonLink to="/">Link</ButtonLink>
          <ActionButton look="secondary" onClick={() => showToast("Saved")}>
            Show a message
          </ActionButton>
          <ActionButton look="danger" onClick={() => setIsDialogOpen(true)}>
            Open the dialog
          </ActionButton>
        </div>
        {isDialogOpen && (
          <ConfirmDialog
            confirmLabel="Delete"
            isDangerous
            title="Delete this product?"
            onClose={() => setIsDialogOpen(false)}
            onConfirm={() => setIsDialogOpen(false)}
          >
            It disappears from the shop.
          </ConfirmDialog>
        )}
      </section>

      <section className="max-w-md">
        <h2 className="text-xl font-semibold">Fields</h2>
        <TextField hint="We never show it" label="Email" />
        <TextField isOptional label="Middle name" />
        <TextField defaultValue="abc" error="Not a phone number" label="Phone" />
        <SelectField label="Sort by">
          <option>Newest</option>
          <option>Price</option>
        </SelectField>
        <TextAreaField label="Note" />
        <CheckboxField hint="Shown in the shop" label="Active" />
        <QuantityField
          label="Quantity of Speaker"
          quantity={sampleQuantity}
          onQuantityChange={setSampleQuantity}
        />
      </section>

      <section>
        <h2 className="text-xl font-semibold">Messages</h2>
        <NoticeMessage>Information</NoticeMessage>
        <NoticeMessage tone="warning">Only 2 left</NoticeMessage>
        <NoticeMessage tone="danger">The payment was declined</NoticeMessage>
        <div className="flex flex-wrap gap-2">
          <StatusBadge tone="brand">Delivered</StatusBadge>
          <StatusBadge tone="neutral">Hidden</StatusBadge>
          <StatusBadge tone="warning">Waiting for payment</StatusBadge>
          <StatusBadge tone="danger">Canceled</StatusBadge>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Page states</h2>
        <LoadingState />
        <EmptyState title="No products found">
          <ActionButton look="secondary">Clear the filters</ActionButton>
        </EmptyState>
        <ProblemState problem={new Error("Sample")} onRetry={() => {}} />
      </section>

      <section>
        <h2 className="text-xl font-semibold">Table, money and pictures</h2>
        <DataTable caption="Products" columnTitles={["Picture", "Name", "Price"]}>
          <tr>
            <td>
              <ProductImage className="max-w-16" imageUrl={null} productName="Speaker" />
            </td>
            <td className="min-w-48 wrap-anywhere">{LONG_NAME}</td>
            <td>
              <MoneyText currencyCode="VND" exactAmount={1_000_000_000_000} />
            </td>
          </tr>
        </DataTable>
      </section>
    </div>
  );
}
