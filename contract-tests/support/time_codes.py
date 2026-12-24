"""The codes of authenticator apps (TOTP, RFC 6238), written independently of the backends."""

import base64
import hashlib
import hmac
import struct
import time

STEP_SECONDS = 30


def make_time_code(secret_text: str, step_offset: int = 0) -> str:
    time_step = int(time.time()) // STEP_SECONDS + step_offset
    digest = hmac.new(base64.b32decode(secret_text), struct.pack(">Q", time_step), hashlib.sha1).digest()
    byte_offset = digest[19] & 0x0F
    return f"{(struct.unpack('>I', digest[byte_offset : byte_offset + 4])[0] & 0x7FFFFFFF) % 1_000_000:06d}"


def wait_for_next_code() -> None:
    time.sleep(STEP_SECONDS - time.time() % STEP_SECONDS + 0.1)
