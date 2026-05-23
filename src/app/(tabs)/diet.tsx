import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path, Circle, Text as SvgText } from "react-native-svg";
import { color, fontSize, fontWeight, radius, space } from "../../constants/tokens";
import {
  getMeals,
  getDietSettings,
  getWeight,
  saveWeight,
  getRecentWeights,
  deleteMeal,
  todayKey,
  MealEntry,
  WeightEntry,
} from "../../storage";

// SVG Chart Dimensions
const CHART_WIDTH = 320;
const CHART_HEIGHT = 150;
const CHART_PADDING = 25;

export default function DietScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [calorieGoal, setCalorieGoal] = useState(2600);
  const [todayWeight, setTodayWeight] = useState("");
  const [loggedWeightToday, setLoggedWeightToday] = useState<number | null>(null);
  const [weightHistory, setWeightHistory] = useState<WeightEntry[]>([]);

  const loadData = useCallback(async () => {
    const today = todayKey();
    const [fetchedMeals, settings, weightEntry, history] = await Promise.all([
      getMeals(today),
      getDietSettings(),
      getWeight(today),
      getRecentWeights(14),
    ]);

    setMeals(fetchedMeals);
    setCalorieGoal(settings.dailyCalorieGoal);
    setWeightHistory(history);
    
    if (weightEntry) {
      setLoggedWeightToday(weightEntry.weight);
      setTodayWeight(weightEntry.weight.toString());
    } else {
      setLoggedWeightToday(null);
      setTodayWeight("");
    }
    
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleDeleteMeal = (id: string) => {
    Alert.alert("Delete Meal", "Are you sure you want to remove this meal from today's log?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteMeal(id, todayKey());
          loadData();
        },
      },
    ]);
  };

  const handleSaveWeight = async () => {
    const val = parseFloat(todayWeight);
    if (isNaN(val) || val <= 0) {
      Alert.alert("Invalid Input", "Please enter a valid weight in kg.");
      return;
    }

    const entry: WeightEntry = {
      weight: val,
      date: todayKey(),
    };

    await saveWeight(entry);
    Alert.alert("Success", "Today's weight logged successfully.");
    loadData();
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator color={color.teal400} size="large" />
      </SafeAreaView>
    );
  }

  // Calculate calories
  const totalEaten = meals.reduce((sum, m) => sum + m.calories, 0);
  const pct = totalEaten / calorieGoal;
  
  let calorieColor: string = color.teal400;
  if (pct > 1.0) {
    calorieColor = color.danger;
  } else if (pct > 0.85) {
    calorieColor = color.warning;
  }

  // Meal breakdown
  const breakfastKcal = meals
    .filter((m) => m.mealType === "breakfast")
    .reduce((sum, m) => sum + m.calories, 0);
  const lunchKcal = meals
    .filter((m) => m.mealType === "lunch")
    .reduce((sum, m) => sum + m.calories, 0);
  const dinnerSnackKcal = meals
    .filter((m) => m.mealType === "dinner" || m.mealType === "snack")
    .reduce((sum, m) => sum + m.calories, 0);



  const renderWeightChart = () => {
    if (weightHistory.length < 3) {
      return (
        <View style={styles.chartPlaceholder}>
          <Feather name="trending-up" size={24} color={color.textTertiary} />
          <Text style={styles.chartPlaceholderText}>
            Log your weight daily to see your trend (requires at least 3 logs)
          </Text>
        </View>
      );
    }

    // Sort by date ascending for the line chart
    const sortedHistory = [...weightHistory].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    const weights = sortedHistory.map((h) => h.weight);
    const minWeight = Math.min(...weights) - 1;
    const maxWeight = Math.max(...weights) + 1;
    const weightRange = maxWeight - minWeight === 0 ? 1 : maxWeight - minWeight;

    // Map to coordinates
    const points = sortedHistory.map((entry, index) => {
      const x =
        CHART_PADDING +
        (index * (CHART_WIDTH - 2 * CHART_PADDING)) / (sortedHistory.length - 1);
      const y =
        CHART_HEIGHT -
        CHART_PADDING -
        ((entry.weight - minWeight) / weightRange) * (CHART_HEIGHT - 2 * CHART_PADDING);
      return { x, y, weight: entry.weight, date: entry.date };
    });

    // Create Path
    let pathD = "";
    if (points.length > 0) {
      pathD = `M ${points[0].x} ${points[0].y}`;
      for (let i = 1; i < points.length; i++) {
        pathD += ` L ${points[i].x} ${points[i].y}`;
      }
    }

    return (
      <View style={styles.chartWrapper}>
        <Svg width="100%" height={CHART_HEIGHT} viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}>
          {/* Grid lines */}
          <Path
            d={`M ${CHART_PADDING} ${CHART_PADDING} L ${CHART_WIDTH - CHART_PADDING} ${CHART_PADDING}`}
            stroke={color.border}
            strokeWidth="0.5"
            strokeDasharray="2,2"
          />
          <Path
            d={`M ${CHART_PADDING} ${CHART_HEIGHT - CHART_PADDING} L ${CHART_WIDTH - CHART_PADDING} ${CHART_HEIGHT - CHART_PADDING}`}
            stroke={color.borderStrong}
            strokeWidth="1"
          />

          {/* Line Path */}
          <Path d={pathD} fill="none" stroke={color.teal400} strokeWidth="3" />

          {/* Data Points */}
          {points.map((pt, idx) => {
            const dateObj = new Date(pt.date);
            const dateStr = `${dateObj.getDate()}/${dateObj.getMonth() + 1}`;
            return (
              <React.Fragment key={idx}>
                <Circle cx={pt.x} cy={pt.y} r="4" fill={color.teal600} />
                {/* Weight Label */}
                <SvgText
                  x={pt.x}
                  y={pt.y - 8}
                  fontSize="8"
                  fontWeight="bold"
                  fill={color.textPrimary}
                  textAnchor="middle"
                >
                  {pt.weight.toString()}
                </SvgText>
                {/* Date Label */}
                <SvgText
                  x={pt.x}
                  y={CHART_HEIGHT - 8}
                  fontSize="8"
                  fill={color.textTertiary}
                  textAnchor="middle"
                >
                  {dateStr}
                </SvgText>
              </React.Fragment>
            );
          })}
        </Svg>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Diet</Text>
        <TouchableOpacity
          onPress={() => router.push("/diet-settings" as any)}
          style={styles.settingsBtn}
        >
          <Feather name="settings" size={20} color={color.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Calories Card */}
        <View style={styles.caloriesCard}>
          <Text style={styles.caloriesTitle}>Today's intake</Text>
          <View style={styles.caloriesRow}>
            <Text style={[styles.caloriesEaten, { color: calorieColor }]}>
              {totalEaten.toLocaleString()}
            </Text>
            <Text style={styles.caloriesGoal}>/ {calorieGoal.toLocaleString()} kcal goal</Text>
          </View>
        </View>

        {/* Breakdown row */}
        <View style={styles.breakdownGrid}>
          <View style={styles.breakdownCard}>
            <Text style={styles.breakdownLabel}>Breakfast</Text>
            <Text style={styles.breakdownValue}>{breakfastKcal} kcal</Text>
          </View>
          <View style={styles.breakdownCard}>
            <Text style={styles.breakdownLabel}>Lunch</Text>
            <Text style={styles.breakdownValue}>{lunchKcal} kcal</Text>
          </View>
          <View style={styles.breakdownCard}>
            <Text style={styles.breakdownLabel}>Dinner+Snack</Text>
            <Text style={styles.breakdownValue}>{dinnerSnackKcal} kcal</Text>
          </View>
        </View>

        {/* Meals list */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Daily Log</Text>
          {meals.length === 0 ? (
            <View style={styles.emptyMeals}>
              <Text style={styles.emptyMealsText}>No meals logged yet today.</Text>
            </View>
          ) : (
            <View style={styles.mealsContainer}>
              {meals.map((meal) => (
                <View key={meal.id} style={styles.mealRow}>
                  <View style={styles.mealInfo}>
                    <Text style={styles.mealName}>{meal.name}</Text>
                    <Text style={styles.mealDetail}>
                      {meal.mealType.toUpperCase()}
                      {meal.portionGrams ? ` • ${meal.portionGrams}g` : ""}
                    </Text>
                  </View>
                  <View style={styles.mealRight}>
                    <Text style={styles.mealKcal}>{meal.calories} kcal</Text>
                    <TouchableOpacity
                      onPress={() => handleDeleteMeal(meal.id)}
                      style={styles.deleteBtn}
                    >
                      <Feather name="trash-2" size={16} color={color.danger} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Add meal ghost button */}
          <TouchableOpacity
            style={styles.addMealGhostBtn}
            onPress={() => router.push("/log-meal" as any)}
          >
            <Feather name="plus" size={16} color={color.teal400} />
            <Text style={styles.addMealGhostText}>Log a meal</Text>
          </TouchableOpacity>
        </View>

        {/* Weight Tracker Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Weight Tracker</Text>
          <View style={styles.weightLogCard}>
            <Text style={styles.weightLogLabel}>
              {loggedWeightToday
                ? `Today's weight: ${loggedWeightToday} kg`
                : "Log today's weight"}
            </Text>
            <View style={styles.weightInputWrapper}>
              <TextInput
                value={todayWeight}
                onChangeText={setTodayWeight}
                keyboardType="numeric"
                placeholder="e.g. 72.5"
                placeholderTextColor={color.textTertiary}
                style={styles.weightInput}
              />
              <TouchableOpacity onPress={handleSaveWeight} style={styles.weightSaveBtn}>
                <Text style={styles.weightSaveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Weight Line Chart */}
          {renderWeightChart()}
        </View>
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
  settingsBtn: {
    padding: space.xs,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: space.lg,
    gap: space.lg,
  },
  caloriesCard: {
    backgroundColor: color.surface,
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: 0.5,
    borderColor: color.border,
  },
  caloriesTitle: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    color: color.textTertiary,
    textTransform: "uppercase",
  },
  caloriesRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginTop: space.xs,
  },
  caloriesEaten: {
    fontSize: fontSize.display,
    fontWeight: fontWeight.bold,
  },
  caloriesGoal: {
    fontSize: fontSize.sm,
    color: color.textSecondary,
    marginLeft: space.xs,
  },
  breakdownGrid: {
    flexDirection: "row",
    gap: space.sm,
  },
  breakdownCard: {
    flex: 1,
    backgroundColor: color.surfaceAlt,
    padding: space.md,
    borderRadius: radius.md,
    gap: 2,
  },
  breakdownLabel: {
    fontSize: fontSize.xs,
    color: color.textSecondary,
  },
  breakdownValue: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: color.textPrimary,
  },
  section: {
    gap: space.md,
  },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
    color: color.textPrimary,
  },
  emptyMeals: {
    backgroundColor: color.surface,
    padding: space.xl,
    alignItems: "center",
    borderRadius: radius.md,
    borderWidth: 0.5,
    borderColor: color.border,
  },
  emptyMealsText: {
    fontSize: fontSize.sm,
    color: color.textSecondary,
  },
  mealsContainer: {
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: 0.5,
    borderColor: color.border,
    overflow: "hidden",
  },
  mealRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: space.md,
    borderBottomWidth: 0.5,
    borderBottomColor: color.border,
  },
  mealInfo: {
    flex: 1,
  },
  mealName: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: color.textPrimary,
  },
  mealDetail: {
    fontSize: fontSize.xs,
    color: color.textTertiary,
    marginTop: 2,
  },
  mealRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  mealKcal: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: color.textPrimary,
  },
  deleteBtn: {
    padding: space.xs,
  },
  addMealGhostBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderColor: color.teal400,
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: radius.md,
    height: 48,
    gap: space.xs,
  },
  addMealGhostText: {
    fontSize: fontSize.sm,
    color: color.teal400,
    fontWeight: fontWeight.bold,
  },
  weightLogCard: {
    backgroundColor: color.surface,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 0.5,
    borderColor: color.border,
    gap: space.sm,
  },
  weightLogLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: color.textPrimary,
  },
  weightInputWrapper: {
    flexDirection: "row",
    gap: space.sm,
  },
  weightInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    height: 44,
    fontSize: fontSize.md,
    color: color.textPrimary,
    backgroundColor: color.bg,
  },
  weightSaveBtn: {
    backgroundColor: color.teal400,
    width: 70,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  weightSaveText: {
    color: "#fff",
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  chartPlaceholder: {
    height: CHART_HEIGHT,
    backgroundColor: color.surfaceAlt,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    padding: space.lg,
    gap: space.sm,
  },
  chartPlaceholderText: {
    fontSize: fontSize.xs,
    color: color.textTertiary,
    textAlign: "center",
    lineHeight: 16,
  },
  chartWrapper: {
    backgroundColor: color.surface,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 0.5,
    borderColor: color.border,
    alignItems: "center",
  },
});
