"use client";

export function AwsPromoPanel() {
  return (
    <aside
      aria-label="AWS re:Invent promotional banner"
      className="w-full max-w-[570px] overflow-hidden border border-[#e5e5e0] bg-[#f3f3ef] shadow-[0_1px_4px_rgba(0,7,22,0.06)] sm:h-[450px]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/aws-promo-banner.jpg"
        alt="Explore Best of AWS re:Invent virtually"
        width={570}
        height={450}
        className="h-full w-full object-cover select-none"
      />
    </aside>
  );
}
