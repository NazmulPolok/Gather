import Svg, { Circle, Path } from 'react-native-svg';
import { View } from 'react-native';

import { fixedColors, reactionColors, type ReactionType } from '@/theme/tokens';

// Glyph paths ported from frontend/src/feed/ReactionIcon.tsx (24x24 viewBox, outline style).
const FACE_EYES = 'M9 9.5h.01M15 9.5h.01';

function Glyph({ type, color }: { type: ReactionType; color: string }) {
  const stroke = {
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    fill: 'none',
  } as const;
  switch (type) {
    case 'like':
      return (
        <Path
          {...stroke}
          d="M7 11v9H4v-9h3zm0 0 4-7a2 2 0 0 1 2 2v3h5a2 2 0 0 1 2 2.3l-1 6A2 2 0 0 1 17 19H7"
        />
      );
    case 'love':
      return (
        <Path {...stroke} d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
      );
    case 'care':
      return (
        <Path
          {...stroke}
          d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10zM9 11h6"
        />
      );
    case 'haha':
      return (
        <>
          <Circle {...stroke} cx={12} cy={12} r={8} />
          <Path {...stroke} d={`M8.5 12.5c.8 2.2 2 3 3.5 3s2.7-.8 3.5-3zM${FACE_EYES}`} />
        </>
      );
    case 'wow':
      return (
        <>
          <Circle {...stroke} cx={12} cy={12} r={8} />
          <Circle {...stroke} cx={12} cy={15.5} r={1.8} />
          <Path {...stroke} d={FACE_EYES} />
        </>
      );
    case 'sad':
      return (
        <>
          <Circle {...stroke} cx={12} cy={12} r={8} />
          <Path {...stroke} d={`M8.5 16c.8-1.4 2-2 3.5-2s2.7.6 3.5 2M${FACE_EYES}`} />
        </>
      );
    case 'angry':
      return (
        <>
          <Circle {...stroke} cx={12} cy={12} r={8} />
          <Path {...stroke} d="M8 8.5l2.5 1M16 8.5l-2.5 1M8.5 16c.8-1.4 2-2 3.5-2s2.7.6 3.5 2" />
        </>
      );
  }
}

const GLYPH_RATIO = 0.62;

/** Vector reaction badge (replaces emoji so it renders identically on every device). */
export function ReactionBadge({ type, size = 24 }: { type: ReactionType; size?: number }) {
  const inner = Math.round(size * GLYPH_RATIO);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: reactionColors[type],
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Svg width={inner} height={inner} viewBox="0 0 24 24">
        <Glyph type={type} color={fixedColors.white} />
      </Svg>
    </View>
  );
}
