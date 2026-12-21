import type { SVGProps } from 'react';

const LOGO_PATH =
  'M 49.04 4.01 Q 50.00 3.63 50.96 4.01 C 52.49 38.30 58.89 42.00 89.35 26.17 Q 90.16 26.82 90.31 27.84 C 61.37 46.30 61.37 53.70 90.31 72.16 Q 90.16 73.18 89.35 73.83 C 58.89 58.00 52.49 61.70 50.96 95.99 Q 50.00 96.37 49.04 95.99 C 47.51 61.70 41.11 58.00 10.65 73.83 Q 9.84 73.18 9.69 72.16 C 38.63 53.70 38.63 46.30 9.69 27.84 Q 9.84 26.82 10.65 26.17 C 41.11 42.00 47.51 38.30 49.04 4.01 Z';

interface LogoProps extends SVGProps<SVGSVGElement> {
  spinning?: boolean;
}

/**
 * Fontastic brand mark: geometrically centered 6-pointed star that inherits
 * theme ink via currentColor (#000 in light mode, #fff in dark mode).
 */
export function FontasticLogo({ className = 'h-5 w-5', spinning = false, ...props }: LogoProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="currentColor"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
      className={`${spinning ? 'animate-logo-spin ' : ''}${className}`.trim()}
      {...props}
    >
      <path d={LOGO_PATH} />
    </svg>
  );
}

/**
 * Custom loading indicator built from the Fontastic star rotating smoothly
 * around its exact geometric center (50, 50).
 */
export function LogoSpinner({ className = 'h-4 w-4', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <FontasticLogo
      spinning
      role="status"
      aria-label="Loading"
      aria-hidden={false}
      className={className}
      {...props}
    />
  );
}
