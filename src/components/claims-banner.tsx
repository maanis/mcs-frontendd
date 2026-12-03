import { Activity, ArrowUpRight } from "lucide-react";

type ClaimsBannerProps = {
  onReviewClick?: () => void;
};

export function ClaimsBanner({ onReviewClick }: ClaimsBannerProps) {
  return (
    <section className="welcome-banner">
      <div className="welcome-copy">
        <span className="banner-tag">
          <Activity size={13} /> CLAIMS AT A GLANCE
        </span>
        <h2>Every claim, moving forward.</h2>
        <p>Keep track of reviews, approvals, and the details that keep your customers moving.</p>
        <button type="button" className="banner-link" onClick={onReviewClick}>
          Review pending claims <ArrowUpRight size={15} />
        </button>
      </div>

      <div className="banner-art" aria-hidden="true">
        <div className="art-sun" />
        <div className="art-road" />
        <div className="art-car">
          <CarIllustration />
        </div>
        <span className="art-dot art-dot-one" />
        <span className="art-dot art-dot-two" />
      </div>
    </section>
  );
}

function CarIllustration() {
  return (
    <svg viewBox="0 0 220 118" fill="none" aria-hidden="true">
      <path
        d="M35 74h148l-8-29a13 13 0 0 0-12-9H71a17 17 0 0 0-13 7L35 74Z"
        fill="#F5FAF3"
        stroke="#1F513F"
        strokeWidth="3"
      />
      <path
        d="m67 47-12 25h39V41H72a7 7 0 0 0-5 6Zm35-6v31h63l-8-25a8 8 0 0 0-8-6h-47Z"
        fill="#BBD8C7"
        stroke="#1F513F"
        strokeWidth="3"
      />
      <path
        d="M29 73h161a8 8 0 0 1 8 8v9H21v-9a8 8 0 0 1 8-8Z"
        fill="#2C7154"
        stroke="#1F513F"
        strokeWidth="3"
      />
      <circle cx="56" cy="89" r="13" fill="#203C32" stroke="#E8F0E8" strokeWidth="4" />
      <circle cx="161" cy="89" r="13" fill="#203C32" stroke="#E8F0E8" strokeWidth="4" />
      <path d="M29 78h13M184 78h9" stroke="#F0CF78" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
