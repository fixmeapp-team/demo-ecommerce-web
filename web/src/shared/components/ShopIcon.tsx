const ICON_PATH_MAP = {
  bag: "M5 8h14l-1 12H6zM9 10V7a3 3 0 0 1 6 0v3",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.5 16.5 21 21",
  person: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 21a7.5 7.5 0 0 1 15 0",
  menu: "M4 7h16M4 12h16M4 17h16",
};

type ShopIconProps = { iconName: keyof typeof ICON_PATH_MAP; className?: string };

/** Only decoration: the text or label next to it says what it means. */
export function ShopIcon({ iconName, className = "size-6" }: ShopIconProps) {
  return (
    <svg
      aria-hidden
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      <path d={ICON_PATH_MAP[iconName]} />
    </svg>
  );
}
