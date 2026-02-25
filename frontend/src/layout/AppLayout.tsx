import { Outlet } from "react-router-dom";
import AppHeader from "../components/AppHeader";

export default function AppLayout() {
  return (
    <div className="app-layout min-h-screen flex flex-col bg-[var(--bg-base)]">
      <header className="flex-shrink-0">
        <AppHeader />
      </header>
      <main className="flex-1 min-h-0 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
