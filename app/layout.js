import "./styles.css";
export const metadata = {
  title: "JanSahayak | जनसहायक",
  description: "A guided pilot for rural services in Bihar",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
