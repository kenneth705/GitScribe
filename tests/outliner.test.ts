import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('window', {});
const { compareOutlinerStatus } = await import('../src/app/FolderView');

describe('outliner status sorting', () => {
  it('uses the project workflow order in either direction', () => {
    const workflow = ['Idea', 'Draft', 'In Review', 'Revised', 'Approved', 'Locked'];
    const values = ['Locked', 'Revised', 'Draft', 'Idea', 'Approved', 'In Review'];
    expect(values.sort((a, b) => compareOutlinerStatus(a, b, workflow))).toEqual(workflow);
    expect(values.sort((a, b) => -compareOutlinerStatus(a, b, workflow))).toEqual([...workflow].reverse());
  });

  it('places custom statuses according to their configured position', () => {
    const workflow = ['Backlog', 'Writing', 'Review', 'Done'];
    expect(['Done', 'Writing', 'Backlog', 'Review'].sort((a, b) => compareOutlinerStatus(a, b, workflow))).toEqual(workflow);
  });
});
