import styles from "./freeTest.module.css";

type TestRulesIntroProps = {
  courseName?: string;
};

const PRACTICE_STEPS = [
  "Choose a subject from the cards below. Each one matches a subject area for this course.",
  "Answer every question at your own pace. You can switch sections at any time.",
  "Submit when you finish a section to see your score and a question-by-question review.",
  "Use your section breakdown to see where you scored well and where to focus your study time.",
] as const;

export default function TestRulesIntro({ courseName }: TestRulesIntroProps) {
  const name = courseName?.trim() || "Course";

  return (
    <div className={styles.testRulesCard}>
      <div className={styles.testRulesHeader}>
        <span className={styles.testRulesIconWrap} aria-hidden>
          <i className="bi bi-info-circle-fill" aria-hidden />
        </span>
        <h2 className={styles.testRulesTitle}>
          How to take the {name} Practice Test
        </h2>
      </div>
      <p className={styles.testRulesLead}>
        This {name} free practice test uses real-style questions so you can
        gauge how prepared you are before test day.
      </p>
      <ul className={styles.testRulesList}>
        {PRACTICE_STEPS.map((step) => (
          <li key={step}>
            <i className="bi bi-check-circle-fill" aria-hidden />
            <span>{step}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
