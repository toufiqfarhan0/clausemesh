// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { LandingPage } from '@/components/LandingPage';
import { PitchDeckClient } from '@/components/PitchDeckClient';
import { WorkbenchClient } from '@/components/WorkbenchClient';
import { buildLiveCorpusSpecs } from '@/lib/preset-view-data';

afterEach(() => {
  cleanup();
});

describe('ClauseMesh Dusk & Neo-Grid UI components', () => {
  const specs = buildLiveCorpusSpecs();

  it('renders Dusk LandingPage with interactive 4-stage Tour tabs and architecture/corpus cards', () => {
    render(<LandingPage specs={specs} subqOnline />);
    expect(screen.getByText('Read the whole data room calmly.')).toBeTruthy();
    expect(screen.getByText(/Best Document Intelligence/i)).toBeTruthy();
    expect(screen.getAllByText(/Northstar \/ HelioData M&A Data Room/i).length).toBeGreaterThanOrEqual(2);
    const conflictsTab = screen.getByRole('tab', { name: /Conflicts/i });
    fireEvent.click(conflictsTab);
    expect(screen.getByText('Cross-document contradiction')).toBeTruthy();
  }, 15000);

  it('renders Mat PitchDeckClient and steps slides cleanly', () => {
    render(<PitchDeckClient specs={specs} subqOnline />);
    expect(screen.getByRole('heading', { name: 'ClauseMesh' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(screen.getByText('0% BM25 Omission Recall')).toBeTruthy();
  });

  it('renders WorkbenchClient with Curated and Upload /v1/files modes', () => {
    render(<WorkbenchClient specs={specs} subqOnline />);
    expect(screen.getByText('Inspect data room')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Upload \/v1\/files/i }));
    expect(screen.getByText(/Attach PDF, MD, TXT/i)).toBeTruthy();
  });
});
