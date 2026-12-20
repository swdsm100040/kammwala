import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../ThemeContext';

interface Props {
  title: string;
  detail: string;
  onVisibilityChange?: (open: boolean) => void;
}

/**
 * Interactive info badge that auto-adjusts horizontal alignment (left/right)
 * so tooltips never overflow outside the viewport on desktop or mobile.
 */
export function InfoTooltip({ title, detail, onVisibilityChange }: Props) {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const anchorRef = useRef<View | null>(null);
  const [open, setOpen] = useState(false);
  const [offsetLeft, setOffsetLeft] = useState<number>(-8);
  const [boxWidth, setBoxWidth] = useState<number>(230);

  function computePlacementAndOpen(nextOpen: boolean) {
    if (!nextOpen) {
      setOpen(false);
      onVisibilityChange?.(false);
      return;
    }

    const tooltipW = Math.min(230, Math.max(165, windowWidth - 24));
    setBoxWidth(tooltipW);

    if (anchorRef.current && typeof anchorRef.current.measureInWindow === 'function') {
      anchorRef.current.measureInWindow((x, _y, w) => {
        const iconW = w || 20;
        const onRightHalf = x + tooltipW > windowWidth - 16 || x > windowWidth * 0.55;
        const idealScreenLeft = onRightHalf ? x + iconW - tooltipW + 6 : x - 8;
        const clampedScreenLeft = Math.max(
          12,
          Math.min(idealScreenLeft, windowWidth - tooltipW - 12)
        );
        setOffsetLeft(Math.round(clampedScreenLeft - x));
        setOpen(true);
        onVisibilityChange?.(true);
      });
    } else {
      setOffsetLeft(-8);
      setOpen(true);
      onVisibilityChange?.(true);
    }
  }

  return (
    <View ref={anchorRef} style={styles.anchor}>
      <Pressable
        onHoverIn={() => computePlacementAndOpen(true)}
        onHoverOut={() => computePlacementAndOpen(false)}
        onPress={() => computePlacementAndOpen(!open)}
        style={styles.iconBtn}
        accessibilityLabel={`${title} info`}
      >
        <Ionicons
          name="information-circle-outline"
          size={15}
          color={open ? colors.orange : colors.navy}
        />
      </Pressable>

      {open && (
        <View
          style={[
            styles.tooltipBox,
            {
              width: boxWidth,
              left: offsetLeft,
              backgroundColor: colors.navyDark,
              borderColor: colors.orange,
            },
          ]}
        >
          <Text style={styles.tooltipTitle}>{title}</Text>
          <Text style={styles.tooltipDetail}>{detail}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: 'relative',
    zIndex: 40,
  },
  iconBtn: {
    padding: 2,
    borderRadius: 999,
  },
  tooltipBox: {
    position: 'absolute',
    top: 22,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    zIndex: 9999,
    elevation: 16,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  tooltipTitle: {
    color: '#FBBF24',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 3,
  },
  tooltipDetail: {
    color: '#F8FAFC',
    fontSize: 11,
    lineHeight: 15,
  },
});
