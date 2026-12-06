import Link from "next/link";

export type LocationStatus = "available" | "future";

export interface LocationCardProps {
  image: string | import("next/image").StaticImageData;
  title: string;
  description: string;
  status: LocationStatus;
  actionLabel: string;
  href?: string;
  eyebrow?: string;
}

export function LocationCard({
  image,
  title,
  description,
  status,
  actionLabel,
  href,
  eyebrow,
}: LocationCardProps) {
  const action = status === "future" ? (
    <button className="location-card-action locked" type="button" disabled>
      Locked
    </button>
  ) : href ? (
    <Link className="location-card-action" href={href}>
      {actionLabel}
    </Link>
  ) : (
    <button className="location-card-action" type="button" disabled>
      {actionLabel}
    </button>
  );

  return (
    <article className={`location-card visual-location-card ${status}`}>
      <div className="location-card-image">
        <img src={typeof image === "string" ? image : image.src} alt="" />
        <span className={`location-status ${status}`}>
          {status === "available" ? "Available" : "Future Unlock"}
        </span>
      </div>
      <div className="location-card-content">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h3>{title}</h3>
        <p>{description}</p>
        {action}
      </div>
    </article>
  );
}
