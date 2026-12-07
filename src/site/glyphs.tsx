import type { SVGProps } from 'react';

/** The search's own mark: a filled lens. */
export function SearchIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path
        fillRule="evenodd"
        d="M10.5 3.25A7.25 7.25 0 1 1 10.5 17.75A7.25 7.25 0 1 1 10.5 3.25ZM10.5 6.5A4 4 0 1 0 10.5 14.5A4 4 0 1 0 10.5 6.5Z"
      />
      <path d="M16.1 16.1L20.5 20.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function CloseIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      aria-hidden
      {...props}
    >
      <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
    </svg>
  );
}
