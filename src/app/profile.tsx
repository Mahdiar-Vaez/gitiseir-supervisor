import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
} from 'react-native';
import {
  ShieldCheck,
  Phone,
  CreditCard,
  LogOut,
  Camera,
  Lock,
  RefreshCw,
} from 'lucide-react-native';

import { useAppTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useSarshoofer } from '@/context/SarshooferContext';
import { Typography, Spacing, BorderRadius } from '@/constants/theme';
import { AppHeader } from '@/components/ui/AppHeader';
import { MockAvatar } from '@/components/ui/MockAvatar';
import { SupervisorTodaySummaryCard } from '@/components/ui/SupervisorTodaySummaryCard';
import { ImageSourcePickerModal } from '@/components/ui/profile/ImageSourcePickerModal';
import {
  getSupervisorProfileApi,
  updateSupervisorFacePhotoApi,
} from '@/services/api/supervisor';
import { uploadSupervisorProfileMediaApi } from '@/services/api/media';
import type {
  PickedImageAsset,
  SupervisorMobileProfileResult,
} from '@/services/api/types';
import { toPersianDigits } from '@/utils/persian-digits';
import { resolveMediaUrl, validateUploadImageFile } from '@/utils/media-url';

export default function SarshooferProfileScreen() {
  const { colors, isDark } = useAppTheme();
  const { token, user, isAdmin, updateUserFacePhoto, logout } = useAuth();
  const { showSuccess, showError } = useToast();
  const { todayExecutionSummary, refreshTodaySummary, refreshing } = useSarshoofer();

  const [profile, setProfile] = useState<SupervisorMobileProfileResult | null>(null);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);

  const [pickerVisible, setPickerVisible] = useState<boolean>(false);
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);
  const [photoProgress, setPhotoProgress] = useState<number>(0);

  const [showLogoutModal, setShowLogoutModal] = useState<boolean>(false);
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);

  const loadSupervisorProfile = useCallback(
    async (silent = false) => {
      if (!token) return;
      if (!silent) {
        setProfileLoading(true);
      }
      try {
        const res = await getSupervisorProfileApi(token);
        if (res?.success && res?.result) {
          setProfile(res.result);
          if (res.result.facePhotoPath !== undefined) {
            await updateUserFacePhoto(res.result.facePhotoPath ?? null);
          }
        }
      } catch (err: any) {
        if (err?.statusCode === 403) {
          showError(
            'عدم دسترسی سرشوفر',
            'حساب کاربری شما به عنوان سرشوفر ثبت نشده است. لطفاً از اپلیکیشن راننده وارد شوید.'
          );
          await logout();
          return;
        }
        if (!silent) {
          showError(
            'خطا در دریافت اطلاعات',
            err?.message || 'دریافت اطلاعات پروفایل سرشوفر با خطا مواجه شد.'
          );
        }
      } finally {
        if (!silent) {
          setProfileLoading(false);
        }
      }
    },
    [token, updateUserFacePhoto, logout, showError]
  );

  useEffect(() => {
    let active = true;
    if (!token) return;

    (async () => {
      try {
        const res = await getSupervisorProfileApi(token);
        if (!active) return;
        if (res?.success && res?.result) {
          setProfile(res.result);
          if (res.result.facePhotoPath !== undefined) {
            await updateUserFacePhoto(res.result.facePhotoPath ?? null);
          }
        }
      } catch (err: any) {
        if (!active) return;
        if (err?.statusCode === 403) {
          showError(
            'عدم دسترسی سرشوفر',
            'حساب کاربری شما به عنوان سرشوفر ثبت نشده است. لطفاً از اپلیکیشن راننده وارد شوید.'
          );
          await logout();
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [token, updateUserFacePhoto, logout, showError]);

  const handlePhotoPicked = async (asset: PickedImageAsset) => {
    if (!token) return;

    const validation = validateUploadImageFile(asset);
    if (!validation.valid) {
      showError(
        'تصویر نامعتبر',
        validation.errorMessage || 'تصویر انتخاب‌شده معتبر نیست.'
      );
      return;
    }

    setUploadingPhoto(true);
    setPhotoProgress(0);
    try {
      // Step 1: Upload image binary to Media service
      const uploadedPath = await uploadSupervisorProfileMediaApi(asset, token, {
        isAdmin,
        onProgress: (p) => setPhotoProgress(p),
      });

      // Step 2: Persist exclusively to Supervisor profile (Strictly Pessimistic)
      await updateSupervisorFacePhotoApi(uploadedPath, token);

      // Update local state only after backend confirms 200 OK
      setProfile((prev) =>
        prev
          ? { ...prev, facePhotoPath: uploadedPath }
          : {
              name: user?.name || '',
              family: user?.family || '',
              phoneNumber: user?.phoneNumber || '',
              facePhotoPath: uploadedPath,
            }
      );
      await updateUserFacePhoto(uploadedPath);
      showSuccess('تصویر پروفایل ذخیره شد', 'عکس جدید سرشوفر با موفقیت ثبت شد.');
    } catch (err: any) {
      showError(
        'خطا در ثبت تصویر پروفایل',
        err?.message || 'بارگذاری تصویر با خطا مواجه شد. لطفاً دوباره تلاش کنید.'
      );
    } finally {
      setUploadingPhoto(false);
      setPhotoProgress(0);
    }
  };

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      setShowLogoutModal(false);
    } finally {
      setIsLoggingOut(false);
    }
  };

  const resolvedFirstName = profile?.name || user?.name || '';
  const resolvedLastName = profile?.family || user?.family || '';
  const displayName =
    `${resolvedFirstName} ${resolvedLastName}`.trim() || 'سرشوفر گیتی‌سیر';
  const personnelCode = user?.id
    ? toPersianDigits(String(user.id))
    : 'ثبت نشده';
  const nationalCode = user?.nationalCode
    ? toPersianDigits(user.nationalCode)
    : 'ثبت نشده';
  const phoneRaw = profile?.phoneNumber || user?.phoneNumber || '';
  const phone = phoneRaw ? toPersianDigits(phoneRaw) : 'ثبت نشده';

  const facePhotoUrl = resolveMediaUrl(
    profile?.facePhotoPath ?? user?.facePhotoPath ?? null
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <AppHeader avatarUrl={facePhotoUrl} supervisorName={displayName} />

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 28 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Read-Only Supervisor Command ID Card with Profile Photo Upload */}
        <View
          style={[
            styles.idCard,
            {
              backgroundColor: isDark ? '#0D1F28' : '#FFFFFF',
              borderColor: colors.command,
              shadowColor: colors.shadow,
            },
          ]}
        >
          <View style={styles.idCardHeader}>
            <View style={styles.idBrandGroup}>
              <ShieldCheck size={20} color={colors.gold} />
              <Text
                style={[
                  styles.idBrandTitle,
                  { color: colors.gold, fontFamily: Typography.fontFamily.bold },
                ]}
              >
                کارت شناسایی سرشوفر گیتی‌سیر
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => void loadSupervisorProfile(false)}
              disabled={profileLoading || uploadingPhoto}
              activeOpacity={0.75}
              accessibilityLabel="به‌روزرسانی اطلاعات پروفایل"
              style={[
                styles.refreshBtn,
                {
                  backgroundColor: isDark ? '#132B38' : '#F1F5F9',
                  borderColor: colors.border,
                },
              ]}
            >
              {profileLoading ? (
                <ActivityIndicator size="small" color={colors.command} />
              ) : (
                <RefreshCw size={14} color={colors.textSecondary} />
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.idMainBody}>
            <TouchableOpacity
              onPress={() => {
                if (!uploadingPhoto) setPickerVisible(true);
              }}
              disabled={uploadingPhoto}
              activeOpacity={0.85}
              accessibilityLabel="تغییر تصویر پروفایل سرشوفر"
              style={styles.avatarTouchWrap}
            >
              <MockAvatar
                imageUrl={facePhotoUrl}
                size={68}
                accentColor={colors.gold}
                backgroundColor={colors.commandBg}
                borderRadius={BorderRadius.lg}
              />
              {uploadingPhoto ? (
                <View style={styles.avatarUploadingOverlay}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                </View>
              ) : (
                <View
                  style={[
                    styles.cameraBadge,
                    {
                      backgroundColor: colors.gold,
                      borderColor: isDark ? '#0D1F28' : '#FFFFFF',
                    },
                  ]}
                >
                  <Camera size={12} color="#071318" />
                </View>
              )}
            </TouchableOpacity>

            <View style={styles.idPersonDetails}>
              <Text
                style={[
                  styles.idName,
                  { color: colors.text, fontFamily: Typography.fontFamily.bold },
                ]}
              >
                {displayName}
              </Text>
              <Text
                style={[
                  styles.idPersonnelCode,
                  { color: colors.textSecondary, fontFamily: Typography.fontFamily.regular },
                ]}
              >
                کد سازمانی سرشوفر: {personnelCode}
              </Text>

              <View
                style={[
                  styles.readOnlyPill,
                  {
                    backgroundColor: isDark ? '#132B38' : '#F1F5F9',
                    borderColor: colors.border,
                  },
                ]}
              >
                <Lock size={11} color={colors.textMuted} />
                <Text
                  style={[
                    styles.readOnlyText,
                    { color: colors.textMuted, fontFamily: Typography.fontFamily.medium },
                  ]}
                >
                  اطلاعات هویتی فقط خواندنی است
                </Text>
              </View>
            </View>
          </View>

          {/* Upload Progress Bar */}
          {uploadingPhoto ? (
            <View style={styles.uploadProgressBox}>
              <View style={styles.uploadProgressHeader}>
                <Text
                  style={[
                    styles.uploadProgressLabel,
                    { color: colors.textSecondary, fontFamily: Typography.fontFamily.medium },
                  ]}
                >
                  در حال بارگذاری و ذخیره تصویر پروفایل...
                </Text>
                <Text
                  style={[
                    styles.uploadProgressPercent,
                    { color: colors.command, fontFamily: Typography.fontFamily.bold },
                  ]}
                >
                  {toPersianDigits(photoProgress)}٪
                </Text>
              </View>
              <View
                style={[
                  styles.progressTrack,
                  { backgroundColor: isDark ? '#162F3D' : '#E2E8F0' },
                ]}
              >
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.max(8, photoProgress)}%`,
                      backgroundColor: colors.command,
                    },
                  ]}
                />
              </View>
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => setPickerVisible(true)}
              activeOpacity={0.8}
              style={[
                styles.changePhotoBtn,
                {
                  backgroundColor: colors.commandBg,
                  borderColor: colors.commandBorder,
                },
              ]}
            >
              <Camera size={15} color={colors.command} />
              <Text
                style={[
                  styles.changePhotoBtnText,
                  { color: colors.command, fontFamily: Typography.fontFamily.bold },
                ]}
              >
                {facePhotoUrl ? 'تغییر تصویر پروفایل سرشوفر' : 'افزودن تصویر پروفایل سرشوفر'}
              </Text>
            </TouchableOpacity>
          )}

          <View
            style={[
              styles.idFooterGrid,
              {
                backgroundColor: isDark ? '#071318' : '#F4F7F6',
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.idFooterItem}>
              <Phone size={13} color={colors.gold} />
              <Text
                style={[
                  styles.idFooterLabel,
                  { color: colors.textMuted, fontFamily: Typography.fontFamily.regular },
                ]}
              >
                همراه:
              </Text>
              <Text
                style={[
                  styles.idFooterVal,
                  { color: colors.text, fontFamily: Typography.fontFamily.bold },
                ]}
              >
                {phone}
              </Text>
            </View>

            <View style={styles.idFooterItem}>
              <CreditCard size={13} color={colors.gold} />
              <Text
                style={[
                  styles.idFooterLabel,
                  { color: colors.textMuted, fontFamily: Typography.fontFamily.regular },
                ]}
              >
                کد ملی:
              </Text>
              <Text
                style={[
                  styles.idFooterVal,
                  { color: colors.text, fontFamily: Typography.fontFamily.bold },
                ]}
              >
                {nationalCode}
              </Text>
            </View>
          </View>
        </View>

        {/* 2. Supervision Metrics Today - Live /today-execution-summary */}
        <SupervisorTodaySummaryCard
          summary={todayExecutionSummary}
          loading={refreshing}
          onRefresh={refreshTodaySummary}
        />

        {/* 3. Logout Button */}
        <TouchableOpacity
          style={[
            styles.logoutBtn,
            {
              backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : '#FEE2E2',
              borderColor: 'rgba(239, 68, 68, 0.35)',
            },
          ]}
          onPress={() => setShowLogoutModal(true)}
          activeOpacity={0.8}
        >
          <LogOut size={18} color="#EF4444" style={{ marginLeft: 8 }} />
          <Text style={styles.logoutBtnText}>خروج از حساب کاربری سرشوفر</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Profile Image Source Picker Modal */}
      <ImageSourcePickerModal
        visible={pickerVisible}
        title="انتخاب تصویر پروفایل سرشوفر"
        subtitle="لطفاً تصویر واضح و تمام‌رخ با فرمت مجاز و حداکثر حجم ۵ مگابایت انتخاب کنید."
        aspect={[1, 1]}
        onClose={() => setPickerVisible(false)}
        onImagePicked={(asset) => void handlePhotoPicked(asset)}
        onError={(msg) => showError('خطا در انتخاب تصویر', msg)}
      />

      {/* Logout Confirmation Modal */}
      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isLoggingOut) setShowLogoutModal(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.borderGold,
              },
            ]}
          >
            <View
              style={[
                styles.modalIconRing,
                { backgroundColor: 'rgba(239, 68, 68, 0.12)' },
              ]}
            >
              <LogOut size={28} color="#EF4444" />
            </View>

            <Text
              style={[
                styles.modalTitle,
                { color: colors.text, fontFamily: Typography.fontFamily.bold },
              ]}
            >
              خروج از پنل سرشوفر
            </Text>

            <Text
              style={[
                styles.modalSubtitle,
                {
                  color: colors.textSecondary,
                  fontFamily: Typography.fontFamily.regular,
                },
              ]}
            >
              آیا از خروج از حساب کاربری سرشوفر اطمینان دارید؟ برای ورود مجدد نیاز به دریافت کد تایید پیامکی خواهید داشت.
            </Text>

            <View style={styles.modalActionsRow}>
              <TouchableOpacity
                style={[
                  styles.modalCancelBtn,
                  {
                    backgroundColor: isDark ? '#132B38' : '#F1F5F9',
                    borderColor: colors.border,
                  },
                ]}
                onPress={() => setShowLogoutModal(false)}
                disabled={isLoggingOut}
              >
                <Text
                  style={[
                    styles.modalCancelText,
                    { color: colors.text, fontFamily: Typography.fontFamily.medium },
                  ]}
                >
                  انصراف
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modalConfirmBtn,
                  {
                    backgroundColor: '#EF4444',
                    opacity: isLoggingOut ? 0.7 : 1,
                  },
                ]}
                onPress={handleConfirmLogout}
                disabled={isLoggingOut}
              >
                {isLoggingOut ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text
                    style={[
                      styles.modalConfirmText,
                      { fontFamily: Typography.fontFamily.bold },
                    ]}
                  >
                    تایید و خروج
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  idCard: {
    borderRadius: BorderRadius.xl,
    borderWidth: 1.5,
    padding: Spacing.md,
    gap: 14,
  },
  idCardHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  idBrandGroup: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
  },
  idBrandTitle: {
    fontSize: 13.5,
  },
  refreshBtn: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  idMainBody: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 14,
  },
  avatarTouchWrap: {
    position: 'relative',
    width: 68,
    height: 68,
  },
  avatarUploadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: BorderRadius.lg,
    backgroundColor: 'rgba(7, 19, 24, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: -4,
    left: -4,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  idPersonDetails: {
    alignItems: 'flex-end',
    flex: 1,
    gap: 5,
  },
  idName: {
    fontSize: 16.5,
  },
  idPersonnelCode: {
    fontSize: 11.5,
  },
  readOnlyPill: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    marginTop: 2,
  },
  readOnlyText: {
    fontSize: 10.5,
  },
  uploadProgressBox: {
    gap: 6,
  },
  uploadProgressHeader: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  uploadProgressLabel: {
    fontSize: 11.5,
  },
  uploadProgressPercent: {
    fontSize: 12,
  },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  changePhotoBtn: {
    height: 40,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flexDirection: 'row-reverse',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  changePhotoBtnText: {
    fontSize: 12.5,
  },
  idFooterGrid: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  idFooterItem: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 5,
  },
  idFooterLabel: {
    fontSize: 11.5,
  },
  idFooterVal: {
    fontSize: 12.5,
  },
  logoutBtn: {
    height: 48,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flexDirection: 'row-reverse',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  logoutBtnText: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 14,
    color: '#EF4444',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
  },
  modalIconRing: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    textAlign: 'center',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 22,
  },
  modalActionsRow: {
    flexDirection: 'row-reverse',
    gap: 12,
    width: '100%',
  },
  modalCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 14,
  },
  modalConfirmBtn: {
    flex: 1,
    height: 44,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalConfirmText: {
    fontSize: 14,
    color: '#FFFFFF',
  },
});
