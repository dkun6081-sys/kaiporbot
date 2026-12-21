import { randomBytes } from "node:crypto";

const plaintextOf = (value) => typeof value === "string" ? value : value?.result;

export function createSafeStorageEncryptionAvailability({
  isAvailable,
  encrypt,
  decrypt,
  secureBackend = () => true,
  newProbe = () => `kaiporbot-safe-storage-probe:${randomBytes(32).toString("base64url")}`,
}) {
  let verified = false;
  let pending = null;

  const probe = async () => {
    try {
      if (!(await secureBackend()) || !(await isAvailable())) return false;
      const plaintext = newProbe();
      const ciphertext = await encrypt(plaintext);
      return plaintextOf(await decrypt(ciphertext)) === plaintext;
    } catch {
      return false;
    }
  };

  return async () => {
    if (verified) return true;
    if (pending) return pending;
    pending = probe();
    try {
      const available = await pending;
      if (available) verified = true;
      return available;
    } finally {
      pending = null;
    }
  };
}
