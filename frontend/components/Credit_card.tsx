import React from 'react';
import Svg, { Path } from 'react-native-svg';

interface IconProps {
  color?: string;
  size?: number;
}

export default function CardIcon({ color = "#1E2941", size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      
      {/* ▼▼▼ [중요] 네가 가진 card.svg 파일을 메모장으로 열어서 d="..." 값을 복사해 여기에 넣어야 해 ▼▼▼ */}
      <Path 
        d="M20 4H4C2.89 4 2.01 4.89 2.01 6L2 18C2 19.11 2.89 20 4 20H20C21.11 20 22 19.11 22 18V6C22 4.89 21.11 4 20 4ZM20 18H4V12H20V18ZM20 8H4V6H20V8Z"
        fill={color} 
      />
    </Svg>
  );
}