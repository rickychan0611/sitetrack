import "./style.css";
export const metadata = {
  title: "SiteTrack",
  description: "Field work and daily dispatch",
};
// Fit the phone screen exactly; no sideways scrolling.
export const viewport = {
  width: "device-width",
  initialScale: 1,
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
