import Link from 'next/link';

export default function NotFound() {
  return (
    <section>
      <h1>Page not found</h1>
      <p>The page or scenario you requested does not exist.</p>
      <Link className="btn" href="/">
        Back to CloudWise
      </Link>
    </section>
  );
}
