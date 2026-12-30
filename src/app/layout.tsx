import type { Metadata, Viewport } from "next";
import "./fonts.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://github.com/raahikodes/trailmeet"),
  title: {
    default: "Trailmeet — Local AI Coding Agent Workspace",
    template: "%s · Trailmeet",
  },
  description:
    "Trailmeet is a free, open-source desktop workspace that brings OpenCode, Codex, Claude Code, Antigravity, Gemini CLI, Aider and Cursor CLI together — native history, real terminals, projects and Git source control in one local-first app.",
  applicationName: "Trailmeet",
  keywords: [
    "Trailmeet",
    "AI coding agent workspace",
    "local AI coding agents",
    "multi-agent coding desktop app",
    "OpenCode desktop client",
    "Codex CLI GUI",
    "Claude Code desktop workspace",
    "Google Antigravity CLI",
    "Gemini CLI GUI",
    "Aider GUI",
    "Cursor CLI manager",
    "AI coding agent manager macOS",
    "local-first developer tools",
    "terminal workspace",
  ],
  authors: [{ name: "Rahul Kumawat", url: "https://github.com/raahikodes" }],
  creator: "Rahul Kumawat",
  publisher: "Trailmeet",
  icons: {
    icon: [
      { url: "./icon.svg", type: "image/svg+xml" },
      { url: "./icon.png", type: "image/png", sizes: "1024x1024" },
    ],
    apple: "./icon.png",
  },
  openGraph: {
    title: "Trailmeet — Local AI Coding Agent Workspace",
    description:
      "Every local AI coding agent — OpenCode, Codex, Claude Code, Antigravity, Gemini and more — in one native, local-first desktop workspace.",
    siteName: "Trailmeet",
    type: "website",
    images: [{ url: "./icon.png", width: 1024, height: 1024, alt: "Trailmeet logo" }],
  },
  twitter: {
    card: "summary",
    title: "Trailmeet — Local AI Coding Agent Workspace",
    description: "Every local AI coding agent in one native desktop workspace.",
    images: ["./icon.png"],
  },
  category: "developer tools",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F7F5" },
    { media: "(prefers-color-scheme: dark)", color: "#141416" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem("ma-theme")==="dark")document.documentElement.classList.add("dark")}catch(e){}`,
          }}
        />
      </head>
      <body className="bg-light-surface-container-lowest text-light-on-surface font-body antialiased">{children}</body>
    </html>
  );
}
