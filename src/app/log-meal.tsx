import React, { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { color, fontSize, fontWeight, radius, space } from "../constants/tokens";
import { saveMeal, MealEntry } from "../storage";

type OFFProduct = {
  product_name?: string;
  brands?: string;
  id?: string;
  nutriments?: {
    "energy-kcal_100g"?: number;
    "energy-kcal"?: number;
  };
};

export default function LogMealScreen() {
  const router = useRouter();
  
  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<OFFProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  
  // Selection & Entry state
  const [selectedProduct, setSelectedProduct] = useState<OFFProduct | null>(null);
  const [portion, setPortion] = useState("100");
  const [mealType, setMealType] = useState<MealEntry["mealType"]>("breakfast");
  
  // Manual Entry fallback
  const [isManual, setIsManual] = useState(false);
  const [manualName, setManualName] = useState("");
  const [manualCalories, setManualCalories] = useState("");

  const searchInputRef = useRef<TextInput>(null);

  // Focus search input on mount
  useEffect(() => {
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 150);
  }, []);

  // Debounce API call
  useEffect(() => {
    if (!searchQuery.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }
    
    setLoading(true);
    setError(false);

    const delayDebounceFn = setTimeout(async () => {
      try {
        const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
          searchQuery
        )}&json=1&fields=product_name,nutriments,brands,id&page_size=10`;
        
        const response = await fetch(url);
        const data = await response.json();
        
        if (data && data.products) {
          setResults(data.products);
        } else {
          setResults([]);
        }
      } catch (err) {
        console.error("Search API Error:", err);
        setError(true);
        setIsManual(true); // Automatically switch to manual fallback on error
      } finally {
        setLoading(false);
      }
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  const handleSelectProduct = (product: OFFProduct) => {
    setSelectedProduct(product);
    setSearchQuery("");
    setResults([]);
  };

  const getKcalPer100g = (product: OFFProduct): number => {
    return product.nutriments?.["energy-kcal_100g"] || product.nutriments?.["energy-kcal"] || 0;
  };

  const getCalculatedCalories = (): number => {
    if (isManual) {
      return parseInt(manualCalories) || 0;
    }
    if (!selectedProduct) return 0;
    const kcal100g = getKcalPer100g(selectedProduct);
    const portionGrams = parseFloat(portion) || 0;
    return Math.round((kcal100g / 100) * portionGrams);
  };

  const handleSave = async () => {
    const calories = getCalculatedCalories();
    const name = isManual ? manualName.trim() : (selectedProduct?.product_name || "Unknown Food");
    
    if (!name) return;

    const entry: MealEntry = {
      id: Math.random().toString(36).substring(7),
      name,
      calories,
      mealType,
      timestamp: Date.now(),
      source: isManual ? "manual" : "api",
      portionGrams: isManual ? undefined : (parseFloat(portion) || 100),
      caloriesPer100g: isManual ? undefined : getKcalPer100g(selectedProduct!),
      offId: isManual ? undefined : selectedProduct?.id,
    };

    await saveMeal(entry);
    router.back();
  };

  const canSave = isManual 
    ? (manualName.trim().length > 0 && manualCalories.length > 0)
    : (selectedProduct !== null && portion.length > 0);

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
          <Text style={styles.headerTitle}>Log a meal</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView 
          style={styles.scroll} 
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Meal Type Selector */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Meal Type</Text>
            <View style={styles.mealTypeRow}>
              {(["breakfast", "lunch", "dinner", "snack"] as const).map((type) => {
                const active = mealType === type;
                return (
                  <TouchableOpacity
                    key={type}
                    onPress={() => setMealType(type)}
                    style={[
                      styles.typePill,
                      active && styles.typePillActive,
                      active && type === "breakfast" && { backgroundColor: color.teal50, borderColor: color.teal400 },
                      active && type === "lunch" && { backgroundColor: color.purple50, borderColor: color.purple400 },
                      active && type === "dinner" && { backgroundColor: color.info + "15", borderColor: color.info },
                      active && type === "snack" && { backgroundColor: color.warning + "15", borderColor: color.warning },
                    ]}
                  >
                    <Text 
                      style={[
                        styles.typeText,
                        active && styles.typeTextActive,
                        active && type === "breakfast" && { color: color.teal400 },
                        active && type === "lunch" && { color: color.purple400 },
                        active && type === "dinner" && { color: color.info },
                        active && type === "snack" && { color: color.warning },
                      ]}
                    >
                      {type.charAt(0).toUpperCase() + type.slice(1)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Mode Switcher */}
          <View style={styles.modeRow}>
            <TouchableOpacity 
              onPress={() => { setIsManual(false); setSelectedProduct(null); }}
              style={[styles.modeTab, !isManual && styles.modeTabActive]}
            >
              <Text style={[styles.modeTabText, !isManual && styles.modeTabTextActive]}>Search Food</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={() => setIsManual(true)}
              style={[styles.modeTab, isManual && styles.modeTabActive]}
            >
              <Text style={[styles.modeTabText, isManual && styles.modeTabTextActive]}>Manual Entry</Text>
            </TouchableOpacity>
          </View>

          {!isManual ? (
            // Search & Select Mode
            <View style={styles.searchSection}>
              {!selectedProduct ? (
                <>
                  <View style={styles.searchBox}>
                    <Feather name="search" size={18} color={color.textTertiary} style={styles.searchIcon} />
                    <TextInput
                      ref={searchInputRef}
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      placeholder="Search food (e.g. rice, egg)"
                      placeholderTextColor={color.textTertiary}
                      style={styles.searchInput}
                    />
                    {searchQuery.length > 0 && (
                      <TouchableOpacity onPress={() => setSearchQuery("")}>
                        <Feather name="x-circle" size={16} color={color.textTertiary} />
                      </TouchableOpacity>
                    )}
                  </View>

                  {loading && (
                    <View style={styles.centerContainer}>
                      <ActivityIndicator color={color.teal400} size="large" />
                    </View>
                  )}

                  {!loading && searchQuery.trim().length > 0 && results.length === 0 && (
                    <View style={styles.emptyContainer}>
                      <Text style={styles.emptyText}>No results found</Text>
                      <TouchableOpacity 
                        onPress={() => setIsManual(true)}
                        style={styles.manualFallbackBtn}
                      >
                        <Text style={styles.manualFallbackBtnText}>Enter calories manually</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {results.length > 0 && (
                    <View style={styles.resultsCard}>
                      {results.map((item, idx) => {
                        const kcal = getKcalPer100g(item);
                        return (
                          <TouchableOpacity 
                            key={item.id || idx} 
                            style={[
                              styles.resultRow, 
                              idx === results.length - 1 && { borderBottomWidth: 0 }
                            ]}
                            onPress={() => handleSelectProduct(item)}
                          >
                            <View style={styles.resultDetails}>
                              <Text style={styles.resultName} numberOfLines={1}>
                                {item.product_name || "Unknown Product"}
                              </Text>
                              <Text style={styles.resultBrand} numberOfLines={1}>
                                {item.brands || "Generic Brand"}
                              </Text>
                            </View>
                            <View style={styles.resultRight}>
                              <Text style={styles.resultKcal}>{kcal} kcal/100g</Text>
                              <Feather name="chevron-right" size={16} color={color.textTertiary} />
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </>
              ) : (
                // Selected Food State
                <View style={styles.selectedContainer}>
                  <View style={styles.selectedHeader}>
                    <Text style={styles.selectedTitle}>Selected Food</Text>
                    <TouchableOpacity 
                      onPress={() => setSelectedProduct(null)}
                      style={styles.changeBtn}
                    >
                      <Text style={styles.changeBtnText}>Change</Text>
                    </TouchableOpacity>
                  </View>
                  
                  <View style={styles.selectedFoodCard}>
                    <Feather name="check-circle" size={20} color={color.success} />
                    <View style={styles.selectedFoodDetails}>
                      <Text style={styles.selectedFoodName} numberOfLines={1}>
                        {selectedProduct.product_name || "Unknown Product"}
                      </Text>
                      <Text style={styles.selectedFoodKcal}>
                        {getKcalPer100g(selectedProduct)} kcal / 100g
                      </Text>
                    </View>
                  </View>

                  <View style={styles.portionInputContainer}>
                    <Text style={styles.inputLabel}>Portion (g)</Text>
                    <View style={styles.portionWrapper}>
                      <TextInput
                        value={portion}
                        onChangeText={setPortion}
                        keyboardType="numeric"
                        style={styles.portionInput}
                        maxLength={5}
                      />
                      <Text style={styles.portionUnit}>g</Text>
                    </View>
                  </View>
                </View>
              )}
            </View>
          ) : (
            // Manual Mode
            <View style={styles.manualSection}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Food Name</Text>
                <TextInput
                  value={manualName}
                  onChangeText={setManualName}
                  placeholder="e.g. Chicken breast, banana"
                  placeholderTextColor={color.textTertiary}
                  style={styles.manualInput}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Calories (kcal)</Text>
                <TextInput
                  value={manualCalories}
                  onChangeText={setManualCalories}
                  placeholder="e.g. 150"
                  placeholderTextColor={color.textTertiary}
                  keyboardType="numeric"
                  style={styles.manualInput}
                  maxLength={5}
                />
              </View>
            </View>
          )}

          {/* Calorie Calculator Display */}
          {((!isManual && selectedProduct) || isManual) && (
            <View style={styles.calculationBox}>
              <Text style={styles.calcLabel}>Estimated Intake</Text>
              <Text style={styles.calcValue}>{getCalculatedCalories()} kcal</Text>
            </View>
          )}
        </ScrollView>

        {/* Save Actions */}
        <View style={styles.footer}>
          <TouchableOpacity
            onPress={handleSave}
            disabled={!canSave}
            style={[
              styles.saveBtn,
              !canSave && styles.saveBtnDisabled
            ]}
          >
            <Text style={styles.saveBtnText}>Add to log</Text>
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: space.lg,
    gap: space.lg,
  },
  section: {
    gap: space.xs,
  },
  sectionLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: color.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  mealTypeRow: {
    flexDirection: "row",
    gap: space.xs,
    marginTop: space.xs,
  },
  typePill: {
    flex: 1,
    paddingVertical: space.sm,
    alignItems: "center",
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  typePillActive: {
    // Overridden inline
  },
  typeText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: color.textSecondary,
  },
  typeTextActive: {
    // Overridden inline
  },
  modeRow: {
    flexDirection: "row",
    backgroundColor: color.surfaceAlt,
    borderRadius: radius.md,
    padding: 3,
  },
  modeTab: {
    flex: 1,
    paddingVertical: space.xs + 2,
    alignItems: "center",
    borderRadius: radius.sm,
  },
  modeTabActive: {
    backgroundColor: color.surface,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  modeTabText: {
    fontSize: fontSize.sm,
    color: color.textSecondary,
    fontWeight: fontWeight.medium,
  },
  modeTabTextActive: {
    color: color.textPrimary,
    fontWeight: fontWeight.bold,
  },
  searchSection: {
    gap: space.md,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    height: 48,
  },
  searchIcon: {
    marginRight: space.xs,
  },
  searchInput: {
    flex: 1,
    fontSize: fontSize.md,
    color: color.textPrimary,
    paddingVertical: space.xs,
  },
  centerContainer: {
    paddingVertical: space.xxl,
    alignItems: "center",
  },
  emptyContainer: {
    paddingVertical: space.xxl,
    alignItems: "center",
    gap: space.sm,
  },
  emptyText: {
    fontSize: fontSize.sm,
    color: color.textTertiary,
  },
  manualFallbackBtn: {
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.teal400,
  },
  manualFallbackBtnText: {
    fontSize: fontSize.sm,
    color: color.teal400,
    fontWeight: fontWeight.medium,
  },
  resultsCard: {
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: 0.5,
    borderColor: color.border,
    overflow: "hidden",
  },
  resultRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: space.md,
    borderBottomWidth: 0.5,
    borderBottomColor: color.border,
  },
  resultDetails: {
    flex: 1,
    marginRight: space.md,
  },
  resultName: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: color.textPrimary,
  },
  resultBrand: {
    fontSize: fontSize.xs,
    color: color.textTertiary,
    marginTop: 2,
  },
  resultRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  resultKcal: {
    fontSize: fontSize.sm,
    color: color.textSecondary,
    fontWeight: fontWeight.medium,
  },
  selectedContainer: {
    backgroundColor: color.surface,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 0.5,
    borderColor: color.border,
    gap: space.md,
  },
  selectedHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  selectedTitle: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    color: color.textTertiary,
    textTransform: "uppercase",
  },
  changeBtn: {
    padding: space.xs,
  },
  changeBtnText: {
    fontSize: fontSize.xs,
    color: color.teal400,
    fontWeight: fontWeight.medium,
  },
  selectedFoodCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: color.teal50,
    padding: space.md,
    borderRadius: radius.sm,
    gap: space.sm,
  },
  selectedFoodDetails: {
    flex: 1,
  },
  selectedFoodName: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: color.textPrimary,
  },
  selectedFoodKcal: {
    fontSize: fontSize.xs,
    color: color.teal400,
    marginTop: 2,
  },
  portionInputContainer: {
    gap: space.xs,
  },
  inputLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: color.textSecondary,
  },
  portionWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    height: 48,
  },
  portionInput: {
    flex: 1,
    fontSize: fontSize.md,
    color: color.textPrimary,
    fontWeight: fontWeight.medium,
  },
  portionUnit: {
    fontSize: fontSize.sm,
    color: color.textSecondary,
    fontWeight: fontWeight.medium,
  },
  manualSection: {
    gap: space.md,
  },
  inputGroup: {
    gap: space.xs,
  },
  manualInput: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    height: 48,
    fontSize: fontSize.md,
    color: color.textPrimary,
  },
  calculationBox: {
    backgroundColor: color.teal50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.teal400,
    padding: space.md,
    alignItems: "center",
    marginTop: space.sm,
  },
  calcLabel: {
    fontSize: fontSize.xs,
    color: color.textSecondary,
    fontWeight: fontWeight.medium,
  },
  calcValue: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: color.teal400,
    marginTop: 2,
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
  saveBtnDisabled: {
    backgroundColor: color.borderStrong,
  },
  saveBtnText: {
    color: "#fff",
    fontSize: fontSize.md,
    fontWeight: fontWeight.bold,
  },
});
