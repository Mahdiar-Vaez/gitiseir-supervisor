import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { UserRound } from 'lucide-react-native';

interface MockAvatarProps {
  imageUrl?: string | null;
  size?: number;
  accentColor: string;
  backgroundColor: string;
  borderRadius?: number;
}

/**
 * Clean mock avatar badge ready for future backend profile photo integration.
 * Displays an actual portrait image when `imageUrl` is provided, otherwise shows
 * a styled vector user portrait instead of raw initial letters.
 */
export function MockAvatar({
  imageUrl,
  size = 38,
  accentColor,
  backgroundColor,
  borderRadius = 12,
}: MockAvatarProps) {
  const iconSize = Math.round(size * 0.56);

  return (
    <View
      style={[
        styles.wrapper,
        {
          width: size,
          height: size,
          borderRadius,
          backgroundColor,
          borderColor: accentColor,
        },
      ]}
    >
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          style={{
            width: size - 3,
            height: size - 3,
            borderRadius: Math.max(0, borderRadius - 1),
          }}
          resizeMode="cover"
        />
      ) : (
        <View
          style={[
            styles.innerCircle,
            {
              width: Math.round(size * 0.78),
              height: Math.round(size * 0.78),
              borderRadius: Math.round((size * 0.78) / 2),
              backgroundColor: `${accentColor}22`,
            },
          ]}
        >
          <UserRound size={iconSize} color={accentColor} strokeWidth={2.1} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  innerCircle: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});
