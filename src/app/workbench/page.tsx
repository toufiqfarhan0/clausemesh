import { WorkbenchClient } from '@/components/WorkbenchClient';
import { buildLiveCorpusSpecs } from '@/lib/preset-view-data';
import { getSubqConfig } from '@/lib/subq-client';

export const dynamic = 'force-dynamic';

export default async function WorkbenchPage({
  searchParams,
}: {
  searchParams: Promise<{ preset?: string }>;
}) {
  const resolved = await searchParams;
  const specs = buildLiveCorpusSpecs();
  const subqOnline = getSubqConfig().configured;

  return (
    <WorkbenchClient
      specs={specs}
      subqOnline={subqOnline}
      initialPresetId={resolved?.preset}
    />
  );
}
