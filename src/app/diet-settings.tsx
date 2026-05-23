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
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { color, fontSize, fontWeight, radius, space } from "../constants/tokens";
import { getDietSettings, saveDietSettings, DietSettings } from "../storage";

export default function DietSettingsScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [calorieGoal, setCalorieGoal] = useState("2600");
  const [startWeight, setStartWeight] = useState("0");
  const [targetWeight, setTargetWeight] = useState("0");

  useEffect(() => {
    async function loadSettings() {
      const settings = await getDietSettings();
      setCalorieGoal(settings.dailyCalorieGoal.toString());
      setStartWeight(settings.startWeight.toString());
      setTargetWeight(settings.targetWeight.toString());
      setLoading(false);
    }
    loadSettings();
  }, []);

  const handleSave = async () => {
    const settings: DietSettings = {
      dailyCalorieGoal: parseInt(calorieGoal) || 2600,
      startWeight: parseFloat(startWeight) || 0,
      targetWeight: parseFloat(targetWeight) || 0,
    };
    await saveDietSettings(settings);
    router.back();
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
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="arrow-left" size={22} color={color.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Diet settings</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          {/* Calorie Goal Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Daily Calorie Goal</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                value={calorieGoal}
                onChangeText={setCalorieGoal}
                keyboardType="numeric"
                style={styles.input}
                placeholder="2600"
                placeholderTextColor={color.textTertiary}
              />
              <Text style={styles.unit}>kcal</Text>
            </View>
          </View>

          {/* Starting Weight Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Starting Weight</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                value={startWeight}
                onChangeText={setStartWeight}
                keyboardType="numeric"
                style={styles.input}
                placeholder="0"
                placeholderTextColor={color.textTertiary}
              />
              <Text style={styles.unit}>kg</Text>
            </View>
          </View>

          {/* Target Weight Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Target Weight</Text>
            <View style={styles.inputWrapper}>
              <TextInput
                value={targetWeight}
                onChangeText={setTargetWeight}
                keyboardType="numeric"
                style={styles.input}
                placeholder="0"
                placeholderTextColor={color.textTertiary}
              />
              <Text style={styles.unit}>kg</Text>
            </View>
          </View>

          {/* Recommendation note */}
          <View style={styles.noteBox}>
            <Feather name="info" size={16} color={color.teal400} style={styles.noteIcon} />
            <Text style={styles.noteText}>
              Recommended goal for weight gain: 2,500–2,800 kcal/day. Keep tracking daily to log consistency.
            </Text>
          </View>
        </View>

        {/* Save button footer */}
        <View style={styles.footer}>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Text style={styles.saveBtnText}>Save settings</Text>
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
  backBtn: {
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
  input: {
    flex: 1,
    fontSize: fontSize.md,
    color: color.textPrimary,
    fontWeight: fontWeight.medium,
  },
  unit: {
    fontSize: fontSize.sm,
    color: color.textSecondary,
    fontWeight: fontWeight.medium,
  },
  noteBox: {
    flexDirection: "row",
    backgroundColor: color.teal50,
    borderRadius: radius.md,
    padding: space.md,
    gap: space.sm,
    marginTop: space.sm,
  },
  noteIcon: {
    marginTop: 1,
  },
  noteText: {
    flex: 1,
    fontSize: fontSize.sm,
    color: color.textSecondary,
    lineHeight: 18,
  },
  footer: {
    padding: space.lg,
    borderTopWidth: 0.5,
    borderTopColor: color.border,
    backgroundColor: color.surface,
  },
  saveBtn: {
    backgroundColor: color.teal400,
    height: 50,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: {
    color: "#fff",
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
  },
});
