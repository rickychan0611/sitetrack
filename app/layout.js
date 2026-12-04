import "./style.css";
export const metadata = {
  title: "SiteTrack",
  description: "Field work and daily dispatch",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
