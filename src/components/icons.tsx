type IconProps = { className?: string };

function Svg({ children, className }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function UserIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5.5 19c1.2-3.2 3.4-4.8 6.5-4.8s5.3 1.6 6.5 4.8" />
    </Svg>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4.2l2.6 1.6" />
    </Svg>
  );
}

export function ChatIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 6.5h14v9.2H9.2L5 19.2V6.5z" />
    </Svg>
  );
}

export function InfoIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 11v5" />
      <path d="M12 8h.01" />
    </Svg>
  );
}

export function WarningIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 4.5 20.5 19h-17z" />
      <path d="M12 10v4" />
      <path d="M12 16.5h.01" />
    </Svg>
  );
}

export function ArrowIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </Svg>
  );
}

export function MailIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="4" y="6" width="16" height="12" rx="1.5" />
      <path d="M5 7.5 12 13l7-5.5" />
    </Svg>
  );
}

export function PersonIcon(props: IconProps) {
  return <UserIcon {...props} />;
}

export function PhoneIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7.2 4.8h2.4l1.2 3-1.6 1.2a11 11 0 0 0 5.8 5.8l1.2-1.6 3 1.2v2.4c0 .8-.6 1.5-1.4 1.6C10.2 19.4 4.6 13.8 3.6 6.2c.1-.8.8-1.4 1.6-1.4z" />
    </Svg>
  );
}

export function SofaIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 13V9.5A2.5 2.5 0 0 1 7.5 7h9A2.5 2.5 0 0 1 19 9.5V13" />
      <path d="M4 13h16v4.5H4z" />
      <path d="M6.5 17.5V19M17.5 17.5V19" />
    </Svg>
  );
}

export function PinIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 20s6-5.2 6-9.2A6 6 0 0 0 6 10.8C6 14.8 12 20 12 20z" />
      <circle cx="12" cy="10.6" r="1.8" />
    </Svg>
  );
}

export function LayersIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 4.5 20 9l-8 4.5L4 9z" />
      <path d="M4 12.5 12 17l8-4.5" />
      <path d="M4 16 12 20.5 20 16" />
    </Svg>
  );
}

export function CalendarIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="4" y="5.5" width="16" height="14" rx="1.5" />
      <path d="M8 4v3.2M16 4v3.2M4 10h16" />
    </Svg>
  );
}

export function RulerIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 16.5 16.5 4 20 7.5 7.5 20z" />
      <path d="M8 12.5l1.6 1.6M11 9.5l1.6 1.6M14 6.5l1.6 1.6" />
    </Svg>
  );
}

export function CoinsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <ellipse cx="12" cy="7" rx="6.5" ry="2.4" />
      <path d="M5.5 7v3.2c0 1.3 2.9 2.4 6.5 2.4s6.5-1.1 6.5-2.4V7" />
      <path d="M5.5 10.2v3.2c0 1.3 2.9 2.4 6.5 2.4s6.5-1.1 6.5-2.4v-3.2" />
      <path d="M5.5 13.4v3.1c0 1.3 2.9 2.4 6.5 2.4s6.5-1.1 6.5-2.4v-3.1" />
    </Svg>
  );
}

export function SwatchIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="4" y="5" width="7" height="14" rx="1.2" />
      <rect x="13" y="5" width="7" height="14" rx="1.2" />
    </Svg>
  );
}
