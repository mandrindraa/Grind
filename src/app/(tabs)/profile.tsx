import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { color, fontSize, fontWeight, radius, space } from "../../constants/tokens";
import { getTopics } from "../../storage";

type ProfileStats = {
  totalMealsLogged: number;
  totalTopicsDone: number;
  longestStreak: number;
  daysTracked: number;
};

export default function ProfileScreen() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<ProfileStats>({
    totalMealsLogged: 0,
    totalTopicsDone: 0,
    longestStreak: 0,
    daysTracked: 0,
  });

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const keys = await AsyncStorage.getAllKeys();
      
      const dietEntriesKeys = keys.filter((k) => k.startsWith("diet:entries:"));
      const weightKeys = keys.filter((k) => k.startsWith("diet:weight:"));
      const studyKeys = keys.filter((k) => k.startsWith("learning:log:"));

      // 1. Total meals logged
      let totalMeals = 0;
      for (const key of dietEntriesKeys) {
        const raw = await AsyncStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            totalMeals += parsed.length;
          }
        }
      }

      // 2. Total topics done
      const topics = await getTopics();
      const totalTopicsDone = topics.filter((t) => t.status === "done").length;

      // 3. Days tracked
      const trackedDates = new Set<string>();
      dietEntriesKeys.forEach((k) => trackedDates.add(k.replace("diet:entries:", "")));
      weightKeys.forEach((k) => trackedDates.add(k.replace("diet:weight:", "")));
      studyKeys.forEach((k) => trackedDates.add(k.replace("learning:log:", "")));
      const daysTracked = trackedDates.size;

      // 4. Longest streak
      let longestStreak = 0;
      const studyLogs: { date: string; minutes: number }[] = [];
      for (const key of studyKeys) {
        const raw = await AsyncStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          studyLogs.push({
            date: key.replace("learning:log:", ""),
            minutes: parsed.minutesStudied || 0,
          });
        }
      }

      const activeDates = studyLogs
        .filter((log) => log.minutes > 0)
        .map((log) => log.date)
        .sort();

      if (activeDates.length > 0) {
        let currentStreak = 1;
        longestStreak = 1;
        for (let i = 1; i < activeDates.length; i++) {
          const prev = new Date(activeDates[i - 1]);
          const curr = new Date(activeDates[i]);
          const diffTime = Math.abs(curr.getTime() - prev.getTime());
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          if (diffDays === 1) {
            currentStreak++;
            if (currentStreak > longestStreak) {
              longestStreak = currentStreak;
            }
          } else if (diffDays > 1) {
            currentStreak = 1;
          }
        }
      }

      setStats({
        totalMealsLogged: totalMeals,
        totalTopicsDone: totalTopicsDone,
        longestStreak,
        daysTracked,
      });
    } catch (err) {
      console.error("Error reading profile stats:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [loadStats])
  );

  const handleResetDiet = () => {
    Alert.alert(
      "Reset Diet Data",
      "Are you sure you want to delete all diet logs, weight entries, and reset calorie goals? This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset Everything",
          style: "destructive",
          onPress: async () => {
            const keys = await AsyncStorage.getAllKeys();
            const dietKeys = keys.filter(
              (k) =>
                k.startsWith("diet:entries:") ||
                k.startsWith("diet:weight:") ||
                k === "diet:settings"
            );
            await Promise.all(dietKeys.map((k) => AsyncStorage.removeItem(k)));
            Alert.alert("Reset Complete", "Diet data has been cleared.");
            loadStats();
          },
        },
      ]
    );
  };

  const handleResetLearning = () => {
    Alert.alert(
      "Reset Learning Data",
      "Are you sure you want to delete all goals, topics, and study logs? This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset Everything",
          style: "destructive",
          onPress: async () => {
            const keys = await AsyncStorage.getAllKeys();
            const learnKeys = keys.filter((k) => k.startsWith("learning:"));
            await Promise.all(learnKeys.map((k) => AsyncStorage.removeItem(k)));
            Alert.alert("Reset Complete", "Learning data has been cleared.");
            loadStats();
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator color={color.teal400} size="large" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Avatar Card */}
        <View style={styles.avatarCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>G</Text>
          </View>
          <Text style={styles.profileName}>Grinder</Text>
          <Text style={styles.profileSub}>Consistent Daily Progress</Text>
        </View>

        {/* Stats Grid */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Statistics</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Feather name="coffee" size={20} color={color.teal400} />
              <Text style={styles.statVal}>{stats.totalMealsLogged}</Text>
              <Text style={styles.statLabel}>Meals Logged</Text>
            </View>
            <View style={styles.statCard}>
              <Feather name="check-square" size={20} color={color.purple600} />
              <Text style={styles.statVal}>{stats.totalTopicsDone}</Text>
              <Text style={styles.statLabel}>Topics Done</Text>
            </View>
            <View style={styles.statCard}>
              <Feather name="zap" size={20} color={color.warning} />
              <Text style={styles.statVal}>{stats.longestStreak}</Text>
              <Text style={styles.statLabel}>Longest Streak</Text>
            </View>
            <View style={styles.statCard}>
              <Feather name="calendar" size={20} color={color.info} />
              <Text style={styles.statVal}>{stats.daysTracked}</Text>
              <Text style={styles.statLabel}>Days Tracked</Text>
            </View>
          </View>
        </View>

        {/* Danger Zone Options */}
        <View style={[styles.section, { marginTop: space.md }]}>
          <Text style={[styles.sectionTitle, { color: color.danger }]}>Danger Zone</Text>
          <View style={styles.dangerCard}>
            <TouchableOpacity onPress={handleResetDiet} style={styles.dangerRow}>
              <View style={styles.dangerRowLeft}>
                <Feather name="trash-2" size={18} color={color.danger} />
                <Text style={styles.dangerText}>Reset Diet Data</Text>
              </View>
              <Feather name="chevron-right" size={16} color={color.textTertiary} />
            </TouchableOpacity>

            <View style={styles.divider} />

            <TouchableOpacity onPress={handleResetLearning} style={styles.dangerRow}>
              <View style={styles.dangerRowLeft}>
                <Feather name="trash-2" size={18} color={color.danger} />
                <Text style={styles.dangerText}>Reset Learning Data</Text>
              </View>
              <Feather name="chevron-right" size={16} color={color.textTertiary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* App Version Footer */}
        <Text style={styles.footerVersion}>Version 1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: color.bg,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: color.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderBottomWidth: 0.5,
    borderBottomColor: color.border,
    backgroundColor: color.surface,
  },
  headerTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: color.textPrimary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: space.lg,
    gap: space.lg,
  },
  avatarCard: {
    backgroundColor: color.surface,
    padding: space.xl,
    alignItems: "center",
    borderRadius: radius.md,
    borderWidth: 0.5,
    borderColor: color.border,
    gap: space.xs,
  },
  avatarCircle: {
    width: 70,
    height: 70,
    borderRadius: radius.full,
    backgroundColor: color.teal50,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: space.xs,
  },
  avatarText: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: color.teal400,
  },
  profileName: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
    color: color.textPrimary,
  },
  profileSub: {
    fontSize: fontSize.xs,
    color: color.textTertiary,
  },
  section: {
    gap: space.md,
  },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
    color: color.textPrimary,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  statCard: {
    width: "47%",
    backgroundColor: color.surface,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 0.5,
    borderColor: color.border,
    alignItems: "center",
    gap: space.xs,
  },
  statVal: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: color.textPrimary,
    marginTop: 2,
  },
  statLabel: {
    fontSize: fontSize.xs,
    color: color.textTertiary,
  },
  dangerCard: {
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: 0.5,
    borderColor: color.border,
    overflow: "hidden",
  },
  dangerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: space.md,
  },
  dangerRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  dangerText: {
    fontSize: fontSize.sm,
    color: color.danger,
    fontWeight: fontWeight.medium,
  },
  divider: {
    height: 0.5,
    backgroundColor: color.border,
    marginHorizontal: space.md,
  },
  footerVersion: {
    fontSize: fontSize.xs,
    color: color.textTertiary,
    textAlign: "center",
    marginVertical: space.xl,
  },
});
