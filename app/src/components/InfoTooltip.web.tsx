import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../ThemeContext';

const { createPortal } = require('react-dom') as {
  createPortal: (children: React.ReactNode, container: Element) => React.ReactPortal;
};

interface Props {
  title: string;
  detail: string;
  onVisibilityChange?: (open: boolean) => void;
}

/**
 * Web InfoTooltip rendered inside a top-level document.body Portal with
 * position:fixed and auto left/right/up/down viewport clamping so it always
 * appears above Chart.js cards, KPIs, and sidebars without clipping or flicker.
 */
export function InfoTooltip({ title, detail, onVisibilityChange }: Props) {
  const { colors } = useTheme();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const anchorRef = useRef<View | null>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 16, width: 240 });

  function computePlacementAndOpen(nextOpen: boolean) {
    if (!nextOpen) {
      setOpen(false);
      onVisibilityChange?.(false);
      return;
    }

    const tooltipW = Math.min(248, Math.max(175, windowWidth - 24));
    const estHeight = 98;

    if (anchorRef.current && typeof anchorRef.current.measureInWindow === 'function') {
      anchorRef.current.measureInWindow((x, y, w, h) => {
        const iconW = w || 20;
        const iconH = h || 20;

        // Horizontal: flip left near right half, always stay inside [12, windowWidth - tooltipW - 12]
        const onRightHalf = x + tooltipW > windowWidth - 16 || x > windowWidth * 0.55;
        const idealLeft = onRightHalf ? x + iconW - tooltipW + 6 : x - 8;
        const clampedLeft = Math.max(12, Math.min(idealLeft, windowWidth - tooltipW - 12));

        // Vertical: open below icon if space allows, otherwise flip above
        const fitsBelow = y + iconH + estHeight + 12 < windowHeight;
        const top = fitsBelow ? y + iconH + 6 : Math.max(12, y - estHeight - 6);

        setCoords({ top: Math.round(top), left: Math.round(clampedLeft), width: tooltipW });
        setOpen(true);
        onVisibilityChange?.(true);
      });
    } else {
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

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: coords.width,
              padding: '10px 12px',
              borderRadius: 10,
              backgroundColor: colors.navyDark,
              border: `1.5px solid ${colors.orange}`,
              boxShadow: '0 10px 28px rgba(0, 0, 0, 0.35)',
              zIndex: 999999,
              pointerEvents: 'none',
              fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
            }}
          >
            <div
              style={{
                color: '#FBBF24',
                fontSize: 12,
                fontWeight: 800,
                marginBottom: 4,
              }}
            >
              {title}
            </div>
            <div
              style={{
                color: '#F8FAFC',
                fontSize: 11.5,
                lineHeight: '16px',
              }}
            >
              {detail}
            </div>
          </div>,
          document.body
        )}
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: 'relative',
  },
  iconBtn: {
    padding: 2,
    borderRadius: 999,
  },
});
