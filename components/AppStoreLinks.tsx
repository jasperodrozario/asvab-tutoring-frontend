import Image from "next/image";
import Link from "next/link";

type Props = {
  appName: string;
  appStoreUrl: string;
  googlePlayUrl: string;
};

export default function AppStoreLinks({ appName, appStoreUrl, googlePlayUrl }: Props) {
  return (
    <>
      {appStoreUrl && appStoreUrl !== "dummy" && (
        <Link
          href={appStoreUrl}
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

      {googlePlayUrl && googlePlayUrl !== "dummy" && (
        <Link
          href={googlePlayUrl}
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
    </>
  );
}
