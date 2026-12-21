/**
 * Suggestions (docs/content/PERSONALIZATION_SPEC.md): an on-device learner
 * model. Nothing here is shown to learners yet, nothing is stored, and
 * nothing leaves the device.
 */
export { estimateSkill, traceStep } from './knowledgeTracing';
export { observationsFrom, readingResultsFrom, skillContentFrom, type SkillContent } from './observations';
export { learnerModel, practiceFor, readingSuggestion, type LearnerModel } from './suggest';
export { SKILLS, type Skill } from './rules';
export type { Band, Observation, ReadingResult, SkillEstimate, Suggestion, SuggestionReason } from './types';
