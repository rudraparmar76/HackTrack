import Logo from "./Logo";

export default function LoadingState({ label = "Loading HackTrack", fullPage = false }: {
  label?: string;
  fullPage?: boolean;
}) {
  return (
    <div role="status" className={`flex flex-col items-center justify-center gap-4 text-sm font-semibold text-[#1b3a47] ${
      fullPage ? "min-h-dvh bg-[#ffedd5]" : "min-h-44 rounded-[20px] border border-[#ebdaca] bg-white p-6"
    }`}>
      <span aria-hidden="true" className="relative inline-flex p-2">
        <Logo showText={false} size={fullPage ? "lg" : "md"} />
        <span className="absolute inset-0 rounded-full border-2 border-[#ffdebf] border-t-[#99501c] motion-safe:animate-spin" />
      </span>
      {label}…
    </div>
  );
}
