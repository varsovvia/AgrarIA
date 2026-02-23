import { createContext, useContext, useState, type ReactNode } from "react";

type DemoModeContextValue = {
  demoMode: boolean;
  setDemoMode: (on: boolean) => void;
};

const DemoModeContext = createContext<DemoModeContextValue | null>(null);

export function DemoModeProvider({ children }: { children: ReactNode }) {
  const [demoMode, setDemoMode] = useState(false);
  return (
    <DemoModeContext.Provider value={{ demoMode, setDemoMode }}>
      {children}
    </DemoModeContext.Provider>
  );
}

export function useDemoMode(): DemoModeContextValue {
  const ctx = useContext(DemoModeContext);
  if (!ctx) {
    return { demoMode: false, setDemoMode: () => {} };
  }
  return ctx;
}
