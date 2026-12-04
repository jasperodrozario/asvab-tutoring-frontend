import { getMobileAppDetails } from "@/lib/mobile-apps";

export type Store = "app_store" | "google_play";

interface StoreRating {
  store: Store;
  value: number;
  rating_count: number | null;
  territory: "US" | "worldwide";
  as_of: string;
}

interface StoreDownloads {
  store: Store;
  value: number;
  metric: "first_time_downloads" | "total_user_installs";
  territory: "worldwide";
  period_start: string | null;
  as_of: string;
}

interface AppInfo {
  app_id: string;
  logo_img: string;
  app_name: string;
  app_description: string;
  app_store_url: string;
  google_play_url: string;
  app_slug?: string | null;
  app_details?: string | null;
  store_rating?: StoreRating | null;
  store_downloads?: StoreDownloads | null;
}

function getPhpApiUrl(): string | undefined {
  return process.env.PHP_API_URL || process.env.NEXT_PUBLIC_PHP_API_URL;
}

export async function fetchApps() {
  const apiUrl = getPhpApiUrl();
  if (!apiUrl) {
    console.error("Our Mobile Apps: PHP API URL is not configured");
    return null;
  }

  try {
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ action: "get-our-app-info" }),
      next: { revalidate: 3600 },
    });

    if (!response.ok) {
      console.error("Our Mobile Apps: API returned", response.status);
      return null;
    }

    const result = await response.json();
    if (result?.isSuccess && Array.isArray(result.data)) {
      const apps = (result.data as AppInfo[]).map(presentApp);
      return process.env.NODE_ENV === "development"
        ? apps.map(withSampleData)
        : apps;
    }
  } catch (error) {
    console.error("Failed to fetch apps:", error);
  }

  return null;
}

function presentApp(app: AppInfo) {
  const slug = app.app_slug?.trim();
  const details = (slug ? getMobileAppDetails(slug) : undefined)
    ?? getMobileAppDetails(app.app_name);
  const apiName = app.app_name.trim();
  const isLegacyGt = /^asvab\s+gt$/i.test(apiName);
  const isLegacyPrep = /^asvab\s+prep\s*-?\s*2026$/i.test(apiName);
  const appName = isLegacyGt || isLegacyPrep ? details?.name ?? apiName : apiName;
  const subtitle = isLegacyGt
    ? details?.subtitle ?? app.app_description
    : app.app_description.trim() || details?.subtitle;
  const description = app.app_details?.trim() || details?.description;
  return {
    ...app,
    slug: slug || details?.id,
    courseCode: details?.courseCode,
    appName,
    subtitle,
    description,
  };
}

/** Temporary preview of fully populated cards in local development. */
function withSampleData(app: ReturnType<typeof presentApp>, index: number) {
  const asOf = "2026-12-01";
  const hasGooglePlay = app.google_play_url && app.google_play_url !== "dummy";
  const rating: StoreRating = app.store_rating ?? {
    store: "app_store",
    value: 4.7,
    rating_count: null,
    territory: "US",
    as_of: asOf,
  };
  const downloads: StoreDownloads = app.store_downloads ?? {
    store: hasGooglePlay ? "google_play" : "app_store",
    value: 24_500 + index * 1_275,
    metric: hasGooglePlay ? "total_user_installs" : "first_time_downloads",
    territory: "worldwide",
    period_start: hasGooglePlay ? null : "2026-01-01",
    as_of: asOf,
  };

  return {
    ...app,
    slug: app.slug ?? `preview-app-${app.app_id}`,
    subtitle: app.subtitle ?? "Sample app subtitle",
    description: app.description ?? "Sample description for the catalog preview.",
    store_rating: {
      ...rating,
      rating_count: rating.rating_count ?? 128,
    },
    store_downloads: downloads,
  };
}
