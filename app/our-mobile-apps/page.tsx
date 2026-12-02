import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getMobileAppDetails } from "@/lib/mobile-apps";
import { ourMobileAppsMetadata } from "@/lib/page-metadata";

export const metadata: Metadata = ourMobileAppsMetadata();

/** Revalidate cached app listings periodically (ISR). */
export const revalidate = 3600;

type Store = "app_store" | "google_play";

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

const storeNames: Record<Store, string> = {
  app_store: "App Store",
  google_play: "Google Play",
};
const numberFormat = new Intl.NumberFormat("en-US");
const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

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

async function fetchApps(): Promise<AppInfo[] | null> {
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
      next: { revalidate },
    });

    if (!response.ok) {
      console.error("Our Mobile Apps: API returned", response.status);
      return null;
    }

    const result = await response.json();
    if (result?.isSuccess && Array.isArray(result.data)) {
      return result.data as AppInfo[];
    }
  } catch (error) {
    console.error("Failed to fetch apps:", error);
  }

  return null;
}

export default async function OurAppsPage() {
  const apps = await fetchApps();

  return (
    <section className="py-5 bg-light">
      <div className="container">
        <h1 className="text-center fw-bold mb-5">Our Mobile Apps</h1>
        {apps === null ? (
          <p className="text-center text-muted">
            App listings are temporarily unavailable. Please try again later.
          </p>
        ) : apps.length === 0 ? (
          <p className="text-center text-muted">No mobile apps are currently listed.</p>
        ) : (
          <div className="app-catalog">
            {apps.map((app) => {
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
              const rating = app.store_rating;
              const downloads = app.store_downloads;

              return (
                <div id={slug || details?.id} className="app-card" key={app.app_id}>
                  <div className="app-heading">
                    <div className="app-logo">
                      <Image
                        src={app.logo_img}
                        alt=""
                        width={100}
                        height={100}
                        className="img-fluid rounded"
                      />
                    </div>

                    <div>
                      <h2 className="app-name">{appName}</h2>
                      {subtitle && <p className="app-subtitle">{subtitle}</p>}
                    </div>
                  </div>

                  {description && <p className="app-description">{description}</p>}

                  {(rating || downloads) && (
                    <ul className="app-stats">
                      {rating && (
                        <li className="app-stat app-stat--rating">
                          <i className="bi bi-star-fill" aria-hidden="true" />
                          <span>
                            <strong>{rating.value.toFixed(1)}<span className="app-stat-scale"> / 5</span></strong>
                            <span className="app-stat-label">
                              {storeNames[rating.store]}
                              {rating.rating_count != null && ` · ${numberFormat.format(rating.rating_count)} ratings`}
                            </span>
                          </span>
                        </li>
                      )}
                      {downloads && (
                        <li className="app-stat app-stat--downloads">
                          <i className="bi bi-download" aria-hidden="true" />
                          <span>
                            <strong>
                              {numberFormat.format(downloads.value)}{" "}
                              {downloads.metric === "first_time_downloads" ? "first-time downloads" : "installs"}
                            </strong>
                            <span className="app-stat-label">
                              {storeNames[downloads.store]}
                              {downloads.period_start && ` · Since ${dateFormat.format(new Date(downloads.period_start))}`}
                            </span>
                          </span>
                        </li>
                      )}
                    </ul>
                  )}

                  <div className="app-store-links">
                    {app.app_store_url && app.app_store_url !== "dummy" && (
                      <Link
                        href={app.app_store_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="app-link-btn"
                      >
                        <Image
                          src="/images/download-on-the-app-store.svg"
                          alt={`Download ${appName} on the App Store`}
                          width={120}
                          height={40}
                          unoptimized
                          style={{ width: "auto", height: "40px" }}
                        />
                      </Link>
                    )}

                    {app.google_play_url && app.google_play_url !== "dummy" && (
                      <Link
                        href={app.google_play_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="app-link-btn"
                      >
                        <Image
                          src="/images/Google_Play_Store_badge_EN.svg"
                          alt={`Get ${appName} on Google Play`}
                          width={135}
                          height={40}
                          unoptimized
                          style={{ width: "auto", height: "40px" }}
                        />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
