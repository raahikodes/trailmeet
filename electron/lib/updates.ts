import { net } from "electron";
import type { UpdateInfo } from "../../src/shared/types";
import { isNewerVersion } from "../../src/shared/version";

const RELEASES_URL = "https://github.com/raahikodes/trailmeet/releases/latest";
const LATEST_RELEASE_API = "https://api.github.com/repos/raahikodes/trailmeet/releases/latest";

export async function checkForUpdate(currentVersion: string): Promise<UpdateInfo> {
  try {
    const res = await net.fetch(LATEST_RELEASE_API, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": `Trailmeet/${currentVersion}`,
      },
    });
    if (!res.ok) {
      return { available: false, currentVersion, error: `GitHub returned HTTP ${res.status}` };
    }
    const data: any = await res.json();
    const latestVersion = String(data?.tag_name ?? data?.name ?? "").replace(/^v/i, "").trim();
    if (!latestVersion) {
      return { available: false, currentVersion, error: "Latest release has no version tag" };
    }
    const assets: any[] = Array.isArray(data?.assets) ? data.assets : [];
    const dmgs = assets.filter((asset) => /\.dmg$/i.test(String(asset?.name ?? "")));
    const dmg = dmgs.find((asset) => /arm64/i.test(String(asset?.name ?? ""))) ?? dmgs[0];
    const htmlUrl = String(data?.html_url || RELEASES_URL);
    return {
      available: isNewerVersion(latestVersion, currentVersion),
      currentVersion,
      latestVersion,
      releaseName: String(data?.name || data?.tag_name || `v${latestVersion}`),
      releaseUrl: htmlUrl,
      downloadUrl: String(dmg?.browser_download_url || htmlUrl),
      notes: String(data?.body || "").slice(0, 4000),
      publishedAt: data?.published_at ?? null,
    };
  } catch (err: any) {
    return { available: false, currentVersion, error: String(err?.message ?? err) };
  }
}
