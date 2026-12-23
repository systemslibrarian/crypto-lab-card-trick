import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXHIBIT_NOTES, READING_LIST, readingHref, withReading } from './reading.js';

const indexHtml = readFileSync(resolve('index.html'), 'utf8');
const readme = readFileSync(resolve('README.md'), 'utf8');
const expectedDois = [
  '10.1007/3-540-46885-4_23',
  '10.1007/978-3-642-34961-4_36',
  '10.1007/978-3-662-48797-6_32',
  '10.48550/arxiv.2511.05111',
  '10.4230/LIPIcs.FUN.2021.17',
  '10.1145/28395.28420',
];
/** The exhibit names a Further reading label may use, and the tabs on the page they stand for. */
const exhibitTabs: Readonly<Record<string, readonly string[]>> = {
  'Perform and Correctness': ['tab-protocol', 'tab-why'],
  'Break it': ['tab-break'],
  Compare: ['tab-compare'],
  Challenge: ['tab-challenge'],
};

/** The generated Further reading block of a file, between its two markers. */
function generatedBlock(text: string): string {
  const start = text.indexOf('<!-- BEGIN GENERATED FURTHER READING -->');
  const end = text.indexOf('<!-- END GENERATED FURTHER READING -->');
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return text.slice(start, end);
}

function expectInOrder(block: string): void {
  let previous = -1;
  for (const paper of READING_LIST) {
    const marker = paper.doi ? `doi:${paper.doi}` : paper.officialSource!;
    const at = block.indexOf(marker);
    expect(at).toBeGreaterThan(previous);
    previous = at;
  }
}

describe('Further reading data', () => {
  it('pins the reviewed DOI and official-source set in rendered order', () => {
    expect(READING_LIST.flatMap((paper) => (paper.doi ? [paper.doi] : []))).toEqual(expectedDois);
    expect(READING_LIST.flatMap((paper) => (paper.doi ? [] : [paper.officialSource]))).toEqual([
      'https://eprint.iacr.org/2018/951',
    ]);
    expect(readingHref('landscape')).toBe('https://eprint.iacr.org/2018/951');
    const block = generatedBlock(indexHtml);
    expect(block).toContain('<section id="further-reading"');
    expectInOrder(block);
  });

  it('maps every note to a real exhibit and keeps Challenge notes free of decimal fractions', () => {
    for (const id of Object.keys(EXHIBIT_NOTES)) expect(indexHtml).toContain(`id="${id}"`);
    for (const paper of READING_LIST) {
      const names = paper.label.split(' — ')[0]!.split(', ');
      for (const name of names) {
        expect(Object.keys(exhibitTabs)).toContain(name);
        for (const tab of exhibitTabs[name]!) expect(indexHtml).toContain(`id="${tab}"`);
        expect(paper.note).toContain(`${name}: `);
      }
    }
    for (const entry of EXHIBIT_NOTES.challenge) {
      expect(entry.why).not.toMatch(/\b\d+\.\d+\b/);
      const record = READING_LIST.find((paper) => paper.doi === '10.48550/arxiv.2511.05111')!;
      expect(record.note).toContain(`Challenge: ${entry.why}`);
    }
    const card = withReading('challenge', { construction: 'c', game: 'g', budget: 'b', predict: 'p' });
    expect(card.notes).toEqual([
      `Read: Do Hyun Kim and Ahmet Cetinkaya, “Confidentiality in a Card-Based Protocol Under Repeated Biased Shuffles,” arXiv, 2025. ${EXHIBIT_NOTES.challenge[0].why}`,
    ]);
    expect(card.links).toEqual([
      { href: 'https://doi.org/10.48550/arxiv.2511.05111', label: 'Kim and Cetinkaya (2025), via its DOI' },
    ]);
  });

  it('keeps the README source list synchronized with the data module', () => {
    const block = generatedBlock(readme);
    for (const paper of READING_LIST) {
      const marker = paper.doi ? `doi:${paper.doi}` : paper.officialSource!;
      expect(block).toContain(marker);
    }
    expectInOrder(block);
  });
});
