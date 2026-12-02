// Document types: what a writer can create, the metadata fields each one carries
// (shown in the Inspector), and the starter body the template inserts.

export type FieldKind = 'text' | 'longtext' | 'list' | 'number' | 'link' | 'links' | 'image';

export type FieldDef = { key: string; label: string; kind: FieldKind; hint?: string };

export type DocType = {
  id: string;
  name: string;
  icon: string;
  group: 'Writing' | 'Concept' | 'Narrative' | 'World' | 'Characters' | 'Dialogue' | 'Quests' | 'Text' | 'Docs';
  /** Default top-level folder for new documents of this type. */
  folder: string;
  fields: FieldDef[];
  body: string;
};

export const DOC_TYPES: DocType[] = [
  { id: 'text', name: 'Text', icon: '📄', group: 'Writing', folder: 'Manuscript', fields: [], body: '' },
  { id: 'scene', name: 'Scene', icon: '🎬', group: 'Writing', folder: 'Manuscript',
    fields: [
      { key: 'pov', label: 'POV character', kind: 'link' },
      { key: 'location', label: 'Location', kind: 'link' },
      { key: 'characters', label: 'Characters', kind: 'links' },
    ],
    body: '' },
  { id: 'note', name: 'Note / Idea', icon: '💡', group: 'Writing', folder: 'Ideas', fields: [], body: '' },

  { id: 'pitch', name: 'Game Pitch', icon: '🚀', group: 'Concept', folder: 'Concept',
    fields: [
      { key: 'genre', label: 'Genre', kind: 'text' },
      { key: 'platforms', label: 'Platforms', kind: 'list' },
      { key: 'audience', label: 'Audience', kind: 'text' },
      { key: 'comparables', label: 'Comparable games', kind: 'list' },
    ],
    body: '## Logline\n\n\n## The fantasy\n\nWhat does the player get to be or do?\n\n## Core loop\n\n\n## Hook\n\nWhy this, why now?\n\n## Tone\n\n' },
  { id: 'pillars', name: 'Design Pillars', icon: '🏛️', group: 'Concept', folder: 'Concept', fields: [],
    body: '## Pillar 1\n\n**We do:** \n\n**We don\'t:** \n\n## Pillar 2\n\n\n## Pillar 3\n\n' },
  { id: 'moodboard', name: 'Mood Board', icon: '🖼️', group: 'Concept', folder: 'Concept', fields: [],
    body: 'Drop reference images here.\n\n' },

  { id: 'arc', name: 'Story Arc', icon: '📈', group: 'Narrative', folder: 'Narrative',
    fields: [
      { key: 'act', label: 'Act', kind: 'text' },
      { key: 'characters', label: 'Characters', kind: 'links' },
    ],
    body: '## Premise\n\n\n## Beats\n\n1. \n2. \n3. \n\n## Theme\n\n\n## Player agency\n\nWhere can the player change the outcome?\n\n' },
  { id: 'beat', name: 'Story Beat', icon: '🥁', group: 'Narrative', folder: 'Narrative',
    fields: [
      { key: 'act', label: 'Act', kind: 'text' },
      { key: 'order', label: 'Order', kind: 'number' },
      { key: 'quests', label: 'Quests', kind: 'links' },
      { key: 'dialogue', label: 'Dialogue', kind: 'links' },
    ],
    body: '## What happens\n\n\n## What the player learns\n\n\n## Emotional target\n\n' },

  { id: 'character', name: 'Character', icon: '🧑', group: 'Characters', folder: 'Characters',
    fields: [
      { key: 'portrait', label: 'Portrait', kind: 'image' },
      { key: 'role', label: 'Role', kind: 'text', hint: 'Protagonist, companion, vendor…' },
      { key: 'faction', label: 'Faction', kind: 'link' },
      { key: 'speaker_id', label: 'Speaker ID', kind: 'text', hint: 'Name used in dialogue, e.g. MIRA' },
      { key: 'relationships', label: 'Relationships', kind: 'list', hint: 'Name: relationship' },
    ],
    body: '## Overview\n\n\n## Want vs. need\n\n**Wants:** \n\n**Needs:** \n\n## Voice\n\nHow do they talk? Pet phrases, vocabulary, rhythm.\n\n> Sample line: \n\n## Backstory\n\n\n## Arc\n\n\n## Gameplay role\n\n' },

  { id: 'location', name: 'Location', icon: '🗺️', group: 'World', folder: 'World/Locations',
    fields: [
      { key: 'image', label: 'Key art / map', kind: 'image' },
      { key: 'region', label: 'Region', kind: 'link' },
      { key: 'factions', label: 'Factions', kind: 'links' },
    ],
    body: '## Description\n\n\n## History\n\n\n## Sights, sounds, smells\n\n\n## Gameplay notes\n\n' },
  { id: 'faction', name: 'Faction', icon: '⚔️', group: 'World', folder: 'World/Factions',
    fields: [
      { key: 'leader', label: 'Leader', kind: 'link' },
      { key: 'allies', label: 'Allies', kind: 'links' },
      { key: 'enemies', label: 'Enemies', kind: 'links' },
    ],
    body: '## Who they are\n\n\n## What they want\n\n\n## Symbols & look\n\n\n## Relationship with the player\n\n' },
  { id: 'item', name: 'Item / Artifact', icon: '🗝️', group: 'World', folder: 'World/Items',
    fields: [
      { key: 'image', label: 'Image', kind: 'image' },
      { key: 'rarity', label: 'Rarity', kind: 'text' },
    ],
    body: '## Description\n\n\n## Lore\n\n\n## In-game text\n\n' },
  { id: 'lore', name: 'Lore Entry', icon: '📜', group: 'World', folder: 'World/Lore',
    fields: [{ key: 'era', label: 'Era', kind: 'text' }],
    body: '' },
  { id: 'event', name: 'Timeline Event', icon: '⏳', group: 'World', folder: 'World/Timeline',
    fields: [
      { key: 'date', label: 'In-world date', kind: 'text' },
      { key: 'sort', label: 'Sort key', kind: 'number', hint: 'Number used to order the timeline' },
      { key: 'involved', label: 'Involved', kind: 'links' },
    ],
    body: '## What happened\n\n\n## Consequences\n\n' },
  { id: 'environment', name: 'Environmental Story', icon: '🏚️', group: 'World', folder: 'World/Environments',
    fields: [
      { key: 'image', label: 'Concept / screenshot', kind: 'image' },
      { key: 'location', label: 'Location', kind: 'link' },
    ],
    body: '## What happened here\n\nThe story the space tells.\n\n## What the player should infer\n\n- \n\n## Props & clues\n\n1. \n\n## Audio / lighting cues\n\n' },

  { id: 'dialogue', name: 'Dialogue', icon: '💬', group: 'Dialogue', folder: 'Dialogue',
    fields: [
      { key: 'start', label: 'Start node', kind: 'text' },
      { key: 'characters', label: 'Characters', kind: 'links' },
      { key: 'location', label: 'Location', kind: 'link' },
      { key: 'quest', label: 'Quest', kind: 'link' },
    ],
    body: '## start\n\nSPEAKER: First line. #mood:neutral\n\n- "A choice" -> next\n\n## next\n\nSPEAKER: Reply.\n' },
  { id: 'barks', name: 'Barks', icon: '📢', group: 'Dialogue', folder: 'Dialogue/Barks',
    fields: [{ key: 'speaker', label: 'Speaker', kind: 'link' }],
    body: '## Combat\n\n- \n\n## Idle\n\n- \n\n## Spotted player\n\n- \n' },

  { id: 'quest', name: 'Quest', icon: '🧭', group: 'Quests', folder: 'Quests',
    fields: [
      { key: 'giver', label: 'Quest giver', kind: 'link' },
      { key: 'quest_type', label: 'Type', kind: 'text', hint: 'Main, side, faction…' },
      { key: 'prerequisites', label: 'Prerequisites', kind: 'links', hint: 'Quests that must be done first' },
      { key: 'locations', label: 'Locations', kind: 'links' },
      { key: 'dialogue', label: 'Dialogue', kind: 'links' },
      { key: 'rewards', label: 'Rewards', kind: 'list' },
    ],
    body: '## Summary\n\n\n## Hook\n\nHow does the player find this quest?\n\n## Objectives\n\n1. \n\n## Steps\n\n### Step 1\n\n\n## Fail states\n\n\n## Outcomes\n\n' },

  { id: 'strings', name: 'String Table', icon: '🔤', group: 'Text', folder: 'Strings',
    fields: [{ key: 'default_limit', label: 'Default char limit', kind: 'number' }],
    body: '### UI_EXAMPLE_TITLE\n\nExample text.\n\n- context: Main menu title\n- limit: 24\n' },
  { id: 'codex', name: 'Codex Entry', icon: '📘', group: 'Text', folder: 'Strings/Codex',
    fields: [{ key: 'unlock', label: 'Unlocked by', kind: 'text' }],
    body: '' },

  { id: 'bible', name: 'Narrative Doc', icon: '📚', group: 'Docs', folder: 'Docs', fields: [], body: '' },
  { id: 'styleguide', name: 'Style Guide', icon: '✒️', group: 'Docs', folder: 'Docs', fields: [],
    body: '## Voice & tone\n\n\n## Naming conventions\n\n\n## Words we use / avoid\n\n\n## Formatting rules\n\n' },
  { id: 'glossary', name: 'Glossary', icon: '🔎', group: 'Docs', folder: 'Docs', fields: [],
    body: '**Term** — definition\n\n' },
];

export const DOC_TYPE_MAP: Record<string, DocType> = Object.fromEntries(DOC_TYPES.map((t) => [t.id, t]));

export function docType(id: string | undefined): DocType {
  return DOC_TYPE_MAP[id ?? 'text'] ?? DOC_TYPE_MAP.text;
}

/** Top-level folders created for every new project, in binder order. */
export const DEFAULT_FOLDERS = [
  'Concept', 'Narrative', 'Manuscript', 'Characters', 'World', 'Dialogue', 'Quests', 'Strings', 'Docs', 'Ideas', 'Research',
];

export const DEFAULT_STATUSES = ['Idea', 'Draft', 'In Review', 'Revised', 'Approved', 'Locked'];

export const DEFAULT_LABELS = [
  { name: 'Main story', color: '#e5484d' },
  { name: 'Side content', color: '#3e63dd' },
  { name: 'World', color: '#30a46c' },
  { name: 'Placeholder', color: '#f5d90a' },
  { name: 'Cut', color: '#8b8d98' },
];
