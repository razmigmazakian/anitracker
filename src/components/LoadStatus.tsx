import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import PrimaryButton from "@/components/PrimaryButton";
import { colors, fontSize, radius, spacing } from "@/constants/theme";

type Props = {
  label: string;
  error: string | null;
  onRetry: () => void;
};

export default function LoadStatus({ label, error, onRetry }: Props) {
  return (
    <View style={styles.container} accessibilityLiveRegion="polite">
      {error ? (
        <>
          <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
          <PrimaryButton variant="secondary" icon="refresh" title="Retry" onPress={onRetry} />
        </>
      ) : (
        <>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.label}>{label}</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.medium,
    gap: spacing.medium,
    borderRadius: radius.medium,
    backgroundColor: colors.card,
  },
  label: { textAlign: "center", color: colors.textMuted, fontSize: fontSize.medium },
  error: { textAlign: "center", color: colors.danger, fontSize: fontSize.medium },
});
