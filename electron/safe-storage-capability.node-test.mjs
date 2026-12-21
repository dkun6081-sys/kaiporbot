import assert from "node:assert/strict";
import test from "node:test";

import { createSafeStorageEncryptionAvailability } from "./safe-storage-capability.mjs";

test("requires a successful encrypted round-trip, not just Electron's availability flag", async () => {
  let decryptCalls = 0;
  const available = createSafeStorageEncryptionAvailability({
    isAvailable: async () => true,
    encrypt: async () => { throw new Error("Keychain refused encryption"); },
    decrypt: async () => { decryptCalls += 1; return { result: "probe" }; },
    newProbe: () => "probe",
  });

  assert.equal(await available(), false);
  assert.equal(decryptCalls, 0);
});

test("accepts and caches an encrypted round-trip", async () => {
  let encryptCalls = 0;
  const available = createSafeStorageEncryptionAvailability({
    isAvailable: async () => true,
    encrypt: async (value) => { encryptCalls += 1; return Buffer.from(value); },
    decrypt: async (value) => ({ result: Buffer.from(value).toString() }),
    newProbe: () => "probe",
  });

  assert.equal(await available(), true);
  assert.equal(await available(), true);
  assert.equal(encryptCalls, 1);
});

test("can recover after an initial transient encryption failure", async () => {
  let encryptCalls = 0;
  const available = createSafeStorageEncryptionAvailability({
    isAvailable: async () => true,
    encrypt: async (value) => {
      encryptCalls += 1;
      if (encryptCalls === 1) throw new Error("temporarily unavailable");
      return Buffer.from(value);
    },
    decrypt: async (value) => Buffer.from(value).toString(),
    newProbe: () => "probe",
  });

  assert.equal(await available(), false);
  assert.equal(await available(), true);
  assert.equal(encryptCalls, 2);
});

test("rejects a backend that does not provide real encryption", async () => {
  let encryptCalls = 0;
  const available = createSafeStorageEncryptionAvailability({
    isAvailable: async () => true,
    secureBackend: () => false,
    encrypt: async () => { encryptCalls += 1; return Buffer.from("probe"); },
    decrypt: async () => "probe",
    newProbe: () => "probe",
  });

  assert.equal(await available(), false);
  assert.equal(encryptCalls, 0);
});
