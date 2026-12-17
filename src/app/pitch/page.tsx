import { PitchDeckClient } from '@/components/PitchDeckClient';
import { buildLiveCorpusSpecs } from '@/lib/preset-view-data';
import { getSubqConfig } from '@/lib/subq-client';

export const dynamic = 'force-dynamic';

export default function PitchPage() {
  const specs = buildLiveCorpusSpecs();
  const subqOnline = getSubqConfig().configured;
  return <PitchDeckClient specs={specs} subqOnline={subqOnline} />;
}
