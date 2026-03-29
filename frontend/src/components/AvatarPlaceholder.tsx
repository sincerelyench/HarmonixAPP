// Gradient color palettes for avatar backgrounds — rotates by seed
const GRADIENTS = [
  ["#C4786B", "#8B3A3A"],
  ["#7B8FA1", "#4A6080"],
  ["#8B7AB8", "#5A4A8B"],
  ["#7BAF8C", "#3D7A5A"],
  ["#B89A6A", "#8B6A30"],
];

type Props = {
  /** Name or ID string used to derive initials and color */
  name: string;
  size?: number;
  className?: string;
};

export function AvatarPlaceholder({ name, size = 44, className = "" }: Props) {
  // Derive initials (up to 2 chars)
  const initials = name
    .split(/[\s#]/)
    .filter(Boolean)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .slice(0, 2)
    .join("");

  // Pick gradient from name hash
  const seed = name.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const [from, to] = GRADIENTS[seed % GRADIENTS.length];

  return (
    <div
      className={`flex items-center justify-center rounded-full shrink-0 font-semibold text-white select-none ${className}`}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${from}, ${to})`,
        fontSize: size * 0.36,
      }}
    >
      {initials || "?"}
    </div>
  );
}
