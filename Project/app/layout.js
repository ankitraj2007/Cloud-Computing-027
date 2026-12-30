import Link from 'next/link';
import './globals.css';

export const metadata = {
  title: 'CloudWise',
  description: 'Cloud service-model, deployment-model, and cost advisor',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <nav>
          <Link href="/">
            <b>CloudWise</b>
          </Link>
          <Link href="/compare">Compare</Link>
          <Link href="/how">How we decide</Link>
        </nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
