import * as NodeCrypto from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
import {
  CLI_RELEASE_CHECKSUMS_SIGNATURE_FILE,
  GED_LINUX_RELEASE_SIGNING_PUBLIC_KEY,
} from "../../apps/server/src/ged/linuxReleaseSignature.ts";

const [, , command, checksumsPath] = process.argv;
const signingKey = process.env.GED_LINUX_RELEASE_SIGNING_KEY;
if (command !== "sign" || checksumsPath === undefined || !signingKey) {
  throw new Error("To sign SHA256SUMS, pass `sign <file>` and set GED_LINUX_RELEASE_SIGNING_KEY.");
}
if (GED_LINUX_RELEASE_SIGNING_PUBLIC_KEY.length === 0) {
  throw new Error("The GedCode Linux release public key must be pinned before publishing.");
}

const checksums = NodeFS.readFileSync(checksumsPath);
const signature = NodeCrypto.sign(null, checksums, signingKey);
if (!NodeCrypto.verify(null, checksums, GED_LINUX_RELEASE_SIGNING_PUBLIC_KEY, signature)) {
  throw new Error("The Linux release signing key does not match the pinned public key.");
}
NodeFS.writeFileSync(
  NodePath.join(NodePath.dirname(checksumsPath), CLI_RELEASE_CHECKSUMS_SIGNATURE_FILE),
  signature,
);
