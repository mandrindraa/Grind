import React, { useState, useCallback, useEffect } from "react";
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
import { color, fontSize, fontWeight, radius, space } from "../../constants/tokens";
import {
  getGoals,
  saveGoals,
  getTopics,
  saveTopics,
  getStudyLog,
  saveStudyLog,
  getStudyStreak,
  todayKey,
  Goal,
  Topic,
  DailyStudyLog,
} from "../../storage";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function LearnScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [streak, setStreak] = useState(0);
  const [weeklyStatus, setWeeklyStatus] = useState<boolean[]>([]);
  
  // Accordion state (expanded goal IDs)
  const [expandedGoals, setExpandedGoals] = useState<Record<string, boolean>>({});
  
  // Inline add topic state
  const [newTopicTitles, setNewTopicTitles] = useState<Record<string, string>>({});
  
  // Today's Study Log state
  const [minutesStudied, setMinutesStudied] = useState("");
  const [selectedTopicsWorked, setSelectedTopicsWorked] = useState<string[]>([]);

  const getWeekDays = () => {
    const today = new Date();
    const day = today.getDay();
    // Monday is index 1, Sunday is 0 in JS. We want Mon=0 to Sun=6
    const diff = today.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(today.setDate(diff));
    
    const days = [];
    for (let i = 0; i < 7; i++) {
      const nextDay = new Date(monday);
      nextDay.setDate(monday.getDate() + i);
      days.push(nextDay.toISOString().split("T")[0]);
    }
    return days;
  };

  const loadData = useCallback(async () => {
    const today = todayKey();
    const [fetchedGoals, fetchedTopics, fetchedStreak, todayLog] = await Promise.all([
      getGoals(),
      getTopics(),
      getStudyStreak(),
      getStudyLog(today),
    ]);

    setGoals(fetchedGoals);
    setTopics(fetchedTopics);
    setStreak(fetchedStreak);

    // Calculate weekly status (Mon-Sun)
    const weekKeys = getWeekDays();
    const weekLogs = await Promise.all(weekKeys.map((key) => getStudyLog(key)));
    const status = weekLogs.map((log) => (log ? log.minutesStudied > 0 : false));
    setWeeklyStatus(status);

    // Load today's log input
    if (todayLog) {
      setMinutesStudied(todayLog.minutesStudied.toString());
      setSelectedTopicsWorked(todayLog.topicsWorkedOn || []);
    } else {
      setMinutesStudied("");
      setSelectedTopicsWorked([]);
    }

    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const toggleGoalExpand = (goalId: string) => {
    setExpandedGoals((prev) => ({
      ...prev,
      [goalId]: !prev[goalId],
    }));
  };

  const handleToggleTopic = async (topicId: string) => {
    const updated = topics.map((t) => {
      if (t.id === topicId) {
        const isDone = t.status === "done";
        return {
          ...t,
          status: isDone ? ("todo" as const) : ("done" as const),
          completedAt: isDone ? undefined : Date.now(),
        };
      }
      return t;
    });
    setTopics(updated);
    await saveTopics(updated);
  };

  const handleAddTopic = async (goalId: string) => {
    const title = newTopicTitles[goalId]?.trim();
    if (!title) return;

    const newTopic: Topic = {
      id: Math.random().toString(36).substring(7),
      goalId,
      title,
      status: "todo",
    };

    const updated = [...topics, newTopic];
    setTopics(updated);
    await saveTopics(updated);

    // Clear input
    setNewTopicTitles((prev) => ({
      ...prev,
      [goalId]: "",
    }));
  };

  const handleLongPressTopic = (topic: Topic) => {
    Alert.alert("Manage Topic", `What would you like to do with "${topic.title}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Rename",
        onPress: () => {
          Alert.prompt(
            "Rename Topic",
            "Enter new topic title:",
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "Save",
                onPress: async (newTitle?: string) => {
                  if (newTitle?.trim()) {
                    const updated = topics.map((t) =>
                      t.id === topic.id ? { ...t, title: newTitle.trim() } : t
                    );
                    setTopics(updated);
                    await saveTopics(updated);
                  }
                },
              },
            ],
            "plain-text",
            topic.title
          );
        },
      },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          const updated = topics.filter((t) => t.id !== topic.id);
          setTopics(updated);
          await saveTopics(updated);
        },
      },
    ]);
  };

  const handleLongPressGoal = (goal: Goal) => {
    Alert.alert("Manage Goal", `What would you like to do with "${goal.title}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Edit",
        onPress: () => {
          router.push({
            pathname: "/goal-form",
            params: { id: goal.id },
          } as any);
        },
      },
      {
        text: "Delete Goal",
        style: "destructive",
        onPress: async () => {
          const updatedGoals = goals.filter((g) => g.id !== goal.id);
          const updatedTopics = topics.filter((t) => t.goalId !== goal.id);
          setGoals(updatedGoals);
          setTopics(updatedTopics);
          await saveGoals(updatedGoals);
          await saveTopics(updatedTopics);
        },
      },
    ]);
  };

  const handleSaveStudyLog = async () => {
    const mins = parseInt(minutesStudied);
    if (isNaN(mins) || mins < 0) {
      Alert.alert("Invalid Input", "Please enter a valid amount of minutes.");
      return;
    }

    const log: DailyStudyLog = {
      date: todayKey(),
      minutesStudied: mins,
      topicsWorkedOn: selectedTopicsWorked,
    };

    await saveStudyLog(log);
    Alert.alert("Success", "Study log updated.");
    loadData();
  };

  const toggleTopicWorkedOn = (topicTitle: string) => {
    setSelectedTopicsWorked((prev) =>
      prev.includes(topicTitle)
        ? prev.filter((t) => t !== topicTitle)
        : [...prev, topicTitle]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator color={color.purple600} size="large" />
      </SafeAreaView>
    );
  }

  // Current day index (Mon=0 to Sun=6)
  const currentDayOfWeek = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1;

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Learning</Text>
        <TouchableOpacity
          onPress={() => router.push("/goal-form" as any)}
          style={styles.addBtn}
        >
          <Feather name="plus" size={22} color={color.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Streak Row Card */}
        <View style={styles.streakCard}>
          <View style={styles.streakDotsRow}>
            {DAY_LABELS.map((label, idx) => {
              const studied = weeklyStatus[idx] || false;
              const isToday = idx === currentDayOfWeek;
              return (
                <View key={label} style={styles.streakDayCol}>
                  <Text style={[styles.streakDayLabel, isToday && styles.todayLabel]}>
                    {label}
                  </Text>
                  <View
                    style={[
                      styles.streakDot,
                      studied && styles.streakDotFilled,
                      isToday && styles.todayDotBorder,
                    ]}
                  />
                </View>
              );
            })}
          </View>
          <Text style={styles.streakCountText}>🔥 {streak}-day study streak</Text>
        </View>

        {/* Goals list */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Goals</Text>
          {goals.length === 0 ? (
            <View style={styles.emptyGoals}>
              <Feather name="book-open" size={32} color={color.textTertiary} />
              <Text style={styles.emptyGoalsText}>No goals yet — add your first one</Text>
            </View>
          ) : (
            <View style={styles.goalsContainer}>
              {goals.map((goal) => {
                const goalTopics = topics.filter((t) => t.goalId === goal.id);
                const total = goalTopics.length;
                const completed = goalTopics.filter((t) => t.status === "done").length;
                const pct = total === 0 ? 0 : completed / total;
                const isExpanded = !!expandedGoals[goal.id];

                return (
                  <View key={goal.id} style={styles.goalCard}>
                    <TouchableOpacity
                      onPress={() => toggleGoalExpand(goal.id)}
                      onLongPress={() => handleLongPressGoal(goal)}
                      activeOpacity={0.7}
                      style={styles.goalHeader}
                    >
                      <View style={styles.goalHeaderMain}>
                        <View style={styles.goalTitleRow}>
                          <Text style={styles.goalTitle}>{goal.title}</Text>
                          <View style={styles.categoryBadge}>
                            <Text style={styles.categoryBadgeText}>
                              {goal.category.toUpperCase()}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.progressText}>
                          {completed} / {total} topics completed
                        </Text>
                      </View>
                      <Feather
                        name={isExpanded ? "chevron-up" : "chevron-down"}
                        size={18}
                        color={color.textTertiary}
                      />
                    </TouchableOpacity>

                    {/* Progress Bar */}
                    <View style={styles.progressBarWrapper}>
                      <View style={[styles.progressBarFill, { width: `${pct * 100}%` }]} />
                    </View>

                    {/* Accordion content */}
                    {isExpanded && (
                      <View style={styles.accordionContent}>
                        {goalTopics.map((topic) => {
                          const done = topic.status === "done";
                          return (
                            <TouchableOpacity
                              key={topic.id}
                              onPress={() => handleToggleTopic(topic.id)}
                              onLongPress={() => handleLongPressTopic(topic)}
                              style={styles.topicRow}
                            >
                              <Feather
                                name={done ? "check-circle" : "circle"}
                                size={18}
                                color={done ? color.success : color.textTertiary}
                              />
                              <Text style={[styles.topicTitle, done && styles.topicTitleDone]}>
                                {topic.title}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}

                        {/* Inline Add Topic Form */}
                        <View style={styles.addTopicRow}>
                          <TextInput
                            value={newTopicTitles[goal.id] || ""}
                            onChangeText={(text) =>
                              setNewTopicTitles((prev) => ({ ...prev, [goal.id]: text }))
                            }
                            placeholder="Add new topic..."
                            placeholderTextColor={color.textTertiary}
                            style={styles.addTopicInput}
                          />
                          <TouchableOpacity
                            onPress={() => handleAddTopic(goal.id)}
                            style={styles.addTopicBtn}
                          >
                            <Feather name="plus" size={16} color={color.purple600} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Today's Study Log Card */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Daily Log</Text>
          <View style={styles.studyLogCard}>
            <Text style={styles.studyLogHeader}>Log your study today</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Minutes Studied</Text>
              <TextInput
                value={minutesStudied}
                onChangeText={setMinutesStudied}
                keyboardType="numeric"
                placeholder="e.g. 45"
                placeholderTextColor={color.textTertiary}
                style={styles.minutesInput}
              />
            </View>

            {/* Select topics worked on */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Topics worked on today</Text>
              {topics.length === 0 ? (
                <Text style={styles.noTopicsLogText}>No topics available to log.</Text>
              ) : (
                <View style={styles.workedTopicsContainer}>
                  {topics.map((topic) => {
                    const active = selectedTopicsWorked.includes(topic.title);
                    return (
                      <TouchableOpacity
                        key={topic.id}
                        onPress={() => toggleTopicWorkedOn(topic.title)}
                        style={[
                          styles.workedTopicPill,
                          active && styles.workedTopicPillActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.workedTopicText,
                            active && styles.workedTopicTextActive,
                          ]}
                        >
                          {topic.title}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>

            <TouchableOpacity onPress={handleSaveStudyLog} style={styles.saveStudyBtn}>
              <Text style={styles.saveStudyText}>Save Study Log</Text>
            </TouchableOpacity>
          </View>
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
  addBtn: {
    padding: space.xs,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: space.lg,
    gap: space.lg,
  },
  streakCard: {
    backgroundColor: color.surface,
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: 0.5,
    borderColor: color.border,
    alignItems: "center",
    gap: space.md,
  },
  streakDotsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
  },
  streakDayCol: {
    alignItems: "center",
    gap: space.xs,
  },
  streakDayLabel: {
    fontSize: fontSize.xs,
    color: color.textTertiary,
  },
  todayLabel: {
    color: color.purple600,
    fontWeight: fontWeight.bold,
  },
  streakDot: {
    width: 20,
    height: 20,
    borderRadius: radius.full,
    backgroundColor: color.surfaceAlt,
  },
  streakDotFilled: {
    backgroundColor: color.purple600,
  },
  todayDotBorder: {
    borderWidth: 2,
    borderColor: color.purple800,
  },
  streakCountText: {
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
  emptyGoals: {
    backgroundColor: color.surface,
    paddingVertical: space.xxl,
    alignItems: "center",
    borderRadius: radius.md,
    borderWidth: 0.5,
    borderColor: color.border,
    gap: space.sm,
  },
  emptyGoalsText: {
    fontSize: fontSize.sm,
    color: color.textSecondary,
  },
  goalsContainer: {
    gap: space.md,
  },
  goalCard: {
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: 0.5,
    borderColor: color.border,
    padding: space.md,
    gap: space.md,
  },
  goalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  goalHeaderMain: {
    flex: 1,
    gap: 4,
  },
  goalTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: space.xs,
  },
  goalTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
    color: color.textPrimary,
  },
  categoryBadge: {
    backgroundColor: color.purple50,
    paddingHorizontal: space.xs + 2,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  categoryBadgeText: {
    fontSize: 9,
    fontWeight: fontWeight.bold,
    color: color.purple400,
  },
  progressText: {
    fontSize: fontSize.xs,
    color: color.textSecondary,
  },
  progressBarWrapper: {
    height: 6,
    backgroundColor: color.surfaceAlt,
    borderRadius: radius.full,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: color.purple600,
  },
  accordionContent: {
    borderTopWidth: 0.5,
    borderTopColor: color.border,
    paddingTop: space.sm,
    gap: space.sm,
  },
  topicRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingVertical: space.xs,
  },
  topicTitle: {
    fontSize: fontSize.sm,
    color: color.textPrimary,
  },
  topicTitleDone: {
    textDecorationLine: "line-through",
    color: color.textTertiary,
  },
  addTopicRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    marginTop: space.xs,
  },
  addTopicInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    height: 38,
    fontSize: fontSize.sm,
    color: color.textPrimary,
    backgroundColor: color.bg,
  },
  addTopicBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: color.purple50,
    alignItems: "center",
    justifyContent: "center",
  },
  studyLogCard: {
    backgroundColor: color.surface,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 0.5,
    borderColor: color.border,
    gap: space.md,
  },
  studyLogHeader: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: color.textPrimary,
  },
  inputGroup: {
    gap: space.xs,
  },
  inputLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: color.textSecondary,
  },
  minutesInput: {
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    height: 44,
    fontSize: fontSize.md,
    color: color.textPrimary,
    backgroundColor: color.bg,
  },
  noTopicsLogText: {
    fontSize: fontSize.xs,
    color: color.textTertiary,
    fontStyle: "italic",
  },
  workedTopicsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
    marginTop: space.xs,
  },
  workedTopicPill: {
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.bg,
  },
  workedTopicPillActive: {
    backgroundColor: color.purple600,
    borderColor: color.purple600,
  },
  workedTopicText: {
    fontSize: fontSize.xs,
    color: color.textSecondary,
  },
  workedTopicTextActive: {
    color: "#fff",
    fontWeight: fontWeight.bold,
  },
  saveStudyBtn: {
    backgroundColor: color.purple600,
    height: 44,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: space.xs,
  },
  saveStudyText: {
    color: "#fff",
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
});
