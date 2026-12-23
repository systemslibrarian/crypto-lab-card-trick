import {
  withReadingNotes,
  type ReadingData,
  type ReadingPaper,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments';
import readingList from './reading.json';

/** One record of src/reading.json, the page's Further reading list. That list is written into
 * index.html and README.md by scripts/reading-sync.mjs (npm run reading:write). */
export interface ReadingRecord {
  readonly label: string;
  readonly citation: string;
  readonly doi: string | null;
  readonly catalogId: string | null;
  readonly checkedUtc: string;
  readonly officialSource?: string;
  readonly linkLabel?: string;
  readonly noDoiReason?: string;
  readonly note: string;
}

export const READING_LIST: readonly ReadingRecord[] = readingList;

/** Further reading entries that the page also cites from inside an exhibit, by the names the
 * exhibits use, and the short name each card link shows. */
const SOURCES = {
  repeated: { key: '10.48550/arxiv.2511.05111', short: 'Kim and Cetinkaya (2025)' },
  landscape: { key: 'https://eprint.iacr.org/2018/951', short: 'Koch (IACR ePrint 2018/951)' },
} as const;
type SourceName = keyof typeof SOURCES;

const keyOf = (record: ReadingRecord): string => record.doi ?? record.officialSource ?? '';

function recordFor(name: SourceName): ReadingRecord {
  const { key } = SOURCES[name];
  const record = READING_LIST.find((entry) => keyOf(entry) === key);
  if (!record) throw new Error(`An exhibit cites ${key}, which is not in src/reading.json.`);
  return record;
}

function paperFromList(name: SourceName): ReadingPaper {
  const record = recordFor(name);
  return {
    ...(record.doi ? { doi: record.doi } : { url: record.officialSource }),
    cite: record.citation.replace(/\.$/, ''),
    short: SOURCES[name].short,
    library: record.catalogId ?? SOURCES[name].key,
    checkedUtc: record.checkedUtc,
  };
}

/** Exhibit id (an element id on the page) to the Further reading entries its panel cites. Each
 * sentence is also the "Challenge:" part of that entry's note in src/reading.json. */
export const EXHIBIT_NOTES = {
  challenge: [
    {
      paper: 'repeated',
      why: 'The paper studies den Boer’s five-card trick when the cut is biased, and gives the chance that one player guesses the other player’s bit correctly. This Challenge measures that chance for three fixed dealers.',
    },
  ],
} as const;

const EXHIBIT_READING: ReadingData = {
  papers: { repeated: paperFromList('repeated') },
  exhibits: EXHIBIT_NOTES,
  labels: {},
};

export function withReading(id: keyof typeof EXHIBIT_NOTES, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(EXHIBIT_READING, id, card);
}

/** The link an exhibit uses for a Further reading entry: its DOI, or its official source. */
export function readingHref(name: SourceName): string {
  const record = recordFor(name);
  return record.doi ? `https://doi.org/${record.doi}` : record.officialSource!;
}
