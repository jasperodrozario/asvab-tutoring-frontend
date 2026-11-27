import {
  COURSE_CODES,
  SERVICE_TYPES,
} from "@/lib/known-routes-fallback.generated";

export function isKnownCourseCode(courseCode: string): boolean {
  const normalized = courseCode.toLowerCase().replace(/-tutor$/, "");
  return COURSE_CODES.includes(normalized as (typeof COURSE_CODES)[number]);
}

export function isKnownServiceType(serviceType: string): boolean {
  return SERVICE_TYPES.includes(serviceType as (typeof SERVICE_TYPES)[number]);
}
