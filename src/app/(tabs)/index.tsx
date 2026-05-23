import { Feather } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState, useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  color,
  fontSize,
  fontWeight,
  radius,
  space,
} from "../../constants/tokens";
import {
  getDietSettings,
  getGoals,
  getMeals,
  getStudyStreak,
  getTopics,
  getWeight,
  MealEntry,
  todayKey,
} from "../../storage";

// ─── Types ────────────────────────────────────────────────────────────────────

type HomeData = {
  caloriesEaten: number;
  calorieGoal: number;
  currentWeight: number | null;
  studyStreak: number;
  topicsDone: number;
  topicsTotal: number;
  todayMeals: MealEntry[];
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatDate(): string {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function getMealTypeColor(type: MealEntry["mealType"]): string {
  switch (type) {
    case "breakfast":
      return color.teal400;
    case "lunch":
      return color.purple400;
    case "dinner":
      return color.info;
    case "snack":
      return color.warning;
  }
}

// ─── Calorie Ring ─────────────────────────────────────────────────────────────

function CalorieRing({ eaten, goal }: { eaten: number; goal: number }) {
  const animatedPct = useRef(new Animated.Value(0)).current;
  const targetPct = goal > 0 ? Math.min(eaten / goal, 1) : 0;

  useEffect(() => {
    Animated.timing(animatedPct, {
      toValue: targetPct,
      duration: 800,
      useNativeDriver: true,
    }).start();
  }, [targetPct]);

  const rotateInterpolation = animatedPct.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const over = eaten > goal;
  const ringColor = over
    ? color.danger
    : targetPct > 0.85
      ? color.warning
      : color.teal400;
  const remaining = Math.max(goal - eaten, 0);

  return (
    <View style={ringStyles.wrapper}>
      <View style={ringStyles.outerRing}>
        <Animated.View
          style={[
            ringStyles.fillArc,
            {
              borderColor: ringColor,
              transform: [{ rotate: rotateInterpolation }],
            },
          ]}
        />
        <View style={ringStyles.center}>
          <Text style={[ringStyles.number, { color: ringColor }]}>
            {eaten.toLocaleString()}
          </Text>
          <Text style={ringStyles.unit}>kcal eaten</Text>
          <View style={ringStyles.divider} />
          <Text style={ringStyles.remaining}>
            {remaining.toLocaleString()} left
          </Text>
        </View>
      </View>
      <Text style={ringStyles.goal}>Goal: {goal.toLocaleString()} kcal</Text>
    </View>
  );
}

// ─── Metric Card ──────────────────────────────────────────────────────────────

function MetricCard({
  label,
  value,
  icon,
  accent,
}: {
  label: string;
  value: string;
  icon: React.ComponentProps<typeof Feather>["name"];
  accent?: string;
}) {
  return (
    <View style={metricStyles.card}>
      <Feather name={icon} size={16} color={accent ?? color.textTertiary} />
      <Text style={metricStyles.value}>{value}</Text>
      <Text style={metricStyles.label}>{label}</Text>
    </View>
  );
}

// ─── Meal Row ─────────────────────────────────────────────────────────────────

function MealRow({ meal }: { meal: MealEntry }) {
  const dotColor = getMealTypeColor(meal.mealType);
  return (
    <View style={mealStyles.row}>
      <View style={[mealStyles.dot, { backgroundColor: dotColor }]} />
      <Text style={mealStyles.name} numberOfLines={1}>
        {meal.name}
      </Text>
      <Text style={mealStyles.type}>{meal.mealType}</Text>
      <Text style={mealStyles.kcal}>{meal.calories} kcal</Text>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const router = useRouter();
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    const today = todayKey();
    const [meals, settings, weightEntry, , topics, streak] = await Promise.all([
      getMeals(today),
      getDietSettings(),
      getWeight(today),
      getGoals(),
      getTopics(),
      getStudyStreak(),
    ]);

    const caloriesEaten = meals.reduce((sum, m) => sum + m.calories, 0);
    const topicsDone = topics.filter((t) => t.status === "done").length;

    setData({
      caloriesEaten,
      calorieGoal: settings.dailyCalorieGoal,
      currentWeight: weightEntry?.weight ?? null,
      studyStreak: streak,
      topicsDone,
      topicsTotal: topics.length,
      todayMeals: meals.slice(0, 5),
    });
    setLoading(false);
  }, []);

  // Reload every time screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator color={color.teal400} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>{getGreeting()}</Text>
            <Text style={styles.date}>{formatDate()}</Text>
          </View>
        </View>

        {/* Calorie Ring */}
        <CalorieRing
          eaten={data?.caloriesEaten ?? 0}
          goal={data?.calorieGoal ?? 2600}
        />

        {/* Metric Grid */}
        <View style={styles.metricGrid}>
          <MetricCard
            label="Weight"
            value={data?.currentWeight ? `${data.currentWeight} kg` : "— kg"}
            icon="activity"
            accent={color.teal400}
          />
          <MetricCard
            label="Streak"
            value={`${data?.studyStreak ?? 0} days`}
            icon="zap"
            accent={color.purple400}
          />
          <MetricCard
            label="Topics"
            value={`${data?.topicsDone ?? 0} / ${data?.topicsTotal ?? 0}`}
            icon="book-open"
            accent={color.purple400}
          />
          <MetricCard
            label="Remaining"
            value={`${Math.max((data?.calorieGoal ?? 2600) - (data?.caloriesEaten ?? 0), 0)} kcal`}
            icon="bar-chart-2"
            accent={color.teal400}
          />
        </View>

        {/* Today's Meals */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Today's meals</Text>
            <TouchableOpacity onPress={() => router.push("/diet" as any)}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>

          {data?.todayMeals.length === 0 ? (
            <View style={styles.emptyState}>
              <Feather name="coffee" size={28} color={color.textTertiary} />
              <Text style={styles.emptyText}>No meals logged yet</Text>
            </View>
          ) : (
            data?.todayMeals.map((meal) => (
              <MealRow key={meal.id} meal={meal} />
            ))
          )}
        </View>
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push("/log-meal" as any)}
        activeOpacity={0.8}
      >
        <Feather name="plus" size={24} color="#fff" />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: space.lg,
    paddingBottom: 100,
  },
  header: {
    marginTop: space.xl,
    marginBottom: space.xl,
  },
  greeting: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: color.textPrimary,
  },
  date: {
    fontSize: fontSize.sm,
    color: color.textSecondary,
    marginTop: space.xs,
  },
  metricGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
    marginTop: space.xl,
    marginBottom: space.lg,
  },
  section: {
    marginTop: space.lg,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: space.md,
  },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
    color: color.textPrimary,
  },
  seeAll: {
    fontSize: fontSize.sm,
    color: color.teal400,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: space.xl,
    gap: space.sm,
  },
  emptyText: {
    fontSize: fontSize.sm,
    color: color.textTertiary,
  },
  fab: {
    position: "absolute",
    bottom: 80,
    right: space.lg,
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: color.teal400,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 5,
  },
});

const ringStyles = StyleSheet.create({
  wrapper: {
    alignItems: "center",
    marginVertical: space.lg,
  },
  outerRing: {
    width: 140,
    height: 140,
    borderRadius: radius.full,
    borderWidth: 8,
    borderColor: color.teal50,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  fillArc: {
    position: "absolute",
    width: 140,
    height: 140,
    borderRadius: radius.full,
    borderWidth: 8,
    borderColor: color.teal400,
    borderBottomColor: "transparent",
    borderLeftColor: "transparent",
  },
  center: {
    alignItems: "center",
  },
  number: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: color.teal400,
  },
  unit: {
    fontSize: fontSize.xs,
    color: color.textTertiary,
  },
  divider: {
    width: 30,
    height: 0.5,
    backgroundColor: color.border,
    marginVertical: 3,
  },
  remaining: {
    fontSize: fontSize.xs,
    color: color.textSecondary,
  },
  goal: {
    fontSize: fontSize.xs,
    color: color.textTertiary,
    marginTop: space.sm,
  },
});

const metricStyles = StyleSheet.create({
  card: {
    width: "47%",
    backgroundColor: color.surfaceAlt,
    borderRadius: radius.md,
    padding: space.md,
    gap: space.xs,
    borderWidth: 1,
    borderColor: color.border,
  },
  value: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.medium,
    color: color.textPrimary,
  },
  label: {
    fontSize: fontSize.xs,
    color: color.textTertiary,
  },
});

const mealStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: space.sm,
    borderBottomWidth: 0.5,
    borderBottomColor: color.border,
    gap: space.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  name: {
    flex: 1,
    fontSize: fontSize.sm,
    color: color.textPrimary,
  },
  type: {
    fontSize: fontSize.xs,
    color: color.textTertiary,
  },
  kcal: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: color.textPrimary,
  },
});
