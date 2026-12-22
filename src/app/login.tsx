import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";

import PrimaryButton from "@/components/PrimaryButton";
import TextField from "@/components/TextField";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import { loginSchema, registrationSchema } from "@/schemas/loginSchema";

type Field = "username" | "email" | "password";
type Errors = Partial<Record<Field | "credentials", string>>;

export default function LoginScreen() {
  const { login, register } = useAuth();
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [values, setValues] = useState({ email: "", password: "", username: "" });
  const [errors, setErrors] = useState<Errors>({});

  function change(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined, credentials: undefined }));
    setNotice("");
  }

  function switchMode() {
    setCreating(!creating);
    setValues({ ...values, password: "" });
    setErrors({});
    setNotice("");
  }

  async function submit() {
    if (busy) return;
    setNotice("");
    const result = (creating ? registrationSchema : loginSchema).safeParse(values);
    if (!result.success) {
      const fields: Errors = {};
      for (const issue of result.error.issues) {
        fields[issue.path[0] as Field] ??= issue.message;
      }
      setErrors(fields);
      return;
    }

    setBusy(true);
    setErrors({});
    try {
      if (creating) {
        const user = await register({ ...result.data, username: values.username.trim() });
        setValues({ username: "", email: user.email, password: "" });
        setCreating(false);
        setNotice("Account created. Log in to start tracking.");
      } else {
        await login(result.data);
      }
    } catch (error) {
      if (error instanceof ApiError) {
        const fields = error.details?.fieldErrors;
        setErrors({
          username: fields?.username?.[0],
          email: fields?.email?.[0],
          password: fields?.password?.[0],
          credentials: error.status === 409 ? "Email or username already taken." : error.message,
        });
      } else {
        setErrors({ credentials: "Please try again." });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.intro}>
          <Text accessibilityRole="header" style={styles.heading}>
            {creating ? "Create your account" : "Welcome back"}
          </Text>
          <Text style={styles.subtitle}>{creating ? "Choose a username to get started." : "Log in to continue tracking your anime."}</Text>
        </View>

        {notice ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text> : null}
        {creating && (
          <TextField
            label="Username"
            value={values.username}
            onChangeText={(value) => change("username", value)}
            editable={!busy}
            error={errors.username}
            autoComplete="username"
            maxLength={30}
          />
        )}

        <TextField
          label="Email"
          value={values.email}
          onChangeText={(value) => change("email", value)}
          editable={!busy}
          error={errors.email}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          placeholder="you@example.com"
        />

        <TextField
          key={creating ? "new" : "current"}
          label="Password"
          value={values.password}
          onChangeText={(value) => change("password", value)}
          editable={!busy}
          error={errors.password}
          helperText={creating ? "Use at least 6 characters." : undefined}
          secureTextEntry
          autoComplete={creating ? "new-password" : "current-password"}
          textContentType={creating ? "newPassword" : "password"}
          returnKeyType="go"
          onSubmitEditing={submit}
        />

        {errors.credentials ? (
          <View style={styles.errorBanner} accessibilityLiveRegion="polite">
            <Ionicons name="alert-circle" size={20} color={colors.danger} accessibilityElementsHidden />
            <Text style={styles.error}>{errors.credentials}</Text>
          </View>
        ) : null}

        <PrimaryButton title={creating ? "Create account" : "Log in"} onPress={submit} loading={busy} />
        <PrimaryButton
          title={creating ? "Back to login" : "Create account"}
          variant="secondary"
          onPress={switchMode}
          disabled={busy}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    padding: spacing.large,
    gap: spacing.medium,
  },
  intro: {
    gap: spacing.small,
    marginBottom: spacing.small,
  },
  heading: {
    color: colors.text,
    fontSize: fontSize.display,
    fontWeight: "800",
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: fontSize.medium,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.small,
    padding: spacing.medium - 4,
    borderRadius: radius.medium,
    backgroundColor: colors.dangerSoft,
  },
  error: {
    flex: 1,
    color: colors.danger,
    fontSize: fontSize.medium,
  },
  notice: {
    color: colors.primary,
    fontSize: fontSize.medium,
  },
});
