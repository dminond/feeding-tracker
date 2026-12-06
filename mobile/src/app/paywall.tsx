import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { openLink, PRIVACY_URL, TERMS_URL } from '@/lib/links';
import { describePackage, featuresFor, type PackageLike, SAMPLE_PACKAGES } from '@/lib/plus';
import { type PaywallOffer, usePlus } from '@/purchases/plus-provider';
import { type Palette, roundedFont, usePalette } from '@/theme';

type LoadState = { status: 'loading' } | { status: 'ready'; offer: PaywallOffer } | { status: 'error'; message: string };

/**
 * Plus paywall, presented as a modal. Open with
 * router.push({ pathname: '/paywall', params: { feature: 'widgets' } })
 * to lead with the feature the user just tapped.
 */
export default function Paywall() {
  const c = usePalette();
  const s = styles(c);
  const insets = useSafeAreaInsets();
  const { feature } = useLocalSearchParams<{ feature?: string }>();
  const plus = usePlus();
  const { configured, loadOffer } = plus;
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [selectedId, setSelectedId] = useState<string>();
  const [busy, setBusy] = useState<'purchase' | 'restore' | null>(null);
  const [success, setSuccess] = useState(false);

  const fetchOffer = useCallback(() => {
    loadOffer()
      .then((offer) => setLoad({ status: 'ready', offer }))
      .catch((e: Error) => setLoad({ status: 'error', message: e.message }));
  }, [loadOffer]);

  useEffect(fetchOffer, [fetchOffer]);

  // In development without RevenueCat keys, show sample prices so the screen can be designed.
  const packages: PackageLike[] =
    load.status === 'ready' ? (configured ? load.offer.packages : SAMPLE_PACKAGES) : [];
  const trialEligible = load.status === 'ready' ? load.offer.trialEligible : {};
  const selected = packages.find((p) => p.identifier === selectedId) ?? packages[0];
  const selectedDisplay = selected
    ? describePackage(selected, trialEligible[selected.product.identifier])
    : null;

  const close = () => router.back();

  const celebrate = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setSuccess(true);
  };

  const onPurchase = async () => {
    if (!selected) return;
    if (!configured) {
      // Development: simulate a successful purchase.
      plus.setDevPlus(true);
      celebrate();
      return;
    }
    setBusy('purchase');
    try {
      // When configured, `packages` are the real RevenueCat packages.
      const pkg = load.status === 'ready' ? load.offer.packages.find((p) => p.identifier === selected.identifier) : undefined;
      if (!pkg) return;
      const outcome = await plus.purchase(pkg);
      if (outcome === 'purchased') celebrate();
      if (outcome === 'pending')
        Alert.alert('Purchase pending', "Your purchase is waiting for approval. Plus will unlock as soon as it's approved.");
    } catch (e) {
      Alert.alert('Something went wrong', (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const onRestore = async () => {
    setBusy('restore');
    try {
      if (await plus.restore()) celebrate();
      else Alert.alert('Nothing to restore', "We couldn't find a Plus purchase for this store account.");
    } catch (e) {
      Alert.alert("Couldn't restore", (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (success) {
    return (
      <SafeAreaView style={[s.root, s.center]}>
        <Animated.View entering={ZoomIn.springify()} style={s.heroCircle}>
          <Text style={s.heroEmoji}>🎉</Text>
        </Animated.View>
        <Animated.Text entering={FadeInDown.delay(150)} style={s.title}>
          Welcome to Plus
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(250)} style={s.subtitle}>
          Thank you for supporting a small app made by parents, for parents.
        </Animated.Text>
        <Animated.View entering={FadeInDown.delay(350)} style={s.successButton}>
          <Button title="Let's go" onPress={close} />
        </Animated.View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <Pressable onPress={close} style={[s.close, { top: insets.top + 12 }]} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
        <Text style={s.closeText}>✕</Text>
      </Pressable>

      <ScrollView contentContainerStyle={s.scroll}>
        <Animated.View entering={FadeInDown.duration(450)} style={s.heroWrap}>
          <View style={s.heroCircle}>
            <Text style={s.heroEmoji}>✨</Text>
          </View>
        </Animated.View>
        <Animated.Text entering={FadeInDown.delay(80).duration(450)} style={s.title} accessibilityRole="header">
          Feeding Tracker Plus
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(140).duration(450)} style={s.subtitle}>
          Everything you need for the 3am feeds.
        </Animated.Text>

        <Animated.View entering={FadeInDown.delay(200).duration(450)} style={s.features}>
          {featuresFor(feature).map((f, i) => (
            <View key={f.id} style={[s.feature, i === 0 && feature === f.id && s.featureHighlight]}>
              <Text style={s.featureEmoji}>{f.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.featureTitle}>
                  {f.title}
                  {f.comingSoon && <Text style={s.soon}>  COMING SOON</Text>}
                </Text>
                <Text style={s.featureSubtitle}>{f.subtitle}</Text>
              </View>
            </View>
          ))}
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(260).duration(450)}>
          {load.status === 'loading' && <ActivityIndicator style={{ marginVertical: 32 }} color={c.muted} />}
          {load.status === 'error' && (
            <View style={s.notice}>
              <Text style={s.noticeText}>Couldn&apos;t load prices. Check your connection.</Text>
              <Button
                title="Try again"
                variant="secondary"
                onPress={() => {
                  setLoad({ status: 'loading' });
                  fetchOffer();
                }}
              />
            </View>
          )}
          {load.status === 'ready' && packages.length === 0 && (
            <View style={s.notice}>
              <Text style={s.noticeText}>Plus isn&apos;t available right now. Please try again later.</Text>
            </View>
          )}
          {!configured && load.status === 'ready' && (
            <Text style={s.devNote}>Development: store not configured. These are sample prices, and buying simulates Plus.</Text>
          )}
          <View style={s.packages}>
            {packages.map((p) => {
              const d = describePackage(p, trialEligible[p.product.identifier]);
              const isSelected = p === selected;
              return (
                <Pressable
                  key={p.identifier}
                  onPress={() => setSelectedId(p.identifier)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  style={({ pressed }) => [s.pkg, isSelected && s.pkgSelected, pressed && { transform: [{ scale: 0.98 }] }]}>
                  <View style={[s.radio, isSelected && s.radioSelected]} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.pkgTitle}>{d.title}</Text>
                    {d.detail && <Text style={s.pkgDetail}>{d.detail}</Text>}
                  </View>
                  <Text style={s.pkgPrice}>{d.priceLine}</Text>
                  {d.badge && (
                    <View style={s.badge}>
                      <Text style={s.badgeText}>{d.badge}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      </ScrollView>

      <View style={s.footer}>
        {selectedDisplay && (
          <>
            <Button title={selectedDisplay.cta} loading={busy === 'purchase'} disabled={busy != null} onPress={onPurchase} />
            <Text style={s.finePrint}>{selectedDisplay.finePrint}</Text>
          </>
        )}
        <View style={s.links}>
          <Pressable onPress={onRestore} disabled={busy != null} hitSlop={8}>
            <Text style={s.link}>{busy === 'restore' ? 'Restoring…' : 'Restore purchases'}</Text>
          </Pressable>
          <Text style={s.dot}>·</Text>
          <Pressable onPress={() => openLink(TERMS_URL)} hitSlop={8}>
            <Text style={s.link}>Terms</Text>
          </Pressable>
          <Text style={s.dot}>·</Text>
          <Pressable onPress={() => openLink(PRIVACY_URL)} hitSlop={8}>
            <Text style={s.link}>Privacy</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.bg },
    center: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
    close: {
      position: 'absolute',
      right: 20,
      zIndex: 2,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: c.track,
      alignItems: 'center',
      justifyContent: 'center',
    },
    closeText: { fontSize: 15, fontWeight: '700', color: c.muted },
    scroll: { paddingHorizontal: 24, paddingTop: 36, paddingBottom: 16, maxWidth: 480, width: '100%', alignSelf: 'center' },
    heroWrap: { alignItems: 'center', marginBottom: 18 },
    heroCircle: {
      width: 104,
      height: 104,
      borderRadius: 52,
      backgroundColor: c.card,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: c.shadow,
      shadowOpacity: 1,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 10 },
      elevation: 6,
    },
    heroEmoji: { fontSize: 50 },
    title: { fontFamily: roundedFont, fontSize: 30, fontWeight: '800', color: c.text, textAlign: 'center' },
    subtitle: { fontFamily: roundedFont, fontSize: 17, color: c.muted, textAlign: 'center', marginTop: 8, lineHeight: 23 },
    successButton: { alignSelf: 'stretch', marginTop: 32 },
    features: { marginTop: 24, gap: 4 },
    feature: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 16 },
    featureHighlight: { backgroundColor: c.card },
    featureEmoji: { fontSize: 26, width: 34, textAlign: 'center' },
    featureTitle: { fontFamily: roundedFont, fontSize: 16, fontWeight: '700', color: c.text },
    featureSubtitle: { fontFamily: roundedFont, fontSize: 14, color: c.muted, marginTop: 2 },
    soon: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5, color: c.left },
    notice: { gap: 12, marginTop: 24, alignItems: 'stretch' },
    noticeText: { fontFamily: roundedFont, fontSize: 15, color: c.muted, textAlign: 'center' },
    devNote: { fontFamily: roundedFont, fontSize: 13, color: c.muted, textAlign: 'center', marginTop: 20, fontStyle: 'italic' },
    packages: { gap: 12, marginTop: 20 },
    pkg: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: c.card,
      borderRadius: 20,
      paddingVertical: 18,
      paddingHorizontal: 16,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    pkgSelected: { borderColor: c.left },
    radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: c.track },
    radioSelected: { borderColor: c.left, backgroundColor: c.left },
    pkgTitle: { fontFamily: roundedFont, fontSize: 17, fontWeight: '700', color: c.text },
    pkgDetail: { fontFamily: roundedFont, fontSize: 14, color: c.muted, marginTop: 2 },
    pkgPrice: { fontFamily: roundedFont, fontSize: 16, fontWeight: '700', color: c.text },
    badge: { position: 'absolute', top: -10, right: 16, backgroundColor: c.left, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
    badgeText: { fontFamily: roundedFont, fontSize: 12, fontWeight: '800', color: '#fff' },
    footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 8, maxWidth: 480, width: '100%', alignSelf: 'center' },
    finePrint: { fontFamily: roundedFont, fontSize: 12, lineHeight: 16, color: c.muted, textAlign: 'center', marginTop: 10 },
    links: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 12 },
    link: { fontFamily: roundedFont, fontSize: 13, fontWeight: '600', color: c.muted, textDecorationLine: 'underline' },
    dot: { color: c.muted },
  });
