type MobileApp = {
  name: string;
  courseCode?: string;
  subtitle?: string;
  description: string;
};

const mobileApps = {
  "asvab-tutoring": {
    name: "ASVAB Tutoring",
    courseCode: "asvab",
    description: "Study for the U.S. military enlistment test, including the subtests that count toward your AFQT score.",
  },
  "army-officer-prep": {
    name: "Army Officer Prep",
    courseCode: "asvab",
    subtitle: "Army General Technical (GT) Score Prep",
    description: "Practice the math and verbal skills used in the GT line score for Army officer and warrant officer applicants.",
  },
  "asvab-prep": {
    name: "ASVAB PREP 2027",
    courseCode: "asvab",
    description: "Review ASVAB subjects and practice for the military entrance exam on your phone.",
  },
  "afoqt-tutoring": {
    name: "AFOQT Tutoring",
    courseCode: "afoqt",
    description: "Prepare for the Air Force officer aptitude test, including the pilot aptitude sections.",
  },
  "sift-tutoring": {
    name: "SIFT Tutoring",
    courseCode: "sift",
    description: "Study for the Army aviation aptitude test used to screen applicants for helicopter flight training.",
  },
  "astb-tutoring": {
    name: "ASTB Tutoring",
    courseCode: "astb",
    description: "Prepare for the ASTB-E, the naval aviation aptitude test for aspiring pilots and naval flight officers.",
  },
  "oar-tutoring": {
    name: "OAR Tutoring",
    courseCode: "oar",
    description: "Practice for the officer aptitude test used by certain Navy non-aviation officer programs.",
  },
  "hesi-test-prep": {
    name: "HESI Test Prep",
    courseCode: "hesi-a2",
    description: "Study for the HESI A2, an entrance exam used by nursing programs.",
  },
  "state-math-test-prep": {
    name: "State Math Test Prep",
    courseCode: "state-math-test-prep",
    description: "Practice grade-level math for state standardized tests.",
  },
  "common-core-prep": {
    name: "Common Core Prep",
    description: "Review grade-level skills covered by the Common Core State Standards.",
  },
  "teas-test-prep": {
    name: "TEAS Test Prep",
    courseCode: "ati-teas",
    description: "Prepare for the ATI TEAS entrance exam for nursing and allied health programs.",
  },
  "shsat-prep": {
    name: "SHSAT Prep",
    courseCode: "shsat",
    description: "Practice math and English language arts for New York City’s Specialized High Schools entrance exam.",
  },
} satisfies Record<string, MobileApp>;

export function getMobileAppDetails(appName: string) {
  const slug = appName.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-");
  const id = slug === "asvab-gt"
    ? "army-officer-prep"
    : /^asvab-prep-20\d{2}$/.test(slug)
      ? "asvab-prep"
      : slug;

  const app: MobileApp | undefined = Object.hasOwn(mobileApps, id)
    ? mobileApps[id as keyof typeof mobileApps]
    : undefined;
  return app ? { id, ...app } : undefined;
}

export function getCourseMobileApps(courseCode: string) {
  return Object.entries<MobileApp>(mobileApps)
    .filter(([, app]) => app.courseCode === courseCode.toLowerCase())
    .map(([id, app]) => ({ id, ...app }));
}
