// The Vodor logo, painted in the current text colour through a mask of its white PNG,
// so the one file works on the dark sidebar and on light pages. Size it by height.
export default function Logo({ className = "" }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="Vodor"
      className={`block aspect-[1349/485] bg-current mask-[url(/img/vodor-logo.webp)] mask-contain mask-center mask-no-repeat ${className}`}
    />
  );
}
