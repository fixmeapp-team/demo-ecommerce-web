/** Leaves this page for an address outside of the router, such as one of another market. */
export function openAddress(newAddress: string) {
  window.location.assign(newAddress);
}
