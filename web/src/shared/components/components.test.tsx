import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { ActionButton } from "./ActionButton";
import { ConfirmDialog } from "./ConfirmDialog";
import { TextField } from "./FormField";
import { ProductImage } from "./ProductImage";
import { QuantityField } from "./QuantityField";

describe("ActionButton", () => {
  it("does nothing while it is busy, not even submit its form", async () => {
    const [handleClick, handleSubmit] = [vi.fn(), vi.fn((submitEvent) => submitEvent.preventDefault())];
    render(
      <form onSubmit={handleSubmit}>
        <ActionButton isBusy type="submit" onClick={handleClick}>
          Save
        </ActionButton>
      </form>,
    );
    await userEvent.dblClick(screen.getByRole("button"));
    expect(handleClick).not.toHaveBeenCalled();
    expect(handleSubmit).not.toHaveBeenCalled();
  });
});

describe("TextField", () => {
  it("is read out with its hint and its error", () => {
    render(<TextField error="Too short" hint="At least 8 characters" label="Password" />);
    const passwordInput = screen.getByLabelText("Password");
    expect(passwordInput).toBeInvalid();
    expect(passwordInput).toHaveAccessibleDescription("At least 8 characters Too short");
  });
});

describe("QuantityField", () => {
  function renderQuantity(firstQuantity: number) {
    const handleChange = vi.fn();
    const QuantityHolder = () => {
      const [heldQuantity, setHeldQuantity] = useState(firstQuantity);
      const changeQuantity = (newQuantity: number) => {
        handleChange(newQuantity);
        setHeldQuantity(newQuantity);
      };
      return <QuantityField label="Quantity" quantity={heldQuantity} onQuantityChange={changeQuantity} />;
    };
    render(<QuantityHolder />);
    return handleChange;
  }

  it.each([
    ["1", 1],
    ["99", 99],
  ])("takes %s", async (typedText, expectedQuantity) => {
    const handleChange = renderQuantity(5);
    await userEvent.clear(screen.getByRole("textbox"));
    await userEvent.type(screen.getByRole("textbox"), `${typedText}{Enter}`);
    expect(handleChange).toHaveBeenCalledExactlyOnceWith(expectedQuantity);
  });

  it.each(["0", "100", "-1", "1.5", "abc", " "])("undoes %j", async (typedText) => {
    const handleChange = renderQuantity(5);
    await userEvent.clear(screen.getByRole("textbox"));
    await userEvent.type(screen.getByRole("textbox"), typedText);
    await userEvent.tab();
    expect(handleChange).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox")).toHaveValue("5");
  });

  it("stops at the limits", async () => {
    renderQuantity(98);
    await userEvent.click(screen.getByRole("button", { name: "One more" }));
    expect(screen.getByRole("button", { name: "One more" })).toBeDisabled();
    expect(screen.getByRole("textbox")).toHaveValue("99");
  });
});

describe("ConfirmDialog", () => {
  function renderDialog(isBusy = false) {
    const [handleConfirm, handleClose] = [vi.fn(), vi.fn()];
    render(
      <ConfirmDialog
        confirmLabel="Delete"
        isBusy={isBusy}
        title="Sure?"
        onClose={handleClose}
        onConfirm={handleConfirm}
      >
        Gone for good.
      </ConfirmDialog>,
    );
    return { handleConfirm, handleClose };
  }

  it("confirms, or closes with its button and with Escape", async () => {
    const { handleConfirm, handleClose } = renderDialog();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(handleConfirm).toHaveBeenCalledTimes(1);
    expect(handleClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Go back" }));
    fireEvent(screen.getByRole("dialog", { name: "Sure?" }), new Event("cancel", { cancelable: true }));
    expect(handleClose).toHaveBeenCalledTimes(2);
  });

  it("stays open and does nothing twice while it is busy", async () => {
    const { handleConfirm, handleClose } = renderDialog(true);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(handleConfirm).not.toHaveBeenCalled();
    expect(handleClose).not.toHaveBeenCalled();
  });
});

describe("ProductImage", () => {
  it("shows a drawing with the product's name when the picture is missing or broken", () => {
    const { rerender } = render(<ProductImage imageUrl="https://img.test/a.png" productName="Speaker" />);
    expect(screen.getByRole("img", { name: "Speaker" })).toHaveAttribute("src", "https://img.test/a.png");
    fireEvent.error(screen.getByRole("img"));
    expect(screen.getByRole("img", { name: "Speaker" })).not.toHaveAttribute("src");
    rerender(<ProductImage imageUrl="https://img.test/b.png" productName="Speaker" />);
    expect(screen.getByRole("img")).toHaveAttribute("src", "https://img.test/b.png");
    rerender(<ProductImage imageUrl={null} productName="Speaker" />);
    expect(screen.getByRole("img", { name: "Speaker" })).not.toHaveAttribute("src");
  });
});
