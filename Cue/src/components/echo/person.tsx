export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function PersonMark({ name }: { name: string }) {
  return (
    <span
      className="grid size-11 shrink-0 place-items-center rounded-full bg-muted text-sm font-medium text-foreground"
      aria-hidden
    >
      {initials(name) || "?"}
    </span>
  );
}
