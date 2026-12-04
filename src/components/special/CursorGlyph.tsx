import { CursorStyleId, CursorVariant } from '../../utils/cursorSync';

interface CursorGlyphProps {
  styleId: CursorStyleId;
  variant: CursorVariant;
  size: number;
  color: string;
}

export function getCursorHotspot(
  size: number,
  variant: CursorVariant
): { x: number; y: number } {
  if (variant === 'text') return { x: size * 0.5, y: size * 0.5 };
  if (variant === 'pointer' || variant === 'grab' || variant === 'grabbing') {
    return { x: size * 0.35, y: size * 0.12 };
  }
  return { x: size * 0.16, y: size * 0.12 };
}

export function CursorGlyph({ styleId, variant, size, color }: CursorGlyphProps) {
  const shapeRendering = styleId === 'crisp-pixel' ? 'crispEdges' : 'geometricPrecision';

  if (variant === 'text') {
    const strokeColor =
      styleId === 'chroma-cur'
        ? '#f43f5e'
        : styleId === 'archival-nib'
          ? '#d9a441'
          : '#ffffff';
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        shapeRendering={shapeRendering}
        aria-hidden="true"
      >
        <path
          d="M8 4h8M12 4v16M8 20h8"
          stroke="#090b10"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M8 4h8M12 4v16M8 20h8"
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (variant === 'pointer') {
    const fill =
      styleId === 'archival-nib'
        ? '#d9a441'
        : styleId === 'chroma-cur'
          ? '#38bdf8'
          : '#111318';
    const stroke = styleId === 'prismatic' ? color : '#ffffff';
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        shapeRendering={shapeRendering}
        aria-hidden="true"
      >
        <path
          d="M9 3.5a1.5 1.5 0 0 1 3 0v6.2l1.1-.4a1.6 1.6 0 0 1 2.1 1l.4-.1a1.5 1.5 0 0 1 2 1l.3-.1a1.5 1.5 0 0 1 2 1.4v3.4c0 3-2 5.6-5.2 5.6h-2.5c-2.2 0-3.8-1-5-2.8l-2.4-3.7a1.5 1.5 0 0 1 2.2-1.9L9 14.3V3.5Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (styleId === 'crisp-pixel') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        <path
          d="M4 3h2v2h2v2h2v2h2v2h2v2h2v2h-5v3h-2v-3H7v2H5v-2H4V3Z"
          fill="#0b0d12"
          stroke="#ffffff"
          strokeWidth="1.5"
        />
      </svg>
    );
  }

  if (styleId === 'archival-nib') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        shapeRendering="geometricPrecision"
        aria-hidden="true"
      >
        <path
          d="M4 3l14 6.5-5.2 2.3L10.5 17 4 3Z"
          fill="#d9a441"
          stroke="#0b0d12"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="9.6" cy="9.6" r="1.2" fill="#0b0d12" />
      </svg>
    );
  }

  const arrowFill =
    styleId === 'chroma-cur' ? '#38bdf8' : styleId === 'prismatic' ? '#f8fafc' : '#111318';
  const arrowStroke = styleId === 'prismatic' ? color : '#ffffff';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      shapeRendering={shapeRendering}
      aria-hidden="true"
    >
      <path
        d="M4.5 3.2 18.8 11.4l-6.1 1.7-2.8 5.8L4.5 3.2Z"
        fill={arrowFill}
        stroke={arrowStroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
