import { createStoredText } from "./stored-text";

describe("createStoredText", () => {
  it("keeps, changes and removes the text, and tells listeners", () => {
    const sampleText = createStoredText("sample");
    const changeListener = vi.fn();
    const stopWatching = sampleText.watchText(changeListener);

    expect(sampleText.readText()).toBeNull();
    sampleText.writeText("one");
    expect(createStoredText("sample").readText()).toBe("one");
    sampleText.writeText(null);
    expect(sampleText.readText()).toBeNull();
    expect(changeListener).toHaveBeenCalledTimes(2);

    stopWatching();
    sampleText.writeText("two");
    expect(changeListener).toHaveBeenCalledTimes(2);
  });

  it("tells listeners about changes in other tabs, for its own key only", () => {
    const changeListener = vi.fn();
    const stopWatching = createStoredText("sample").watchText(changeListener);
    window.dispatchEvent(new StorageEvent("storage", { key: "demo-shop.sample" }));
    window.dispatchEvent(new StorageEvent("storage", { key: null }));
    window.dispatchEvent(new StorageEvent("storage", { key: "demo-shop.other" }));
    expect(changeListener).toHaveBeenCalledTimes(2);
    stopWatching();
  });

  it("works until the page is closed when the browser refuses to store", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Full", "QuotaExceededError");
    });
    const sampleText = createStoredText("sample");
    sampleText.writeText("one");
    expect(sampleText.readText()).toBe("one");
  });
});
