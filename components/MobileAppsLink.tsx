import Link from "next/link";
import styles from "./MobileApps.module.css";

export default function MobileAppsLink() {
  return (
    <Link href="/our-mobile-apps" className={styles.catalogLink}>
      <i className="bi bi-phone" aria-hidden="true" />
      Explore our mobile apps
      <i className="bi bi-arrow-right" aria-hidden="true" />
    </Link>
  );
}
