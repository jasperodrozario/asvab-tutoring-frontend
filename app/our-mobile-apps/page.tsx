import type { Metadata } from "next";
import Image from "next/image";
import AppStoreLinks from "@/components/AppStoreLinks";
import { fetchApps, type Store } from "@/lib/mobile-app-catalog";
import { ourMobileAppsMetadata } from "@/lib/page-metadata";
import { fetchAllCoursesRaw } from "@/lib/php-api";

export const metadata: Metadata = ourMobileAppsMetadata();

/** Revalidate cached app listings periodically (ISR). */
export const revalidate = 3600;

const storeNames: Record<Store, string> = {
  app_store: "App Store",
  google_play: "Google Play",
};
const numberFormat = new Intl.NumberFormat("en-US");
const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export default async function OurAppsPage() {
  const [apps, courses] = await Promise.all([fetchApps(), fetchAllCoursesRaw()]);
  const courseNames = new Map(
    courses.map((course) => [course.course_code.trim().toLowerCase(), course.name.trim()]),
  );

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
              const { slug, courseCode, appName, subtitle, description } = app;
              const courseName = courseCode ? courseNames.get(courseCode) : undefined;
              const rating = app.store_rating;
              const downloads = app.store_downloads;

              return (
                <div id={slug} className="app-card" key={app.app_id}>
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

                  {(description || courseName) && (
                    <div className="app-description">
                      {description && <p className={courseName ? "mb-1" : "mb-0"}>{description}</p>}
                      {courseName && (
                        <p className="small text-body-secondary mb-0">
                          Includes free {courseName} Prediction Test.
                        </p>
                      )}
                    </div>
                  )}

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
                    <AppStoreLinks appName={appName} appStoreUrl={app.app_store_url} googlePlayUrl={app.google_play_url} />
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
