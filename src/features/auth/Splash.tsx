/** מסך המתנה קצר בזמן שנבדק אם יש חיבור קיים. */
export function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg">
      <div className="flex flex-col items-center gap-4">
        <span className="grid size-14 place-items-center rounded-[1.1rem] bg-accent text-2xl font-bold text-on-accent">
          מ
        </span>
        <span
          className="size-5 animate-spin rounded-full border-2 border-separator-strong border-t-accent"
          role="status"
          aria-label="טוען"
        />
      </div>
    </div>
  );
}
