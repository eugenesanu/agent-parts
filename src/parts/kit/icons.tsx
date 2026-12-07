import { useId, type ReactNode, type SVGProps } from 'react';

/* Filled marks for the things in the parts: files, tools, people, money, mail. Controls (chevrons, arrows, plus,
   close, check, stop) stay as plain lines. A 24 grid. What is cut out of a shape (the lines on a page, the flap of an
   envelope) is a hole, so the tile behind shows through. */

type IconProps = SVGProps<SVGSVGElement>;

/**
 * `children` are the solid shapes. `cuts` are carved out of them: lines are 1.5 wide with round ends, and a shape with
 * a fill of black is cut out whole. `over` is drawn on top, uncut. Everything is painted once through a mask, so where
 * shapes overlap a see-through colour does not get brighter.
 */
function Filled({ children, cuts, over, ...props }: IconProps & { cuts?: ReactNode; over?: ReactNode }) {
  const id = `cut${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg viewBox="0 0 24 24" aria-hidden {...props}>
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <g fill="#fff" color="#fff">
          {children}
        </g>
        {cuts ? (
          <g fill="none" stroke="#000" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            {cuts}
          </g>
        ) : null}
        <g fill="#fff" color="#fff">
          {over}
        </g>
      </mask>
      <rect width="24" height="24" fill="currentColor" mask={`url(#${id})`} />
    </svg>
  );
}

export function DocIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={
        <>
          <path d="M9.25 13H14.75" />
          <path d="M9.25 16.5H12.75" />
        </>
      }
    >
      <path d="M7.5 2H12.5V6.5A2.5 2.5 0 0 0 15 9H19.5V19.5A2.5 2.5 0 0 1 17 22H7.5A2.5 2.5 0 0 1 5 19.5V4.5A2.5 2.5 0 0 1 7.5 2Z" />
      <path d="M14 2.6L18.9 7.5H15A1 1 0 0 1 14 6.5Z" />
    </Filled>
  );
}

/** A page of code: the page, with a pair of angle brackets cut out of it. */
export function CodeFileIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={
        <>
          <path d="M10.5 12.25L8.5 14.75L10.5 17.25" />
          <path d="M14 12.25L16 14.75L14 17.25" />
        </>
      }
    >
      <path d="M7.5 2H12.5V6.5A2.5 2.5 0 0 0 15 9H19.5V19.5A2.5 2.5 0 0 1 17 22H7.5A2.5 2.5 0 0 1 5 19.5V4.5A2.5 2.5 0 0 1 7.5 2Z" />
      <path d="M14 2.6L18.9 7.5H15A1 1 0 0 1 14 6.5Z" />
    </Filled>
  );
}

export function FolderIcon(props: IconProps) {
  return (
    <Filled {...props}>
      <path d="M5.5 4H9.2A2 2 0 0 1 10.6 4.6L12.2 6.2H18.5A2.5 2.5 0 0 1 21 8.7V8.75H3V6.5A2.5 2.5 0 0 1 5.5 4Z" />
      <path d="M3 10.25H21V17.5A2.5 2.5 0 0 1 18.5 20H5.5A2.5 2.5 0 0 1 3 17.5Z" />
    </Filled>
  );
}

export function PersonCardIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={
        <>
          <circle cx="12" cy="9.75" r="2.5" fill="#000" stroke="none" />
          <path d="M8 16.75C8 14.85 9.8 13.5 12 13.5S16 14.85 16 16.75V17.25H8Z" fill="#000" stroke="none" />
        </>
      }
    >
      <rect x="4.5" y="3" width="15" height="18.5" rx="2.5" />
    </Filled>
  );
}

export function TicketIcon(props: IconProps) {
  return (
    <Filled {...props} cuts={<path d="M15 8V9.25M15 11.75V12.25M15 14.75V16" />}>
      <path d="M4.5 5.5H19.5A2 2 0 0 1 21.5 7.5V9.6A2.4 2.4 0 0 0 21.5 14.4V16.5A2 2 0 0 1 19.5 18.5H4.5A2 2 0 0 1 2.5 16.5V14.4A2.4 2.4 0 0 0 2.5 9.6V7.5A2 2 0 0 1 4.5 5.5Z" />
    </Filled>
  );
}

export function MoneyIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={
        <>
          <circle cx="12" cy="12" r="2.75" fill="#000" stroke="none" />
          <circle cx="6" cy="12" r="1" fill="#000" stroke="none" />
          <circle cx="18" cy="12" r="1" fill="#000" stroke="none" />
        </>
      }
    >
      <rect x="2" y="5.5" width="20" height="13" rx="2.5" />
    </Filled>
  );
}

export function MailIcon(props: IconProps) {
  return (
    <Filled {...props} cuts={<path d="M5.75 8.75L12 13L18.25 8.75" />}>
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
    </Filled>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={
        <>
          <path d="M10 12.5V17.5" />
          <path d="M14 12.5V17.5" />
        </>
      }
    >
      <path d="M10 2.5H14A1 1 0 0 1 15 3.5V5.25H9V3.5A1 1 0 0 1 10 2.5Z" />
      <rect x="3.75" y="5.25" width="16.5" height="2.5" rx="1.25" />
      <path d="M5.6 9.25H18.4L17.5 19.6A2.2 2.2 0 0 1 15.3 21.5H8.7A2.2 2.2 0 0 1 6.5 19.6Z" />
    </Filled>
  );
}

export function PencilIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={
        <>
          <path d="M13.9 5.85L18.15 10.1" />
          <path d="M4.85 14.9L9.1 19.15" />
        </>
      }
    >
      <path d="M3.6 20.4L5.37 15.37L17.27 3.47A2.3 2.3 0 0 1 20.53 6.73L8.63 18.63Z" />
    </Filled>
  );
}

export function SendIcon(props: IconProps) {
  return (
    <Filled {...props} cuts={<path d="M11 13L15.25 8.75" />}>
      <path d="M20.55 2.25A.9.9 0 0 1 21.75 3.45L15.3 20.95A.9.9 0 0 1 13.65 21.05L10.2 13.8L2.95 10.35A.9.9 0 0 1 3.05 8.7Z" />
    </Filled>
  );
}

export function CalendarIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={
        <>
          <path d="M3 9.5H21" />
          <rect x="6.25" y="1" width="3.5" height="6.25" rx="1.75" fill="#000" stroke="none" />
          <rect x="14.25" y="1" width="3.5" height="6.25" rx="1.75" fill="#000" stroke="none" />
          <circle cx="7.75" cy="13.5" r="1.1" fill="#000" stroke="none" />
          <circle cx="12" cy="13.5" r="1.1" fill="#000" stroke="none" />
          <circle cx="16.25" cy="13.5" r="1.1" fill="#000" stroke="none" />
          <circle cx="7.75" cy="17.25" r="1.1" fill="#000" stroke="none" />
          <circle cx="12" cy="17.25" r="1.1" fill="#000" stroke="none" />
        </>
      }
      over={
        <>
          <rect x="7.25" y="2" width="1.5" height="4.25" rx=".75" />
          <rect x="15.25" y="2" width="1.5" height="4.25" rx=".75" />
        </>
      }
    >
      <rect x="3" y="4" width="18" height="17" rx="2.5" />
    </Filled>
  );
}

export function TruckIcon(props: IconProps) {
  return (
    <Filled {...props} cuts={<path d="M16.75 9.5H18.4L19.55 11.75H16.75Z" fill="#000" stroke="none" />}>
      <path d="M3.25 4.5H12.75A1.5 1.5 0 0 1 14.25 6V15H1.75V6A1.5 1.5 0 0 1 3.25 4.5Z" />
      <path d="M15.5 8H18.65A1.5 1.5 0 0 1 19.95 8.75L22 12.3A1.5 1.5 0 0 1 22.2 13.05V13.5A1.5 1.5 0 0 1 20.7 15H15.5Z" />
      <circle cx="6" cy="18.5" r="2.25" />
      <circle cx="18" cy="18.5" r="2.25" />
    </Filled>
  );
}

export function PackageIcon(props: IconProps) {
  return (
    <Filled {...props}>
      <path d="M12 2.5L19.81 6.63L12 10.77L4.19 6.63Z" />
      <path d="M3.5 7.74L11.35 11.89V21.16L3.5 17Z" />
      <path d="M20.5 7.74L12.65 11.89V21.16L20.5 17Z" />
    </Filled>
  );
}

export function WarehouseIcon(props: IconProps) {
  return (
    <Filled {...props}>
      <path d="M11.3 2.95A1.5 1.5 0 0 1 12.7 2.95L21.2 7.45A1.5 1.5 0 0 1 22 8.78V19.5A1.5 1.5 0 0 1 20.5 21H17.5V12.5A1 1 0 0 0 16.5 11.5H7.5A1 1 0 0 0 6.5 12.5V21H3.5A1.5 1.5 0 0 1 2 19.5V8.78A1.5 1.5 0 0 1 2.8 7.45Z" />
      <rect x="8" y="13" width="8" height="1.75" rx=".5" />
      <rect x="8" y="16.1" width="8" height="1.75" rx=".5" />
      <rect x="8" y="19.25" width="8" height="1.75" rx=".5" />
    </Filled>
  );
}

export function GlobeIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={
        <>
          <ellipse cx="12" cy="12" rx="3.9" ry="9.5" />
          <path d="M2.5 12H21.5" />
        </>
      }
    >
      <circle cx="12" cy="12" r="9.75" />
    </Filled>
  );
}

const FRONT_BUBBLE =
  'M10.5 9H19.5A2 2 0 0 1 21.5 11V17A2 2 0 0 1 20.25 18.85V20.75A.5.5 0 0 1 19.45 21.15L17 19H10.5A2 2 0 0 1 8.5 17V11A2 2 0 0 1 10.5 9Z';

export function ChatsIcon(props: IconProps) {
  return (
    <Filled {...props} cuts={<path d={FRONT_BUBBLE} fill="#000" strokeWidth="2.5" />} over={<path d={FRONT_BUBBLE} />}>
      <path d="M4.5 2.5H13.5A2 2 0 0 1 15.5 4.5V11.5A2 2 0 0 1 13.5 13.5H7L4.4 15.6A.5.5 0 0 1 3.6 15.2V13.4A2 2 0 0 1 2.5 11.5V4.5A2 2 0 0 1 4.5 2.5Z" />
    </Filled>
  );
}

export function ReceiptIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={
        <>
          <path d="M8.25 7.5H15.75" />
          <path d="M8.25 11H15.75" />
          <path d="M8.25 14.5H12" />
        </>
      }
    >
      <path d="M6 2.5H18A1.5 1.5 0 0 1 19.5 4V21.2L17 19.7L14.5 21.2L12 19.7L9.5 21.2L7 19.7L4.5 21.2V4A1.5 1.5 0 0 1 6 2.5Z" />
    </Filled>
  );
}

export function BuildingIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={
        <g fill="#000" stroke="none">
          <rect x="7.25" y="6" width="2" height="2" rx=".5" />
          <rect x="11.75" y="6" width="2" height="2" rx=".5" />
          <rect x="7.25" y="10" width="2" height="2" rx=".5" />
          <rect x="11.75" y="10" width="2" height="2" rx=".5" />
          <rect x="7.25" y="14" width="2" height="2" rx=".5" />
          <rect x="11.75" y="14" width="2" height="2" rx=".5" />
        </g>
      }
    >
      <path d="M6 2.5H15A1.5 1.5 0 0 1 16.5 4V21.5H4.5V4A1.5 1.5 0 0 1 6 2.5Z" />
      <path d="M17.75 9H19.5A1.5 1.5 0 0 1 21 10.5V21.5H17.75Z" />
    </Filled>
  );
}

export function ChartIcon(props: IconProps) {
  return (
    <Filled {...props} cuts={<path d="M7 15.5L10.5 11.5L13.5 14L17 8.5" strokeWidth="1.6" />}>
      <rect x="3" y="3" width="18" height="18" rx="3" />
    </Filled>
  );
}

export function SheetIcon(props: IconProps) {
  return (
    <Filled {...props} cuts={<path d="M3 9H21M3 15H21M9.5 3V21" />}>
      <rect x="3" y="3" width="18" height="18" rx="3" />
    </Filled>
  );
}

const BELL =
  'M12 3C8.4 3 6 5.7 6 9.2V12.6L4.4 15.4A1 1 0 0 0 5.27 16.9H18.73A1 1 0 0 0 19.6 15.4L18 12.6V9.2C18 5.7 15.6 3 12 3Z';
const CLAPPER = 'M9.75 18.4H14.25A2.25 2.25 0 0 1 9.75 18.4Z';

export function BellIcon(props: IconProps) {
  return (
    <Filled {...props}>
      <path d={BELL} />
      <path d={CLAPPER} />
    </Filled>
  );
}

export function BellRingIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      over={
        <path
          d="M2.6 8.6A9.5 9.5 0 0 1 4.5 4.3M21.4 8.6A9.5 9.5 0 0 0 19.5 4.3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      }
    >
      <path d={BELL} />
      <path d={CLAPPER} />
    </Filled>
  );
}

export function HandIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      over={<path d="M4.2 11.6L7.1 15.4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />}
    >
      <rect x="6.2" y="5" width="2.4" height="8" rx="1.2" />
      <rect x="9.5" y="3" width="2.4" height="10" rx="1.2" />
      <rect x="12.8" y="3.75" width="2.4" height="9.25" rx="1.2" />
      <rect x="16.1" y="6.25" width="2.4" height="6.75" rx="1.2" />
      <path d="M6.2 11H18.5V15.25C18.5 18.9 16 21.5 12.6 21.5H11.8C8.7 21.5 6.2 19 6.2 15.9Z" />
    </Filled>
  );
}

export function AskIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={
        <>
          <path d="M9.6 9.55A2.45 2.45 0 1 1 13.15 11.75C12.5 12.1 12 12.6 12 13.4" strokeWidth="1.6" />
          <circle cx="12" cy="16.4" r="1" fill="#000" stroke="none" />
        </>
      }
    >
      <path d="M12 2.75A9.25 9.25 0 1 1 7.5 20.1L3.95 21.05A.75.75 0 0 1 3.05 20.1L4.05 16.65A9.25 9.25 0 0 1 12 2.75Z" />
    </Filled>
  );
}

export function BoltIcon(props: IconProps) {
  return (
    <Filled {...props}>
      <path d="M13.15 2.35A.5.5 0 0 1 14 2.75L13.1 9.5H18.75A.8.8 0 0 1 19.37 10.8L10.85 21.65A.5.5 0 0 1 10 21.25L10.9 14.5H5.25A.8.8 0 0 1 4.63 13.2Z" />
    </Filled>
  );
}

export function UndoIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      over={
        <path
          d="M9.5 9.5H14.75A4.75 4.75 0 0 1 14.75 19H11"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      }
    >
      <path d="M3.45 8.85L9.05 4.1A1 1 0 0 1 10.7 4.87V14.13A1 1 0 0 1 9.05 14.9L3.45 10.15A.85.85 0 0 1 3.45 8.85Z" />
    </Filled>
  );
}

export function WrenchIcon(props: IconProps) {
  return (
    <Filled {...props} cuts={<path d="M16.4 7.6L20.9 3.1" strokeWidth="3" />}>
      <circle cx="15.75" cy="8.25" r="5.25" />
      <path d="M4.6 19.4L12.3 11.7" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
    </Filled>
  );
}

export function BotIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={
        <g fill="#000" stroke="none">
          <rect x="8.2" y="12" width="1.8" height="3.4" rx=".9" />
          <rect x="14" y="12" width="1.8" height="3.4" rx=".9" />
        </g>
      }
    >
      <rect x="3.5" y="7.5" width="17" height="13" rx="3.5" />
      <rect x="11.25" y="4.5" width="1.5" height="3.5" />
      <circle cx="12" cy="3.75" r="1.6" />
    </Filled>
  );
}

export function SearchNoneIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={<path d="M8.4 8.4L12.6 12.6M12.6 8.4L8.4 12.6" strokeWidth="1.6" />}
      over={<path d="M16.1 16.1L20.5 20.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />}
    >
      <circle cx="10.5" cy="10.5" r="7.25" />
    </Filled>
  );
}

export function ChatIcon(props: IconProps) {
  return (
    <Filled {...props}>
      <path d="M5.5 3.5H18.5A2.5 2.5 0 0 1 21 6V15A2.5 2.5 0 0 1 18.5 17.5H9.6L5.6 20.65A.6.6 0 0 1 4.6 20.2V17.4A2.5 2.5 0 0 1 3 15V6A2.5 2.5 0 0 1 5.5 3.5Z" />
    </Filled>
  );
}

export function PulseIcon(props: IconProps) {
  return (
    <Filled {...props} cuts={<path d="M5.25 12.25H8.5L10.4 8.25L13.6 16.25L15.5 12.25H18.75" strokeWidth="1.7" />}>
      <circle cx="12" cy="12" r="9.75" />
    </Filled>
  );
}

export function BulbIcon(props: IconProps) {
  return (
    <Filled {...props}>
      <path d="M12 2.5A6.75 6.75 0 0 1 16 14.7V16.25A1 1 0 0 1 15 17.25H9A1 1 0 0 1 8 16.25V14.7A6.75 6.75 0 0 1 12 2.5Z" />
      <rect x="9" y="18.5" width="6" height="1.6" rx=".8" />
      <rect x="10.25" y="20.75" width="3.5" height="1.25" rx=".625" />
    </Filled>
  );
}

const CLIP = <rect x="8.5" y="2" width="7" height="4.25" rx="1.5" />;

export function ClipboardCheckIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={
        <>
          <g fill="#000" strokeWidth="2.5">
            {CLIP}
          </g>
          <path d="M8.75 13.75L11 16L15.5 11.5" strokeWidth="1.8" />
        </>
      }
      over={CLIP}
    >
      <rect x="4.5" y="4" width="15" height="18" rx="2.5" />
    </Filled>
  );
}

export function FlowIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      over={
        <path
          d="M7 11V15A2 2 0 0 0 9 17H13"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      }
    >
      <rect x="3" y="3" width="8" height="8" rx="2.25" />
      <rect x="13" y="13" width="8" height="8" rx="2.25" />
    </Filled>
  );
}

export function SlidersIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={
        <g fill="#000" stroke="none">
          <circle cx="15" cy="7" r="4.5" />
          <circle cx="9" cy="17" r="4.5" />
        </g>
      }
      over={
        <>
          <circle cx="15" cy="7" r="3.25" />
          <circle cx="9" cy="17" r="3.25" />
        </>
      }
    >
      <rect x="2.5" y="6" width="19" height="2" rx="1" />
      <rect x="2.5" y="16" width="19" height="2" rx="1" />
    </Filled>
  );
}

/** A film of screens: a frame with play cut out of it. For the sidebar's Flows. */
export function PlayIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      cuts={
        <g fill="#000" stroke="none">
          <path d="M10 8.9V15.1A.75.75 0 0 0 11.13 15.75L16.1 12.65A.75.75 0 0 0 16.1 11.35L11.13 8.25A.75.75 0 0 0 10 8.9Z" />
        </g>
      }
    >
      <rect x="2.5" y="4" width="19" height="16" rx="4" />
    </Filled>
  );
}

/** A microphone: the body solid, its holder and stand drawn on top. For the sidebar's Voice. */
export function MicIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      over={
        <path
          d="M5.5 11.25A6.5 6.5 0 0 0 18.5 11.25M12 17.75V21M9 21H15"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      }
    >
      <rect x="8.25" y="2.5" width="7.5" height="12" rx="3.75" />
    </Filled>
  );
}

/** A card with a second one behind it: things the chat shows. For the sidebar's Results. */
export function CardsIcon(props: IconProps) {
  return (
    <Filled {...props} cuts={<path d="M7.5 13.5H16.5M7.5 17H12.5" />}>
      <rect x="6" y="3" width="12" height="2.5" rx="1.25" />
      <rect x="3" y="7" width="18" height="14" rx="3" />
    </Filled>
  );
}

export function ShareIcon(props: IconProps) {
  return (
    <Filled {...props}>
      <path d="M6.5 12L17.5 5.5M6.5 12L17.5 18.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="17.5" cy="5.5" r="3.25" />
      <circle cx="6.5" cy="12" r="3.25" />
      <circle cx="17.5" cy="18.5" r="3.25" />
    </Filled>
  );
}

export function ArchiveIcon(props: IconProps) {
  return (
    <Filled {...props} cuts={<path d="M10 13.75H14" />}>
      <rect x="2.5" y="3.5" width="19" height="5" rx="1.5" />
      <path d="M4 10H20V18A2.5 2.5 0 0 1 17.5 20.5H6.5A2.5 2.5 0 0 1 4 18Z" />
    </Filled>
  );
}

export function CopyIcon(props: IconProps) {
  return (
    <Filled {...props}>
      <path d="M5 2.5H13A2.5 2.5 0 0 1 15.5 5V7H11A4 4 0 0 0 7 11V15.5H5A2.5 2.5 0 0 1 2.5 13V5A2.5 2.5 0 0 1 5 2.5Z" />
      <rect x="8.5" y="8.5" width="13" height="13" rx="2.5" />
    </Filled>
  );
}

export function RetryIcon(props: IconProps) {
  return (
    <Filled
      {...props}
      over={
        <path d="M12 5.5A7 7 0 1 1 5 12.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      }
    >
      <path d="M6.95 4.9L11.45 1.95A.8.8 0 0 1 12.7 2.6V8.4A.8.8 0 0 1 11.45 9.05L6.95 6.1A.7.7 0 0 1 6.95 4.9Z" />
    </Filled>
  );
}
