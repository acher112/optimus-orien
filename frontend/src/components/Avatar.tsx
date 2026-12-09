import React, { useState } from 'react';
import { getEffectiveAvatar, getDefaultAvatarForRole } from '../avatarPresets';

export interface AvatarProps {
  src?: string | null;
  gender?: string | null;
  name?: string | null;
  role?: string | null;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
  alt?: string;
  onClick?: (e: React.MouseEvent) => void;
  fallbackInitials?: string;
  shape?: 'circle' | 'rounded' | 'square';
  showBorder?: boolean;
  borderColor?: string;
  badge?: React.ReactNode;
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  gender,
  name,
  role,
  size = 36,
  className = '',
  style,
  alt,
  onClick,
  fallbackInitials,
  shape = 'circle',
  showBorder = false,
  borderColor = 'rgba(0,0,0,0.08)',
  badge,
}) => {
  const [hasError, setHasError] = useState(false);
  const [fallbackTried, setFallbackTried] = useState(false);

  const effectiveSrc = getEffectiveAvatar(src, gender, name, role);
  const defaultFallback = getDefaultAvatarForRole(gender, name, role);
  const imgSrc = fallbackTried ? defaultFallback : effectiveSrc;

  React.useEffect(() => {
    setHasError(false);
    setFallbackTried(false);
  }, [effectiveSrc]);
  const displayName = name || alt || 'User';

  const borderRadius =
    shape === 'circle' ? '50%' : shape === 'rounded' ? Math.max(8, Math.round(size * 0.28)) : 0;

  const getInitials = () => {
    if (fallbackInitials) return fallbackInitials;
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <div
      className={`optimus-avatar-wrap ${className}`}
      onClick={onClick}
      style={{
        position: 'relative',
        width: size,
        height: size,
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: onClick ? 'pointer' : undefined,
        ...style,
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius,
          overflow: 'hidden',
          backgroundColor: '#f1f5f9',
          border: showBorder ? `1.5px solid ${borderColor}` : undefined,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: showBorder ? '0 1px 3px rgba(0,0,0,0.06)' : undefined,
        }}
      >
        {!hasError ? (
          <img
            src={imgSrc}
            alt={displayName}
            loading="lazy"
            onError={() => {
              if (!fallbackTried && imgSrc !== defaultFallback) {
                setFallbackTried(true);
                return;
              }
              setHasError(true);
            }}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
            }}
          />
        ) : (
          <span
            style={{
              fontSize: Math.max(10, Math.round(size * 0.38)),
              fontWeight: 800,
              color: '#475569',
              userSelect: 'none',
            }}
          >
            {getInitials()}
          </span>
        )}
      </div>

      {badge && (
        <div
          style={{
            position: 'absolute',
            bottom: -2,
            right: -2,
            zIndex: 2,
          }}
        >
          {badge}
        </div>
      )}
    </div>
  );
};

export default Avatar;
