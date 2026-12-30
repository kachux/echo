interface KaelLogoProps {
  size?: number;
  glow?: boolean;
  className?: string;
}

export function KaelLogo({ size = 48, glow = true, className = '' }: KaelLogoProps) {
  return (
    <img
      src="./kael-icon.svg"
      alt="ECHO I - Kael Vareth"
      width={size}
      height={size}
      className={className}
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.24),
        boxShadow: glow ? '0 0 24px rgba(56, 189, 248, 0.42)' : undefined,
        display: 'block',
        objectFit: 'cover',
        flexShrink: 0,
      }}
      draggable={false}
    />
  );
}
