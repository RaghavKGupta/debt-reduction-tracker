import "./globals.css";

export const metadata = {
  title: "Debt Reduction Studio",
  description: "Interactive debt payoff planning with strategy comparisons and scenarios.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
