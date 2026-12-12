import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { api } from '../api';
import { MIN_TOUCH, colors, radius, spacing } from '../theme';
import { ESCALATION_VOTES, type PublicReport } from '../types';
import { T } from './T';

const POLL_MS = 3000;

/** Keeps polling the report while the server is looking for the official in charge. */
export function useEscalationPolling(report: PublicReport | null, onUpdate: (r: PublicReport) => void) {
  const searching = report?.escalation?.status === 'searching';
  const id = report?.id;
  const cb = useRef(onUpdate);
  cb.current = onUpdate;
  useEffect(() => {
    if (!searching || !id) return;
    const t = setInterval(async () => {
      try {
        cb.current(await api.getReport(id));
      } catch {
        // keep the old state; try again next tick
      }
    }, POLL_MS);
    return () => clearInterval(t);
  }, [searching, id]);
}

function formatWhen(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} at ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
}

/**
 * "Sent to the city" section on a report:
 *  - below the vote goal: how many more up votes are needed
 *  - searching: finding the official in charge (Tavily web search + Claude)
 *  - sent: who it went to, their role, the email itself, and the source
 * Demo: no email is ever really sent.
 */
export function EscalationCard({ report }: { report: PublicReport }) {
  const [open, setOpen] = useState(false);
  const e = report.escalation;

  if (!e || e.status === 'failed') {
    if (report.votes >= ESCALATION_VOTES) return null; // nothing to show yet (or search failed quietly)
    const left = ESCALATION_VOTES - report.votes;
    return (
      <View style={styles.goal} accessible accessibilityLabel={`${report.votes} of ${ESCALATION_VOTES} up votes. At ${ESCALATION_VOTES}, we email the person in charge at the city.`}>
        <MaterialCommunityIcons name="email-fast-outline" size={26} color={colors.ink2} />
        <View style={{ flex: 1, gap: spacing.xxs }}>
          <T variant="bodyStrong">
            {report.votes} of {ESCALATION_VOTES} up votes
          </T>
          <T variant="caption" style={{ color: colors.ink2 }}>
            {left === 1 ? '1 more up vote' : `${left} more up votes`} and we email the person in charge at the city.
          </T>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.round((report.votes / ESCALATION_VOTES) * 100)}%` }]} />
          </View>
        </View>
      </View>
    );
  }

  if (e.status === 'searching') {
    return (
      <View style={styles.card} accessibilityLiveRegion="polite">
        <View style={styles.headRow}>
          <ActivityIndicator color={colors.ink} />
          <T variant="bodyStrong" style={{ flex: 1 }}>
            {ESCALATION_VOTES} neighbors agree. Finding who at the city is in charge…
          </T>
        </View>
        <T variant="caption" style={{ color: colors.ink2 }}>
          Searching official City of Chicago pages.
        </T>
      </View>
    );
  }

  const c = e.contact!;
  const mail = e.email!;
  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <View style={styles.sentIcon}>
          <MaterialCommunityIcons name="email-check-outline" size={22} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <T variant="bodyStrong">Sent to the city</T>
          {e.sentAt ? (
            <T variant="caption" style={{ color: colors.ink2 }}>
              Emailed {formatWhen(e.sentAt)}
            </T>
          ) : null}
        </View>
      </View>

      <View style={styles.person} accessible accessibilityLabel={`Sent to ${c.name}, ${c.role}, ${c.department}.`}>
        <View style={styles.avatar}>
          <T variant="bodyStrong" style={{ color: colors.ink }}>
            {c.name
              .split(/\s+/)
              .map((p) => p[0])
              .filter(Boolean)
              .slice(0, 2)
              .join('')
              .toUpperCase()}
          </T>
        </View>
        <View style={{ flex: 1 }}>
          <T variant="bodyStrong">{c.name}</T>
          <T variant="body" style={{ color: colors.ink2 }}>
            {c.role}
          </T>
          <T variant="caption" style={{ color: colors.ink2 }}>
            {c.department}
          </T>
        </View>
      </View>

      <T variant="body">{c.why}</T>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={open ? 'Hide the email' : 'See the email'}
        onPress={() => setOpen((o) => !o)}
        style={({ pressed }) => [styles.toggle, pressed && { backgroundColor: colors.sunken }]}
      >
        <MaterialCommunityIcons name={open ? 'chevron-up' : 'chevron-down'} size={24} color={colors.ink} />
        <T variant="bodyStrong">{open ? 'Hide the email' : 'See the email'}</T>
      </Pressable>

      {open ? (
        <View style={styles.email}>
          <T variant="caption" style={{ color: colors.ink2 }}>
            To
          </T>
          <T variant="body" selectable>
            {mail.to}
          </T>
          <T variant="caption" style={{ color: colors.ink2, marginTop: spacing.xs }}>
            Subject
          </T>
          <T variant="bodyStrong" selectable>
            {mail.subject}
          </T>
          <View style={styles.rule} />
          <T variant="body" selectable>
            {mail.body}
          </T>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Source: ${c.sourceTitle}. Opens in your browser.`}
        onPress={() => Linking.openURL(c.sourceUrl)}
        style={styles.source}
      >
        <MaterialCommunityIcons name="link-variant" size={20} color={colors.ink2} />
        <T variant="caption" style={styles.sourceText} numberOfLines={2}>
          Found on: {c.sourceTitle}
        </T>
      </Pressable>

      {e.simulated ? (
        <T variant="caption" style={{ color: colors.ink3 }}>
          Demo: the email is shown here but not really sent.
        </T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  goal: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.line, overflow: 'hidden', marginTop: spacing.xxs },
  fill: { height: '100%', backgroundColor: colors.ink, borderRadius: radius.pill },
  card: {
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: radius.card,
    padding: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.canvas,
  },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sentIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  person: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.skyTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggle: {
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.control,
    borderWidth: 2,
    borderColor: colors.lineStrong,
  },
  email: { backgroundColor: colors.sunken, borderRadius: radius.control, padding: spacing.md, gap: 2 },
  rule: { height: 1, backgroundColor: colors.line, marginVertical: spacing.sm },
  source: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  sourceText: { flex: 1, color: colors.ink2, textDecorationLine: 'underline' },
});
