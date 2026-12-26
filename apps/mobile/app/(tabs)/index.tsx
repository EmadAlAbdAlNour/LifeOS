// Life OS Mobile — Home
// Standards: FR-HOME-001..006, NFR-A11Y-002, AGENTS.md §3.2
//
// The same screen as the web home, on the same tokens: a hero that names the
// day, then the receipt, today's tasks, the shape of the week, money, projects
// and what is coming. Everything printed comes from GET /api/home/dashboard,
// and a figure the model cannot supply prints «—».

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Pressable,
  TextInput,
  ImageBackground,
  Platform,
  useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Polyline, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import {
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  Flame,
  Folder,
  Plus,
  Search,
  StickyNote,
  Trophy,
  Wallet,
} from 'lucide-react-native';
import type { HomeDashboardDto } from '@lifeos/contracts';
import { isLocallyConfidentCapture, parseSmartCapture } from '@lifeos/api-client';
import type { CaptureAction, CaptureInterpretation } from '@lifeos/validation';
import { BrandMark } from '../../src/components/ui/BrandMark';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { formatPercent } from '../../src/lib/receipt-format';
import { apiClient } from '../../src/services/api';
import { readCacheAt, cacheKeyFor, wasServedFromCache } from '../../src/services/offline';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { CachedAt } from '../../src/components/ui/CachedAt';
import { LoadError } from '../../src/components/ui/LoadError';
import { HERO_IMAGES, HERO_PHONE_MAX_WIDTH } from '../../src/components/design/hero-images';
import { formatMoney, routeForEntity, type DashboardExtras } from '../../src/lib/connected';
import { emptyLink, type LinkDraft } from '../../src/lib/edit-forms';
import { EntityPicker } from '../../src/components/connected/EntityPicker';
import { ToggleRow } from '../../src/components/connected/bits';
import { formatDate } from '../../src/lib/receipt-format';

function Ring({
  value,
  size,
  stroke,
  color,
  track,
  label,
  sublabel,
  labelColor,
  gradient,
  children,
}: {
  value: number;
  size: number;
  stroke: number;
  color: string;
  track: string;
  label?: string;
  sublabel?: string;
  labelColor?: string;
  /** The day's receipt is the one ring drawn as a gradient stroke. */
  gradient?: readonly [string, string];
  /** A glyph in the middle, instead of a printed figure. */
  children?: React.ReactNode;
}) {
  const gradientId = `ringGrad${size}${stroke}`;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, value));
  const dash = (clamped / 100) * circumference;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        {gradient ? (
          <Defs>
            <SvgLinearGradient id={gradientId} x1="0" y1="1" x2="1" y2="0">
              <Stop offset="0" stopColor={gradient[0]} />
              <Stop offset="1" stopColor={gradient[1]} />
            </SvgLinearGradient>
          </Defs>
        ) : null}
        <Circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={track} strokeWidth={stroke} />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={gradient ? `url(#${gradientId})` : color}
          strokeWidth={stroke}
          // Zero draws nothing: a round cap on a zero-length arc is a dot that
          // reads as a measurement start.
          strokeLinecap={dash === 0 ? 'butt' : 'round'}
          strokeDasharray={[dash, Math.max(circumference - dash, 0)]}
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      {children ? (
        <View style={StyleSheet.absoluteFill}>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
        </View>
      ) : label ? (
        <View style={StyleSheet.absoluteFill}>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: labelColor }}>{label}</Text>
            {sublabel ? <Text style={{ fontSize: 10, color: labelColor, opacity: 0.7 }}>{sublabel}</Text> : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

interface CaptureLinks { project: LinkDraft; goal: LinkDraft; area: LinkDraft; inInbox: boolean }

export default function HomeScreen() {
  const router = useRouter();
  const { colors, home, radii, isDark } = useTheme();
  const { t, locale, textAlign, rowDirection, isRTL } = useTranslation();
  // One hero slot, two frames: the wide frame on a tablet or desktop window,
  // the narrow one on a phone. The gradient underneath shows until a frame is
  // set, and stays if it never is.
  const { width: windowWidth } = useWindowDimensions();
  const heroImage = windowWidth > HERO_PHONE_MAX_WIDTH ? HERO_IMAGES.desktop : HERO_IMAGES.mobile;
  // The web build hands a bundled frame back as { uri }; native hands back a
  // number the Image component resolves itself.
  const heroUri =
    heroImage && typeof heroImage === 'object' && 'uri' in heroImage
      ? ((heroImage as { uri?: string }).uri ?? null)
      : null;

  const [data, setData] = useState<HomeDashboardDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  // When the numbers on this screen were taken. Null while they are current.
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [captureText, setCaptureText] = useState('');
  const [captureSaving, setCaptureSaving] = useState(false);
  const [captureInterpreting, setCaptureInterpreting] = useState(false);
  const [captureSaved, setCaptureSaved] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [captureResult, setCaptureResult] = useState<CaptureInterpretation | null>(null);
  const [captureActions, setCaptureActions] = useState<CaptureAction[]>([]);
  const [captureContext, setCaptureContext] = useState('');
  const [captureCompleted, setCaptureCompleted] = useState<number[]>([]);
  const captureDraft = parseSmartCapture(captureText, locale === 'ar' ? 'ar' : 'en');
  const [captureSource, setCaptureSource] = useState<'local' | 'learned' | 'ai' | null>(null);
  // Deterministic links chosen in review, per action index. Never inferred.
  const [captureLinks, setCaptureLinks] = useState<Record<number, CaptureLinks>>({});
  const [linkToCreatedProject, setLinkToCreatedProject] = useState(false);
  const createdProjectId = useRef<string | null>(null);
  const createdTaskIds = useRef<string[]>([]);
  const linksFor = (index: number): CaptureLinks =>
    captureLinks[index] ?? { project: emptyLink, goal: emptyLink, area: emptyLink, inInbox: false };
  const setLinksFor = (index: number, patch: Partial<CaptureLinks>) =>
    setCaptureLinks((current) => ({
      ...current,
      [index]: { ...(current[index] ?? { project: emptyLink, goal: emptyLink, area: emptyLink, inInbox: false }), ...patch },
    }));
  const { capture: captureParam } = useLocalSearchParams<{ capture?: string }>();
  const scrollRef = useRef<{ scrollTo: (options: { y: number; animated?: boolean }) => void } | null>(null);
  const captureY = useRef(0);
  useEffect(() => {
    if (captureParam === '1') {
      const timer = setTimeout(() => scrollRef.current?.scrollTo({ y: Math.max(0, captureY.current - 12), animated: true }), 350);
      return () => clearTimeout(timer);
    }
  }, [captureParam]);

  const load = useCallback(async () => {
    try {
      // The API layer answers from its cache when the request fails, so a
      // resolved call is not the same thing as fresh numbers. It records which
      // it was, and that is what this screen reports.
      const dashboard = await apiClient.home.getDashboard();
      setData(dashboard);
      setCachedAt(
        wasServedFromCache('home.getDashboard')
          ? await readCacheAt(cacheKeyFor('home.getDashboard', []))
          : null
      );
    } catch {
      // The error state below is deliberately distinct from an empty dashboard.
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const interpretCapture = useCallback(async () => {
    if (!captureText.trim() || captureInterpreting || captureSaving) return;
    setCaptureInterpreting(true); setCaptureError(null); setCaptureSaved(false);
    try {
      const captureLocale = locale === 'ar' ? 'ar' : 'en';
      if (isLocallyConfidentCapture(captureText.trim(), captureDraft) && captureDraft?.kind !== 'expense' && captureDraft?.kind !== 'income') {
        const action: CaptureAction = { ...captureDraft!, confidence: 0.9 };
        const result: CaptureInterpretation = { actions: [action], needsClarification: false, clarification: null, missingFields: [] };
        setCaptureSource('local'); setCaptureResult(result); setCaptureActions([action]); setCaptureCompleted([]); setCaptureLinks({}); setLinkToCreatedProject(false); createdProjectId.current = null; createdTaskIds.current = [];
        return;
      }
      const learned = await apiClient.post<{ actionKind: CaptureAction['kind'] | null }>('/api/capture/learning/lookup', { text: captureText.trim(), locale: captureLocale });
      if (learned.actionKind && learned.actionKind !== 'expense' && learned.actionKind !== 'income') {
        const draft = captureDraft
          ? Object.assign({}, captureDraft, { kind: learned.actionKind })
          : { kind: learned.actionKind, title: captureText.trim(), description: null, dueDate: null, dueTime: null, priority: 'P3_MEDIUM' as const, amount: null, currency: null, habitType: null };
        const action: CaptureAction = { ...draft, confidence: 0.82 };
        const result: CaptureInterpretation = { actions: [action], needsClarification: false, clarification: null, missingFields: [] };
        setCaptureSource('learned'); setCaptureResult(result); setCaptureActions([action]); setCaptureCompleted([]); setCaptureLinks({}); setLinkToCreatedProject(false); createdProjectId.current = null; createdTaskIds.current = [];
        return;
      }
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      const referenceDate = `${parts.find(part => part.type === 'year')?.value}-${parts.find(part => part.type === 'month')?.value}-${parts.find(part => part.type === 'day')?.value}`;
      const financeCategories = await apiClient.finances.categories.list();
      const result = await apiClient.post<CaptureInterpretation>('/api/capture/interpret', {
        text: captureText.trim(), locale: captureLocale, timezone, referenceDate,
        financeCategories: financeCategories.map(({ name, type }) => ({ name, type })),
        ...(captureContext ? { context: captureContext.slice(-1600) } : {}),
      });
      setCaptureSource('ai'); setCaptureResult(result);
      // Explicit amount/currency parsed locally must win over an AI guess.
      const reviewedActions = result.actions.map(action => {
        if ((action.kind === 'expense' || action.kind === 'income') && captureDraft?.kind === action.kind && captureDraft.amount) {
          return { ...action, title: captureDraft.title, amount: captureDraft.amount, currency: captureDraft.currency ?? action.currency };
        }
        return { ...action };
      });
      setCaptureActions(reviewedActions); setCaptureCompleted([]); setCaptureLinks({}); setLinkToCreatedProject(false); createdProjectId.current = null; createdTaskIds.current = [];
      setCaptureContext(`Previous capture: ${captureText.trim()}\\nPrevious interpretation: ${JSON.stringify(result.actions)}`);
    } catch (error) {
      setCaptureError(error instanceof Error ? error.message : t('smartCapture.aiUnavailable'));
    } finally { setCaptureInterpreting(false); }
  }, [captureText, captureInterpreting, captureSaving, captureContext, captureDraft, locale, t]);

  const updateCaptureAction = useCallback((index: number, patch: Partial<CaptureAction>) => {
    setCaptureActions(current => current.map((action, itemIndex) => itemIndex === index ? { ...action, ...patch } : action));
  }, []);

  const saveCapture = useCallback(async () => {
    if (!captureActions.length || captureSaving) return;
    const invalidFinance = captureActions.some(action =>
      (action.kind === 'expense' || action.kind === 'income') &&
      (!action.amount || !action.currency || !/^\d+(\.\d{1,2})?$/.test(action.amount))
    );
    if (invalidFinance) { Alert.alert(t('common.error'), t('smartCapture.financeDetailsRequired')); return; }
    setCaptureSaving(true); setCaptureError(null);
    const completed = new Set(captureCompleted);
    try {
      for (let index = 0; index < captureActions.length; index += 1) {
        if (completed.has(index)) continue;
        const action = captureActions[index];
        const links = linksFor(index);
        if (action.kind === 'task') {
          const created = await apiClient.tasks.create({ title: action.title, description: action.description, priority: action.priority, dueDate: action.dueDate, dueTime: action.dueTime, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, projectId: links.project.id, goalId: links.goal.id, areaId: links.area.id, inInbox: links.inInbox } as never);
          if (created?.id && !String(created.id).startsWith('pending-')) createdTaskIds.current.push(created.id);
        } else if (action.kind === 'note') {
          await apiClient.notes.create({ title: action.title.slice(0, 100), content: action.description ?? action.title, areaId: links.area.id, inInbox: links.inInbox } as never);
        } else if (action.kind === 'habit') {
          await apiClient.habits.create({ title: action.title, type: action.habitType ?? 'POSITIVE', goalId: links.goal.id, areaId: links.area.id } as never);
        } else if (action.kind === 'goal') {
          await apiClient.goals.create({ title: action.title, metricType: 'NUMERIC', areaId: links.area.id } as never);
        } else if (action.kind === 'project') {
          const created = await apiClient.projects.create({ name: action.title, goalId: links.goal.id, areaId: links.area.id } as never);
          if (created?.id && !String(created.id).startsWith('pending-')) createdProjectId.current = created.id;
        } else if (action.kind === 'expense' || action.kind === 'income') {
          const type = action.kind === 'income' ? 'INCOME' : 'EXPENSE';
          const categories = await apiClient.finances.categories.list();
          const normalizeCategory = (value: string) => value.normalize('NFKC').toLocaleLowerCase().replace(/[ًٌٍَُِّْـ]/g, '').replace(/[أإآ]/g, 'ا').trim();
          const suggestedName = action.categoryName?.trim() || (locale === 'ar' ? 'أخرى' : 'Other');
          let category = categories.find(item => item.type === type && normalizeCategory(item.name) === normalizeCategory(suggestedName));
          if (!category) category = await apiClient.finances.categories.create({ name: suggestedName, type });
          await apiClient.finances.transactions.create({ projectId: links.project.id, date: (() => { const parts = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()); return `${parts.find(part => part.type === 'year')?.value}-${parts.find(part => part.type === 'month')?.value}-${parts.find(part => part.type === 'day')?.value}`; })(), amount: action.amount!, currency: action.currency!, type, categoryId: category.id, description: action.title } as never);
        }
        completed.add(index); setCaptureCompleted(Array.from(completed));
      }
      if (linkToCreatedProject && createdProjectId.current) {
        for (const taskId of createdTaskIds.current) {
          await apiClient.tasks.update(taskId, { projectId: createdProjectId.current });
        }
      }
      if (captureSource === 'ai' && captureActions.length === 1 && !captureResult?.needsClarification) {
        try { await apiClient.post('/api/capture/learning/contribute', { text: captureText.trim(), locale: locale === 'ar' ? 'ar' : 'en', actionKind: captureActions[0].kind }); } catch { /* learning never blocks a saved capture */ }
      }
      setCaptureText(''); setCaptureActions([]); setCaptureResult(null); setCaptureContext(''); setCaptureCompleted([]); setCaptureSource(null); setCaptureLinks({}); setLinkToCreatedProject(false); createdProjectId.current = null; createdTaskIds.current = []; setCaptureSaved(true); await load();
    } catch (error) {
      setCaptureError(completed.size > 0 ? t('smartCapture.partialSave', { saved: completed.size, total: captureActions.length }) : error instanceof Error ? error.message : t('smartCapture.saveError'));
    } finally { setCaptureSaving(false); }
  }, [captureActions, captureSaving, captureCompleted, captureSource, captureText, captureResult, captureLinks, linkToCreatedProject, locale, load, t]);

  // The checkbox on a home row is a real action, not a picture of one: the task
  // is marked done here and the screen re-reads the numbers that follow from it.
  const toggleTask = useCallback(
    async (task: HomeDashboardDto['openTasks'][number]) => {
      // Every row here is an open task, so the checkbox's action is to close it.
      const nextStatus = 'DONE';
      try {
        await apiClient.tasks.update(task.id, { status: nextStatus });
        await load();
      } catch {
        Alert.alert(t('common.error'), t('common.retry'));
      }
    },
    [load]
  );

  // Coming back to this tab asks again: the numbers on it are the ones a person
  // acts on, and a screen that keeps yesterday's figures while it has focus is
  // the screen that lies. When the ask fails, the cached copy paints and the
  // line under it says when it was taken.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const card = {
    backgroundColor: home.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: home.cardEdge,
    padding: 16,
    shadowColor: '#0b1530',
    shadowOpacity: 0.07,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 2,
  } as const;

  /** The tinted square every card head carries, and its glyph. */
  const Tile = ({
    tone,
    children,
    size = 28,
  }: {
    tone: { bg: string; fg: string };
    children: React.ReactNode;
    size?: number;
  }) => (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 9,
        backgroundColor: tone.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {children}
    </View>
  );

  const Head = ({ tone, icon, title }: { tone: { bg: string; fg: string }; icon: React.ReactNode; title: string }) => (
    <View style={{ flexDirection: rowDirection, alignItems: 'center', gap: 8 }}>
      <Tile tone={tone}>{icon}</Tile>
      <Text style={{ fontSize: 14.5, fontWeight: '700', color: home.textPrimary, flexShrink: 1 }}>{title}</Text>
    </View>
  );

  if (isLoading && !data) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: home.canvas }}>
        <ActivityIndicator color={home.accent} />
      </View>
    );
  }

  if (!data) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: home.canvas, padding: 16 }}>
        <LoadError onRetry={() => { setIsLoading(true); void load(); }} />
      </View>
    );
  }

  const { receipt, overview, finance, projects, upcoming, week, notes, streak } = data;
  const extras = data as DashboardExtras;
  const financeByCurrency = extras.financeByCurrency ?? [];
  const inboxCount = extras.inboxCount ?? 0;
  const organizeCount = extras.organizeCount ?? 0;
  const recentActivity = extras.recentActivity ?? [];
  const total = receipt.totalCount;
  const closed = receipt.closedCount;
  // A share of nothing is not zero percent: no tasks today means no rate.
  const percent = total > 0 ? Math.round((closed / total) * 100) : null;
  const remaining = receipt.lines.filter((line) => !line.isDone).reduce((sum, line) => sum + line.durationMinutes, 0);
  const remainingLabel = t('homeDash.durationShort', {
    hours: Math.floor(remaining / 60),
    minutes: remaining % 60,
  });
  const dash = '—';
  // The greeting follows the clock the same way the web's does, so the phone
  // does not wish someone good morning at ten at night.
  const hour = new Date().getHours();
  const greetingKey =
    hour < 12 ? 'homeDash.greetingMorning' : hour < 18 ? 'homeDash.greetingAfternoon' : 'homeDash.greetingEvening';
  // The day's name, the same string the web app's receipt prints. A second
  // date format on the same screen made the two platforms read as two
  // calendars; every other date in the product is year/month/day.
  const dateLabel = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {
    weekday: 'long',
    timeZone: data.timezone,
    numberingSystem: 'latn',
  }).format(new Date());

  return (
    <ScrollView
      ref={scrollRef as never}
      style={{ flex: 1, backgroundColor: home.canvas }}
      contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: 96 }}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => { setIsRefreshing(true); void load(); }} tintColor={home.accent} />}
    >
      {/* top bar: the same controls as the web bar, in the same order */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <BrandMark size={22} dark={isDark} />
          <Text style={{ fontSize: 14, fontWeight: '700', color: home.textPrimary }}>LifeOS</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('homeDash.search')}
          onPress={() => router.push('/search')}
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            backgroundColor: home.card,
            borderRadius: 999,
            paddingVertical: 8,
            paddingHorizontal: 12,
          }}
        >
          <Search size={14} color={home.textMuted} />
          <Text numberOfLines={1} style={{ flex: 1, fontSize: 11.5, color: home.textMeta }}>
            {t('homeDash.search')}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('profile.title')}
          onPress={() => router.push('/profile')}
          style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: home.card, borderWidth: 1, borderColor: home.ringTrack, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontSize: 12, fontWeight: '700', color: home.accent }}>
            {(data.greetingName ?? 'E').trim().charAt(0).toUpperCase()}
          </Text>
        </Pressable>
      </View>

      {/* hero */}
      {/* ImageBackground with resizeMode="cover" is React Native's own answer to
          "the picture fills this box": it measures the container and scales the
          frame to cover it. The gradient stays underneath as the floor, so a
          frame that cannot load leaves the card looking intentional. */}
      <ImageBackground
        source={heroImage ?? undefined}
        resizeMode="cover"
        style={{
          borderRadius: radii.lg,
          overflow: 'hidden',
          padding: 16,
          minHeight: 168,
          justifyContent: 'space-between',
        }}
        imageStyle={{ borderRadius: radii.lg }}
      >
        {/* The web build paints the frame as a background: React Native Web's
            Image starts from a fade, and the hero is the first thing drawn. */}
        {Platform.OS === 'web' && heroUri ? (
          <View
            style={
              [
                StyleSheet.absoluteFill,
                { backgroundImage: `url(${heroUri})`, backgroundSize: 'cover', backgroundPosition: 'center' },
              ] as object
            }
          />
        ) : null}
        {/* With a frame behind it the gradient is a scrim, not a floor: opaque
            colours here would paint over the photograph. Without one it is the
            floor the card falls back to. */}
        {heroImage ? (
          <LinearGradient
            colors={['rgba(8,4,18,0.55)', 'rgba(8,4,18,0.10)', 'rgba(8,4,18,0.45)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : (
          <LinearGradient
            colors={['#221630', '#452a4d', '#7b4164', '#b06b7e']}
            start={{ x: 0, y: 0.1 }}
            end={{ x: 1, y: 0.9 }}
            style={StyleSheet.absoluteFill}
          />
        )}
        {/* The greeting sits at the reading start, whichever that is. */}
        <View style={{ alignItems: textAlign === 'right' ? 'flex-end' : 'flex-start', gap: 4 }}>
          <Text
            style={{
              color: '#ffffff',
              fontSize: 20,
              fontWeight: '700',
              textAlign: textAlign,
              // The English sentence is set in a Latin face so its comma is a
              // Latin comma; the Arabic name inside it falls back to an Arabic
              // face rather than being transliterated.
              fontFamily:
                locale === 'en'
                  ? Platform.select({ web: "'Liberation Sans', Arial, Helvetica, sans-serif", default: undefined })
                  : undefined,
            }}
          >
            {t(greetingKey, { name: data.greetingName ?? '' }).trim()}
          </Text>
          <Text style={{ color: 'rgba(255,255,255,0.86)', fontSize: 12, textAlign: textAlign }}>{t('homeDash.sub')}</Text>
          {/* The day name lives on the receipt card, once per screen. */}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <View style={{ backgroundColor: 'rgba(18,12,26,0.55)', borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10, maxWidth: 160 }}>
            {/* One decorative mark, then the words alone: the same treatment as
                the web card, and the reference's. */}
            <Text
              accessibilityElementsHidden
              importantForAccessibility="no"
              style={{
                color: 'rgba(255,255,255,0.42)',
                fontSize: 18,
                lineHeight: 18,
                fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' }),
              }}
            >
              {'\u201C'}
            </Text>
            <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 11, textAlign: 'center' }}>{t('homeDash.quote')}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/more/review')}
            style={{ backgroundColor: '#ffffff', borderRadius: 999, paddingVertical: 9, paddingHorizontal: 14 }}
          >
            <Text style={{ color: '#14213d', fontSize: 12, fontWeight: '600' }}>{t('homeDash.openReceipt')}</Text>
          </Pressable>
        </View>
      </ImageBackground>

      {/* Smart Capture is independent from the manual Quick Actions below. */}
      <View style={[card, { gap: 10 }]} onLayout={(event) => { captureY.current = event.nativeEvent.layout.y; }}>
        <View style={{ flexDirection: rowDirection, alignItems: 'center', gap: 8 }}>
          <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: home.tilePurpleBg, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: home.tilePurpleFg, fontSize: 17 }}>✦</Text></View>
          <View style={{ flex: 1 }}><Text style={{ color: home.textPrimary, fontWeight: '700', fontSize: 14 }}>{t('smartCapture.title')}</Text><Text style={{ color: home.textMeta, fontSize: 11 }}>{t('smartCapture.subtitle')}</Text></View>
          <Text style={{ color: home.textMeta, fontSize: 10 }}>{t('smartCapture.local')}</Text>
        </View>
        <View style={{ flexDirection: rowDirection, alignItems: 'center', gap: 8, borderWidth: 1, borderColor: home.ringTrack, borderRadius: 12, paddingHorizontal: 10 }}>
          <TextInput value={captureText} editable={captureCompleted.length === 0} onChangeText={value => { setCaptureText(value); setCaptureSaved(false); setCaptureError(null); if (captureCompleted.length === 0) { setCaptureResult(null); setCaptureActions([]); setCaptureSource(null); } }} placeholder={t('smartCapture.placeholder')} placeholderTextColor={home.textMeta} maxLength={1200} multiline style={{ flex: 1, minHeight: 44, maxHeight: 110, color: home.textPrimary, textAlign, fontSize: 13, paddingVertical: 10 }} accessibilityLabel={t('smartCapture.placeholder')} returnKeyType="go" onSubmitEditing={() => { void interpretCapture(); }} />
          <Pressable accessibilityRole="button" accessibilityLabel={captureInterpreting ? t('smartCapture.analyzing') : t('smartCapture.aiReview')} disabled={!captureText.trim() || captureInterpreting || captureSaving || captureCompleted.length > 0} onPress={() => { void interpretCapture(); }} style={{ backgroundColor: home.accent, opacity: !captureText.trim() || captureInterpreting || captureSaving ? 0.4 : 1, borderRadius: 9, padding: 10 }}>
            {captureInterpreting ? <ActivityIndicator size="small" color="#ffffff" /> : <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 12 }}>✦</Text>}
          </Pressable>
        </View>
        {!captureResult && captureDraft ? <View style={{ borderWidth: 1, borderColor: home.ringTrack, borderRadius: 12, padding: 10, gap: 4 }}>
          <Text style={{ color: home.textMeta, fontSize: 11, fontWeight: '600' }}>{t('smartCapture.localPreview')}</Text><Text style={{ color: home.textPrimary, fontSize: 13, fontWeight: '600', textAlign }}>{captureDraft.title}</Text><Text style={{ color: home.textMeta, fontSize: 11 }}>{t(`smartCapture.kind.${captureDraft.kind}`)} · {t('smartCapture.aiForComplex')}</Text>
        </View> : null}
        {captureResult ? <View style={{ borderWidth: 1, borderColor: home.ringTrack, borderRadius: 12, padding: 10, gap: 9 }}>
          <View style={{ flexDirection: rowDirection, justifyContent: 'space-between', alignItems: 'center' }}><Text style={{ color: home.textPrimary, fontSize: 12, fontWeight: '700' }}>{t('smartCapture.reviewActions', { count: captureActions.length })}</Text><Pressable onPress={() => { setCaptureResult(null); setCaptureActions([]); setCaptureCompleted([]); setCaptureSource(null); }} disabled={captureCompleted.length > 0} accessibilityRole="button"><Text style={{ color: home.textMeta, fontSize: 12 }}>{t('common.cancel')}</Text></Pressable></View>
          {captureResult.clarification ? <Text style={{ color: home.textMeta, fontSize: 12 }}>{captureResult.clarification}</Text> : null}
          {captureActions.map((action, index) => <View key={index} style={{ borderWidth: 1, borderColor: home.ringTrack, borderRadius: 10, padding: 9, gap: 7, opacity: captureCompleted.includes(index) ? 0.55 : 1 }}>
            <View style={{ flexDirection: rowDirection, justifyContent: 'space-between' }}><Text style={{ color: home.textMeta, fontSize: 11 }}>{t(`smartCapture.kind.${action.kind}`)}</Text><Text style={{ color: home.textMeta, fontSize: 10 }}>{captureCompleted.includes(index) ? t('smartCapture.itemSaved') : `${Math.round(action.confidence * 100)}%`}</Text></View>
            <TextInput value={action.title} editable={!captureCompleted.includes(index)} onChangeText={value => updateCaptureAction(index, { title: value })} style={{ color: home.textPrimary, borderWidth: 1, borderColor: home.ringTrack, borderRadius: 8, padding: 8, textAlign }} accessibilityLabel={t('smartCapture.actionTitle')} />
            {action.kind === 'expense' || action.kind === 'income' ? <TextInput value={action.categoryName ?? ''} editable={!captureCompleted.includes(index)} onChangeText={value => updateCaptureAction(index, { categoryName: value })} placeholder={locale === 'ar' ? 'الفئة المالية (مثلاً: طعام، مواصلات، صحة)' : 'Finance category (e.g. Food, Transport, Health)'} style={{ color: home.textPrimary, borderWidth: 1, borderColor: home.ringTrack, borderRadius: 8, padding: 8, fontSize: 12, textAlign }} /> : null}
            {action.kind === 'expense' || action.kind === 'income' ? <View style={{ flexDirection: rowDirection, gap: 7 }}>
              <TextInput value={action.amount ?? ''} editable={!captureCompleted.includes(index)} onChangeText={value => updateCaptureAction(index, { amount: value || null })} placeholder={t('smartCapture.amount')} keyboardType="decimal-pad" style={{ flex: 1, color: home.textPrimary, borderWidth: 1, borderColor: home.ringTrack, borderRadius: 8, padding: 8 }} />
              {(['EGP', 'USD', 'SYP'] as const).map(currency => <Pressable key={currency} disabled={captureCompleted.includes(index)} onPress={() => updateCaptureAction(index, { currency })} style={{ padding: 7, borderRadius: 7, borderWidth: 1, borderColor: action.currency === currency ? home.accent : home.ringTrack, backgroundColor: action.currency === currency ? home.tileBlueBg : 'transparent' }}><Text style={{ color: home.textPrimary, fontSize: 10, fontWeight: '600' }}>{currency}</Text></Pressable>)}
            </View> : null}
            {action.kind === 'task' ? <View style={{ flexDirection: rowDirection, gap: 7 }}><TextInput value={action.dueDate ?? ''} editable={!captureCompleted.includes(index)} onChangeText={value => updateCaptureAction(index, { dueDate: value || null })} placeholder="YYYY-MM-DD" style={{ flex: 1, color: home.textPrimary, borderWidth: 1, borderColor: home.ringTrack, borderRadius: 8, padding: 8, fontSize: 11 }} /><TextInput value={action.dueTime ?? ''} editable={!captureCompleted.includes(index)} onChangeText={value => updateCaptureAction(index, { dueTime: value || null })} placeholder="HH:mm" style={{ flex: 1, color: home.textPrimary, borderWidth: 1, borderColor: home.ringTrack, borderRadius: 8, padding: 8, fontSize: 11 }} /></View> : null}
            {!captureCompleted.includes(index) ? <View style={{ gap: 8 }}>
              {action.kind === 'task' || action.kind === 'expense' || action.kind === 'income' ? <EntityPicker label={t('connected.link.project')} type="project" value={linksFor(index).project} onChange={(project) => setLinksFor(index, { project })} /> : null}
              {action.kind === 'task' || action.kind === 'habit' || action.kind === 'project' ? <EntityPicker label={t('connected.link.goal')} type="goal" value={linksFor(index).goal} onChange={(goal) => setLinksFor(index, { goal })} /> : null}
              {action.kind !== 'expense' && action.kind !== 'income' ? <EntityPicker label={t('connected.link.area')} type="area" value={linksFor(index).area} onChange={(area) => setLinksFor(index, { area })} /> : null}
              {action.kind === 'task' || action.kind === 'note' ? <ToggleRow label={t('connected.capture.saveToInbox')} value={linksFor(index).inInbox} onChange={(inInbox) => setLinksFor(index, { inInbox })} /> : null}
            </View> : null}
          </View>)}
          {captureActions.some((action) => action.kind === 'project') && captureActions.some((action) => action.kind === 'task') ? (
            <ToggleRow label={t('connected.capture.linkToCreatedProject')} value={linkToCreatedProject} onChange={setLinkToCreatedProject} />
          ) : null}
          <Pressable disabled={!captureActions.length || captureSaving || captureActions.some(action => !action.title.trim())} onPress={() => { void saveCapture(); }} style={{ backgroundColor: home.accent, borderRadius: 9, padding: 11, alignItems: 'center', opacity: captureSaving ? 0.5 : 1 }}><Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 12 }}>{captureSaving ? t('smartCapture.saving') : t('smartCapture.confirmAll')}</Text></Pressable>
        </View> : null}
        {captureError ? <Text accessibilityRole="alert" style={{ color: home.tileAmberFg, fontSize: 11 }}>{captureError}</Text> : null}
        {captureSaved ? <Text accessibilityRole="text" style={{ color: home.tileGreenFg, fontSize: 11 }}>{t('smartCapture.saved')}</Text> : null}
      </View>


      {/* receipt */}
      <Pressable style={card} accessibilityRole="button" onPress={() => router.push('/more/review')}>
        <Head
          tone={{ bg: home.tileBlueBg, fg: home.tileBlueFg }}
          icon={<CalendarDays size={15} color={home.tileBlueFg} />}
          title={t('receipt.title')}
        />
        <Text style={{ marginTop: 5, fontSize: 11, color: home.textMeta, textAlign: textAlign }}>{dateLabel}</Text>
        {/* When these numbers were taken, when they came from the cache. */}
        <CachedAt cachedAt={cachedAt} style={{ marginTop: 4, color: home.textMeta, textAlign: textAlign }} />

        {/* An empty day has no figure at all, so it reserves no space for one:
            the card is the day, the stamp and the sentence. */}
        {total === 0 ? null : (
        <View style={{ flexDirection: rowDirection, alignItems: 'center', gap: 16, marginTop: 8 }}>
          {percent === null ? (
            <View style={{ width: 104, height: 104, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 21, fontWeight: '700', color: home.textSecondary }}>—</Text>
            </View>
          ) : (
            <Ring
              value={percent}
              size={104}
              stroke={10}
              color={home.ringReceipt}
              gradient={[home.ringReceiptFrom, home.ringReceiptTo]}
              track={home.ringTrack}
              label={formatPercent(percent, locale)}
              labelColor={home.textPrimary}
            />
          )}
          {/* With nothing planned the ring's dash says it, and the footer says
              what to do; a second dash here would read as a mistake. */}
          {total === 0 ? null : (
          <View style={{ gap: 3 }}>
            <Text style={{ fontSize: 21, fontWeight: '700', color: home.textPrimary }}>
              {t('homeDash.ofTotal', { closed: String(closed), total: String(total) })}
            </Text>
            <Text style={{ fontSize: 13, fontWeight: '600', color: home.accent }}>{t('homeDash.todaysPlan')}</Text>
          </View>
          )}
        </View>

        )}
        {percent === null ? null : (
          <View style={{ height: 6, borderRadius: 999, backgroundColor: home.ringTrack, marginTop: 14 }}>
            <View style={{ width: `${percent}%`, height: 6, borderRadius: 999, backgroundColor: home.accent }} />
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/tasks')}
          style={{ flexDirection: rowDirection, alignItems: 'center', gap: 10, marginTop: 12 }}
        >
          <Tile tone={{ bg: home.tileAmberBg, fg: home.tileAmberFg }} size={26}>
            <Trophy size={14} color={home.tileAmberFg} />
          </Tile>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: home.textPrimary, textAlign: textAlign }}>
              {data.overdueCount > 0
                ? t('homeDash.lateNow', { count: data.overdueCount })
                : closed === 0
                  ? t('homeDash.nothingYet')
                  : t('homeDash.greatProgress')}
            </Text>
            <Text
              style={{
                fontSize: data.overdueCount > 0 ? 12.5 : 11.5,
                fontWeight: data.overdueCount > 0 ? '700' : '400',
                color: data.overdueCount > 0 ? home.accent : home.textMuted,
                textAlign: textAlign,
              }}
            >
              {data.overdueCount > 0
                ? t('homeDash.seeTasks')
                : closed === 0
                  ? t('homeDash.startOne')
                  : t('homeDash.remaining', { time: remainingLabel })}
            </Text>
          </View>
        </Pressable>
      </Pressable>

      {/* tasks */}
      <View style={card}>
        <View style={{ flexDirection: rowDirection, justifyContent: 'space-between', alignItems: 'center' }}>
          <Head
            tone={{ bg: home.tileBlueBg, fg: home.tileBlueFg }}
            icon={<CheckCircle2 size={15} color={home.tileBlueFg} />}
            title={t('homeDash.tasks')}
          />
          <Text style={{ color: home.textMuted, fontSize: 11 }}>
            {t('homeDash.openCount', { count: data.openTasks.length })}
          </Text>
        </View>
        {data.openTasks.length === 0 ? (
          <Text style={{ color: home.textMuted, fontSize: 12, paddingVertical: 12 }}>
            {t('homeDash.noOpenTasks')}
          </Text>
        ) : null}
        {data.openTasks.slice(0, 4).map((task) => (
          <View
            key={task.id}
            style={{
              flexDirection: rowDirection,
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingVertical: 10,
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: home.divider,
              gap: 8,
            }}
          >
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={t('home.markDone')}
              accessibilityState={{ checked: false }}
              hitSlop={10}
              onPress={() => void toggleTask(task)}
              style={{ width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, borderColor: home.textMeta }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={task.title}
              onPress={() => router.push(`/task/${task.id}` as never)}
              style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start', minHeight: 44, justifyContent: 'center' }}
            >
              {/* The badge sits on the title's own line, so it lands in the same
                  place in both directions instead of drifting to the meta line. */}
              <View
                style={{ flexDirection: rowDirection, alignItems: 'center', gap: 6, maxWidth: '100%' }}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    color: task.isOverdue ? home.danger : home.textPrimary,
                    fontSize: 13,
                    fontWeight: '600',
                    flexShrink: 1,
                  }}
                >
                  {task.title}
                </Text>
                {task.isOverdue ? (
                  <View style={{ backgroundColor: home.dangerBg, borderRadius: 999, paddingVertical: 3, paddingHorizontal: 8 }}>
                    <Text style={{ color: home.danger, fontSize: 10.5, fontWeight: '600' }}>{t('homeDash.overdue')}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={{ color: home.textMeta, fontSize: 11 }}>
                {[task.projectName, task.dueTime].filter(Boolean).join(' · ')}
              </Text>
            </Pressable>
          </View>
        ))}
      </View>

      {/* the four rings */}
      <View style={card}>
        <Head
          tone={{ bg: home.tileGreenBg, fg: home.tileGreenFg }}
          icon={<Flame size={15} color={home.tileGreenFg} />}
          title={t('homeDash.habits')}
        />

        <View style={{ flexDirection: rowDirection, justifyContent: 'space-between', marginTop: 14 }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/tasks')}
            style={{ alignItems: 'center', gap: 6, flex: 1 }}
          >
            {percent === null ? (
              <View style={{ width: 68, height: 68, borderRadius: 999, backgroundColor: home.ringTrack, alignItems: 'center', justifyContent: 'center' }}>
                <Check size={18} color={home.ringBlue} />
              </View>
            ) : (
              <Ring value={percent} size={68} stroke={8} color={home.ringBlue} track={home.ringTrack}>
                <Check size={18} color={home.ringBlue} />
              </Ring>
            )}
            <Text style={{ fontSize: 11, color: home.textSecondary }}>{t('homeDash.ringTasks')}</Text>
            <Text style={{ fontSize: 13.5, fontWeight: '700', color: home.textPrimary }}>
              {percent === null ? dash : formatPercent(percent, locale)}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/habits')}
            style={{ alignItems: 'center', gap: 6, flex: 1 }}
          >
            <Ring
              value={overview.habitsAdherence ?? 0}
              size={68}
              stroke={8}
              color={home.ringGreen}
              track={home.ringTrack}
            >
              <Flame size={18} color={home.ringGreen} />
            </Ring>
            <Text style={{ fontSize: 11, color: home.textSecondary }}>{t('homeDash.ringHabits')}</Text>
            <Text style={{ fontSize: 13.5, fontWeight: '700', color: home.textPrimary }}>
              {overview.habitsAdherence === null ? dash : formatPercent(overview.habitsAdherence, locale)}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/more/goals')}
            style={{ alignItems: 'center', gap: 6, flex: 1 }}
          >
            <Ring
              value={overview.goalsProgress ?? 0}
              size={68}
              stroke={8}
              color={home.ringGoals}
              track={home.ringTrack}
            >
              <Text style={{ fontSize: 15, color: home.ringGoals }}>◎</Text>
            </Ring>
            <Text style={{ fontSize: 11, color: home.textSecondary }}>{t('homeDash.ringGoals')}</Text>
            <Text style={{ fontSize: 13.5, fontWeight: '700', color: home.textPrimary }}>
              {overview.goalsProgress === null ? dash : formatPercent(overview.goalsProgress, locale)}
            </Text>
          </Pressable>

          {/* Balance is a figure, not a share of anything, so it gets a tile
              instead of a ring: the same 68px footprint, filled rather than
              tracked, so the row reads as three proportions and one amount
              rather than four proportions and a missing ring. */}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/more/finances')}
            style={{ alignItems: 'center', gap: 6, flex: 1 }}
          >
            <View
              style={{
                width: 68,
                height: 68,
                borderRadius: 34,
                backgroundColor: home.inset,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Wallet size={20} color={home.ringMint} />
            </View>
            <Text style={{ fontSize: 11, color: home.textSecondary }}>{t('homeDash.ringBalance')}</Text>
            <Text style={{ fontSize: 13, fontWeight: '700', color: home.textPrimary }}>
              {overview.balance === null ? dash : formatMoney(overview.balance, overview.balanceCurrency, locale)}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* finance */}
      <Pressable style={card} accessibilityRole="button" onPress={() => router.push('/more/finances')}>
        <View style={{ flexDirection: rowDirection, justifyContent: 'space-between', alignItems: 'center' }}>
          <Head
            tone={{ bg: home.tileTealBg, fg: home.tileTealFg }}
            icon={<Wallet size={15} color={home.tileTealFg} />}
            title={t('homeDash.finance')}
          />
          <Text style={{ color: home.textMuted, fontSize: 11 }}>{t('homeDash.thisMonth')}</Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
          {finance.series.length > 1 ? (
            <Svg width={96} height={44} viewBox="0 0 96 44">
              <Polyline
                points={finance.series
                  .map((value, index) => {
                    const min = Math.min(...finance.series);
                    const max = Math.max(...finance.series);
                    const span = max - min || 1;
                    const x = (index / (finance.series.length - 1)) * 92 + 2;
                    const y = 40 - ((value - min) / span) * 34;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke={home.sparkline}
                strokeWidth="2"
                strokeLinecap="round"
              />
            </Svg>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5 }}>
            <Text style={{ fontSize: 24, fontWeight: '700', color: home.textPrimary }}>
              {finance.net === null ? dash : formatMoney(finance.net, finance.currency, locale)}
            </Text>
            {/* A dash is not an amount, so it carries no currency. */}

          </View>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
          <View style={{ alignItems: 'center', gap: 3 }}>
            <Text style={{ fontSize: 11, color: home.textMuted }}>{t('homeDash.income')}</Text>
            <Text style={{ fontSize: 14, fontWeight: '700', color: home.success }}>
              {finance.income === null ? dash : formatMoney(finance.income, finance.currency, locale)}
            </Text>
          </View>
          <View style={{ alignItems: 'center', gap: 3 }}>
            <Text style={{ fontSize: 11, color: home.textMuted }}>{t('homeDash.expense')}</Text>
            <Text style={{ fontSize: 14, fontWeight: '700', color: home.danger }}>
              {finance.expense === null ? dash : formatMoney(finance.expense, finance.currency, locale)}
            </Text>
          </View>
        </View>
        {finance.withinBudget !== null ? (
          <Text style={{ marginTop: 10, fontSize: 11, color: home.textSecondary, textAlign: textAlign }}>
            {finance.withinBudget ? t('homeDash.underCeiling') : t('homeDash.overCeiling')}
          </Text>
        ) : null}
      </Pressable>

      {(inboxCount > 0 || organizeCount > 0) ? (
        <View style={[card, { gap: 4 }]}>
          {inboxCount > 0 ? (
            <Pressable accessibilityRole="button" onPress={() => router.push('/more/inbox' as never)} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ color: home.textPrimary, fontSize: 13, fontWeight: '600', textAlign }}>{t('connected.home.inboxLine', { count: inboxCount })}</Text>
            </Pressable>
          ) : null}
          {organizeCount > 0 ? (
            <Pressable accessibilityRole="button" onPress={() => router.push('/more/organize' as never)} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ color: home.textPrimary, fontSize: 13, fontWeight: '600', textAlign }}>{t('connected.home.organizeLine', { count: organizeCount })}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {financeByCurrency.length > 0 ? (
        <View style={card}>
          <Head tone={{ bg: home.tileTealBg, fg: home.tileTealFg }} icon={<Wallet size={15} color={home.tileTealFg} />} title={t('connected.home.financeByCurrency')} />
          {financeByCurrency.map((row) => (
            <View key={row.currency} style={{ flexDirection: rowDirection, justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: home.divider, gap: 8 }}>
              <Text style={{ color: home.textMuted, fontSize: 11.5, fontWeight: '700' }}>{row.currency}</Text>
              <Text style={{ color: home.success, fontSize: 12, fontWeight: '600' }}>{formatMoney(row.incomeTotal ?? row.income, row.currency, locale)}</Text>
              <Text style={{ color: home.danger, fontSize: 12, fontWeight: '600' }}>{formatMoney(row.expenseTotal ?? row.expense, row.currency, locale)}</Text>
              <Text style={{ color: home.textPrimary, fontSize: 12.5, fontWeight: '700' }}>{formatMoney(row.netTotal ?? row.net, row.currency, locale)}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* projects */}
      <View style={card}>
        <Pressable accessibilityRole="button" onPress={() => router.push('/more/projects')} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Head
            tone={{ bg: home.tileTealBg, fg: home.tileTealFg }}
            icon={<Folder size={15} color={home.tileTealFg} />}
            title={t('homeDash.projects')}
          />
        </Pressable>
        {projects.map((project, index) => (
          <Pressable key={project.id} accessibilityRole="button" accessibilityLabel={project.name} onPress={() => router.push(`/project/${project.id}` as never)} style={{ marginTop: 12, gap: 6, minHeight: 44, justifyContent: 'center' }}>
            {/* The name reads at the start, the figure trails: the same order
                as every other row on this screen, in both directions. */}
            <View style={{ flexDirection: rowDirection, justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 12, color: home.textSecondary }}>{project.name}</Text>
              <Text style={{ fontSize: 12, fontWeight: '600', color: home.textPrimary }}>
                {project.progressPercentage === null ? '—' : formatPercent(project.progressPercentage, locale)}
              </Text>
            </View>
            {project.progressPercentage === null ? null : (
            <View style={{ height: 7, borderRadius: 999, backgroundColor: home.ringTrack }}>
              {/* One rule on both platforms: the first project blue, the second
                  purple, the third teal, and round again after that. */}
              <View
                style={{
                  width: `${formatPercent(project.progressPercentage, locale)}`,
                  height: 7,
                  borderRadius: 999,
                  backgroundColor:
                    index % 3 === 1 ? home.ringPurple : index % 3 === 2 ? home.ringTeal : home.accent,
                }}
              />
            </View>
            )}
          </Pressable>
        ))}
      </View>

      {/* upcoming */}
      <View style={card}>
        <Pressable accessibilityRole="button" onPress={() => router.push('/more/calendar' as never)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Head
            tone={{ bg: home.tileAmberBg, fg: home.tileAmberFg }}
            icon={<CalendarDays size={15} color={home.tileAmberFg} />}
            title={t('homeDash.upcoming')}
          />
        </Pressable>
        {upcoming.map((item) => {
          const route = routeForEntity(item.kind.toLowerCase(), item.id);
          return (
            <Pressable
              key={`${item.kind}-${item.id}`}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              disabled={!route}
              onPress={() => route && router.push(route as never)}
              style={{
                flexDirection: rowDirection,
                justifyContent: 'space-between',
                alignItems: 'center',
                minHeight: 48,
                paddingVertical: 10,
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: home.divider,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '600', color: home.textPrimary, textAlign }}>
                  {item.title}
                </Text>
                <Text style={{ fontSize: 11, color: home.textMeta, textAlign }}>
                  {item.dueDate}
                  {item.dueTime ? ` · ${item.dueTime}` : ''}
                </Text>
              </View>
            </Pressable>
          );
        })}
        <Text style={{ marginTop: 10, fontSize: 10.5, color: home.textMeta, textAlign }}>
          {t('homeDash.thisWeek')} · {week.doneThisWeek}
        </Text>
      </View>

      {/* streak */}
      <Pressable accessibilityRole="button" accessibilityLabel={t('homeDash.streakTitle', { count: streak.days })} onPress={() => router.push('/habits')}>
      <LinearGradient
        colors={[home.gradientFrom, home.gradientTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 20, padding: 16, gap: 6 }}
      >
        <View style={{ flexDirection: rowDirection, alignItems: 'center', gap: 7 }}>
          <Flame size={17} color="#ffffff" />
          <Text style={{ fontSize: 14.5, fontWeight: '700', color: '#ffffff' }}>
            {t('homeDash.streakTitle', { count: streak.days })}
          </Text>
        </View>
        <Text style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.85)' }}>{t('homeDash.streakHint')}</Text>
        {streak.series.length > 1 ? (
          <Svg width="100%" height={52} viewBox="0 0 300 52" style={{ marginVertical: 4 }}>
            <Polyline
              points={streak.series
                .map((value, index) => {
                  const min = Math.min(...streak.series);
                  const max = Math.max(...streak.series);
                  const span = max - min || 1;
                  const x = (index / (streak.series.length - 1)) * 296 + 2;
                  const y = 48 - ((value - min) / span) * 40;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ')}
              fill="none"
              stroke="rgba(255,255,255,0.92)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        ) : null}
        <View
          style={{
            marginTop: 4,
            alignSelf: 'flex-start',
            flexDirection: rowDirection,
            alignItems: 'center',
            gap: 6,
            backgroundColor: '#ffffff',
            borderRadius: 999,
            paddingVertical: 9,
            paddingHorizontal: 14,
          }}
        >
          <Check size={14} color={home.gradientTo} />
          <Text style={{ fontSize: 12.5, fontWeight: '700', color: home.gradientTo }}>
            {t('homeDash.streakCheckIn')}
          </Text>
        </View>
      </LinearGradient>
      </Pressable>



      {/* notes */}
      <View style={card}>
        <Pressable accessibilityRole="button" onPress={() => router.push('/more/notes')} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Head
            tone={{ bg: home.tileAmberBg, fg: home.tileAmberFg }}
            icon={<StickyNote size={15} color={home.tileAmberFg} />}
            title={t('homeDash.recentNotes')}
          />
        </Pressable>
        {notes.length === 0 ? (
          <Text style={{ color: home.textMuted, fontSize: 12, paddingVertical: 12 }}>{t('homeDash.noNotes')}</Text>
        ) : null}
        {notes.map((note, index) => (
          <Pressable
            key={note.id}
            accessibilityRole="button"
            accessibilityLabel={note.title}
            onPress={() => router.push(`/note/${note.id}` as never)}
            style={{
              flexDirection: rowDirection,
              alignItems: 'center',
              gap: 10,
              minHeight: 48,
              paddingVertical: 9,
            }}
          >
            <Tile
              tone={
                index === 1
                  ? { bg: home.tilePurpleBg, fg: home.tilePurpleFg }
                  : index === 2
                    ? { bg: home.tileTealBg, fg: home.tileTealFg }
                    : { bg: home.tileAmberBg, fg: home.tileAmberFg }
              }
              size={26}
            >
              <StickyNote size={13} color={index === 1 ? home.tilePurpleFg : index === 2 ? home.tileTealFg : home.tileAmberFg} />
            </Tile>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '600', color: home.textPrimary }}>
                {note.title}
              </Text>
              <Text numberOfLines={1} style={{ fontSize: 11, color: home.textMeta }}>
                {note.snippet}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>

      {recentActivity.length > 0 ? (
        <View style={card}>
          <Head tone={{ bg: home.tileBlueBg, fg: home.tileBlueFg }} icon={<CalendarDays size={15} color={home.tileBlueFg} />} title={t('connected.home.recentActivity')} />
          {recentActivity.slice(0, 6).map((item) => {
            const route = routeForEntity(item.type, item.id);
            return (
              <Pressable
                key={`${item.type}-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel={item.title}
                disabled={!route}
                onPress={() => route && router.push(route as never)}
                style={{ minHeight: 48, justifyContent: 'center', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: home.divider }}
              >
                <Text numberOfLines={1} style={{ color: home.textPrimary, fontSize: 12.5, fontWeight: '600', textAlign }}>{item.title}</Text>
                <Text style={{ color: home.textMeta, fontSize: 11, textAlign }}>{t('connected.home.updated', { date: formatDate(item.updatedAt, locale) })}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* quick actions */}
      <View style={card}>
        <Head
          tone={{ bg: home.tileBlueBg, fg: home.tileBlueFg }}
          icon={<Plus size={15} color={home.tileBlueFg} />}
          title={t('homeDash.quickActions')}
        />
        {[
          { label: t('homeDash.newTask'), href: '/tasks?quickAdd=task', bg: home.tileBlueBg, fg: home.tileBlueFg, icon: <Check size={14} color={home.tileBlueFg} /> },
          { label: t('homeDash.checkInHabit'), href: '/habits?quickCheckIn=1', bg: home.tileGreenBg, fg: home.tileGreenFg, icon: <Flame size={14} color={home.tileGreenFg} /> },
          { label: t('homeDash.newExpense'), href: '/more/finances?quickAdd=expense', bg: home.tileTealBg, fg: home.tileTealFg, icon: <Wallet size={14} color={home.tileTealFg} /> },
          { label: t('homeDash.newNote'), href: '/more/notes?quickAdd=note', bg: home.tileAmberBg, fg: home.tileAmberFg, icon: <StickyNote size={14} color={home.tileAmberFg} /> },
          { label: t('homeDash.newGoal'), href: '/more/goals?quickAdd=goal', bg: home.tilePurpleBg, fg: home.tilePurpleFg, icon: <Text style={{ fontSize: 13, color: home.tilePurpleFg }}>◎</Text> },
          { label: t('homeDash.newProject'), href: '/more/projects?quickAdd=project', bg: home.tileTealBg, fg: home.tileTealFg, icon: <Folder size={14} color={home.tileTealFg} /> },
        ].map((action) => (
          <Pressable
            key={action.label}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            onPress={() => router.push(action.href as never)}
            style={{ flexDirection: rowDirection, alignItems: 'center', gap: 10, paddingVertical: 8 }}
          >
            <Tile tone={{ bg: action.bg, fg: action.fg }} size={26}>
              {action.icon}
            </Tile>
            <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '600', color: home.textPrimary }}>{action.label}</Text>
            <ChevronLeft size={15} color={home.textMeta} style={{ transform: [{ rotate: isRTL ? '0deg' : '180deg' }] }} />
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
});
