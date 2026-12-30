import React, { type CSSProperties } from 'react';
import type { CloudCanopyProps } from './types';
import {
  CELESTIAL_CLOUD_LAYERS,
  CELESTIAL_FLUFFY_CLOUDS,
  type FluffyCloudConfig,
} from './celestial.config';

function FluffyCloudSvg({ variant, id }: { variant: FluffyCloudConfig['variant']; id: string }) {
  const bodyGrad = `cloud-body-${id}`;
  const shadeGrad = `cloud-shade-${id}`;

  if (variant === 'puff') {
    return (
      <svg
        className="celestial-fluffy-svg"
        viewBox="0 0 260 110"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bodyGrad} x1="65%" y1="0%" x2="35%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
            <stop offset="55%" stopColor="#F5FAFF" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#DCEEFD" stopOpacity="0.78" />
          </linearGradient>
          <linearGradient id={shadeGrad} x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#E6F3FE" stopOpacity="0" />
            <stop offset="100%" stopColor="#B8DAF6" stopOpacity="0.55" />
          </linearGradient>
        </defs>
        <path
          d="M46 86 C26 86 14 75 14 61 C14 48 25 38 39 38 C43 22 60 12 80 14 C94 4 118 4 134 16 C149 9 172 14 182 28 C198 27 215 36 220 50 C235 52 246 62 246 73 C246 82 237 86 224 86 Z"
          fill={`url(#${bodyGrad})`}
        />
        <ellipse cx="130" cy="76" rx="94" ry="12" fill={`url(#${shadeGrad})`} />
        <ellipse cx="118" cy="30" rx="34" ry="14" fill="#FFFFFF" opacity="0.65" />
        <ellipse cx="164" cy="36" rx="22" ry="10" fill="#FFFDF5" opacity="0.55" />
      </svg>
    );
  }

  if (variant === 'wisp') {
    return (
      <svg
        className="celestial-fluffy-svg"
        viewBox="0 0 280 96"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bodyGrad} x1="70%" y1="0%" x2="30%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="60%" stopColor="#F2F9FF" stopOpacity="0.86" />
            <stop offset="100%" stopColor="#D4EAFD" stopOpacity="0.65" />
          </linearGradient>
          <linearGradient id={shadeGrad} x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#DCEEFD" stopOpacity="0" />
            <stop offset="100%" stopColor="#B2D6F4" stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <path
          d="M36 74 C18 74 8 66 8 56 C8 47 18 40 31 40 C38 28 56 22 75 26 C88 14 114 12 134 22 C152 14 180 18 194 31 C212 29 232 36 240 48 C256 49 270 57 270 65 C270 71 261 74 246 74 Z"
          fill={`url(#${bodyGrad})`}
        />
        <ellipse cx="140" cy="66" rx="108" ry="10" fill={`url(#${shadeGrad})`} />
        <ellipse cx="136" cy="30" rx="44" ry="11" fill="#FFFFFF" opacity="0.6" />
      </svg>
    );
  }

  return (
    <svg
      className="celestial-fluffy-svg"
      viewBox="0 0 340 130"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bodyGrad} x1="65%" y1="0%" x2="35%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="52%" stopColor="#F5FAFF" stopOpacity="0.93" />
          <stop offset="100%" stopColor="#D7ECFC" stopOpacity="0.80" />
        </linearGradient>
        <linearGradient id={shadeGrad} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#E6F4FE" stopOpacity="0" />
          <stop offset="100%" stopColor="#B6D9F5" stopOpacity="0.58" />
        </linearGradient>
      </defs>
      <path
        d="M52 104 C28 104 12 91 12 75 C12 60 25 48 44 48 C48 31 66 20 88 22 C102 8 130 5 152 17 C168 6 198 8 214 23 C232 18 256 26 265 44 C284 44 302 54 307 69 C321 72 329 81 329 90 C329 99 318 104 302 104 Z"
        fill={`url(#${bodyGrad})`}
      />
      <ellipse cx="170" cy="92" rx="126" ry="14" fill={`url(#${shadeGrad})`} />
      <ellipse cx="145" cy="34" rx="46" ry="16" fill="#FFFFFF" opacity="0.68" />
      <ellipse cx="206" cy="38" rx="32" ry="12" fill="#FFFDF4" opacity="0.58" />
    </svg>
  );
}

export const CloudCanopy: React.FC<CloudCanopyProps> = React.memo(function CloudCanopy({
  className = '',
  style,
  testId = 'celestial-cloud-canopy',
}) {
  return (
    <div
      className={`celestial-cloud-canopy ${className}`.trim()}
      style={style}
      data-testid={testId}
      aria-hidden="true"
    >
      {/* Atmospheric WebP Mist Strips */}
      {CELESTIAL_CLOUD_LAYERS.map((layer) => (
        <div
          key={layer.id}
          className={`celestial-cloud-layer layer-${layer.id}`}
          style={{ zIndex: layer.zIndex }}
          data-testid={`celestial-cloud-layer-${layer.id}`}
        >
          {/* Duplicated 200% width strip for seamless horizontal translation */}
          <div
            className="celestial-cloud-strip"
            style={{
              top: `${layer.topPercent}%`,
              height: `${layer.heightPercent}%`,
              opacity: layer.opacity,
              animationDuration: `${layer.duration}s`,
              animationDelay: `${layer.delay}s`,
            }}
            data-testid={`celestial-cloud-strip-${layer.id}`}
          >
            {/* Segment A (0% to 50% of strip width) */}
            <div className="celestial-cloud-segment" data-segment="A">
              <img
                src={layer.asset}
                alt=""
                className="celestial-cloud-image"
                loading="eager"
                decoding="async"
                draggable={false}
              />
            </div>

            {/* Segment B (50% to 100% of strip width: identical clone) */}
            <div className="celestial-cloud-segment" data-segment="B">
              <img
                src={layer.asset}
                alt=""
                className="celestial-cloud-image"
                loading="eager"
                decoding="async"
                draggable={false}
              />
            </div>
          </div>
        </div>
      ))}

      {/* Sculpted Fluffy Cumulus Clouds gently drifting & bobbing across the sky */}
      <div className="celestial-fluffy-layer" data-testid="celestial-fluffy-layer" aria-hidden="true">
        {CELESTIAL_FLUFFY_CLOUDS.map((cloud) => (
          <div
            key={cloud.id}
            data-testid={`celestial-fluffy-cloud-${cloud.id}`}
            className="celestial-fluffy-track"
            style={
              {
                '--rest-x': `${cloud.restLeftVw}vw`,
                top: `${cloud.topPercent}%`,
                width: `${cloud.widthPx}px`,
                opacity: cloud.opacity,
                zIndex: cloud.zIndex,
                animationDuration: `${cloud.driftDuration}s`,
                animationDelay: `${cloud.driftDelay}s`,
              } as CSSProperties
            }
          >
            <div
              className="celestial-fluffy-bob"
              style={
                {
                  '--bob-y': `${cloud.bobDistancePx}px`,
                  animationDuration: `${cloud.bobDuration}s`,
                  animationDelay: `${cloud.bobDelay}s`,
                } as CSSProperties
              }
            >
              <FluffyCloudSvg variant={cloud.variant} id={cloud.id} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});
