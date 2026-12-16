// Life OS — Public Android APK Download Page
// Standards: Dual Localization (en/ar), Semantic Tokens, Vercel Blob Integration, Zero Telemetry

import type { Metadata } from 'next';
import { getLatestRelease, listReleases } from '@/lib/release';
import type { ReleaseMetadata } from '@/lib/release/types';
import { DownloadView } from './download-view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Download Life OS for Android',
  description: 'Download the official native Android APK for Life OS. Zero telemetry, deterministic, and self-hosted personal management.',
  openGraph: {
    title: 'Download Life OS for Android',
    description: 'Download the official native Android APK for Life OS. Zero telemetry, deterministic, and self-hosted personal management.',
    type: 'website',
  },
};

export default async function DownloadPage() {
  let latestRelease: ReleaseMetadata | null = null;
  let allReleases: ReleaseMetadata[] = [];

  try {
    latestRelease = await getLatestRelease();
    allReleases = await listReleases();
  } catch {
    // If Blob storage is not yet initialized or token is missing, fail gracefully to empty state
    latestRelease = null;
    allReleases = [];
  }

  return <DownloadView latestRelease={latestRelease} allReleases={allReleases} />;
}
