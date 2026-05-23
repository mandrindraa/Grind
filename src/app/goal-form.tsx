import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { color, fontSize, fontWeight, radius, space } from "../constants/tokens";
import { getGoals, saveGoals, Goal } from "../storage";

const CATEGORIES = [
  { id: "dsa", label: "DSA" },
  { id: "os", label: "OS" },
  { id: "web", label: "Web" },
  { id: "algorithms", label: "Algorithms" },
  { id: "other", label: "Other" },
] as const;

export default function GoalFormScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Goal["category"]>("dsa");
  const [deadline, setDeadline] = useState("");
  const [goalsList, setGoalsList] = useState<Goal[]>([]);

  useEffect(() => {
    async function loadGoalData() {
      const allGoals = await getGoals();
      setGoalsList(allGoals);
      
      if (id) {
        const goalToEdit = allGoals.find((g) => g.id === id);
        if (goalToEdit) {
          setTitle(goalToEdit.title);
          setCategory(goalToEdit.category);
          setDeadline(goalToEdit.deadline || "");
        }
      }
      setLoading(false);
    }
    loadGoalData();
  }, [id]);

  const handleSave = async () => {
    if (!title.trim()) return;

    let updatedGoals: Goal[];
    
    if (id) {
      // Editing
      updatedGoals = goalsList.map((g) => {
        if (g.id === id) {
          return {
            ...g,
            title: title.trim(),
            category,
            deadline: deadline.trim() || undefined,
          };
        }
        return g;
      });
    } else {
      // Creating
      const newGoal: Goal = {
        id: Math.random().toString(36).substring(7),
        title: title.trim(),
        category,
        deadline: deadline.trim() || undefined,
        createdAt: Date.now(),
      };
      updatedGoals = [...goalsList, newGoal];
    }

    await saveGoals(updatedGoals);
    router.back();
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator color={color.purple400} size="large" />
      </SafeAreaView>
    );
  }

  const isEditing = !!id;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
            <Feather name="x" size={22} color={color.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{isEditing ? "Edit goal" : "New goal"}</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          {/* Goal Title Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Goal Title</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Master DSA"
              placeholderTextColor={color.textTertiary}
              style={styles.textInput}
              autoFocus={!isEditing}
            />
          </View>

          {/* Category Selector */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Category</Text>
            <View style={styles.categoryRow}>
              {CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    onPress={() => setCategory(cat.id)}
                    style={[
                      styles.catPill,
                      active && styles.catPillActive,
                    ]}
                  >
                    <Text 
                      style={[
                        styles.catText,
                        active && styles.catTextActive,
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Deadline Input (Optional) */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Deadline (Optional)</Text>
            <View style={styles.inputWrapper}>
              <Feather name="calendar" size={16} color={color.textTertiary} style={styles.inputIcon} />
              <TextInput
                value={deadline}
                onChangeText={setDeadline}
                placeholder="e.g. June 30, 2026"
                placeholderTextColor={color.textTertiary}
                style={styles.input}
              />
            </View>
          </View>
        </View>

        {/* Save button footer */}
        <View style={styles.footer}>
          <TouchableOpacity
            onPress={handleSave}
            disabled={!title.trim()}
            style={[
              styles.saveBtn,
              !title.trim() && styles.saveBtnDisabled,
            ]}
          >
            <Text style={styles.saveBtnText}>{isEditing ? "Save changes" : "Create goal"}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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
  keyboard: {
    flex: 1,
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
  closeBtn: {
    padding: space.xs,
  },
  headerTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
    color: color.textPrimary,
  },
  content: {
    flex: 1,
    padding: space.lg,
    gap: space.lg,
  },
  inputGroup: {
    gap: space.xs,
  },
  label: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: color.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  textInput: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    height: 48,
    fontSize: fontSize.md,
    color: color.textPrimary,
  },
  categoryRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
    marginTop: space.xs,
  },
  catPill: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  catPillActive: {
    backgroundColor: color.purple50,
    borderColor: color.purple400,
  },
  catText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: color.textSecondary,
  },
  catTextActive: {
    color: color.purple400,
    fontWeight: fontWeight.bold,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    height: 48,
  },
  inputIcon: {
    marginRight: space.xs,
  },
  input: {
    flex: 1,
    fontSize: fontSize.md,
    color: color.textPrimary,
  },
  footer: {
    padding: space.lg,
    borderTopWidth: 0.5,
    borderTopColor: color.border,
    backgroundColor: color.surface,
  },
  saveBtn: {
    backgroundColor: color.purple600,
    height: 50,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnDisabled: {
    backgroundColor: color.borderStrong,
  },
  saveBtnText: {
    color: "#fff",
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
  },
});
