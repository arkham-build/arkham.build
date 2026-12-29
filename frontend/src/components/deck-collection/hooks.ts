import { useLocation } from "wouter";
import { useHotkey } from "@/utils/use-hotkey";

export function useCreateDeckHotkey() {
  const [, navigate] = useLocation();
  useHotkey("n", () => navigate("/deck/create"));
}
