import type { Metadata } from "next";
import { Geist_Mono, Source_Sans_3 } from "next/font/google";
import { BarraSesion } from "@/components/BarraSesion";
import { RolProvider } from "@/components/contexto/RolContext";
import { GuardiaRutaPorRol } from "@/components/GuardiaRutaPorRol";
import { NavMovilPrototipo } from "@/components/navegacion/NavMovilPrototipo";
import "./globals.css";

const sourceSans = Source_Sans_3({
  variable: "--font-source",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Pizza Loka",
  description:
    "Punto de venta de Pizza Loka. Pizzas, combos y pedidos a domicilio.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${sourceSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <RolProvider>
          <BarraSesion />
          <GuardiaRutaPorRol>{children}</GuardiaRutaPorRol>
          <NavMovilPrototipo />
        </RolProvider>
      </body>
    </html>
  );
}
