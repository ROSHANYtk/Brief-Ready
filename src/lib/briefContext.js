import { createContext, useContext } from "react";

export const BriefContext = createContext(null);

export function useBrief() {
  const value = useContext(BriefContext);
  if (!value) throw new Error("useBrief must be used inside a BriefContext provider");
  return value;
}