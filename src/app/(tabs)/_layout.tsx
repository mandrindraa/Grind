import { Feather } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";
import { color, fontSize } from "../../constants/tokens";

type FeatherIconName = React.ComponentProps<typeof Feather>["name"];

function TabIcon({
  name,
  focused,
}: {
  name: FeatherIconName;
  focused: boolean;
}) {
  return (
    <View style={styles.iconWrapper}>
      <Feather
        name={name}
        size={22}
        color={focused ? color.teal400 : color.textTertiary}
      />
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
        tabBarActiveTintColor: color.teal400,
        tabBarInactiveTintColor: color.textTertiary,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="home" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="diet"
        options={{
          title: "Diet",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="package" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="learn"
        options={{
          title: "Learn",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="book-open" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="user" focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: color.surface,
    borderTopWidth: 0.5,
    borderTopColor: color.border,
    height: 80,
    paddingBottom: 8,
    paddingTop: 4,
  },
  tabLabel: {
    fontSize: fontSize.xs,
  },
  iconWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
});
