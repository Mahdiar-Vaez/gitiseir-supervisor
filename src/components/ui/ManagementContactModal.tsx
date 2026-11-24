import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { triggerNotificationHaptic } from '@/utils/haptics';
import { useAppTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Typography, Spacing, BorderRadius } from '@/constants/theme';
import { toPersianDigits } from '@/utils/persian-digits';
import { submitContactMessageApi } from '@/services/api/contact';
import { validateAndBuildContactPayload } from '@/utils/contact-form';
import {
  Send,
  X,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  AlertTriangle,
  Lock,
} from 'lucide-react-native';

interface ManagementContactModalProps {
  visible: boolean;
  onClose: () => void;
}

type SubjectType = 'suggestion' | 'issue' | 'private';

interface SubjectOption {
  id: SubjectType;
  label: string;
  icon: React.ComponentType<{ size: number; color: string; style?: any }>;
}

const SUBJECT_OPTIONS: SubjectOption[] = [
  { id: 'suggestion', label: 'پیشنهاد بهبود', icon: Sparkles },
  { id: 'issue', label: 'گزارش مشکل', icon: AlertTriangle },
  { id: 'private', label: 'پیام خصوصی', icon: Lock },
];

export function ManagementContactModal({
  visible,
  onClose,
}: ManagementContactModalProps) {
  const { colors, isDark } = useAppTheme();
  const { token, user } = useAuth();
  const { showSuccess, showError } = useToast();

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [familyDraft, setFamilyDraft] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState<string | null>(null);
  const [email, setEmail] = useState<string>('');
  const [subject, setSubject] = useState<SubjectType>('suggestion');
  const [message, setMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);

  const name = nameDraft ?? (user?.name ?? '');
  const family = familyDraft ?? (user?.family ?? '');
  const phoneNumber = phoneDraft ?? (user?.phoneNumber ?? '');

  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
    };
  }, []);

  const resetForm = () => {
    setNameDraft(null);
    setFamilyDraft(null);
    setPhoneDraft(null);
    setEmail('');
    setSubject('suggestion');
    setMessage('');
    setErrorMessage(null);
    setIsSubmitted(false);
    setIsSubmitting(false);
  };

  const handleClose = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    if (isSubmitting) return;
    resetForm();
    onClose();
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;

    const selectedSubject = SUBJECT_OPTIONS.find((item) => item.id === subject);
    const validation = validateAndBuildContactPayload({
      name,
      family,
      content: message,
      phoneNumber,
      email,
      subjectLabel: selectedSubject?.label,
    });

    if (!validation.valid || !validation.payload) {
      const msg = validation.errorMessage || 'لطفاً اطلاعات فرم را کامل وارد کنید.';
      setErrorMessage(msg);
      showError('اطلاعات ناقص', msg);
      triggerNotificationHaptic('warning');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await submitContactMessageApi(validation.payload, token);
      setIsSubmitted(true);
      showSuccess('ارسال پیام', 'پیام شما برای مدیر سایت با موفقیت ثبت شد.');
      triggerNotificationHaptic('success');
      closeTimeoutRef.current = setTimeout(() => {
        resetForm();
        onClose();
      }, 1600);
    } catch (err: any) {
      const msg =
        err?.message || 'خطا در ارسال پیام به سرور. لطفاً دوباره تلاش کنید.';
      setErrorMessage(msg);
      showError('خطا در ارسال پیام', err);
      triggerNotificationHaptic('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!visible) return null;

  const inputBg = isDark ? '#0B0F19' : '#F8FAFC';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <Pressable style={styles.backdrop} onPress={handleClose} />

        <View
          style={[
            styles.container,
            {
              backgroundColor: isDark ? '#111827' : '#FFFFFF',
              borderColor: colors.gold,
            },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              onPress={handleClose}
              disabled={isSubmitting}
              style={[
                styles.closeBtn,
                { backgroundColor: isDark ? '#1F2937' : '#F3F4F6' },
              ]}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            <View style={styles.titleRow}>
              <Text
                style={[
                  styles.title,
                  { color: colors.gold, fontFamily: Typography.fontFamily.bold },
                ]}
              >
                ارتباط با مدیر سایت
              </Text>
              <ShieldCheck size={18} color={colors.gold} style={{ marginLeft: 6 }} />
            </View>
          </View>

          {isSubmitted ? (
            <View style={styles.successBox}>
              <CheckCircle2
                size={46}
                color={colors.success}
                style={{ marginBottom: 10 }}
              />
              <Text
                style={[
                  styles.successTitle,
                  { color: colors.text, fontFamily: Typography.fontFamily.bold },
                ]}
              >
                پیام شما با موفقیت ثبت شد
              </Text>
              <Text
                style={[
                  styles.successSub,
                  {
                    color: colors.textSecondary,
                    fontFamily: Typography.fontFamily.regular,
                  },
                ]}
              >
                پیام شما در سامانه برای مدیر سایت ارسال گردید.
              </Text>
            </View>
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text
                style={[
                  styles.subtitle,
                  {
                    color: colors.textSecondary,
                    fontFamily: Typography.fontFamily.regular,
                  },
                ]}
              >
                پیام، پیشنهاد یا گزارش خود را برای مدیر سایت ارسال کنید.
              </Text>

              {/* First & Last Name */}
              <View style={styles.rowFields}>
                <View style={styles.halfField}>
                  <Text
                    style={[
                      styles.fieldLabel,
                      {
                        color: colors.textSecondary,
                        fontFamily: Typography.fontFamily.medium,
                      },
                    ]}
                  >
                    نام خانوادگی
                  </Text>
                  <TextInput
                    value={family}
                    onChangeText={(txt) => {
                      setErrorMessage(null);
                      setFamilyDraft(txt);
                    }}
                    placeholder="نام خانوادگی"
                    placeholderTextColor={colors.textMuted}
                    editable={!isSubmitting}
                    textAlign="right"
                    style={[
                      styles.smallInput,
                      {
                        backgroundColor: inputBg,
                        borderColor: colors.border,
                        color: colors.text,
                        fontFamily: Typography.fontFamily.regular,
                      },
                    ]}
                  />
                </View>

                <View style={styles.halfField}>
                  <Text
                    style={[
                      styles.fieldLabel,
                      {
                        color: colors.textSecondary,
                        fontFamily: Typography.fontFamily.medium,
                      },
                    ]}
                  >
                    نام
                  </Text>
                  <TextInput
                    value={name}
                    onChangeText={(txt) => {
                      setErrorMessage(null);
                      setNameDraft(txt);
                    }}
                    placeholder="نام"
                    placeholderTextColor={colors.textMuted}
                    editable={!isSubmitting}
                    textAlign="right"
                    style={[
                      styles.smallInput,
                      {
                        backgroundColor: inputBg,
                        borderColor: colors.border,
                        color: colors.text,
                        fontFamily: Typography.fontFamily.regular,
                      },
                    ]}
                  />
                </View>
              </View>

              {/* Phone & Optional Email */}
              <View style={styles.rowFields}>
                <View style={styles.halfField}>
                  <Text
                    style={[
                      styles.fieldLabel,
                      {
                        color: colors.textSecondary,
                        fontFamily: Typography.fontFamily.medium,
                      },
                    ]}
                  >
                    ایمیل (اختیاری)
                  </Text>
                  <TextInput
                    value={email}
                    onChangeText={(txt) => {
                      setErrorMessage(null);
                      setEmail(txt);
                    }}
                    placeholder="اختیاری"
                    placeholderTextColor={colors.textMuted}
                    editable={!isSubmitting}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    textAlign="left"
                    style={[
                      styles.smallInput,
                      {
                        backgroundColor: inputBg,
                        borderColor: colors.border,
                        color: colors.text,
                        fontFamily: Typography.fontFamily.regular,
                      },
                    ]}
                  />
                </View>

                <View style={styles.halfField}>
                  <Text
                    style={[
                      styles.fieldLabel,
                      {
                        color: colors.textSecondary,
                        fontFamily: Typography.fontFamily.medium,
                      },
                    ]}
                  >
                    شماره تماس
                  </Text>
                  <TextInput
                    value={phoneNumber}
                    onChangeText={(txt) => {
                      setErrorMessage(null);
                      setPhoneDraft(txt);
                    }}
                    placeholder="۰۹۱۲..."
                    placeholderTextColor={colors.textMuted}
                    editable={!isSubmitting}
                    keyboardType="phone-pad"
                    textAlign="right"
                    style={[
                      styles.smallInput,
                      {
                        backgroundColor: inputBg,
                        borderColor: colors.border,
                        color: colors.text,
                        fontFamily: Typography.fontFamily.regular,
                      },
                    ]}
                  />
                </View>
              </View>

              {/* Subject Chips */}
              <View style={styles.chipsRow}>
                {SUBJECT_OPTIONS.map((item) => {
                  const isSelected = subject === item.id;
                  const Icon = item.icon;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      onPress={() => setSubject(item.id)}
                      disabled={isSubmitting}
                      activeOpacity={0.7}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: isSelected
                            ? isDark
                              ? 'rgba(212, 175, 55, 0.16)'
                              : '#F5EEDB'
                            : isDark
                            ? '#1E293B'
                            : '#F1F5F9',
                          borderColor: isSelected ? colors.gold : colors.border,
                        },
                      ]}
                    >
                      <Icon
                        size={13}
                        color={isSelected ? colors.gold : colors.textSecondary}
                        style={{ marginLeft: 5 }}
                      />
                      <Text
                        style={[
                          styles.chipText,
                          {
                            color: isSelected ? colors.gold : colors.textSecondary,
                            fontFamily: isSelected
                              ? Typography.fontFamily.bold
                              : Typography.fontFamily.medium,
                          },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Text Area */}
              <View
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: inputBg,
                    borderColor: colors.border,
                  },
                ]}
              >
                <TextInput
                  value={message}
                  onChangeText={(txt) => {
                    setErrorMessage(null);
                    setMessage(txt);
                  }}
                  placeholder="متن پیام خود را اینجا بنویسید..."
                  placeholderTextColor={colors.textMuted}
                  editable={!isSubmitting}
                  multiline
                  maxLength={400}
                  textAlign="right"
                  textAlignVertical="top"
                  style={[
                    styles.textInput,
                    {
                      color: colors.text,
                      fontFamily: Typography.fontFamily.regular,
                    },
                  ]}
                />
                <Text style={[styles.charCounter, { color: colors.textMuted }]}>
                  {toPersianDigits(`${message.length} / ۴۰۰`)}
                </Text>
              </View>

              {errorMessage ? (
                <View style={styles.errorBanner}>
                  <Text
                    style={[
                      styles.errorText,
                      {
                        color: colors.danger,
                        fontFamily: Typography.fontFamily.medium,
                      },
                    ]}
                  >
                    {errorMessage}
                  </Text>
                </View>
              ) : null}

              {/* Action Buttons */}
              <View style={styles.footerRow}>
                <TouchableOpacity
                  style={[
                    styles.submitBtn,
                    {
                      backgroundColor: colors.gold,
                      opacity: !message.trim() || isSubmitting ? 0.6 : 1,
                    },
                  ]}
                  onPress={handleSubmit}
                  disabled={!message.trim() || isSubmitting}
                  activeOpacity={0.85}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color="#0B0F19" />
                  ) : (
                    <>
                      <Send size={15} color="#0B0F19" style={{ marginLeft: 6 }} />
                      <Text
                        style={[
                          styles.submitBtnText,
                          {
                            color: colors.goldButtonText,
                            fontFamily: Typography.fontFamily.bold,
                          },
                        ]}
                      >
                        ارسال پیام
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.cancelBtn,
                    {
                      backgroundColor: isDark ? '#1F2937' : '#F3F4F6',
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={handleClose}
                  disabled={isSubmitting}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.cancelBtnText,
                      {
                        color: colors.text,
                        fontFamily: Typography.fontFamily.bold,
                      },
                    ]}
                  >
                    انصراف
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  container: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '88%',
    borderRadius: BorderRadius.lg,
    borderWidth: 1.5,
    padding: Spacing.md,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs + 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
  },
  title: {
    fontSize: 15,
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'right',
    marginBottom: Spacing.sm + 2,
  },
  rowFields: {
    flexDirection: 'row-reverse',
    gap: 8,
    marginBottom: Spacing.sm,
  },
  halfField: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 11,
    textAlign: 'right',
    marginBottom: 4,
  },
  smallInput: {
    height: 38,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 12.5,
  },
  chipsRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm + 2,
    gap: 6,
  },
  chip: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 11,
  },
  inputBox: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.sm,
    height: 110,
    justifyContent: 'space-between',
    marginBottom: Spacing.sm + 2,
  },
  textInput: {
    flex: 1,
    fontSize: 13,
    padding: 0,
    lineHeight: 20,
  },
  charCounter: {
    fontSize: 10.5,
    alignSelf: 'flex-start',
  },
  errorBanner: {
    marginBottom: Spacing.sm,
    paddingHorizontal: 6,
  },
  errorText: {
    fontSize: 11.5,
    textAlign: 'right',
  },
  footerRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  submitBtn: {
    flex: 1.6,
    height: 42,
    borderRadius: BorderRadius.md,
    flexDirection: 'row-reverse',
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitBtnText: {
    fontSize: 13.5,
  },
  cancelBtn: {
    flex: 1,
    height: 42,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 13.5,
  },
  successBox: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
  },
  successTitle: {
    fontSize: 15,
    marginBottom: 6,
  },
  successSub: {
    fontSize: 12,
    textAlign: 'center',
  },
});
