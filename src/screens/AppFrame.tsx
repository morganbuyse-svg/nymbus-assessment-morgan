import type { ReactNode } from "react";
import "../styles/app-frame.css";

export function AppFrame({ children }: { children: ReactNode }) {
  return (
    <div className="app-frame" data-testid="app-frame">
      <main className="app-frame__column" data-testid="app-column">
        {children}
      </main>
    </div>
  );
}
