import Svg, { Path } from 'react-native-svg';

import { theme } from '@/constants/theme';

/** Small teal shield. Static, so it stays cheap on a phone. */
export function ShieldMark({ size = 14 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 14 14">
      <Path
        d="M7 1.2 L12 3.1 V7.1 C12 9.9 9.7 12.1 7 12.9 C4.3 12.1 2 9.9 2 7.1 V3.1 Z"
        stroke={theme.teal}
        strokeWidth={1.2}
        fill={theme.tealSoft}
      />
    </Svg>
  );
}
