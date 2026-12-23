import {
  readingEntries,
  renderReadingSection,
  withReadingNotes,
  type ReadingData,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments';

/** Relevant library sections were read before these notes were written.
 * DOI metadata was verified on 12 December 2026, using DataCite after Crossref
 * returned 404 for the arXiv DOI. */
export const READING_DATA = {
  papers: {
    fourCard: {
      doi: '10.1007/978-3-642-34961-4_36',
      cite:
        'Takaaki Mizuki, Michihito Kumamoto and Hideaki Sone, “The Five-Card Trick Can Be Done with Four Cards,” Lecture Notes in Computer Science, 2012, pp. 598–606',
      short: 'Mizuki, Kumamoto and Sone (2012)',
      library: 'CL16053',
      checkedUtc: '2026-12-12',
    },
    minimal: {
      doi: '10.1007/978-3-662-48797-6_32',
      cite:
        'Alexander Koch, Stefan Walzer and Kevin Härtel, “Card-Based Cryptographic Protocols Using a Minimal Number of Cards,” Lecture Notes in Computer Science, 2015, pp. 783–807',
      short: 'Koch, Walzer and Härtel (2015)',
      library: 'EP2015-0865',
      checkedUtc: '2026-12-12',
    },
    repeated: {
      doi: '10.48550/arxiv.2511.05111',
      cite:
        'Do Hyun Kim and Ahmet Cetinkaya, “Confidentiality in a Card-Based Protocol Under Repeated Biased Shuffles,” arXiv, 2025',
      short: 'Kim and Cetinkaya (2025)',
      library: 'ARX-2511.05111v1',
      checkedUtc: '2026-12-12',
    },
    landscape: {
      url: 'https://eprint.iacr.org/2018/951',
      cite:
        'Alexander Koch, “The Landscape of Optimal Card-based Protocols,” Cryptology ePrint Archive, Report 2018/951, 2018',
      short: 'Koch (IACR ePrint 2018/951)',
      library: 'EP2018-0951',
      checkedUtc: '2026-12-12',
    },
  },
  exhibits: {
    'panel-protocol': [
      { paper: 'fourCard', why: 'Section 1.1 and the protocol show how the later four-card construction changes both the shuffle and read-off rather than merely shrinking this five-card cut.' },
      { paper: 'minimal', why: 'The construction and lower-bound sections distinguish committed-format protocols from this open-reveal five-card procedure.' },
    ],
    'panel-break': [
      { paper: 'repeated', why: 'Sections 2–4 state the fair-input, fixed-player and repeated biased-shuffle model needed to interpret biased-cut leakage.' },
    ],
    'panel-compare': [
      { paper: 'landscape', why: 'The introduction and Table 1 compare card count, runtime and shuffle restrictions across optimal committed-format protocols.' },
    ],
    challenge: [
      { paper: 'repeated', why: 'The paper studies den Boer’s five-card trick when the cut is biased, and gives the chance that one player guesses the other player’s bit correctly. This Challenge measures that chance for three fixed dealers.' },
    ],
  },
  labels: {
    'panel-protocol': 'Perform and Correctness',
    'panel-break': 'Break it',
    'panel-compare': 'Compare',
    challenge: 'Challenge',
  },
} as const satisfies ReadingData;

export function withReading(id: string, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(READING_DATA, id, card);
}

export function readingSectionMarkup(): string {
  return renderReadingSection(READING_DATA);
}

export function readingSources() {
  return readingEntries(READING_DATA);
}

export function readingHref(id: keyof typeof READING_DATA.papers): string {
  const paper = READING_DATA.papers[id];
  return 'doi' in paper ? `https://doi.org/${paper.doi}` : paper.url;
}
