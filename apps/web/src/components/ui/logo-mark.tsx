export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <div
      className="rounded-xl bg-primary/15 flex items-center justify-center text-primary font-bold shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.45 }}
      aria-hidden="true"
    >
      A
    </div>
  );
}
