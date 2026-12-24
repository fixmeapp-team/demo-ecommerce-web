import { createHmac } from "node:crypto";

const STEP_MS = 30_000;
const BASE32_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function decodeSecret(secretText: string): Buffer {
  const bitText = [...secretText]
    .map((letter) => BASE32_LETTERS.indexOf(letter).toString(2).padStart(5, "0"))
    .join("");
  const byteTexts = bitText.match(/.{8}/g) ?? [];
  return Buffer.from(byteTexts.map((byteText) => Number.parseInt(byteText, 2)));
}

/** The code that an authenticator app with this secret shows now (RFC 6238). */
export function makeTimeCode(secretText: string): string {
  const stepBytes = Buffer.alloc(8);
  stepBytes.writeBigUInt64BE(BigInt(Math.floor(Date.now() / STEP_MS)));
  const codeHash = createHmac("sha1", decodeSecret(secretText)).update(stepBytes).digest();
  const startByte = (codeHash.at(-1) ?? 0) & 0x0f;
  return String((codeHash.readUInt32BE(startByte) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/** Every code works once. After one was used, the next sign-in has to wait for the next code. */
export async function waitForNextCode() {
  const remainingMs = STEP_MS - (Date.now() % STEP_MS);
  await new Promise((resolve) => setTimeout(resolve, remainingMs + 500));
}
