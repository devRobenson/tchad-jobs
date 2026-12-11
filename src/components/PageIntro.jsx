export default function PageIntro({ eyebrow, title, highlight, description }) {
  return (
    <div className="page-intro">
      <span className="eyebrow"><i />{eyebrow}</span>
      <h1>{title} {highlight && <span>{highlight}</span>}</h1>
      {description && <p>{description}</p>}
    </div>
  );
}
