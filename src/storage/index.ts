import AsyncStorage from "@react-native-async-storage/async-storage";

// ─── Types ───────────────────────────────────────────────────────────────────

export type MealEntry = {
  id: string;
  name: string;
  calories: number;
  mealType: "breakfast" | "lunch" | "dinner" | "snack";
  timestamp: number;
  caloriesPer100g?: number;
  portionGrams?: number;
  source: "api" | "manual";
  offId?: string;
};

export type WeightEntry = {
  weight: number;
  date: string;
  note?: string;
};

export type DietSettings = {
  dailyCalorieGoal: number;
  startWeight: number;
  targetWeight: number;
};

export type Goal = {
  id: string;
  title: string;
  category: "dsa" | "os" | "web" | "algorithms" | "other";
  deadline?: string;
  createdAt: number;
};

export type Topic = {
  id: string;
  goalId: string;
  title: string;
  status: "todo" | "in_progress" | "done";
  notes?: string;
  completedAt?: number;
};

export type DailyStudyLog = {
  date: string;
  minutesStudied: number;
  topicsWorkedOn: string[];
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function todayKey(): string {
  return new Date().toISOString().split("T")[0]; // "YYYY-MM-DD"
}

function dateKey(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split("T")[0];
}

// ─── Diet: Meals ─────────────────────────────────────────────────────────────

export async function getMeals(date: string): Promise<MealEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(`diet:entries:${date}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function saveMeal(meal: MealEntry): Promise<void> {
  const date = todayKey();
  const meals = await getMeals(date);
  meals.push(meal);
  await AsyncStorage.setItem(`diet:entries:${date}`, JSON.stringify(meals));
}

export async function deleteMeal(id: string, date: string): Promise<void> {
  const meals = await getMeals(date);
  const updated = meals.filter((m) => m.id !== id);
  await AsyncStorage.setItem(`diet:entries:${date}`, JSON.stringify(updated));
}

// ─── Diet: Weight ─────────────────────────────────────────────────────────────

export async function getWeight(date: string): Promise<WeightEntry | null> {
  try {
    const raw = await AsyncStorage.getItem(`diet:weight:${date}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function saveWeight(entry: WeightEntry): Promise<void> {
  await AsyncStorage.setItem(
    `diet:weight:${entry.date}`,
    JSON.stringify(entry),
  );
}

export async function getRecentWeights(days: number): Promise<WeightEntry[]> {
  const entries: WeightEntry[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const entry = await getWeight(dateKey(i));
    if (entry) entries.push(entry);
  }
  return entries;
}

// ─── Diet: Settings ──────────────────────────────────────────────────────────

const DEFAULT_DIET_SETTINGS: DietSettings = {
  dailyCalorieGoal: 2600,
  startWeight: 0,
  targetWeight: 0,
};

export async function getDietSettings(): Promise<DietSettings> {
  try {
    const raw = await AsyncStorage.getItem("diet:settings");
    return raw ? JSON.parse(raw) : DEFAULT_DIET_SETTINGS;
  } catch {
    return DEFAULT_DIET_SETTINGS;
  }
}

export async function saveDietSettings(settings: DietSettings): Promise<void> {
  await AsyncStorage.setItem("diet:settings", JSON.stringify(settings));
}

// ─── Learning: Goals ─────────────────────────────────────────────────────────

export async function getGoals(): Promise<Goal[]> {
  try {
    const raw = await AsyncStorage.getItem("learning:goals");
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function saveGoals(goals: Goal[]): Promise<void> {
  await AsyncStorage.setItem("learning:goals", JSON.stringify(goals));
}

// ─── Learning: Topics ────────────────────────────────────────────────────────

export async function getTopics(): Promise<Topic[]> {
  try {
    const raw = await AsyncStorage.getItem("learning:topics");
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function saveTopics(topics: Topic[]): Promise<void> {
  await AsyncStorage.setItem("learning:topics", JSON.stringify(topics));
}

// ─── Learning: Daily Log ─────────────────────────────────────────────────────

export async function getStudyLog(date: string): Promise<DailyStudyLog | null> {
  try {
    const raw = await AsyncStorage.getItem(`learning:log:${date}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function saveStudyLog(log: DailyStudyLog): Promise<void> {
  await AsyncStorage.setItem(`learning:log:${log.date}`, JSON.stringify(log));
}

// ─── Streak calculation ───────────────────────────────────────────────────────

export async function getStudyStreak(): Promise<number> {
  let streak = 0;
  const todayLog = await getStudyLog(todayKey());
  const studiedToday = todayLog && todayLog.minutesStudied > 0;

  let checkDay = 0;
  if (studiedToday) {
    checkDay = 0;
  } else {
    const yesterdayLog = await getStudyLog(dateKey(1));
    const studiedYesterday = yesterdayLog && yesterdayLog.minutesStudied > 0;
    if (studiedYesterday) {
      checkDay = 1;
    } else {
      return 0;
    }
  }

  while (true) {
    const log = await getStudyLog(dateKey(checkDay));
    if (log && log.minutesStudied > 0) {
      streak++;
      checkDay++;
    } else {
      break;
    }
  }
  return streak;
}
