import Image from "next/image";
import Link from "next/link";

export default function BrandHero({
  answer,
  heading = "h1",
  showStatus = true,
}: {
  answer: string;
  heading?: "h1" | "home-link";
  showStatus?: boolean;
}) {
  const title = (
    <>
      DID <span className="alex-name">ALEX</span> WIN?
    </>
  );

  return (
    <div className="top-row">
      {heading === "h1" ? (
        <h1 className="main-heading">{title}</h1>
      ) : (
        <p className="main-heading">
          <Link className="brand-home-link" href="/">
            {title}
          </Link>
        </p>
      )}
      {showStatus ? (
        <>
          <div className="top-image-wrap" aria-hidden="true">
            <Image
              className="top-image"
              src={answer === "NO" ? "/sad-alex.png" : "/happy-alex.png"}
              alt=""
              width={128}
              height={128}
              priority
            />
          </div>
          <div className={"answer " + (answer === "YES" ? "yes" : answer === "NO" ? "no" : "pending")}>
            {answer}
          </div>
        </>
      ) : null}
    </div>
  );
}
