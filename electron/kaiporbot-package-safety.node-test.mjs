import assert from "node:assert/strict";
import test from "node:test";

import { findInheritedOpenMausBotPackageSettings } from "./kaiporbot-package-safety.mjs";

test("blocks inherited OpenMausBot app identity and update target", () => {
  const config = `appId: com.openmausbot.app
productName: OpenMausBot
protocols:
  - name: OpenMausBot install
    schemes: [openmausbot]
publish:
  - provider: github
    owner: milind-soni
    repo: OpenMausBot
`;

  assert.deepEqual(findInheritedOpenMausBotPackageSettings(config), [
    "appId must be com.kaiporbot.app",
    "productName must be Kaipor Bot",
    "protocol registration must use kaiporbot",
    "protocol registration still uses OpenMausBot branding",
    "update metadata must point to dkun6081-sys/kaiporbot",
    "auto-update feed must remain disabled until Kaipor Bot releases are ready",
  ]);
});

test("allows a downstream identity and release target", () => {
  const config = `appId: com.kaiporbot.app
productName: Kaipor Bot
protocols:
  - name: Downstream install
    schemes: [kaiporbot]
publish:
  - provider: github
    owner: dkun6081-sys
    repo: kaiporbot
    publishAutoUpdate: false
`;

  assert.deepEqual(findInheritedOpenMausBotPackageSettings(config), []);
});

test("blocks packaging when app identity fields are absent", () => {
  assert.deepEqual(findInheritedOpenMausBotPackageSettings("publish:\n  - provider: generic\n"), [
    "appId is missing or cannot be read",
    "productName is missing or cannot be read",
    "protocol registration must use kaiporbot",
    "update metadata must point to dkun6081-sys/kaiporbot",
    "auto-update feed must remain disabled until Kaipor Bot releases are ready",
  ]);
});

test("blocks a Kaipor package that enables update feeds early", () => {
  const config = `appId: com.kaiporbot.app
productName: Kaipor Bot
protocols:
  - name: Kaipor Bot install
    schemes: [kaiporbot]
publish:
  - provider: github
    owner: dkun6081-sys
    repo: kaiporbot
    publishAutoUpdate: true
`;

  assert.deepEqual(findInheritedOpenMausBotPackageSettings(config), [
    "auto-update feed must remain disabled until Kaipor Bot releases are ready",
  ]);
});
