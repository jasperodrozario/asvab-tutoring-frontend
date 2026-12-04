"use client";

import React, {
  useState,
  useMemo,
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
} from "react";
import Link from "next/link";
import Script from "next/script";
import Breadcrumb from "@/components/breadcrumb/Breadcrumb";
import CoursePricingPanel from "@/components/pricing/CoursePricingPanel";
import prepStyles from "@/components/pricing/coursePricing.module.css";
import freeTestStyles from "./freeTest.module.css";
import {
  typesetMathJax,
  ACTIVE_CATEGORY_STYLE,
  INACTIVE_CATEGORY_STYLE,
} from "@/utils/mathjax";
import QuestionHtml from "./QuestionHtml";
import type { PackagesByService } from "@/lib/package-types";
import type { FreePracticeTestQuestion } from "@/lib/course-types";
import {
  getCategoryDescription,
  getFreeTestCategoryNames,
  prepareFreeTestQuestions,
  shuffleAndLimitPreparedQuestions,
  shuffleQuestionsByCategory,
  type FreeTestCategory,
  type PreparedTestQuestion,
} from "@/lib/course-types";
import { getFreePracticeTestDescription } from "@/lib/page-metadata";
import { getPracticeTestLowScoreMessage } from "@/lib/package-utils";
import FreeTestSidebar from "./FreeTestSidebar";
import TestRulesIntro from "./TestRulesIntro";
import SubjectSwitcher from "./SubjectSwitcher";
import { getCourseFreePredictionTestHref } from "@/lib/prediction-test-links";
import {
  findFreePracticeTestSubjectIndex,
  getFreePracticeTestSubjectHref,
} from "@/lib/free-practice-test-routes";

const BREADCRUMB_SEGMENTS = (courseCode: string) =>
  ["courses", courseCode, "free-practice-test"] as const;

const BREADCRUMB_TITLE = "Free Practice Test";

/** Pixels between the results action bar and the viewport bottom after submit on desktop. Increase to scroll higher. */
const POST_SUBMIT_SCROLL_BOTTOM_PADDING = 18;

/** Bootstrap lg breakpoint — sidebar stacks below main content below this width. */
const MOBILE_MAX_WIDTH_PX = 991.98;

/** Pixels above the results sidebar when auto-scrolling after submit on mobile. */
const POST_SUBMIT_RESULTS_SCROLL_TOP_PADDING = 120;

/** Leaves the active test rail visible directly beneath the fixed navbar. */
const ACTIVE_TEST_SCROLL_TOP_OFFSET_PX = 92;

export type Question = FreePracticeTestQuestion;

function shouldShowStoryPassage(
  question: FreePracticeTestQuestion,
  previousQuestion?: FreePracticeTestQuestion,
): boolean {
  if (!question.story?.trim() || !question.story_id) {
    return false;
  }

  return String(question.story_id) !== String(previousQuestion?.story_id ?? "");
}

function shouldShowStoryPassageForResult(
  result: TestResult,
  previousResult?: TestResult,
): boolean {
  if (!result.story?.trim() || !result.story_id) {
    return false;
  }

  return String(result.story_id) !== String(previousResult?.story_id ?? "");
}

function StoryPassage({
  story,
  storyTitle,
}: {
  story: string;
  storyTitle?: string | null;
}) {
  return (
    <div
      className={`mb-4 p-3 rounded-3 border bg-light ${freeTestStyles.storyPassage}`}
    >
      {storyTitle?.trim() ? (
        <h6 className="fw-semibold mb-2 text-secondary">{storyTitle}</h6>
      ) : null}
      <QuestionHtml html={story} />
    </div>
  );
}

export interface TestResult {
  question: string;
  story?: string | null;
  story_title?: string | null;
  story_id?: string | number | null;
  options: string[];
  userAnswer: number | null;
  correctAnswer: number;
  isCorrect: boolean;
}

export interface TestResults {
  score: number;
  totalQuestions: number;
  percentage: number;
  results: TestResult[];
}

export interface UserAnswers {
  [key: string]: number;
}

interface CategoryState {
  submitted: boolean;
  results: TestResults | null;
}

interface FreeTestProps {
  courseName?: string;
  /** How-to card name. Variant courses append the selected grade. */
  rulesCourseName?: string;
  courseCode: string;
  ft_categories?: FreeTestCategory[];
  ft_ques_list?: { [key: string]: Question[] };
  packagesByService?: PackagesByService;
  hasFreePredTest?: boolean;
  /** Variant courses hide the test until the student picks a grade. */
  awaitingGrade?: boolean;
  /** Rendered above the test, below the page heading. Used for the grade picker. */
  headerSlot?: React.ReactNode;
  /** Opens a specific subject when rendered from the subject-slug route. */
  initialSubjectSlug?: string;
}

function CategoryDescription({ html }: { html: string }) {
  return (
    <div
      className={`mb-4 p-3 rounded-3 border bg-light ${freeTestStyles.categoryDescription}`}
    >
      <QuestionHtml html={html} />
    </div>
  );
}

const FreeTest: React.FC<FreeTestProps> = ({
  courseName,
  rulesCourseName,
  courseCode,
  ft_categories,
  ft_ques_list,
  packagesByService,
  hasFreePredTest = false,
  awaitingGrade = false,
  headerSlot,
  initialSubjectSlug,
}) => {
  const categoryNames = useMemo(
    () => getFreeTestCategoryNames(ft_categories ?? []),
    [ft_categories],
  );
  const initialCategoryIndex = findFreePracticeTestSubjectIndex(
    categoryNames,
    initialSubjectSlug,
  );
  const [activeCategory, setActiveCategory] = useState<number>(() =>
    initialCategoryIndex >= 0 ? initialCategoryIndex : 0,
  );
  const [subjectSelected, setSubjectSelected] = useState(
    initialCategoryIndex >= 0,
  );
  const [userAnswers, setUserAnswers] = useState<UserAnswers>({});
  const [categoryStates, setCategoryStates] = useState<
    Record<number, CategoryState>
  >({});
  const [questionsByCategory, setQuestionsByCategory] = useState<
    Record<string, PreparedTestQuestion<Question>[]>
  >(() => {
    if (!ft_categories?.length || !ft_ques_list) return {};
    const prepared = prepareFreeTestQuestions(ft_categories, ft_ques_list);
    if (!prepared.sufficient) return {};
    return shuffleQuestionsByCategory(
      getFreeTestCategoryNames(ft_categories),
      prepared.questionsByCategory,
    );
  });
  const skipCourseShuffleRef = useRef(true);
  const [mathJaxReady, setMathJaxReady] = useState(false);
  const mathContentRef = useRef<HTMLDivElement>(null);
  const resultsActionsRef = useRef<HTMLDivElement>(null);
  const resultsSectionRef = useRef<HTMLDivElement>(null);
  const testTopRef = useRef<HTMLDivElement>(null);
  const shouldScrollToResultsRef = useRef(false);

  const scrollToTestTop = useCallback(() => {
    const el = testTopRef.current;
    if (!el) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    const rect = el.getBoundingClientRect();
    const targetTop =
      window.scrollY + rect.top - ACTIVE_TEST_SCROLL_TOP_OFFSET_PX;
    window.scrollTo({
      top: Math.max(0, targetTop),
      behavior: "smooth",
    });
  }, []);

  useEffect(() => {
    if (initialCategoryIndex < 0) return;
    setActiveCategory(initialCategoryIndex);
    setSubjectSelected(true);
    requestAnimationFrame(() => requestAnimationFrame(scrollToTestTop));
  }, [initialCategoryIndex, scrollToTestTop]);

  const scrollToResultsSection = useCallback(() => {
    const el = resultsSectionRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const targetTop =
      window.scrollY + rect.top - POST_SUBMIT_RESULTS_SCROLL_TOP_PADDING;
    window.scrollTo({
      top: Math.max(0, targetTop),
      behavior: "smooth",
    });
  }, []);

  const scrollToResultsActions = useCallback(() => {
    const el = resultsActionsRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const targetTop =
      window.scrollY +
      rect.bottom -
      window.innerHeight +
      POST_SUBMIT_SCROLL_BOTTOM_PADDING;
    window.scrollTo({
      top: Math.max(0, targetTop),
      behavior: "smooth",
    });
  }, []);

  const scrollAfterSubmit = useCallback(() => {
    const isMobile = window.matchMedia(
      `(max-width: ${MOBILE_MAX_WIDTH_PX}px)`,
    ).matches;

    if (isMobile) {
      scrollToResultsSection();
    } else {
      scrollToResultsActions();
    }
  }, [scrollToResultsSection, scrollToResultsActions]);

  const runTypeset = useCallback(async () => {
    // Wait for React to commit question DOM before typesetting
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await typesetMathJax(mathContentRef.current);
    setMathJaxReady(true);
  }, []);

  // Re-typeset when review panels or active category change (visibility hide keeps DOM intact; this covers edge cases)
  useLayoutEffect(() => {
    if (!mathJaxReady) return;
    void typesetMathJax(mathContentRef.current);
  }, [categoryStates, activeCategory, mathJaxReady]);

  // Fallback if MathJax loaded before the content ref was attached
  useLayoutEffect(() => {
    if (mathJaxReady || !mathContentRef.current) return;
    if (!window.MathJax?.Hub) return;
    void (async () => {
      await typesetMathJax(mathContentRef.current);
      setMathJaxReady(true);
    })();
  }, [mathJaxReady, ft_categories]);

  useLayoutEffect(() => {
    const catState = categoryStates[activeCategory];
    const submitted = catState?.submitted ?? false;
    const results = catState?.results ?? null;

    if (!shouldScrollToResultsRef.current || !submitted || !results) {
      return;
    }
    shouldScrollToResultsRef.current = false;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        scrollAfterSubmit();
      });
    });
  }, [categoryStates, activeCategory, scrollAfterSubmit]);

  const { sufficient: hasSufficientQuestions, questionsByCategory: rawQuestionsByCategory } =
    useMemo(() => {
      if (!ft_categories?.length || !ft_ques_list) {
        return { sufficient: false, questionsByCategory: {} };
      }
      return prepareFreeTestQuestions(ft_categories, ft_ques_list);
    }, [ft_categories, ft_ques_list]);

  useEffect(() => {
    if (skipCourseShuffleRef.current) {
      skipCourseShuffleRef.current = false;
      return;
    }
    if (!hasSufficientQuestions || !ft_categories) {
      setQuestionsByCategory({});
      return;
    }
    setQuestionsByCategory(
      shuffleQuestionsByCategory(categoryNames, rawQuestionsByCategory),
    );
  }, [ft_categories, ft_ques_list, hasSufficientQuestions, rawQuestionsByCategory, categoryNames]);

  const howToCourseName = rulesCourseName?.trim() || courseName;

  if (awaitingGrade) {
    return (
      <>
        <div className="page-title-area text-white py-5">
          <div className="container text-center">
            <h1>
              FREE {courseName?.toUpperCase() || "COURSE"} PRACTICE TEST
            </h1>
            <h2 className="h4">
              {getFreePracticeTestDescription(courseCode)}
            </h2>
            <Breadcrumb
              segments={[...BREADCRUMB_SEGMENTS(courseCode)]}
              segmentLabels={{ 1: courseName || courseCode.toUpperCase() }}
              dynamicTitle={BREADCRUMB_TITLE}
            />
          </div>
        </div>
        <div className="container pb-5">
          <div className="row g-4">
            {headerSlot ? <div className="col-12">{headerSlot}</div> : null}
            <div className="col-12">
              <TestRulesIntro variant="practice" courseName={howToCourseName} />
            </div>
          </div>
        </div>
      </>
    );
  }

  if (!ft_categories || !ft_ques_list || ft_categories.length === 0) {
    return (
      <>
        <div className="page-title-area text-white py-5">
          <div className="container text-center">
            <h1>
              FREE {courseName?.toUpperCase() || "COURSE"} PRACTICE TEST
            </h1>
            <h2 className="h4">
              {getFreePracticeTestDescription(courseCode)}
            </h2>
            <Breadcrumb
              segments={[...BREADCRUMB_SEGMENTS(courseCode)]}
              segmentLabels={{ 1: courseName || courseCode.toUpperCase() }}
              dynamicTitle={BREADCRUMB_TITLE}
            />
          </div>
        </div>
        <div className="container pb-5">
          {headerSlot ? <div className="mb-4">{headerSlot}</div> : null}
          <div className="row justify-content-center">
            <div className="col-lg-8 text-center">
                <div className="alert alert-info">
                  <h3>No Free Practice Test Available</h3>
                  <p>
                    We are currently updating the test questions for this
                    course. Please check back later.
                  </p>
                  <Link
                    href={`/courses/${encodeURIComponent(courseCode)}`}
                    className="btn btn-primary-custom mt-3"
                  >
                    Back to Course
                  </Link>
                </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (!hasSufficientQuestions) {
    return (
      <>
        <div className="page-title-area text-white py-5">
          <div className="container text-center">
            <h1>
              FREE {courseName?.toUpperCase() || "COURSE"} PRACTICE TEST
            </h1>
            <h2 className="h4">
              {getFreePracticeTestDescription(courseCode)}
            </h2>
            <Breadcrumb
              segments={[...BREADCRUMB_SEGMENTS(courseCode)]}
              segmentLabels={{ 1: courseName || courseCode.toUpperCase() }}
              dynamicTitle={BREADCRUMB_TITLE}
            />
          </div>
        </div>
        <div className="container pb-5">
          {headerSlot ? <div className="mb-4">{headerSlot}</div> : null}
          <div className="row justify-content-center">
            <div className="col-lg-8 text-center">
                <div className="alert alert-info">
                  <h3>No Free Practice Test Available</h3>
                  <p>
                    Sorry, currently there are no free tests available for this
                    course. Check back again later.
                  </p>
                  <Link
                    href={`/courses/${encodeURIComponent(courseCode)}`}
                    className="btn btn-primary-custom mt-3"
                  >
                    Back to Course
                  </Link>
                </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  const activeCategoryName = categoryNames[activeCategory];
  const questions = questionsByCategory[activeCategoryName] || [];
  const { submitted: testSubmitted, results: testResults } =
    categoryStates[activeCategory] ?? { submitted: false, results: null };

  const handleAnswerChange = (
    categoryIndex: number,
    questionIndex: number,
    optionIndex: number,
  ): void => {
    setUserAnswers((prev) => ({
      ...prev,
      [`${categoryIndex}-${questionIndex}`]: optionIndex,
    }));
  };

  const submitTest = (): void => {
    let score = 0;

    const results: TestResult[] = questions.map((pq, qIndex) => {
      const userAnswer = userAnswers[`${activeCategory}-${qIndex}`];
      const correctAnswer = pq.correctAnswerIndex;
      const isCorrect = userAnswer === correctAnswer;
      if (isCorrect) score++;
      return {
        question: pq.question.question,
        story: pq.question.story,
        story_title: pq.question.story_title,
        story_id: pq.question.story_id,
        options: pq.options,
        userAnswer: userAnswer ?? null,
        correctAnswer,
        isCorrect,
      };
    });

    setCategoryStates((prev) => ({
      ...prev,
      [activeCategory]: {
        submitted: true,
        results: {
          score,
          totalQuestions: questions.length,
          percentage: Math.round((score / questions.length) * 100),
          results,
        },
      },
    }));
    shouldScrollToResultsRef.current = true;
  };

  const retakeTest = (): void => {
    const categoryName = categoryNames[activeCategory];
    const rawQuestions = rawQuestionsByCategory[categoryName] ?? [];
    setQuestionsByCategory((prev) => ({
      ...prev,
      [categoryName]: shuffleAndLimitPreparedQuestions(rawQuestions),
    }));
    setCategoryStates((prev) => ({
      ...prev,
      [activeCategory]: { submitted: false, results: null },
    }));
    setUserAnswers((prev) => {
      const next = { ...prev };
      questions.forEach((_, qIndex) => {
        delete next[`${activeCategory}-${qIndex}`];
      });
      return next;
    });
    scrollToTestTop();
  };

  const getAnsweredCount = (
    catIdx: number,
    catQuestions: PreparedTestQuestion<Question>[],
  ) =>
    catQuestions.reduce(
      (count, _, qIndex) =>
        userAnswers[`${catIdx}-${qIndex}`] !== undefined ? count + 1 : count,
      0,
    );

  const totalQuestions = questions.length;
  const answeredCount = getAnsweredCount(activeCategory, questions);
  const progressPercentage =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;
  const questionCounts = categoryNames.map(
    (name) => questionsByCategory[name]?.length ?? 0,
  );
  const answeredCounts = categoryNames.map((name, index) =>
    getAnsweredCount(index, questionsByCategory[name] ?? []),
  );
  const submittedCategories = categoryNames.map(
    (_, index) => categoryStates[index]?.submitted ?? false,
  );

  const switchSubject = (index: number) => {
    setActiveCategory(index);
    requestAnimationFrame(scrollToTestTop);
  };

  const openSubject = (index: number) => {
    setActiveCategory(index);
    setSubjectSelected(true);
  };

  // Feedback based on score
  const getScoreFeedback = (percentage: number) => {
    if (percentage >= 80) {
      return {
        title: "Excellent Work!",
        message:
          "You have a strong grasp of this topic. You are well on your way to success!",
        alertClass: "alert-success",
        badgeText: "High Pass",
        badgeBg: "#198754",
      };
    } else if (percentage >= 60) {
      return {
        title: "Good Effort, You Passed!",
        message:
          "You did well, but reviewing key concepts will help boost your score further.",
        alertClass: "alert-warning",
        badgeText: "Pass",
        badgeBg: "#fd7e14",
      };
    } else {
      return {
        title: "Practice Makes Perfect!",
        message: getPracticeTestLowScoreMessage(courseCode),
        alertClass: "alert-danger",
        badgeText: "Practice Needed",
        badgeBg: "#dc3545",
      };
    }
  };

  const feedback = testResults
    ? getScoreFeedback(testResults.percentage)
    : null;

  const hasSubmittedResults = testSubmitted && testResults && feedback;
  const prepIntroTitle = hasSubmittedResults
    ? "Recommended Next Steps"
    : "Explore Prep Options";
  const prepIntroText = hasSubmittedResults
    ? `${feedback.message} Our ${courseName || "exam"} courses are designed to turn practice into progress—choose a plan below and let our instructors help you close the gaps before test day.`
    : `Your practice test is a starting point. Our ${courseName || "exam"} courses build on it with structured lessons, expert guidance, homeworks, practice tests, video tutorials/video lessons, full unlimited real-world prediction tests and proven strategies to help you raise your score and walk in prepared on test day.`;

  return (
    <>
      <Script
        src="https://cdnjs.cloudflare.com/ajax/libs/mathjax/2.7.4/latest.js?config=TeX-MML-AM_CHTML"
        strategy="afterInteractive"
        onLoad={() => void runTypeset()}
      />
      <div className="page-title-area text-white py-5">
        <div className="container text-center">
          <h1>FREE {courseName?.toUpperCase() || "COURSE"} PRACTICE TEST</h1>
          <h2 className="h4">
            {getFreePracticeTestDescription(courseCode)}
          </h2>
          <Breadcrumb
            segments={[...BREADCRUMB_SEGMENTS(courseCode)]}
            segmentLabels={{ 1: courseName || courseCode.toUpperCase() }}
            dynamicTitle={BREADCRUMB_TITLE}
          />
        </div>
      </div>

      <div
        className={`${
          subjectSelected ? freeTestStyles.activeTestContainer : "container"
        } pt-4`}
        ref={testTopRef}
      >
        <div
          className={`row g-4 ${
            subjectSelected ? freeTestStyles.activeTestRow : ""
          }`}
        >
          {headerSlot ? (
            <div className={`col-12 ${freeTestStyles.activeTestHeader}`}>
              {headerSlot}
            </div>
          ) : null}

          {!subjectSelected ? (
            <div className="col-12">
              <TestRulesIntro variant="practice" courseName={howToCourseName} />
            </div>
          ) : null}

          {!subjectSelected ? (
            <section className={`col-12 ${freeTestStyles.subjectChooser}`} aria-labelledby="subject-heading">
              <h2 id="subject-heading">{categoryNames.length === 1 ? "Start your practice" : "Choose a subject"}</h2>
              <p>{categoryNames.length === 1 ? "Select the subject below to begin your practice test." : "Focus your practice on one subject at a time."}</p>
              <div className={`${freeTestStyles.subjectGrid} ${categoryNames.length === 1 ? freeTestStyles.subjectGridSingle : ""}`}>
                {categoryNames.map((name, index) => (
                  <Link
                    key={name}
                    href={getFreePracticeTestSubjectHref(courseCode, name)}
                    scroll={false}
                    className={freeTestStyles.subjectCard}
                    onClick={() => openSubject(index)}
                  >
                    <i className="bi bi-journal-text" aria-hidden="true" />
                    <span><strong>{name}</strong><small>{questionsByCategory[name]?.length ?? 0} questions</small></span>
                    <i className="bi bi-arrow-right" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {!subjectSelected && hasFreePredTest ? (
            <div className={`col-12 ${freeTestStyles.subjectChooserPromo}`}>
              <section className={freeTestStyles.subjectPredictionCard}>
                <div
                  className={freeTestStyles.subjectPredictionIcon}
                  aria-hidden="true"
                >
                  <i className="bi bi-speedometer2" />
                </div>
                <div className={freeTestStyles.subjectPredictionCopy}>
                  <p>Ready for the complete picture?</p>
                  <h2>Predict your {courseName || "exam"} score</h2>
                  <span>
                    Combine every section in one realistic test and get an
                    estimated score before exam day.
                  </span>
                </div>
                <Link
                  href={getCourseFreePredictionTestHref(courseCode)}
                  className={freeTestStyles.subjectPredictionButton}
                >
                  {courseName?.trim()
                    ? `Take Free ${courseName.trim()} Prediction Test`
                    : "Take Free Prediction Test"}
                  <i className="bi bi-arrow-right" aria-hidden="true" />
                </Link>
              </section>
            </div>
          ) : null}

          {subjectSelected ? (
            <div className="col-12 d-xl-none">
              <SubjectSwitcher
                categoryNames={categoryNames}
                activeCategory={activeCategory}
                questionCounts={questionCounts}
                answeredCounts={answeredCounts}
                submittedCategories={submittedCategories}
                onSelectCategory={switchSubject}
                courseCode={courseCode}
              />
            </div>
          ) : null}

          {subjectSelected ? (
            <aside
              className={`d-none d-xl-block ${freeTestStyles.subjectsColumn}`}
            >
              <SubjectSwitcher
                categoryNames={categoryNames}
                activeCategory={activeCategory}
                questionCounts={questionCounts}
                answeredCounts={answeredCounts}
                submittedCategories={submittedCategories}
                onSelectCategory={switchSubject}
                courseCode={courseCode}
              />
            </aside>
          ) : null}

          <div
            className={`col-lg-8 ${freeTestStyles.questionsColumn}`}
            hidden={!subjectSelected}
          >
            {/* Test Questions Section — all categories stay mounted to avoid re-typesetting on switch */}
            <div
              ref={mathContentRef}
              className={`${freeTestStyles.categoryPanels} ${
                mathJaxReady ? "" : freeTestStyles.categoryPanelsLoading
              }`}
            >
              {categoryNames.map((catName, catIdx) => {
                const categoryDescription = getCategoryDescription(
                  ft_categories,
                  catName,
                );
                const catQuestions = questionsByCategory[catName] || [];
                const catState = categoryStates[catIdx] ?? {
                  submitted: false,
                  results: null,
                };
                const catSubmitted = catState.submitted;
                const catResults = catState.results;
                const catFeedback = catResults
                  ? getScoreFeedback(catResults.percentage)
                  : null;
                const isActive = catIdx === activeCategory;
                const catAnsweredCount = getAnsweredCount(catIdx, catQuestions);
                const catTotalQuestions = catQuestions.length;
                const catProgress =
                  catTotalQuestions > 0
                    ? Math.round(
                        (catAnsweredCount / catTotalQuestions) * 100,
                      )
                    : 0;

                return (
                  <div
                    key={catIdx}
                    style={
                      isActive ? ACTIVE_CATEGORY_STYLE : INACTIVE_CATEGORY_STYLE
                    }
                    aria-hidden={!isActive}
                  >
                    {/* Questions stay mounted (hidden when submitted) so MathJax isn't re-run on retake */}
                    <div className={catSubmitted ? "d-none" : undefined}>
                      {catQuestions.length > 0 ? (
                        <>
                          <div className="card shadow-sm border-0 mb-4 p-4 rounded-3">
                              <div className="d-flex justify-content-between align-items-center mb-2">
                                <span className="fw-semibold text-secondary">
                                  Section:{" "}
                                  <span style={{ color: "#002341" }}>
                                    {catName}
                                  </span>
                                </span>
                                <span
                                  className="fw-semibold"
                                  style={{ color: "#e58a34" }}
                                >
                                  {catAnsweredCount} of {catTotalQuestions}{" "}
                                  Questions Answered
                                </span>
                              </div>
                              <div
                                className="progress"
                                style={{ height: "10px", borderRadius: "5px" }}
                              >
                                <div
                                  className="progress-bar progress-bar-striped progress-bar-animated"
                                  role="progressbar"
                                  style={{
                                    width: `${catProgress}%`,
                                    backgroundColor: "#e58a34",
                                  }}
                                  aria-valuenow={catProgress}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                ></div>
                              </div>
                            </div>

                            {categoryDescription ? (
                              <CategoryDescription html={categoryDescription} />
                            ) : null}

                            {catQuestions.map((pq, qIdx) => {
                              const options = pq.options;
                              const q = pq.question;

                              const isAnswered =
                                userAnswers[`${catIdx}-${qIdx}`] !== undefined;

                              return (
                                <div
                                  key={q.id || qIdx}
                                  className="card mb-4 border-0 shadow-sm rounded-3 overflow-hidden transition-all"
                                  style={{
                                    borderLeft: isAnswered
                                      ? "5px solid #e58a34"
                                      : "5px solid #dee2e6",
                                  }}
                                >
                                  <div className="card-body p-4">
                                    {shouldShowStoryPassage(
                                      q,
                                      catQuestions[qIdx - 1]?.question,
                                    ) &&
                                    q.story ? (
                                      <StoryPassage
                                        story={q.story}
                                        storyTitle={q.story_title}
                                      />
                                    ) : null}

                                    <div className="d-flex align-items-start mb-3">
                                      <span
                                        className="badge me-3 px-3 py-2 rounded-3 text-white"
                                        style={{
                                          backgroundColor: isAnswered
                                            ? "#e58a34"
                                            : "#6c757d",
                                        }}
                                      >
                                        Q {qIdx + 1}
                                      </span>
                                      <div className="fw-bold mb-0 lh-base text-dark pt-1 flex-grow-1">
                                        <QuestionHtml html={q.question} />
                                      </div>
                                    </div>

                                    <div className="options-container mt-4 ps-lg-5">
                                      <div className="row g-2">
                                        {options.map((opt, oIdx) => {
                                          const isSelected =
                                            userAnswers[
                                              `${catIdx}-${qIdx}`
                                            ] === oIdx;
                                          return (
                                            <div key={oIdx} className="col-12">
                                              <label
                                                htmlFor={`q-${catIdx}-${qIdx}-o-${oIdx}`}
                                                className={`d-flex align-items-center p-3 rounded-3 border cursor-pointer w-100 mb-0 ${freeTestStyles.optionLabel} ${
                                                  isSelected
                                                    ? freeTestStyles.optionLabelSelected
                                                    : ""
                                                }`}
                                              >
                                                <input
                                                  className="visually-hidden"
                                                  type="radio"
                                                  name={`q-${catIdx}-${qIdx}`}
                                                  id={`q-${catIdx}-${qIdx}-o-${oIdx}`}
                                                  checked={isSelected}
                                                  onChange={() =>
                                                    handleAnswerChange(
                                                      catIdx,
                                                      qIdx,
                                                      oIdx,
                                                    )
                                                  }
                                                />
                                                <span
                                                  className={`flex-shrink-0 ${freeTestStyles.optionRadio} ${
                                                    isSelected
                                                      ? freeTestStyles.optionRadioSelected
                                                      : ""
                                                  }`}
                                                  aria-hidden="true"
                                                />
                                                <span className="ms-3 text-dark fw-medium flex-grow-1">
                                                  <QuestionHtml html={opt} />
                                                </span>
                                              </label>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}

                            <div className="text-center my-5 d-flex justify-content-center align-items-center gap-3">
                              <button
                                onClick={submitTest}
                                className="btn btn-lg px-5 py-3 fw-bold text-white shadow-sm"
                                style={{
                                  backgroundColor: "#e58a34",
                                  borderColor: "#e58a34",
                                  borderRadius: "30px",
                                }}
                                disabled={catAnsweredCount === 0}
                              >
                                Submit {catName}
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="card shadow-sm border-0 p-5 text-center rounded-3">
                            <div className="text-muted mb-3">
                              <i className="bi bi-journal-x fs-1"></i>
                            </div>
                            <h4 className="fw-bold">No Questions Found</h4>
                            <p className="text-muted">
                              There are no practice questions loaded in this
                              section yet.
                            </p>
                          </div>
                        )}
                    </div>

                    {catResults && catFeedback && (
                      <div
                        className={
                          catSubmitted ? "results-container animate-fade-in" : "d-none"
                        }
                      >
                          <h3
                            className="fw-bold mb-4 text-dark"
                            id="review-section"
                          >
                            Question Review
                          </h3>
                          {catResults.results.map((res, i) => (
                            <div
                              key={i}
                              className="card mb-4 border-0 shadow-sm rounded-3 overflow-hidden"
                              style={{
                                borderLeft: res.isCorrect
                                  ? "5px solid #198754"
                                  : "5px solid #dc3545",
                              }}
                            >
                              <div
                                className="px-4 py-3 d-flex justify-content-between align-items-center"
                                style={{
                                  backgroundColor: res.isCorrect
                                    ? "#f4fcf7"
                                    : "#fff5f5",
                                }}
                              >
                                <span className="fw-bold">Question {i + 1}</span>
                                <span
                                  className={`badge px-3 py-2 rounded-pill fw-semibold ${
                                    res.isCorrect
                                      ? "bg-success text-white"
                                      : "bg-danger text-white"
                                  }`}
                                >
                                  {res.isCorrect ? (
                                    <span>
                                      <i className="bi bi-check-circle me-1"></i>{" "}
                                      Correct
                                    </span>
                                  ) : (
                                    <span>
                                      <i className="bi bi-x-circle me-1"></i>{" "}
                                      Incorrect
                                    </span>
                                  )}
                                </span>
                              </div>

                              <div className="card-body p-4">
                                {shouldShowStoryPassageForResult(
                                  res,
                                  i > 0 ? catResults.results[i - 1] : undefined,
                                ) && res.story ? (
                                  <StoryPassage
                                    story={res.story}
                                    storyTitle={res.story_title}
                                  />
                                ) : null}

                                <div className="fw-semibold text-dark mb-4">
                                  <QuestionHtml html={res.question} />
                                </div>
                                <div className="row g-2">
                                  {res.options.map((opt, oIdx) => {
                                    let cardBg = "#fff";
                                    let borderCol = "#dee2e6";
                                    let textCol = "text-dark";
                                    let icon = null;

                                    if (oIdx === res.correctAnswer) {
                                      cardBg = "#e8f5e9";
                                      borderCol = "#2e7d32";
                                      textCol = "text-success fw-bold";
                                      icon = (
                                        <i className="bi bi-check-circle-fill me-2 text-success"></i>
                                      );
                                    } else if (
                                      res.userAnswer !== null &&
                                      oIdx === res.userAnswer &&
                                      !res.isCorrect
                                    ) {
                                      cardBg = "#ffebee";
                                      borderCol = "#c62828";
                                      textCol = "text-danger fw-bold";
                                      icon = (
                                        <i className="bi bi-x-circle-fill me-2 text-danger"></i>
                                      );
                                    }

                                    return (
                                      <div key={oIdx} className="col-12">
                                        <div
                                          className="d-flex align-items-center p-3 rounded-3 border"
                                          style={{
                                            backgroundColor: cardBg,
                                            borderColor: borderCol,
                                          }}
                                        >
                                          <span
                                            className={`flex-grow-1 d-flex align-items-center gap-2 ${textCol}`}
                                          >
                                            <span className="text-muted flex-shrink-0">
                                              {String.fromCharCode(65 + oIdx)}.
                                            </span>
                                            <QuestionHtml
                                              html={opt}
                                              className={
                                                freeTestStyles.resultOptionHtml
                                              }
                                            />
                                          </span>
                                          {icon}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          ))}

                          <div
                            ref={
                              isActive && catSubmitted
                                ? resultsActionsRef
                                : undefined
                            }
                            className="text-center my-5 d-flex justify-content-center align-items-center gap-3 flex-wrap"
                          >
                            <button
                              onClick={retakeTest}
                              className="btn btn-outline-secondary px-4 py-3 fw-bold"
                              style={{ borderRadius: "30px" }}
                            >
                              <i className="bi bi-arrow-clockwise me-2"></i>{" "}
                              Retake This Test
                            </button>

                            <Link
                              href={`/courses/${encodeURIComponent(courseCode)}`}
                              className="btn px-4 py-3 fw-bold text-white shadow-sm"
                              style={{
                                backgroundColor: "#002341",
                                borderColor: "#002341",
                                borderRadius: "30px",
                              }}
                            >
                              Back to Course Overview
                            </Link>

                            <button
                              onClick={scrollToTestTop}
                              className="btn btn-light px-4 py-3 fw-semibold border"
                              style={{ borderRadius: "30px" }}
                              title="Go to Top"
                            >
                              <i className="bi bi-arrow-up me-1"></i> Top
                            </button>
                          </div>
                        </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div
            ref={resultsSectionRef}
            hidden={!subjectSelected}
            className={`col-lg-4 align-self-start ${freeTestStyles.resultsColumn} ${freeTestStyles.resultsScrollTarget}`}
          >
            <FreeTestSidebar
              activeCategoryName={activeCategoryName}
              testSubmitted={testSubmitted}
              testResults={testResults}
              feedback={feedback}
              answeredCount={answeredCount}
              totalQuestions={totalQuestions}
              progressPercentage={progressPercentage}
            />
            {packagesByService && (
              <div className={`mt-4 ${prepStyles.prepStack}`}>
                <div className={prepStyles.prepIntro}>
                  <div className={prepStyles.prepIntroHeader}>
                    <i className={`bi bi-stars ${prepStyles.prepIntroIcon}`} />
                    <h2 className={prepStyles.prepIntroTitle}>
                      {prepIntroTitle}
                    </h2>
                  </div>
                  <p className={prepStyles.prepIntroText}>{prepIntroText}</p>
                  <ul className={prepStyles.prepIntroBenefits}>
                    <li>
                      <i className="bi bi-check-circle-fill" />
                      Expert-led instruction
                    </li>
                    <li>
                      <i className="bi bi-check-circle-fill" />
                      Flexible learning formats
                    </li>
                    <li>
                      <i className="bi bi-check-circle-fill" />
                      Proven score improvement
                    </li>
                    <li>
                      <i className="bi bi-check-circle-fill" />
                      Homeworks
                    </li>
                    <li>
                      <i className="bi bi-check-circle-fill" />
                      Practice Tests
                    </li>
                    <li>
                      <i className="bi bi-check-circle-fill" />
                      Video Tutorials/Video Lessons
                    </li>
                    <li>
                      <i className="bi bi-check-circle-fill" />
                      Full unlimited real-world prediction tests
                    </li>
                  </ul>
                </div>
                <CoursePricingPanel
                  courseCode={courseCode}
                  packagesByService={packagesByService}
                  embedded
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default FreeTest;
