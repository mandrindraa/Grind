# Grind — Screen Specifications

Each screen lists: purpose, route/file, data it reads, data it writes, every UI element, and behavior notes.

---

## 1. Home Screen

**File:** `screens/HomeScreen.jsx`
**Tab:** Home (active icon: `home`)
**Purpose:** Daily at-a-glance summary — calories + learning progress.

### Data read
- `diet:settings` → `dailyCalorieGoal`
- `diet:entries:TODAY` → sum calories for ring + meal list
- `diet:weight:TODAY` or most recent → current weight
- `learning:goals` → all goals
- `learning:topics` → count done vs total
- `learning:log:LAST_7_DAYS` → streak calculation

### UI elements

| Element | Details |
|---|---|
| Greeting | "Good morning / afternoon / evening" based on time |
| Date | "Friday, May 22" — current date |
| Calorie ring | SVG arc ring. Center shows `eaten / goal kcal`. Color: teal (normal), amber (>85%), red (>100%) |
| Metric grid | 4 mini-cards: Weight, Study streak, Topics done, Remaining kcal |
| Meals list | Today's meals. Each row: name, meal-type badge, kcal. Max 5 visible, "see all" link |
| Quick-add FAB | Floating `+` button (bottom right). Navigates to LogMealScreen |
| Bottom nav | Home active |

### Behavior
- Calorie ring animates on mount (stroke from 0 to current %)
- Streak count = consecutive days with at least 1 `DailyStudyLog` entry
- Tapping a meal row navigates to `MealDetailScreen` (future)
- FAB press → `LogMealScreen`

---

## 2. Log Meal Screen

**File:** `screens/LogMealScreen.jsx`
**Route:** Modal, pushed from FAB or Diet tab
**Purpose:** Search food, pick result, enter portion, save entry.

### Data read
- OpenFoodFacts API: `GET https://world.openfoodfacts.org/cgi/search.pl?search_terms={query}&json=1&fields=product_name,nutriments,brands&page_size=10`

### Data write
- Appends to `diet:entries:TODAY` in AsyncStorage

### UI elements

| Element | Details |
|---|---|
| Header | "Log a meal" + back/close button |
| Search input | Autofocus on mount. Placeholder: "Search food (e.g. rice, egg)". Debounced 400ms |
| Results list | Each item: product name, brand (if available), kcal/100g. "Select" button per row |
| Empty state | "No results — add manually" button |
| Selected food card | Shows after selection. Name + kcal/100g |
| Portion input | Number input, suffix "g". Default 100 |
| Calories display | Live: `Math.round((caloriesPer100g / 100) * portionGrams)` kcal. Teal highlight box |
| Meal type selector | Pill selector: Breakfast / Lunch / Dinner / Snack. Single select |
| Manual fallback | Toggle "Enter calories manually" → shows plain number input for calories |
| Save button | Primary teal button "Add to log". Disabled until food selected or manual kcal entered |

### Behavior
- API call triggered on input change (debounce 400ms)
- `source: 'api'` saved when from OpenFoodFacts, `source: 'manual'` for manual entry
- On save: navigate back + show brief success toast
- Error state if API fails: show manual entry fallback automatically

### API response mapping
```
product.product_name        → MealEntry.name
product.nutriments['energy-kcal_100g'] → MealEntry.caloriesPer100g
product.id (barcode)        → MealEntry.offId
```

---

## 3. Diet Screen

**File:** `screens/DietScreen.jsx`
**Tab:** Diet
**Purpose:** Full daily log view, weight tracking, history.

### Data read
- `diet:entries:TODAY` → today's meals
- `diet:weight:LAST_30_DAYS` → weight history for chart
- `diet:settings` → calorie goal

### Data write
- `diet:weight:TODAY` → log today's weight
- Delete entry from `diet:entries:TODAY`

### UI elements

| Element | Details |
|---|---|
| Header | "Diet" title + settings icon (navigate to DietSettingsScreen) |
| Today's calories | Large display number + "/ 2,600 kcal goal" |
| Breakdown row | 3 mini-cards: Breakfast kcal, Lunch kcal, Dinner+Snack kcal |
| Meals list | Grouped by meal type. Each row: name, portion (if available), kcal. Swipe-to-delete |
| Add meal button | Ghost button "+ Log a meal" → LogMealScreen |
| Weight section | "Today's weight" input + save button. If logged: shows current value |
| Weight chart | Simple line chart (last 14 days) using `react-native-svg`. Shows weight trend |
| Bottom nav | Diet active |

### Behavior
- Swipe left on meal row → red delete button
- Weight chart only shows if ≥3 entries exist, otherwise shows "Log your weight daily to see your trend"
- Calorie total color: teal (< goal), amber (> 85%), red (> 100%)

---

## 4. Learning Screen

**File:** `screens/LearningScreen.jsx`
**Tab:** Learn
**Purpose:** Manage goals, topics, track daily study, view streak.

### Data read
- `learning:goals` → all goals
- `learning:topics` → all topics (filter by goalId)
- `learning:log:LAST_7_DAYS` → weekly streak dots

### Data write
- `learning:goals` → add/edit/delete goal
- `learning:topics` → add/edit/delete/mark topic done
- `learning:log:TODAY` → update minutesStudied, topicsWorkedOn

### UI elements

| Element | Details |
|---|---|
| Header | "Learning" title + "+" icon to add goal |
| Streak row | 7 dots (Mon–Sun). Filled purple = studied that day, empty = missed |
| Streak count | "N-day streak" below dots |
| Goals list | Each goal: title, category badge, progress bar (done/total topics), "X / Y topics" |
| Tap goal | Expands inline topic list (accordion) |
| Topic list | Each row: circle checkbox, topic name. Done = strikethrough + green check |
| Add topic button | Ghost "+" inside expanded goal |
| Today's study log | At bottom: "Minutes studied today" number input + "+ topics worked on" multi-select |
| Empty state | "No goals yet — add your first one" with illustration placeholder |
| Bottom nav | Learn active |

### Behavior
- Tapping topic circle → marks done, triggers check animation, updates `completedAt`
- Long press topic → edit/delete options
- `DailyStudyLog` written when minutesStudied > 0 and saved
- Streak recalculated on every screen focus

---

## 5. Add / Edit Goal Screen

**File:** `screens/GoalFormScreen.jsx`
**Route:** Modal, pushed from Learning header "+"
**Purpose:** Create or edit a learning goal.

### Data write
- `learning:goals` → add or update goal object

### UI elements

| Element | Details |
|---|---|
| Header | "New goal" or "Edit goal" + cancel |
| Title input | Text input, placeholder "e.g. Master DSA" |
| Category selector | Pill selector: DSA / OS / Web / Algorithms / Other |
| Deadline input | Optional date picker. Placeholder "No deadline" |
| Save button | Primary teal. Disabled if title is empty |

---

## 6. Diet Settings Screen

**File:** `screens/DietSettingsScreen.jsx`
**Route:** Pushed from Diet screen header icon
**Purpose:** Set calorie goal, starting weight, target weight.

### Data read & write
- `diet:settings` — read on mount, write on save

### UI elements

| Element | Details |
|---|---|
| Header | "Diet settings" + back |
| Daily calorie goal | Number input, default 2600 |
| Starting weight | Number input, suffix "kg" |
| Target weight | Number input, suffix "kg" |
| Save button | Primary teal "Save settings" |
| Note | Small text: "Recommended goal for weight gain: 2,500–2,800 kcal/day" |

---

## 7. Profile Screen

**File:** `screens/ProfileScreen.jsx`
**Tab:** Profile
**Purpose:** App stats overview, reset options.

### Data read
- All AsyncStorage keys → aggregate stats

### UI elements

| Element | Details |
|---|---|
| Avatar circle | Initials placeholder (no auth — just decorative) |
| Stats grid | Total meals logged, total topics completed, longest streak, days tracked |
| App version | Small footer text |
| Reset diet data | Danger ghost button — confirmation alert before clearing |
| Reset learning data | Danger ghost button — confirmation alert before clearing |
| Bottom nav | Profile active |

---

## Screen Navigation Map

```
BottomTabNavigator
├── HomeScreen
├── DietScreen
│   ├── LogMealScreen (modal)
│   └── DietSettingsScreen (push)
├── LearningScreen
│   └── GoalFormScreen (modal)
└── ProfileScreen
```

Navigator: `@react-navigation/bottom-tabs` + `@react-navigation/native-stack` for modals.

---

## AsyncStorage Key Reference

| Key pattern | Type | Screen(s) |
|---|---|---|
| `diet:settings` | Object | DietSettings, Home, Diet |
| `diet:entries:YYYY-MM-DD` | Array of MealEntry | LogMeal, Diet, Home |
| `diet:weight:YYYY-MM-DD` | WeightEntry | Diet |
| `learning:goals` | Array of Goal | Learning, GoalForm |
| `learning:topics` | Array of Topic | Learning, GoalForm |
| `learning:log:YYYY-MM-DD` | DailyStudyLog | Learning, Home |
