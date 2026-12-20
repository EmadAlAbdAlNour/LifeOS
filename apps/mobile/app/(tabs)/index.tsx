// Life OS Mobile — Home
// Standards: FR-HOME-001..006, NFR-A11Y-002, AGENTS.md §3.2
//
// The same screen as the web home, on the same tokens: a hero that names the
// day, then the receipt, today's tasks, the shape of the week, money, projects
// and what is coming. Everything printed comes from GET /api/home/dashboard,
// and a figure the model cannot supply prints «—».

import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Pressable,
  Image,
  Platform,
  useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { Bell, Check, Search } from 'lucide-react-native';
import type { HomeDashboardDto } from '@lifeos/contracts';
import { useTheme } from '../../src/theme';
import { useTranslation } from '../../src/lib/i18n';
import { apiClient } from '../../src/services/api';
import { readCached } from '../../src/services/offline';
import { HERO_IMAGES, HERO_PHONE_MAX_WIDTH } from '../../src/components/design/hero-images';

function Ring({
  value,
  size,
  stroke,
  color,
  track,
  label,
  sublabel,
  labelColor,
}: {
  value: number;
  size: number;
  stroke: number;
  color: string;
  track: string;
  label?: string;
  sublabel?: string;
  labelColor?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, value));
  const dash = (clamped / 100) * circumference;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={track} strokeWidth={stroke} />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={[dash, Math.max(circumference - dash, 0)]}
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      {label ? (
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

export default function HomeScreen() {
  const { colors, home, radii } = useTheme();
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

  const load = useCallback(async () => {
    try {
      const dashboard = await apiClient.home.getDashboard();
      setData(dashboard);
    } catch {
      const cached = await readCached<HomeDashboardDto>('/api/home/dashboard');
      if (cached) setData(cached);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const card = {
    backgroundColor: home.card,
    borderRadius: radii.lg,
    padding: 16,
    shadowColor: '#0b1530',
    shadowOpacity: 0.06,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  } as const;

  if (isLoading || !data) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: home.canvas }}>
        <ActivityIndicator color={home.accent} />
      </View>
    );
  }

  const { receipt, overview, finance, projects, upcoming, week } = data;
  const total = receipt.totalCount;
  const closed = receipt.closedCount;
  const percent = total > 0 ? Math.round((closed / total) * 100) : 0;
  const remaining = receipt.lines.filter((line) => !line.isDone).reduce((sum, line) => sum + line.durationMinutes, 0);
  const remainingLabel = t('homeDash.durationShort', {
    hours: Math.floor(remaining / 60),
    minutes: remaining % 60,
  });
  const dash = '—';
  const dateLabel = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: data.timezone,
  }).format(new Date());

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: home.canvas }}
      contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: 96 }}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => { setIsRefreshing(true); void load(); }} tintColor={home.accent} />}
    >
      {/* top bar: the same controls as the web bar, in the same order */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <View style={{ width: 22, height: 22, borderRadius: 7, backgroundColor: home.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Check size={12} color="#ffffff" />
          </View>
          <Text style={{ fontSize: 14, fontWeight: '700', color: home.textPrimary }}>LifeOS</Text>
        </View>
        <View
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
        </View>
        <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: home.card, alignItems: 'center', justifyContent: 'center' }}>
          <Bell size={16} color={home.textSecondary} />
          <View style={{ position: 'absolute', top: 8, right: 9, width: 6, height: 6, borderRadius: 3, backgroundColor: home.danger }} />
        </View>
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: home.card, borderWidth: 1, borderColor: home.ringTrack, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: home.accent }}>
            {(data.greetingName ?? 'E').trim().charAt(0).toUpperCase()}
          </Text>
        </View>
      </View>

      {/* hero */}
      <View
        style={{
          borderRadius: radii.lg,
          overflow: 'hidden',
          padding: 16,
          minHeight: 168,
          justifyContent: 'space-between',
        }}
      >
        {/* The gradient is the floor: it draws first and stays under the frame. */}
        <LinearGradient
          colors={['#221630', '#452a4d', '#7b4164', '#b06b7e']}
          start={{ x: 0, y: 0.1 }}
          end={{ x: 1, y: 0.9 }}
          style={StyleSheet.absoluteFill}
        />
        {heroImage && Platform.OS === 'web' && heroUri ? (
          // The web build paints the frame as a background so it is visible on
          // the first frame, without the fade the web Image starts from.
          <View
            style={
              [
                StyleSheet.absoluteFill,
                { backgroundImage: `url(${heroUri})`, backgroundSize: 'cover', backgroundPosition: 'center' },
              ] as object
            }
          />
        ) : heroImage ? (
          <Image
            source={heroImage}
            resizeMode="cover"
            // An explicit box rather than an absolute fill: the frame has to
            // cover the hero the same way on the device as it does on the web.
            {...({ fadeDuration: 0 } as object)}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' }}
          />
        ) : null}
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <Text style={{ color: '#ffffff', fontSize: 20, fontWeight: '700', textAlign: 'right' }}>
            {t('homeDash.greetingMorning', { name: data.greetingName ?? '' }).trim()}
          </Text>
          <Text style={{ color: 'rgba(255,255,255,0.86)', fontSize: 12, textAlign: 'right' }}>{t('homeDash.sub')}</Text>
          <Text style={{ color: 'rgba(255,255,255,0.72)', fontSize: 11, textAlign: 'right' }}>{dateLabel}</Text>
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
          <View style={{ backgroundColor: '#ffffff', borderRadius: 999, paddingVertical: 9, paddingHorizontal: 14 }}>
            <Text style={{ color: '#14213d', fontSize: 12, fontWeight: '600' }}>{t('homeDash.openReceipt')}</Text>
          </View>
        </View>
      </View>

      {/* receipt */}
      <View style={card}>
        <Text style={[styles.cardTitle, { color: home.textPrimary }]}>{t('receipt.title')}</Text>
        <View style={{ height: 6, borderRadius: 999, backgroundColor: home.ringTrack, marginTop: 12 }}>
          <View style={{ width: `${percent}%`, height: 6, borderRadius: 999, backgroundColor: home.accent }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
          <Text style={{ color: home.textMuted, fontSize: 11 }}>{t('homeDash.itemsCount', { count: total })}</Text>
          <Text style={{ color: home.textMuted, fontSize: 11 }}>{t('homeDash.remaining', { time: remainingLabel })}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', marginTop: 12, gap: 12 }}>
          <Ring
            value={percent}
            size={96}
            stroke={9}
            color={home.ringReceipt}
            track={home.ringTrack}
            label={`${percent}%`}
            labelColor={home.textPrimary}
            sublabel={`${closed} / ${total}`}
          />
          {data.overdueCount > 0 ? (
            <View style={{ flex: 1, maxWidth: 220, backgroundColor: home.dangerBg, borderRadius: 12, padding: 12 }}>
              <Text style={{ color: home.danger, fontSize: 12.5, fontWeight: '600', textAlign: 'center' }}>
                {t('homeDash.lateNow', { count: data.overdueCount })}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* tasks */}
      <View style={card}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={[styles.cardTitle, { color: home.textPrimary }]}>{t('homeDash.tasks')}</Text>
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
              style={{ width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, borderColor: home.textMeta }}
            />
            <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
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
            </View>
          </View>
        ))}
      </View>

      {/* overview */}
      <View style={card}>
        <Text style={[styles.cardTitle, { color: home.textPrimary }]}>{t('homeDash.overview')}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 }}>
          <View style={{ alignItems: 'center', gap: 6, flex: 1 }}>
            <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: home.ringTrack, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 22, fontWeight: '700', color: home.textPrimary }}>
                {overview.activeProjects ?? dash}
              </Text>
            </View>
            <Text style={{ fontSize: 11, color: home.textSecondary }}>{t('homeDash.activeProjects')}</Text>
            <Text style={{ fontSize: 13, fontWeight: '700', color: home.textPrimary }}>
              {overview.activeProjects === null ? dash : overview.activeProjects}
            </Text>
          </View>
          <View style={{ alignItems: 'center', gap: 6, flex: 1 }}>
            <Ring value={overview.goalsProgress ?? 0} size={72} stroke={7} color={home.ringGoals} track={home.ringTrack} />
            <Text style={{ fontSize: 11, color: home.textSecondary }}>{t('homeDash.goals')}</Text>
            <Text style={{ fontSize: 13, fontWeight: '700', color: home.textPrimary }}>
              {overview.goalsProgress === null ? dash : `${overview.goalsProgress}%`}
            </Text>
          </View>
          <View style={{ alignItems: 'center', gap: 6, flex: 1 }}>
            <Ring value={overview.habitsAdherence ?? 0} size={72} stroke={7} color={home.ringHabits} track={home.ringTrack} />
            <Text style={{ fontSize: 11, color: home.textSecondary }}>{t('homeDash.habits')}</Text>
            <Text style={{ fontSize: 13, fontWeight: '700', color: home.textPrimary }}>
              {overview.habitsAdherence === null ? dash : `${overview.habitsAdherence}%`}
            </Text>
          </View>
        </View>
      </View>

      {/* finance */}
      <View style={card}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={[styles.cardTitle, { color: home.textPrimary }]}>{t('homeDash.finance')}</Text>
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
              {finance.net === null ? dash : finance.net.toLocaleString('en-US')}
            </Text>
            <Text style={{ fontSize: 11, color: home.textMuted }}>{finance.currency}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
          <View style={{ alignItems: 'center', gap: 3 }}>
            <Text style={{ fontSize: 11, color: home.textMuted }}>{t('homeDash.income')}</Text>
            <Text style={{ fontSize: 14, fontWeight: '700', color: home.success }}>
              {finance.income === null ? dash : finance.income.toLocaleString('en-US')}
            </Text>
          </View>
          <View style={{ alignItems: 'center', gap: 3 }}>
            <Text style={{ fontSize: 11, color: home.textMuted }}>{t('homeDash.expense')}</Text>
            <Text style={{ fontSize: 14, fontWeight: '700', color: home.danger }}>
              {finance.expense === null ? dash : finance.expense.toLocaleString('en-US')}
            </Text>
          </View>
        </View>
        {finance.withinBudget !== null ? (
          <Text style={{ marginTop: 10, fontSize: 11, color: home.textSecondary, textAlign: 'right' }}>
            {finance.withinBudget ? t('homeDash.underCeiling') : t('homeDash.overCeiling')}
          </Text>
        ) : null}
      </View>

      {/* projects */}
      <View style={card}>
        <Text style={[styles.cardTitle, { color: home.textPrimary }]}>{t('homeDash.projects')}</Text>
        {projects.map((project) => (
          <View key={project.id} style={{ marginTop: 12, gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: home.textPrimary }}>{project.progressPercentage}%</Text>
              <Text style={{ fontSize: 12, color: home.textSecondary }}>{project.name}</Text>
            </View>
            <View style={{ height: 7, borderRadius: 999, backgroundColor: home.ringTrack }}>
              <View style={{ width: `${project.progressPercentage}%`, height: 7, borderRadius: 999, backgroundColor: home.accent }} />
            </View>
          </View>
        ))}
      </View>

      {/* upcoming */}
      <View style={card}>
        <Text style={[styles.cardTitle, { color: home.textPrimary }]}>{t('homeDash.upcoming')}</Text>
        {upcoming.map((item) => (
          <View
            key={`${item.kind}-${item.id}`}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingVertical: 10,
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: home.divider,
            }}
          >
            <View style={{ alignItems: 'flex-end', flex: 1 }}>
              <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '600', color: home.textPrimary }}>
                {item.title}
              </Text>
              <Text style={{ fontSize: 11, color: home.textMeta }}>
                {item.dueDate}
                {item.dueTime ? ` · ${item.dueTime}` : ''}
              </Text>
            </View>
          </View>
        ))}
        <Text style={{ marginTop: 10, fontSize: 10.5, color: home.textMeta }}>
          {t('homeDash.thisWeek')} · {week.doneThisWeek}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'right',
  },
});
