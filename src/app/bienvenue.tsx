import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Loading, Logo, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, Fonts, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getLastEvent } from '@/lib/api';
import { useMember } from '@/lib/session';

/** Page visiteur : sans compte membre, on ne voit que le dernier événement et la connexion. */
export default function Bienvenue() {
  const { data, loading } = useLoad(getLastEvent);
  const access = useMember();
  if (access.member) return <Redirect href="/" />;
  return (
    <Screen topInset>
      <View style={{ alignItems: 'center', gap: S.sm, paddingTop: S.lg }}>
        <Logo width={240} />
        <Text style={styles.slogan}>FOOT SANS FILTRE</Text>
      </View>

      <SectionTitle>Dernier événement</SectionTitle>
      {loading && !data ? (
        <Loading />
      ) : data ? (
        <Card gold style={{ gap: S.md }}>
          <View>
            <T variant="h2">{data.tournament.name}</T>
            <T variant="small" style={{ color: C.muted }}>
              {[data.tournament.edition, fmtDate(data.tournament.date)].filter(Boolean).join(' · ')}
            </T>
          </View>
          {!!data.champion && (
            <Row>
              <Ionicons name="trophy" size={20} color={C.gold} />
              <T style={{ fontWeight: '800', color: C.gold }}>Champion : {data.champion}</T>
            </Row>
          )}
          {!!data.final && (
            <View style={styles.final}>
              <T variant="label">Finale</T>
              <Row style={{ justifyContent: 'space-between' }}>
                <T style={styles.team} numberOfLines={2}>
                  {data.final.home}
                </T>
                <Text style={styles.score}>
                  {data.final.homeScore} – {data.final.awayScore}
                </Text>
                <T style={[styles.team, { textAlign: 'right' }]} numberOfLines={2}>
                  {data.final.away}
                </T>
              </Row>
              {!!data.final.penalties && <T style={{ color: C.gold, textAlign: 'center', fontWeight: '700' }}>{data.final.penalties}</T>}
            </View>
          )}
          {!!data.mvp && <Line icon="star" label="MVP de la finale" value={data.mvp} />}
          {!!data.soulier && <Line icon="football" label="Soulier d'or" value={data.soulier} />}
          {data.scorers.length > 1 && (
            <T variant="small" style={{ color: C.muted }}>
              Meilleurs buteurs : {data.scorers.map((s) => `${s.name} (${s.goals})`).join(', ')}
            </T>
          )}
        </Card>
      ) : (
        <Card>
          <T style={{ color: C.muted }}>Le prochain événement arrive bientôt.</T>
        </Card>
      )}

      <Card style={{ gap: S.md }}>
        <Row>
          <Ionicons name="lock-closed" size={18} color={C.gold} />
          <T style={{ fontWeight: '800', flex: 1 }}>Appli réservée à la communauté FIFAC</T>
        </Row>
        <T variant="small" style={{ color: C.muted }}>
          Classements, journal, photos, fives, jeux et inscriptions sont réservés aux membres. Pour créer ton compte, il te faut le code
          d&apos;invitation : demande-le à un organisateur.
        </T>
        <Button title="Se connecter ou créer mon compte" icon="person-circle-outline" onPress={() => router.push('/profil')} />
      </Card>
    </Screen>
  );
}

function Line({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <Row>
      <Ionicons name={icon} size={16} color={C.gold} />
      <T variant="small" style={{ color: C.muted }}>
        {label}
      </T>
      <T style={{ fontWeight: '800', flex: 1, textAlign: 'right' }}>{value}</T>
    </Row>
  );
}

const styles = StyleSheet.create({
  slogan: { color: C.gold, letterSpacing: 4, fontSize: 11, fontWeight: '800' },
  final: { gap: S.sm, backgroundColor: C.cardAlt, borderRadius: 12, padding: S.md },
  team: { flex: 1, fontWeight: '800' },
  score: { color: C.text, fontFamily: Fonts.serif, fontSize: 30, fontWeight: '800', paddingHorizontal: S.md },
});
