import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GYM-CONTROL",
  description: "Gestión de clientes, membresías, pagos y asistencias para un gimnasio de una sola sede.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
