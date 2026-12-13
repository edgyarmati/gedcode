import { cliArchiveFileName, type CliArchivePlatformKey } from "@t3tools/shared/cliRelease";

export function gedCliArchiveFileNames(version: string, platformKey: CliArchivePlatformKey) {
  const upstream = cliArchiveFileName(version, platformKey);
  return platformKey.startsWith("linux-")
    ? ([`gedcode-${version}-${platformKey}.tar.gz`, upstream] as const)
    : ([upstream] as const);
}
