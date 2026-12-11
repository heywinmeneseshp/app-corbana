import "./globals.css";
import "leaflet/dist/leaflet.css";
import QueryProvider from "@/components/QueryProvider";
import RegistrarPwa from "@/components/RegistrarPwa";

export const metadata = {
  title: "Banarica",
  description: "Plataforma de gestión agrícola y logística de Corbana",
  // PWA instalable: en iPhone usa estos datos (Android toma el manifest).
  appleWebApp: { capable: true, title: "Banarica", statusBarStyle: "default" },
  icons: { icon: "/pwa/icon-192.png", apple: "/pwa/apple-touch-icon.png" },
};

export const viewport = { themeColor: "#166534", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>
        <QueryProvider>{children}</QueryProvider>
        <RegistrarPwa />
      </body>
    </html>
  );
}
