import Image from "next/image";
import Link from "next/link";
import { fetchApps } from "@/lib/mobile-app-catalog";
import AppStoreLinks from "./AppStoreLinks";
import styles from "./MobileApps.module.css";

export default async function CourseMobileApps({
  courseCode,
  heading = "Study on your phone",
}: { courseCode: string; heading?: string }) {
  const catalog = await fetchApps();
  const apps = catalog?.filter(app => app.courseCode === courseCode.toLowerCase());
  if (!apps?.length) return null;

  return (
    <section className={styles.panel} aria-labelledby="course-mobile-apps">
      <h2 id="course-mobile-apps">{heading}</h2>
      <ul className={styles.list}>
        {apps.map(app => (
          <li key={app.app_id} className={styles.row}>
            <Image src={app.logo_img} alt="" width={56} height={56} className={styles.logo} />
            <div>
              <Link className={styles.name} href={`/our-mobile-apps#${app.slug}`}>{app.appName}</Link>
              <p>{app.description || app.subtitle}</p>
              <div className={styles.stores}>
                <AppStoreLinks appName={app.appName} appStoreUrl={app.app_store_url} googlePlayUrl={app.google_play_url} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
