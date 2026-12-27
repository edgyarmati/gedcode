// oxlint-disable-next-line effecttsgo/node-builtin-import -- Generate an ephemeral signing key for the release fixture.
import * as NodeCrypto from "node:crypto";

const { privateKey, publicKey } = NodeCrypto.generateKeyPairSync("ed25519");

export const testLinuxReleasePublicKey = publicKey
  .export({ format: "pem", type: "spki" })
  .toString();

export const signTestLinuxReleaseChecksums = (checksums: string) =>
  Uint8Array.from(NodeCrypto.sign(null, new TextEncoder().encode(checksums), privateKey));
