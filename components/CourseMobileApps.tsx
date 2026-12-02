import Link from "next/link";
import { getCourseMobileApps } from "@/lib/mobile-apps";

export default function CourseMobileApps({ courseCode }: { courseCode: string }) {
  const apps = getCourseMobileApps(courseCode);
  if (apps.length === 0) return null;

  return (
    <section className="border rounded-3 p-4 my-4" aria-labelledby="course-mobile-apps">
      <h2 id="course-mobile-apps" className="h5 fw-bold">Study on your phone</h2>
      <ul className="list-unstyled mb-0">
        {apps.map((app) => (
          <li key={app.id} className="mt-2">
            <Link href={`/our-mobile-apps#${app.id}`}>{app.name}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
