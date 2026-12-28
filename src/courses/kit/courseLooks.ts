/**
 * Each course's section tints and icons, by course id and section id. The
 * brand book has colours for Our World's four sections only, so every other
 * course's sections use the same four tints in order, each beside its own icon
 * and name, as the brand book asks. Icons come from the design system's set.
 *
 * Pure data with no imports (so the build's config loader can read it), so the course's content (a preview
 * chunk), the build's outline of the course (tools/outline/build.ts) and the
 * pages that list courses without loading them all read the one list.
 */
export const COURSE_SECTION_LOOKS = {
  'digital-world': {
    'thinking-machines': { tone: 'history', icon: 'Lightbulb' },
    'who-builds-ai': { tone: 'geography', icon: 'Globe' },
    'ai-in-daily-life': { tone: 'culture', icon: 'Users' },
    'truth-and-power': { tone: 'civics', icon: 'Scale' },
  },
  'southeast-asia-through-time': {
    'evidence-and-connections': { tone: 'history', icon: 'Search' },
    'sea-routes-and-states': { tone: 'history', icon: 'Map' },
    'mainland-and-island-kingdoms': { tone: 'history', icon: 'Landmark' },
    'ports-faiths-and-merchants': { tone: 'history', icon: 'Globe' },
    'conquest-and-reform': { tone: 'history', icon: 'Landmark' },
    'colonial-economies': { tone: 'history', icon: 'Package' },
    'national-movements': { tone: 'history', icon: 'BookOpen' },
    'regional-conflicts': { tone: 'history', icon: 'Map' },
    'politics-and-recovery': { tone: 'history', icon: 'Users' },
    'trade-and-power': { tone: 'geography', icon: 'Package' },
    'war-and-independence': { tone: 'culture', icon: 'Landmark' },
    'memory-and-shared-histories': { tone: 'civics', icon: 'Users' },
  },
  'art-architecture-society': {
    'objects-making-power': { tone: 'history', icon: 'Palette' },
    'buildings-belief-places': { tone: 'geography', icon: 'Landmark' },
    'stories-lives-memory': { tone: 'culture', icon: 'BookOpen' },
    'museums-heritage-connections': { tone: 'civics', icon: 'Globe' },
  },
  'world-geography': {
    'explaining-places': { tone: 'history', icon: 'Map' },
    'plates-and-hazards': { tone: 'geography', icon: 'Globe' },
    'rivers-and-coasts': { tone: 'culture', icon: 'Map' },
    'land-water-climate': { tone: 'civics', icon: 'Globe' },
    'ecosystems-and-conservation': { tone: 'history', icon: 'Sprout' },
    'population-movement-cities': { tone: 'geography', icon: 'Users' },
    'migration-and-borders': { tone: 'culture', icon: 'Map' },
    'urban-life': { tone: 'civics', icon: 'Landmark' },
    'food-and-water': { tone: 'history', icon: 'Sprout' },
    'development-and-inequality': { tone: 'geography', icon: 'Scale' },
    'resources-global-connections': { tone: 'culture', icon: 'Package' },
    'climate-and-planning': { tone: 'civics', icon: 'Search' },
  },
  'world-history': {
    'first-communities': { tone: 'history', icon: 'Sprout' },
    'early-states': { tone: 'geography', icon: 'Landmark' },
    'empires-and-frontiers': { tone: 'culture', icon: 'Map' },
    'knowledge-and-cities': { tone: 'civics', icon: 'BookOpen' },
    'land-and-sea': { tone: 'history', icon: 'Globe' },
    'oceans-and-empires': { tone: 'geography', icon: 'Map' },
    'atlantic-and-asian-worlds': { tone: 'geography', icon: 'Package' },
    'revolutions-and-industry': { tone: 'culture', icon: 'Users' },
    'nations-and-empires': { tone: 'history', icon: 'Landmark' },
    'first-world-war': { tone: 'culture', icon: 'BookOpen' },
    'war-and-independence-world': { tone: 'civics', icon: 'Scale' },
    'cold-war-and-globalisation': { tone: 'geography', icon: 'Globe' },
  },
  'east-asian-history': {
    'early-east-asia': { tone: 'history', icon: 'Sprout' },
    'han-and-yamato': { tone: 'geography', icon: 'Map' },
    'tang-silla-heian': { tone: 'culture', icon: 'BookOpen' },
    'song-and-yuan': { tone: 'civics', icon: 'Globe' },
    'ming-and-joseon': { tone: 'history', icon: 'Landmark' },
    'edo-and-qing': { tone: 'geography', icon: 'Package' },
    'treaties-and-meiji': { tone: 'culture', icon: 'Scale' },
    'republic-and-empire': { tone: 'civics', icon: 'Users' },
    'war-in-east-asia': { tone: 'history', icon: 'Map' },
    'postwar-east-asia': { tone: 'geography', icon: 'Landmark' },
    'east-asia-to-2000': { tone: 'culture', icon: 'BookOpen' },
  },
} as const;
