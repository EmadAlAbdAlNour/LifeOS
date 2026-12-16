'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTranslation, SupportedLocale } from '@/lib/i18n';
import { formatDateTime } from '@/lib/i18n/format-date';
import { useTheme } from '@/lib/theme';
import type { ReleaseMetadata } from '@/lib/release/types';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Sun, Moon, ShieldCheck, Check, Smartphone, AlertTriangle } from 'lucide-react';

interface DownloadViewProps {
  latestRelease: ReleaseMetadata | null;
  allReleases: ReleaseMetadata[];
}

export function DownloadView({ latestRelease, allReleases }: DownloadViewProps) {
  const { t, locale, setLocale, isRtl } = useTranslation();
  const { setTheme, resolvedTheme } = useTheme();
  const [copiedSha, setCopiedSha] = useState(false);
  const [copiedCommand, setCopiedCommand] = useState<string | null>(null);

  const toggleLocale = () => {
    const nextLocale: SupportedLocale = locale === 'en' ? 'ar' : 'en';
    setLocale(nextLocale);
  };

  const toggleTheme = () => {
    setTheme(resolvedTheme === 'DARK' ? 'LIGHT' : 'DARK');
  };

  const handleCopySha = async (sha: string) => {
    try {
      await navigator.clipboard.writeText(sha);
      setCopiedSha(true);
      setTimeout(() => setCopiedSha(false), 2500);
    } catch {
      // Clipboard fallback
    }
  };

  const handleCopyCommand = async (cmd: string, key: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCommand(key);
      setTimeout(() => setCopiedCommand(null), 2500);
    } catch {
      // Clipboard fallback
    }
  };

  const formatFileSize = (bytes: number): string => {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const psCommand = latestRelease
    ? `Get-FileHash -Algorithm SHA256 .\\${latestRelease.fileName}`
    : 'Get-FileHash -Algorithm SHA256 .\\lifeos-app-debug.apk';

  const bashCommand = latestRelease
    ? `sha256sum ${latestRelease.fileName}`
    : 'sha256sum lifeos-app-debug.apk';

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg-canvas)',
        color: 'var(--color-text-primary)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top Navigation Bar */}
      <header
        style={{
          borderBottom: '1px solid var(--color-border-subtle)',
          backgroundColor: 'var(--color-bg-surface)',
          padding: 'var(--space-3) var(--space-6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Link
          href="/"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            textDecoration: 'none',
            color: 'var(--color-text-primary)',
            fontWeight: 'var(--font-weight-bold)',
            fontSize: 'var(--font-size-lg)',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '32px',
              height: '32px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-accent-primary)',
              color: '#FFFFFF',
              fontSize: 'var(--font-size-sm)',
              fontWeight: 'var(--font-weight-bold)',
            }}
          >
            LO
          </span>
          <span>Life OS</span>
        </Link>

        {/* Header Actions: Language Switch & Theme Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          <button
            type="button"
            onClick={toggleLocale}
            style={{
              padding: 'var(--space-1-5) var(--space-3)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border-default)',
              backgroundColor: 'var(--color-bg-surface-inset)',
              color: 'var(--color-text-primary)',
              cursor: 'pointer',
              fontSize: 'var(--font-size-sm)',
              fontWeight: 'var(--font-weight-medium)',
            }}
            aria-label="Switch Language"
          >
            {locale === 'en' ? 'العربية' : 'English'}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            style={{
              padding: 'var(--space-1-5) var(--space-3)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border-default)',
              backgroundColor: 'var(--color-bg-surface-inset)',
              color: 'var(--color-text-primary)',
              cursor: 'pointer',
              fontSize: 'var(--font-size-sm)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            aria-label="Toggle Theme"
          >
            {resolvedTheme === 'DARK' ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          <Link
            href="/"
            style={{
              padding: 'var(--space-1-5) var(--space-3)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border-default)',
              backgroundColor: 'transparent',
              color: 'var(--color-text-secondary)',
              textDecoration: 'none',
              fontSize: 'var(--font-size-sm)',
              whiteSpace: 'nowrap',
            }}
          >
            {t('download.backHome')}
          </Link>
        </div>
      </header>

      {/* Main Content Container */}
      <main
        style={{
          flex: 1,
          maxWidth: '880px',
          width: '100%',
          margin: '0 auto',
          padding: 'var(--space-8) var(--space-4)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-6)',
        }}
      >
        {/* Hero Section */}
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <Badge variant="primary" size="md">
              {t('download.badge')}
            </Badge>
            <Badge variant="success" size="md">
              Android 8.0+
            </Badge>
          </div>

          <h1
            style={{
              fontSize: 'var(--font-size-2xl)',
              fontWeight: 'var(--font-weight-bold)',
              color: 'var(--color-text-primary)',
              margin: 'var(--space-2) 0',
            }}
          >
            {t('download.pageTitle')}
          </h1>

          <p
            style={{
              fontSize: 'var(--font-size-base)',
              color: 'var(--color-text-secondary)',
              maxWidth: '620px',
              lineHeight: '1.6',
            }}
          >
            {t('download.pageSubtitle')}
          </p>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
              padding: 'var(--space-1) var(--space-3)',
              borderRadius: 'var(--radius-full)',
              backgroundColor: 'var(--color-status-success-bg-subtle)',
              border: '1px solid var(--color-status-success-border)',
              color: 'var(--color-status-success-text)',
              fontSize: 'var(--font-size-xs)',
              marginTop: 'var(--space-1)',
            }}
          >
            <ShieldCheck size={14} />
            <span>{t('download.privacyGuaranteed')}</span>
          </div>
        </div>

        {/* Release Download Card or Empty State */}
        {latestRelease ? (
          <Card elevation="elevated" style={{ border: '1px solid var(--color-border-subtle)' }}>
            <CardHeader>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 'var(--space-3)',
                }}
              >
                <div>
                  <CardTitle style={{ fontSize: 'var(--font-size-xl)' }}>
                    Life OS v{latestRelease.version}
                  </CardTitle>
                  <CardDescription>
                    {t('download.build')} #{latestRelease.buildNumber} • {t('download.releaseDate')}: {formatDateTime(latestRelease.uploadedAt, locale)}
                  </CardDescription>
                </div>

                <a
                  href={latestRelease.downloadUrl}
                  download={latestRelease.fileName}
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 'var(--space-2)',
                    padding: 'var(--space-3) var(--space-6)',
                    borderRadius: 'var(--radius-lg)',
                    backgroundColor: 'var(--color-action-primary-bg)',
                    color: 'var(--color-action-primary-text)',
                    fontWeight: 'var(--font-weight-bold)',
                    textDecoration: 'none',
                    fontSize: 'var(--font-size-base)',
                    boxShadow: 'var(--shadow-md)',
                    transition: 'opacity var(--motion-duration-fast) var(--motion-ease-out)',
                  }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  <span>{t('download.downloadApk')}</span>
                  <span style={{ opacity: 0.85, fontSize: 'var(--font-size-xs)' }}>
                    ({formatFileSize(latestRelease.sizeBytes)})
                  </span>
                </a>
              </div>
            </CardHeader>

            <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {/* Technical Specifications Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: 'var(--space-3)',
                  padding: 'var(--space-4)',
                  backgroundColor: 'var(--color-bg-surface-inset)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border-subtle)',
                }}
              >
                <div>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-tertiary)', textTransform: 'uppercase' }}>
                    {t('download.fileSize')}
                  </div>
                  <div style={{ fontWeight: 'var(--font-weight-semibold)', color: 'var(--color-text-primary)' }}>
                    {formatFileSize(latestRelease.sizeBytes)}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-tertiary)', textTransform: 'uppercase' }}>
                    Compatibility
                  </div>
                  <div style={{ fontWeight: 'var(--font-weight-semibold)', color: 'var(--color-text-primary)' }}>
                    {t('download.minAndroid')}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-tertiary)', textTransform: 'uppercase' }}>
                    Target Platform
                  </div>
                  <div style={{ fontWeight: 'var(--font-weight-semibold)', color: 'var(--color-text-primary)' }}>
                    {t('download.targetAndroid')}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-tertiary)', textTransform: 'uppercase' }}>
                    Architectures
                  </div>
                  <div style={{ fontWeight: 'var(--font-weight-semibold)', color: 'var(--color-text-primary)' }}>
                    arm64-v8a, x86_64
                  </div>
                </div>
              </div>

              {/* SHA-256 Checksum Card */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-1-5)',
                  padding: 'var(--space-3-5)',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-bg-surface-inset)',
                  border: '1px solid var(--color-border-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 'var(--font-weight-semibold)', color: 'var(--color-text-secondary)' }}>
                    {t('download.sha256')}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopySha(latestRelease.sha256)}
                    style={{
                      fontSize: 'var(--font-size-xs)',
                      color: copiedSha ? 'var(--color-status-success-text)' : 'var(--color-accent-primary)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontWeight: 'var(--font-weight-medium)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    {copiedSha ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Check size={12} />
                        <span>{t('download.checksumCopied')}</span>
                      </span>
                    ) : (
                      t('download.copyChecksum')
                    )}
                  </button>
                </div>
                <code
                  style={{
                    fontFamily: 'var(--font-mono, monospace)',
                    fontSize: 'var(--font-size-xs)',
                    color: 'var(--color-text-primary)',
                    wordBreak: 'break-all',
                    padding: 'var(--space-1-5)',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--color-bg-canvas)',
                  }}
                >
                  {latestRelease.sha256}
                </code>
              </div>

              {/* Release Notes */}
              {latestRelease.releaseNotes && latestRelease.releaseNotes.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                  <h3 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)' }}>
                    {t('download.releaseNotes')}
                  </h3>
                  <ul
                    style={{
                      margin: 0,
                      paddingInlineStart: 'var(--space-5)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 'var(--space-1)',
                      color: 'var(--color-text-secondary)',
                      fontSize: 'var(--font-size-sm)',
                      lineHeight: '1.5',
                    }}
                  >
                    {latestRelease.releaseNotes.map((note, index) => (
                      <li key={index}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          /* Empty State if no releases have been published yet */
          <Card style={{ textAlign: 'center', padding: 'var(--space-8)' }}>
            <CardContent style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-3)' }}>
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: 'var(--color-bg-surface-inset)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Smartphone size={28} color="var(--color-accent-primary)" />
              </div>
              <CardTitle>{t('download.noReleasesTitle')}</CardTitle>
              <CardDescription style={{ maxWidth: '480px' }}>
                {t('download.noReleasesDesc')}
              </CardDescription>
              <Link
                href="/"
                style={{
                  marginTop: 'var(--space-2)',
                  padding: 'var(--space-2) var(--space-4)',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-action-primary-bg)',
                  color: 'var(--color-action-primary-text)',
                  textDecoration: 'none',
                  fontSize: 'var(--font-size-sm)',
                  fontWeight: 'var(--font-weight-medium)',
                  whiteSpace: 'nowrap',
                }}
              >
                {t('download.backHome')}
              </Link>
            </CardContent>
          </Card>
        )}

        {/* Verification Instructions Section */}
        <Card>
          <CardHeader>
            <CardTitle style={{ fontSize: 'var(--font-size-lg)' }}>
              {t('download.howToVerify')}
            </CardTitle>
            <CardDescription>
              {t('download.verifyTerminal')}
            </CardDescription>
          </CardHeader>
          <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {/* PowerShell Snippet */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 'var(--font-weight-semibold)', color: 'var(--color-text-secondary)' }}>
                  {t('download.verifyWindows')}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyCommand(psCommand, 'ps')}
                  style={{
                    fontSize: 'var(--font-size-xs)',
                    color: copiedCommand === 'ps' ? 'var(--color-status-success-text)' : 'var(--color-accent-primary)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  {copiedCommand === 'ps' ? (
                    <>
                      <Check size={12} />
                      <span>{t('download.copied')}</span>
                    </>
                  ) : (
                    t('download.copy')
                  )}
                </button>
              </div>
              <pre
                style={{
                  margin: 0,
                  padding: 'var(--space-2-5) var(--space-3)',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-bg-surface-inset)',
                  border: '1px solid var(--color-border-subtle)',
                  fontFamily: 'var(--font-mono, monospace)',
                  fontSize: 'var(--font-size-xs)',
                  color: 'var(--color-text-primary)',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  overflowX: 'auto',
                }}
              >
                <code>{psCommand}</code>
              </pre>
            </div>

            {/* Bash Snippet */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 'var(--font-weight-semibold)', color: 'var(--color-text-secondary)' }}>
                  {t('download.verifyLinux')}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyCommand(bashCommand, 'bash')}
                  style={{
                    fontSize: 'var(--font-size-xs)',
                    color: copiedCommand === 'bash' ? 'var(--color-status-success-text)' : 'var(--color-accent-primary)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  {copiedCommand === 'bash' ? (
                    <>
                      <Check size={12} />
                      <span>{t('download.copied')}</span>
                    </>
                  ) : (
                    t('download.copy')
                  )}
                </button>
              </div>
              <pre
                style={{
                  margin: 0,
                  padding: 'var(--space-2-5) var(--space-3)',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-bg-surface-inset)',
                  border: '1px solid var(--color-border-subtle)',
                  fontFamily: 'var(--font-mono, monospace)',
                  fontSize: 'var(--font-size-xs)',
                  color: 'var(--color-text-primary)',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  overflowX: 'auto',
                }}
              >
                <code>{bashCommand}</code>
              </pre>
            </div>

            {/* Installation Steps */}
            <div style={{ borderTop: '1px solid var(--color-border-subtle)', paddingTop: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              <h4 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-bold)', color: 'var(--color-text-primary)', margin: 0 }}>
                {t('download.installationTitle')}
              </h4>
              <ol
                style={{
                  margin: 0,
                  paddingInlineStart: 'var(--space-5)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-1)',
                  color: 'var(--color-text-secondary)',
                  fontSize: 'var(--font-size-sm)',
                  lineHeight: '1.5',
                }}
              >
                <li>{t('download.installationStep1')}</li>
                <li>{t('download.installationStep2')}</li>
                <li>{t('download.installationStep3')}</li>
                <li>{t('download.installationStep4')}</li>
              </ol>
              <div style={{ marginTop: 'var(--space-2)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--color-bg-subtle)', border: '1px solid var(--color-border-subtle)', color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-xs)', lineHeight: '1.5', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                <span>{t('download.upgradeNotice')}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Previous Releases (if any older releases exist in manifest) */}
        {allReleases.length > 1 && (
          <Card>
            <CardHeader>
              <CardTitle style={{ fontSize: 'var(--font-size-base)' }}>
                Previous Versions (Retention Policy: Latest 3)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                {allReleases.slice(1).map((rel) => (
                  <div
                    key={`${rel.version}-${rel.buildNumber}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: 'var(--space-2-5) var(--space-3)',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--color-bg-surface-inset)',
                      border: '1px solid var(--color-border-subtle)',
                      fontSize: 'var(--font-size-sm)',
                    }}
                  >
                    <div>
                      <span style={{ fontWeight: 'var(--font-weight-semibold)', color: 'var(--color-text-primary)' }}>
                        v{rel.version}
                      </span>{' '}
                      <span style={{ color: 'var(--color-text-tertiary)' }}>
                        (Build #{rel.buildNumber})
                      </span>{' '}
                      • <span style={{ color: 'var(--color-text-secondary)' }}>{formatDateTime(rel.uploadedAt, locale)}</span>
                    </div>
                    <a
                      href={rel.downloadUrl}
                      download={rel.fileName}
                      rel="noopener noreferrer"
                      style={{
                        color: 'var(--color-accent-primary)',
                        textDecoration: 'none',
                        fontWeight: 'var(--font-weight-medium)',
                      }}
                    >
                      {t('download.downloadApk')} ({formatFileSize(rel.sizeBytes)})
                    </a>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </main>

      {/* Footer */}
      <footer
        style={{
          borderTop: '1px solid var(--color-border-subtle)',
          backgroundColor: 'var(--color-bg-surface)',
          padding: 'var(--space-4) var(--space-6)',
          textAlign: 'center',
          color: 'var(--color-text-tertiary)',
          fontSize: 'var(--font-size-xs)',
        }}
      >
        <p style={{ margin: 0 }}>
          Life OS • Deterministic, Zero-Recurring-Cost, Zero-Telemetry Personal Management System
        </p>
      </footer>
    </div>
  );
}
