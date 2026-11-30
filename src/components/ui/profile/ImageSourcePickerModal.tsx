import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  TouchableOpacity,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Image as ImageIcon, X } from 'lucide-react-native';
import { useAppTheme } from '@/context/ThemeContext';
import { BorderRadius, Spacing, Typography } from '@/constants/theme';
import { PickedImageAsset } from '@/services/api/types';
import { triggerImpactHaptic } from '@/utils/haptics';

interface ImageSourcePickerModalProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  allowsEditing?: boolean;
  aspect?: [number, number];
  onClose: () => void;
  onImagePicked: (asset: PickedImageAsset) => void;
  onError?: (message: string) => void;
}

export function ImageSourcePickerModal({
  visible,
  title = 'تغییر تصویر پروفایل',
  subtitle = 'روش انتخاب یا ثبت تصویر را مشخص کنید',
  allowsEditing = true,
  aspect = [1, 1],
  onClose,
  onImagePicked,
  onError,
}: ImageSourcePickerModalProps) {
  const { colors, isDark } = useAppTheme();

  const mapPickerAsset = (asset: ImagePicker.ImagePickerAsset): PickedImageAsset => ({
    uri: asset.uri,
    fileName: asset.fileName ?? `supervisor-${Date.now()}.jpg`,
    mimeType: asset.mimeType ?? 'image/jpeg',
    fileSize: asset.fileSize ?? null,
    file: (asset as any).file,
  });

  const handlePickFromGallery = async () => {
    triggerImpactHaptic();
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          onError?.('دسترسی به گالری تصاویر داده نشد. لطفاً در تنظیمات گوشی دسترسی را فعال کنید.');
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing,
        ...(aspect ? { aspect } : {}),
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.[0]) {
        onClose();
        onImagePicked(mapPickerAsset(result.assets[0]));
      }
    } catch (err: any) {
      onError?.(err?.message || 'خطا در باز کردن گالری تصاویر.');
    }
  };

  const handleCaptureWithCamera = async () => {
    triggerImpactHaptic();
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          onError?.('دسترسی به دوربین داده نشد. لطفاً در تنظیمات گوشی دسترسی دوربین را فعال کنید.');
          return;
        }
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing,
        ...(aspect ? { aspect } : {}),
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.[0]) {
        onClose();
        onImagePicked(mapPickerAsset(result.assets[0]));
      }
    } catch (err: any) {
      onError?.(err?.message || 'خطا در باز کردن دوربین دستگاه.');
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: isDark ? '#0D1F28' : '#FFFFFF',
              borderColor: colors.command,
            },
          ]}
        >
          <View style={styles.header}>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={8}
              style={[
                styles.closeBtn,
                { backgroundColor: isDark ? '#132B38' : '#F3F4F6' },
              ]}
            >
              <X size={17} color={colors.textSecondary} />
            </TouchableOpacity>

            <View style={styles.titleBlock}>
              <Text
                style={[
                  styles.title,
                  { color: colors.text, fontFamily: Typography.fontFamily.bold },
                ]}
              >
                {title}
              </Text>
              <Text
                style={[
                  styles.subtitle,
                  { color: colors.textMuted, fontFamily: Typography.fontFamily.regular },
                ]}
              >
                {subtitle}
              </Text>
            </View>
          </View>

          <View style={styles.optionsRow}>
            <TouchableOpacity
              onPress={handleCaptureWithCamera}
              activeOpacity={0.82}
              style={[
                styles.optionCard,
                {
                  backgroundColor: isDark ? '#071318' : '#F8FAFC',
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={[styles.iconBox, { backgroundColor: colors.commandBg }]}>
                <Camera size={22} color={colors.command} />
              </View>
              <Text
                style={[
                  styles.optionTitle,
                  { color: colors.text, fontFamily: Typography.fontFamily.bold },
                ]}
              >
                گرفتن عکس
              </Text>
              <Text
                style={[
                  styles.optionSub,
                  { color: colors.textMuted, fontFamily: Typography.fontFamily.regular },
                ]}
              >
                ثبت مستقیم با دوربین
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handlePickFromGallery}
              activeOpacity={0.82}
              style={[
                styles.optionCard,
                {
                  backgroundColor: isDark ? '#071318' : '#F8FAFC',
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={[styles.iconBox, { backgroundColor: colors.commandBg }]}>
                <ImageIcon size={22} color={colors.command} />
              </View>
              <Text
                style={[
                  styles.optionTitle,
                  { color: colors.text, fontFamily: Typography.fontFamily.bold },
                ]}
              >
                انتخاب از گالری
              </Text>
              <Text
                style={[
                  styles.optionSub,
                  { color: colors.textMuted, fontFamily: Typography.fontFamily.regular },
                ]}
              >
                تصاویر موجود در گوشی
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.68)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    width: '100%',
    maxWidth: 380,
    borderRadius: BorderRadius.xl,
    borderWidth: 1.2,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 2,
  },
  title: {
    fontSize: 14.5,
    textAlign: 'right',
  },
  subtitle: {
    fontSize: 11.5,
    textAlign: 'right',
  },
  optionsRow: {
    flexDirection: 'row-reverse',
    gap: 10,
  },
  optionCard: {
    flex: 1,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 6,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  optionTitle: {
    fontSize: 13,
    textAlign: 'center',
  },
  optionSub: {
    fontSize: 10.5,
    textAlign: 'center',
  },
});
