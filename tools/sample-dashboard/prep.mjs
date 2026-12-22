// Adds the sample-only quiz switch to a pinned copy of the site's code.
import { readFileSync, writeFileSync, copyFileSync, appendFileSync } from 'node:fs';
const D = 'site/src/courses/class-views/';
const pick = (q) => ({ id: q.id, question: q.question, options: q.options.map((o) => ({ text: o.text, correct: o.correct })) });
const json = (p) => JSON.parse(readFileSync('site/' + p, 'utf8'));
const quiz = json('content/quizzes/history.json');
const lessons = [1, 2, 3, 4, 5, 6, 7].map((n) => { const l = json(`content/lessons/L0${n}.json`); return { id: l.id, number: n, title: l.title, questions: l.read.checks.filter((c) => c.type === 'choice').map((c, i) => pick({ ...c, id: `L${n}-${i}` })) }; });
writeFileSync(D + 'quizSample.json', JSON.stringify({ section: { id: 'history', title: quiz.title, questions: quiz.questions.filter((q) => q.options).map(pick) }, lessons }));
copyFileSync('QuizResults.tsx.txt', D + 'QuizResults.tsx');
appendFileSync(D + 'classViews.css', readFileSync('quiz.css', 'utf8'));
function edit(f, pairs) { let s = readFileSync(D + f, 'utf8'); for (const [a, b, all] of pairs) { const n = s.split(a).length - 1; if (n < 1 || (n > 1 && !all)) throw new Error(`${f}: ${n} of ${a.slice(0, 60)}`); s = s.split(a).join(b); } writeFileSync(D + f, s); }
edit('ClassView.tsx', [
  ["import type { FlatCourses } from './courses';", "import type { FlatCourses } from './courses';\nimport { LearnerQuiz } from './QuizResults';"],
  ['  now?: Date;\n}', '  now?: Date;\n  quiz?: boolean;\n}'],
  ['onRemove, now = new Date() }: ClassViewProps', 'onRemove, now = new Date(), quiz = false }: ClassViewProps'],
  ['onRemove={onRemove} now={now} />', 'onRemove={onRemove} now={now} quiz={quiz} />'],
  ['  onRemove,\n  now,\n}: {', '  onRemove,\n  now,\n  quiz,\n}: {'],
  ['  now: Date;\n})', '  now: Date;\n  quiz: boolean;\n})'],
  ['      <details className="tw-cv-details">', '      {quiz ? <LearnerQuiz learner={learner} /> : null}\n      <details className="tw-cv-details">'],
]);
const note = `<p className="small tw-cv-note">{quiz ? "You see each learner's name, which lessons and steps they finished and when, their quiz answers and scores, and their language and reading level. Not their writing or recordings." : t('classViews.common.whatYouSee')}</p>`;
let p = readFileSync(D + 'ClassViewsPages.tsx', 'utf8');
const at = p.indexOf('export function ProgramPage()'); let head = p.slice(0, at), tail = p.slice(at);
const sub = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('pages: ' + a.slice(0, 70) + ' x' + (s.split(a).length - 1)); return s.replace(a, () => b); };
head = sub(head, "import { UsageSection } from './UsageCharts';", "import { UsageSection } from './UsageCharts';\nimport { QuizClassSummary, QuizSwitch } from './QuizResults';");
tail = sub(tail, '  const [report, setReport] = useState(false);', '  const [report, setReport] = useState(false);\n  const [quiz, setQuiz] = useState(false);');
tail = sub(tail, 'onBack={() => (setOpenClass(null), reload())} i18n={i18n} />', 'onBack={() => (setOpenClass(null), reload())} i18n={i18n} quiz={quiz} onQuiz={setQuiz} />');
tail = sub(tail, '      <AddClass orgKey={key}', '      <QuizSwitch on={quiz} onChange={setQuiz} />\n      <AddClass orgKey={key}');
tail = sub(tail, "<p className=\"small tw-cv-note\">{t('classViews.common.whatYouSee')}</p>", note);
tail = sub(tail, 'function ProgramClass({ orgKey, classId, orgName, onBack, i18n }: { orgKey: string; classId: string; orgName: string; onBack: () => void; i18n: I18nContextValue })', 'function ProgramClass({ orgKey, classId, orgName, onBack, i18n, quiz, onQuiz }: { orgKey: string; classId: string; orgName: string; onBack: () => void; i18n: I18nContextValue; quiz: boolean; onQuiz: (on: boolean) => void })');
tail = sub(tail, '      <ClassView detail={detail} courses={courses} i18n={i18n} onRemove={(learner) => act(', '      <QuizSwitch on={quiz} onChange={onQuiz} />\n      {quiz ? <QuizClassSummary detail={detail} /> : null}\n      <ClassView detail={detail} courses={courses} i18n={i18n} quiz={quiz} onRemove={(learner) => act(');
writeFileSync(D + 'ClassViewsPages.tsx', head + tail);
