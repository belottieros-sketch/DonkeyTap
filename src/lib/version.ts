import packageJson from "../../package.json";

/** Versione dell'app più, su Vercel, le prime 7 cifre del commit pubblicato. */
export function appVersion(
  commitSha: string | undefined = process.env.VERCEL_GIT_COMMIT_SHA,
): string {
  const sha = commitSha?.trim().slice(0, 7);
  return sha ? `${packageJson.version}+${sha}` : packageJson.version;
}
