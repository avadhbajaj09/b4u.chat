'use client';

/**
 * Organic layered cloud drift + concave warm-white curve transition inspired by
 * Habitline's `cloud-strip-back`, `cloud-strip-front`, and `section-curve-mask`.
 * Built with pure responsive SVG/CSS so there are zero raster scaling artifacts.
 */
export function CloudCurveTransition() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-10 overflow-hidden"
    >
      {/* Rear drifting cloud mist */}
      <div
        className="b4u-marquee-track opacity-35"
        style={{ ['--marquee-duration' as string]: '48s' }}
      >
        {[0, 1].map((loop) => (
          <svg
            key={loop}
            viewBox="0 0 1440 160"
            className="h-24 w-[1440px] shrink-0 sm:h-32"
            preserveAspectRatio="none"
          >
            <defs>
              <radialGradient id={`cloudBack-${loop}`} cx="50%" cy="60%" r="50%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx="220" cy="110" rx="260" ry="62" fill={`url(#cloudBack-${loop})`} />
            <ellipse cx="640" cy="100" rx="310" ry="70" fill={`url(#cloudBack-${loop})`} />
            <ellipse cx="1120" cy="112" rx="290" ry="65" fill={`url(#cloudBack-${loop})`} />
          </svg>
        ))}
      </div>

      {/* Front drifting cloud layer */}
      <div
        className="b4u-marquee-track -mt-20 opacity-55"
        data-direction="right"
        style={{ ['--marquee-duration' as string]: '36s' }}
      >
        {[0, 1].map((loop) => (
          <svg
            key={loop}
            viewBox="0 0 1440 140"
            className="h-20 w-[1440px] shrink-0 sm:h-28"
            preserveAspectRatio="none"
          >
            <defs>
              <radialGradient id={`cloudFront-${loop}`} cx="50%" cy="65%" r="55%">
                <stop offset="0%" stopColor="#F6F5F3" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#F6F5F3" stopOpacity="0" />
              </radialGradient>
            </defs>
            <ellipse cx="180" cy="96" rx="240" ry="54" fill={`url(#cloudFront-${loop})`} />
            <ellipse cx="560" cy="104" rx="290" ry="58" fill={`url(#cloudFront-${loop})`} />
            <ellipse cx="980" cy="94" rx="260" ry="52" fill={`url(#cloudFront-${loop})`} />
            <ellipse cx="1320" cy="106" rx="210" ry="48" fill={`url(#cloudFront-${loop})`} />
          </svg>
        ))}
      </div>

      {/* Responsive concave warm-white curve transition into Section 2 (#F6F5F3) */}
      <svg
        viewBox="0 0 1440 110"
        className="-mt-10 block h-14 w-full sm:h-24"
        preserveAspectRatio="none"
      >
        <path
          d="M0,12 Q720,118 1440,12 L1440,110 L0,110 Z"
          fill="#F6F5F3"
        />
      </svg>
    </div>
  );
}
