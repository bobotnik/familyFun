import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  Animated,
  Easing,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

type Member = { id: string; name: string };
type Chore = { id: string; title: string };

type TabKey = "MEMBERS" | "CHORES" | "ROULETTE";

const STORAGE_KEY = "family-chore-roulette:v1";

const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

function shuffle<T>(arr: T[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function App() {
  const [tab, setTab] = useState<TabKey>("MEMBERS");

  const [members, setMembers] = useState<Member[]>([]);
  const [chores, setChores] = useState<Chore[]>([]);

  const [memberInput, setMemberInput] = useState("");
  const [choreInput, setChoreInput] = useState("");

  const [result, setResult] = useState<{ member?: Member; chore?: Chore } | null>(null);
  const [bulkAssignments, setBulkAssignments] = useState<
    { chore: Chore; member: Member }[]
  >([]);

  const spinAnim = useRef(new Animated.Value(0)).current;
  const [isSpinning, setIsSpinning] = useState(false);

  // Load
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.members)) setMembers(parsed.members);
        if (Array.isArray(parsed.chores)) setChores(parsed.chores);
      } catch {
        // silent fail: not the end of civilization
      }
    })();
  }, []);

  // Save
  useEffect(() => {
    (async () => {
      try {
        const payload = JSON.stringify({ members, chores });
        await AsyncStorage.setItem(STORAGE_KEY, payload);
      } catch {
        // also silent
      }
    })();
  }, [members, chores]);

  const canSpin = members.length > 0 && chores.length > 0;

  const addMember = () => {
    const name = memberInput.trim();
    if (name.length < 1) return;
    if (members.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
      Alert.alert("Дублиране", "Този човек вече е в списъка.");
      return;
    }
    setMembers((prev) => [...prev, { id: uid(), name }]);
    setMemberInput("");
  };

  const addChore = () => {
    const title = choreInput.trim();
    if (title.length < 1) return;
    if (chores.some((c) => c.title.toLowerCase() === title.toLowerCase())) {
      Alert.alert("Дублиране", "Това задължение вече е в списъка.");
      return;
    }
    setChoressafe((prev) => [...prev, { id: uid(), title }]);
    setChoreInput("");
  };

  // Tiny helper to keep TS happy if you paste quickly and auto-import goes weird
  const setChoressafe = setChores;

  const removeMember = (id: string) =>
    setMembers((prev) => prev.filter((m) => m.id !== id));

  const removeChore = (id: string) =>
    setChoressafe((prev) => prev.filter((c) => c.id !== id));

  const doSpin = () => {
    if (!canSpin || isSpinning) return;

    setBulkAssignments([]);
    setIsSpinning(true);
    setResult(null);

    spinAnim.setValue(0);

    Animated.timing(spinAnim, {
      toValue: 1,
      duration: 1200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      const member = members[Math.floor(Math.random() * members.length)];
      const chore = chores[Math.floor(Math.random() * chores.length)];
      setResult({ member, chore });
      setIsSpinning(false);
    });
  };

  const assignAll = () => {
    if (!canSpin) return;
    setResult(null);

    const shuffledChores = shuffle(chores);
    const assignments = shuffledChores.map((chore, idx) => ({
      chore,
      member: members[idx % members.length],
    }));
    setBulkAssignments(assignments);
  };

  const rotation = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "1080deg"], // 3 turns, because humans love drama
  });

  const Header = (
    <View style={styles.header}>
      <Text style={styles.title}>Family Chore Roulette</Text>
      <Text style={styles.subtitle}>Мини приложение за максимален домашен хаос (контролиран).</Text>
    </View>
  );

  const Tabs = (
    <View style={styles.tabs}>
      {[
        { key: "MEMBERS", label: "Членове" },
        { key: "CHORES", label: "Задължения" },
        { key: "ROULETTE", label: "Рулетка" },
      ].map((t) => {
        const active = tab === (t.key as TabKey);
        return (
          <TouchableOpacity
            key={t.key}
            onPress={() => setTab(t.key as TabKey)}
            style={[styles.tabBtn, active && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, active && styles.tabTextActive]}>
              {t.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {Header}
      {Tabs}

      {/* MEMBERS */}
      {tab === "MEMBERS" && (
        <View style={styles.screen}>
          <Text style={styles.sectionTitle}>Добави член</Text>
          <View style={styles.row}>
            <TextInput
              value={memberInput}
              onChangeText={setMemberInput}
              placeholder="Напр. Мама, Тате, Алекс..."
              style={styles.input}
              returnKeyType="done"
              onSubmitEditing={addMember}
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={addMember}>
              <Text style={styles.primaryBtnText}>Добави</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionTitle}>Списък</Text>
          <FlatList
            data={members}
            keyExtractor={(item) => item.id}
            ListEmptyComponent={
              <Text style={styles.empty}>Няма членове. Да, това семейство още не съществува.</Text>
            }
            renderItem={({ item }) => (
              <View style={styles.listItem}>
                <Text style={styles.listItemText}>{item.name}</Text>
                <TouchableOpacity
                  onPress={() => removeMember(item.id)}
                  style={styles.dangerBtn}
                >
                  <Text style={styles.dangerBtnText}>Махни</Text>
                </TouchableOpacity>
              </View>
            )}
          />
        </View>
      )}

      {/* CHORES */}
      {tab === "CHORES" && (
        <View style={styles.screen}>
          <Text style={styles.sectionTitle}>Добави задължение</Text>
          <View style={styles.row}>
            <TextInput
              value={choreInput}
              onChangeText={setChoreInput}
              placeholder="Напр. Чинии, прахосмукачка..."
              style={styles.input}
              returnKeyType="done"
              onSubmitEditing={addChore}
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={addChore}>
              <Text style={styles.primaryBtnText}>Добави</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionTitle}>Списък</Text>
          <FlatList
            data={chores}
            keyExtractor={(item) => item.id}
            ListEmptyComponent={
              <Text style={styles.empty}>Няма задължения. Митична утопия.</Text>
            }
            renderItem={({ item }) => (
              <View style={styles.listItem}>
                <Text style={styles.listItemText}>{item.title}</Text>
                <TouchableOpacity
                  onPress={() => removeChore(item.id)}
                  style={styles.dangerBtn}
                >
                  <Text style={styles.dangerBtnText}>Махни</Text>
                </TouchableOpacity>
              </View>
            )}
          />
        </View>
      )}

      {/* ROULETTE */}
      {tab === "ROULETTE" && (
        <View style={styles.screen}>
          <Text style={styles.sectionTitle}>Рулетка</Text>

          <View style={styles.statsRow}>
            <View style={styles.statPill}>
              <Text style={styles.statLabel}>Членове</Text>
              <Text style={styles.statValue}>{members.length}</Text>
            </View>
            <View style={styles.statPill}>
              <Text style={styles.statLabel}>Задължения</Text>
              <Text style={styles.statValue}>{chores.length}</Text>
            </View>
          </View>

          <View style={styles.rouletteBox}>
            <Animated.View style={[styles.rouletteWheel, { transform: [{ rotate: rotation }] }]}>
              <Text style={styles.rouletteEmoji}>🎯</Text>
            </Animated.View>

            <Text style={styles.rouletteHint}>
              {canSpin
                ? "Натисни Spin и нека съдбата реши кой ще страда днес."
                : "Добави поне 1 член и 1 задължение."}
            </Text>

            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.primaryBtn, !canSpin && styles.btnDisabled]}
                onPress={doSpin}
                disabled={!canSpin}
              >
                <Text style={styles.primaryBtnText}>
                  {isSpinning ? "Върти..." : "Spin"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.secondaryBtn, !canSpin && styles.btnDisabled]}
                onPress={assignAll}
                disabled={!canSpin}
              >
                <Text style={styles.secondaryBtnText}>Разпредели всички</Text>
              </TouchableOpacity>
            </View>
          </View>

          {!!result?.member && !!result?.chore && (
            <View style={styles.resultCard}>
              <Text style={styles.resultTitle}>Резултат</Text>
              <Text style={styles.resultText}>
                <Text style={styles.resultStrong}>{result.member.name}</Text>
                {" ще прави "}
                <Text style={styles.resultStrong}>{result.chore.title}</Text>
              </Text>
            </View>
          )}

          {bulkAssignments.length > 0 && (
            <View style={styles.resultCard}>
              <Text style={styles.resultTitle}>Пълен план</Text>
              {bulkAssignments.map((a, idx) => (
                <Text key={idx} style={styles.planLine}>
                  • {a.chore.title} → {a.member.name}
                </Text>
              ))}
            </View>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f1115" },
  header: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8 },
  title: { color: "white", fontSize: 22, fontWeight: "700" },
  subtitle: { color: "#b6bcc8", marginTop: 4 },

  tabs: {
    flexDirection: "row",
    paddingHorizontal: 12,
    gap: 8,
    paddingBottom: 8,
  },
  tabBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "#1a1f2b",
  },
  tabBtnActive: { backgroundColor: "#2b3550" },
  tabText: { color: "#c7cddd", fontWeight: "600" },
  tabTextActive: { color: "white" },

  screen: { flex: 1, paddingHorizontal: 16, paddingTop: 8, gap: 10 },

  sectionTitle: { color: "white", fontSize: 16, fontWeight: "700", marginTop: 6 },

  row: { flexDirection: "row", gap: 8, alignItems: "center" },

  input: {
    flex: 1,
    backgroundColor: "#141824",
    color: "white",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#232a3a",
  },

  primaryBtn: {
    backgroundColor: "#4c6fff",
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
  },
  primaryBtnText: { color: "white", fontWeight: "700" },

  secondaryBtn: {
    backgroundColor: "#1f2636",
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#2a3347",
  },
  secondaryBtnText: { color: "#e6ebff", fontWeight: "600" },

  dangerBtn: {
    backgroundColor: "#2a1212",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#5b1f1f",
  },
  dangerBtnText: { color: "#ffb6b6", fontWeight: "600" },

  btnDisabled: { opacity: 0.45 },

  listItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#121622",
    borderWidth: 1,
    borderColor: "#22283a",
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  listItemText: { color: "white", fontSize: 15, fontWeight: "600" },
  empty: { color: "#8c93a6", marginTop: 8 },

  statsRow: { flexDirection: "row", gap: 8, marginBottom: 4 },
  statPill: {
    flex: 1,
    backgroundColor: "#121827",
    borderWidth: 1,
    borderColor: "#232b40",
    padding: 10,
    borderRadius: 12,
  },
  statLabel: { color: "#9aa3ba", fontSize: 12 },
  statValue: { color: "white", fontSize: 20, fontWeight: "800", marginTop: 2 },

  rouletteBox: {
    backgroundColor: "#111521",
    borderWidth: 1,
    borderColor: "#222a3e",
    padding: 14,
    borderRadius: 14,
    gap: 10,
  },
  rouletteWheel: {
    alignSelf: "center",
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#151b2a",
    borderWidth: 2,
    borderColor: "#2b3550",
    alignItems: "center",
    justifyContent: "center",
  },
  rouletteEmoji: { fontSize: 44 },
  rouletteHint: { color: "#b6bcc8", textAlign: "center" },

  resultCard: {
    backgroundColor: "#0f1422",
    borderWidth: 1,
    borderColor: "#242c41",
    padding: 14,
    borderRadius: 14,
    gap: 6,
  },
  resultTitle: { color: "white", fontSize: 16, fontWeight: "800" },
  resultText: { color: "#dbe2f3", fontSize: 16 },
  resultStrong: { color: "white", fontWeight: "800" },

  planLine: { color: "#dbe2f3", fontSize: 14 },
});
